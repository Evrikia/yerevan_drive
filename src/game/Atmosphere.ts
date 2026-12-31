import * as T from 'three'
import { solarDirection, solarTimes } from './Sun'
import { toGeo } from '../map/Coordinates'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import { distance, type Point } from '../map/Coordinates'
import { horizonProfile, elevation } from './Terrain'
export const times = ['Morning', 'Daylight', 'Golden Hour', 'Dusk', 'Night'] as const
export type Time = (typeof times)[number]
const pilotDate = new Date('2015-09-11T00:00:00Z')
const lighting = {
  Daylight: {
    night: 0,
    fog: 0xb5cedf,
    sun: 0xffeed6,
    ambient: 0xe4eeff,
    ground: 0xd3bca9,
    direct: 3.36,
    sky: 1.53,
    saturation: 0,
    env: 0.56,
  },
  Morning: {
    night: 0,
    fog: 0xd4dbdf,
    sun: 0xffedd0,
    ambient: 0xd4e5ff,
    ground: 0xb79d8a,
    dir: [62, 54, -22],
    direct: 2.4,
    sky: 1.3,
    saturation: 0,
    env: 0.52,
  },
  'Golden Hour': {
    night: 0,
    fog: 0xedcdb8,
    sun: 0xffc98c,
    ambient: 0xb6ceff,
    ground: 0xc18a63,
    dir: [-70, 34, 30],
    direct: 2.3,
    sky: 1.62,
    saturation: 1,
    env: 0.39,
  },
  Dusk: {
    night: 0.58,
    fog: 0xb69498,
    sun: 0xff8854,
    ambient: 0x9aabff,
    ground: 0xbf7566,
    dir: [-54, 12, 46],
    direct: 0.28,
    sky: 0.88,
    saturation: 1,
    env: 0.29,
  },
  Night: {
    night: 1,
    fog: 0x19243b,
    sun: 0x92b9ff,
    ambient: 0xa1c2ff,
    ground: 0x826760,
    dir: [-36, 47, 8],
    direct: 0.17,
    sky: 0.38,
    saturation: 0.36,
    env: 0.105,
  },
}
export class Atmosphere {
  private ambient = new T.HemisphereLight()
  private sun = new T.DirectionalLight()
  private fog = new T.FogExp2(0xffdec5, 0.005)
  private t = new T.Color()
  private profile = new T.DataTexture(new Uint8Array(2048 * 4), 2048, 1)
  private hdr = new HDRLoader().load(import.meta.env.BASE_URL + 'textures/belfast_sunset_puresky_2k.hdr')
  private env = new T.DataTexture(new Uint16Array(768 * 1024 * 4), 768, 1024, T.RGBAFormat, T.HalfFloatType)
  private last: Point = { x: Infinity, y: Infinity }
  night = 0
  private first = true
  private uniforms = {
    sky: { value: this.hdr },
    range: { value: this.profile },
    haze: { value: this.fog.color },
    night: { value: 0 },
    blue: { value: 0 },
    warm: { value: 0 },
  }
  private material = new T.ShaderMaterial({
    uniforms: this.uniforms,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `

    varying vec3 v;
    void main(){
      v=transpose(mat3(viewMatrix))*(inverse(projectionMatrix)*vec4(position.xy,1.,1.)).xyz;
      gl_Position=vec4(position.xy,1.,1.);
    }
  `,
    fragmentShader: `
    varying vec3 v;
    uniform sampler2D sky, range;
    uniform float night,warm,blue;
    uniform vec3 haze;
    void main(){
      vec3 d=normalize(v);
      float u=atan(d.x,-d.z)/6.2831853;
      vec2 uv=vec2(fract(u+.30),.501+asin(max(0.,d.y))/.31415927e1);
      vec3 raw=texture2D(sky,uv).rgb;
      vec3 c=raw/(raw+.88);
      c=mix(c*vec3(.66,.94,1.19),c*vec3(1.16,.81,.57),warm*(1.-smoothstep(.11,.44,d.y)*.62));
      c=mix(c,vec3(.077,.32,.72)+raw*.109,blue*.84);
      c=mix(c,vec3(.011,.021,.074)+.014*c,night*night);
      c=mix(c,haze, .60*exp(-max(0.,d.y)*6.));
      vec4 ridge=texture2D(range,vec2(fract(u+.5/2048.),.5));
      float y=ridge.r*.249-.05-d.y;
      float snow=smoothstep(.60,.76,ridge.g-max(0.,y)*ridge.b*11.);
      vec3 color=mix(vec3(.17,.167,.244),vec3(.97,.877,.81),snow)*(.73+ridge.a*.75);
      color*=1.-night*.88;
      c=mix(c,mix(haze,color,.69-ridge.b*.39),smoothstep(-.001,.001,y));
      if(d.y<-.012)c=haze;
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
  })
  private dome = new T.Mesh(new T.PlaneGeometry(2, 2), this.material)
  // The streamed extrusions use the map's horizontal datum. Blend their
  // bases into the same haze as the DEM when looking down across a slope.
  // Depth testing keeps foreground geometry and the road unobstructed.
  private distanceHaze = new T.Mesh(
    new T.CylinderGeometry(210, 210, 128, 48, 1, true),
    new T.ShaderMaterial({
      uniforms: { haze: this.uniforms.haze },
      transparent: true,
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `
        varying float height;
        void main() {
          height = position.y;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `
        varying float height;
        uniform vec3 haze;
        void main() {
          float strength = (1. - smoothstep(-1., 18., height)) * smoothstep(-60., -28., height);
          gl_FragColor = vec4(haze, strength * .96);
          #include <colorspace_fragment>
        }`,
    }),
  )
  constructor(private scene: T.Scene) {
    this.profile.magFilter = this.profile.minFilter = T.LinearFilter
    this.profile.wrapS = T.RepeatWrapping
    this.env.mapping = T.CubeUVReflectionMapping
    this.env.magFilter = this.env.minFilter = T.LinearFilter
    this.env.needsUpdate = true
    void fetch(import.meta.env.BASE_URL + 'textures/reflection.bin')
      .then(async (r) => {
        if (!r.ok || !r.body) return
        const bytes = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
        if (bytes.byteLength === 768 * 1024 * 8) {
          this.env.image.data!.set(new Uint16Array(bytes))
          this.env.needsUpdate = true
        }
      })
      .catch(() => {
        /* Keep direct and hemisphere lighting when the probe is unavailable. */
      })
    this.scene.environment = this.env
    scene.fog = this.fog
    this.dome.frustumCulled = false
    this.dome.renderOrder = -100
    this.sun.shadow.camera.left = this.sun.shadow.camera.bottom = -46
    this.sun.shadow.camera.top = this.sun.shadow.camera.right = 46
    this.sun.shadow.camera.far = 185
    this.sun.shadow.camera.updateProjectionMatrix()
    this.sun.shadow.mapSize.set(1024, 1024)
    this.sun.shadow.radius = 2.1
    this.sun.shadow.normalBias = 0.032
    this.sun.shadow.bias = -0.00024
    this.distanceHaze.renderOrder = -90
    scene.add(this.ambient, this.sun, this.sun.target, this.dome, this.distanceHaze)
  }
  update(p: Point, time: Time, dt: number, quality: number) {
    if (distance(p, this.last) > 450) {
      this.last = { x: p.x, y: p.y }
      this.profile.image.data!.set(horizonProfile(p))
      this.profile.needsUpdate = true
    }
    const f = this.first ? 1 : 1 - Math.exp(-dt * 3.8)
    this.first = false
    const lerp = (a: number, b: number) => a + (b - a) * f
    const light = lighting[time]
    this.uniforms.blue.value = lerp(this.uniforms.blue.value, time === 'Daylight' ? 1 : 0)
    this.night = this.uniforms.night.value = lerp(this.night, light.night)
    this.uniforms.warm.value = lerp(this.uniforms.warm.value, light.saturation)
    this.fog.color.lerp(this.t.setHex(light.fog), f)
    this.fog.density = [0.0037, 0.0031, 0.0028, 0.0025][quality]
    this.scene.environmentIntensity = lerp(this.scene.environmentIntensity, light.env)
    this.ambient.color.lerp(this.t.setHex(light.ambient), f)
    this.ambient.groundColor.lerp(this.t.setHex(light.ground), f)
    this.ambient.intensity = lerp(this.ambient.intensity, light.sky)
    this.sun.color.lerp(this.t.setHex(light.sun), f)
    this.sun.intensity = lerp(this.sun.intensity, light.direct)
    const [x, y, z] = solarDirection(toGeo(p), solarTimes[time], time === 'Daylight' ? pilotDate : undefined)
    const size = [512, 1024, 1536, 2048][quality]
    if (size !== this.sun.shadow.mapSize.x) {
      this.sun.shadow.map?.dispose()
      this.sun.shadow.map = null
      this.sun.shadow.mapSize.set(size, size)
    }
    this.sun.target.position.set(p.x, elevation(p.x, p.y), -p.y)
    this.distanceHaze.position.copy(this.sun.target.position)
    this.sun.position.copy(this.sun.target.position)
    this.sun.position.x += x * 80
    this.sun.position.y += Math.max(0.085, y) * 80
    this.sun.position.z += z * 80
    this.sun.castShadow = quality > 0 && y > 0
  }
  dispose() {
    this.distanceHaze.geometry.dispose()
    this.distanceHaze.material.dispose()
    this.dome.geometry.dispose()
    this.material.dispose()
    this.hdr.dispose()
    this.env.dispose()
    this.profile.dispose()
    this.sun.shadow.dispose()
  }
}
