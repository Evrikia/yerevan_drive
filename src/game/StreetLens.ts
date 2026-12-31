import * as T from 'three'

// Linear-light street pass. Write the original depth back so distant MapLibre
// geometry can still meet the local mesh. One full-screen pass, no history.
export class StreetLens {
  private buffer?: T.WebGLRenderTarget
  private screen = new T.Scene()
  private camera = new T.Camera()
  private params = {
    frame: { value: null as T.Texture | null },
    depthMap: { value: null as T.Texture | null },
    pixel: { value: new T.Vector2() },
    zParams: { value: new T.Vector2() },
    strength: { value: 0 },
    movement: { value: 0 },
    focus: { value: new T.Vector2() },
    night: { value: 0 },
  }
  private quad = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: this.params,
      vertexShader: `
    varying vec2 v;
    void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `
    varying vec2 v;
    uniform sampler2D frame,depthMap;
    uniform vec2 pixel,zParams,focus;
    uniform float strength,movement,night;
    float linearDepth(float z){return zParams.x/(z*2.-1.+zParams.y);}
    vec3 shoulder(vec3 c){
      vec3 x=max(vec3(0.),c-.18);
      return min(c,vec3(.18))+x/(1.+x*1.13);
    }
    void main(){
      float depth=texture2D(depthMap,v).x;
      gl_FragDepth=depth;
      vec3 source=texture2D(frame,v).rgb;
      float eye=linearDepth(depth);
      vec3 c=source;
      // Paired depth differences cancel first-order changes across a slope.
      float occ=0.;
      vec3 glow=vec3(0.);
      vec2 reach=pixel*clamp(104./max(eye,.1),1.45,11.);
      for(int i=0;i<4;i++){
        float a=.785398*float(i)+.19;
        vec2 d=vec2(cos(a),sin(a));
        vec2 stepUV=d*reach;
        float left=eye-linearDepth(texture2D(depthMap,v-stepUV).x);
        float right=eye-linearDepth(texture2D(depthMap,v+stepUV).x);
        float bias=.012+eye*.0009;
        float delta=left+right;
        occ+=smoothstep(bias,.15+bias,delta)*(1.-smoothstep(.18,.84,max(abs(left),abs(right))));
        vec2 g=d*pixel*(2.+float(i)*1.17);
        glow+=max(texture2D(frame,v+g).rgb-.98,vec3(0.))+max(texture2D(frame,v-g).rgb-.98,vec3(0.));
      }
      vec2 drift=movement*(v-focus)*(.009*smoothstep(.17,.58,length(v-focus)));
      if(movement>.01){
        c=(c*2.+texture2D(frame,v+drift).rgb+texture2D(frame,v-drift).rgb)*.25;
      }
      c*=1.-occ*.067;
      c+=min(glow,vec3(12.))*(.008+.009*night);
      float luma=dot(c,vec3(.2126,.7152,.0722));
      c=mix(vec3(luma),c,1.07)*mix(vec3(.97,1.,1.045),vec3(1.04,1.014,.99),smoothstep(.04,.46,luma));
      c=shoulder(c*(1.28+night*.17));
      c*=1.-.115*smoothstep(.2,.6,dot(v-.5,v-.5));
      gl_FragColor=vec4(mix(source,c,strength),1.);
      #include <colorspace_fragment>
    }`,
    }),
  )
  constructor() {
    this.quad.frustumCulled = false
    this.screen.add(this.quad)
  }
  render(
    renderer: T.WebGLRenderer,
    scene: T.Scene,
    camera: T.Camera,
    blend: number,
    speed: number,
    night: number,
    quality: number,
  ) {
    if (!blend || quality === 0) {
      renderer.render(scene, camera)
      return
    }
    const size = renderer.getDrawingBufferSize(this.params.pixel.value)
    if (!this.buffer) {
      const type = renderer.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType
      this.buffer = new T.WebGLRenderTarget(size.x, size.y, {
        type,
        depthTexture: new T.DepthTexture(size.x, size.y),
      })
      this.params.frame.value = this.buffer.texture
      this.params.depthMap.value = this.buffer.depthTexture
    }
    const samples = quality > 1 ? 2 : 0
    if (this.buffer.samples !== samples) {
      this.buffer.dispose()
      this.buffer.samples = samples
    }
    this.buffer.setSize(size.x, size.y)
    this.params.pixel.value.set(1 / size.x, 1 / size.y)
    const e = camera.projectionMatrix.elements
    this.params.zParams.value.set(e[14], e[10])
    this.params.strength.value = blend
    this.params.night.value = night
    this.params.focus.value.set(0.5 - e[8] * 0.5, 0.5 - e[9] * 0.5)
    this.params.movement.value = Math.min(1, Math.abs(speed) / 42)
    renderer.setRenderTarget(this.buffer)
    renderer.clear()
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    renderer.render(this.screen, this.camera)
  }
  dispose() {
    this.buffer?.dispose()
    this.quad.geometry.dispose()
    this.quad.material.dispose()
  }
}
