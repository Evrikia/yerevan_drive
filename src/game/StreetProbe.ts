import * as T from 'three'
import { distance, type Point } from '../map/Coordinates'
import type { WorldIndex } from '../map/WorldIndex'
import { elevation } from './Terrain'

// Azimuth/elevation reflection mask. Each column holds the nearest mapped
// wall or canopy, including angular height and distance from the vehicle.
export class StreetProbe {
  private n = 256
  private data = new Uint8Array(this.n * 4)
  private texture = new T.DataTexture(this.data, this.n, 1)
  private last: Point = { x: Infinity, y: Infinity }
  constructor() {
    this.texture.wrapS = T.RepeatWrapping
    this.texture.minFilter = this.texture.magFilter = T.LinearFilter
    this.texture.needsUpdate = true
  }
  apply(mat: T.MeshStandardMaterial) {
    mat.onBeforeCompile = (s) => {
      s.uniforms.streetSky = { value: this.texture }
      s.fragmentShader =
        'uniform sampler2D streetSky;\n' +
        s.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
    vec3 dir=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
    float az=atan(dir.x,-dir.z)/6.2831853;
    vec4 wall=texture2D(streetSky,vec2(az,.5));
    float covered=(1.-smoothstep(wall.r-.018,wall.r+.018,dir.y))*smoothstep(-.1,.01,dir.y)*wall.a;
    float fres=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.);
    float frame=step(.82,fract(az*max(1.,wall.b*95.)))+step(.85,fract(dir.y*wall.b*12.));
    vec3 tint=mix(vec3(.13,.21,.1),vec3(.58,.43,.36)*(.63+.29*frame),wall.g);
    outgoingLight*=mix(vec3(1.),tint,covered*(.47+.37*fres));
    outgoingLight+=covered*tint*.062*fres;
    #include <opaque_fragment>
   `,
        )
    }
  }
  update(world: WorldIndex, p: Point, h: number, q: number) {
    if (distance(this.last, p) < [4, 2, 1, 0.5][q]) return
    this.last = { x: p.x, y: p.y }
    this.data.fill(0)
    const span = (a: Point, b: Point, top: number, wall: number) => {
      const la = distance(a, p),
        lb = distance(b, p)
      const angle = (v: Point) => Math.atan2(v.x - p.x, v.y - p.y)
      const start = angle(a),
        step = angle(b) - start
      const delta = Math.atan2(Math.sin(step), Math.cos(step))
      const count = Math.ceil((Math.abs(delta) * this.n) / (Math.PI * 2)) || 1
      for (let j = 0; j <= count; j++) {
        const t = j / count,
          index = 4 * ((Math.round(((start + delta * t) * this.n) / (2 * Math.PI)) + this.n) % this.n)
        const len = Math.max(0.2, la + (lb - la) * t)
        if (len > 52 || (this.data[index + 3] && this.data[index + 2] < len * 4)) continue
        this.data.set(
          [Math.round((255 * Math.max(0, top)) / Math.hypot(top, len)), wall, Math.round(len * 4), 255],
          index,
        )
      }
    }
    for (const a of world.areas(p, 50))
      if (a.kind === 'building') {
        const pts = a.rings[0],
          top = a.height + elevation(pts[0].x, pts[0].y) - h - 1.3
        for (let i = 0; i < pts.length; i++) span(pts[i], pts[(i + 1) % pts.length], top, 255)
      }
    for (const t of world.objects(p, 32))
      if (t.kind === 'tree') {
        const k = 2 / (distance(t, p) || 1),
          x = k * (t.y - p.y),
          y = k * (p.x - t.x)
        span({ x: t.x + x, y: t.y + y }, { x: t.x - x, y: t.y - y }, 7, 0)
      }
    this.texture.needsUpdate = true
  }
  dispose() {
    this.texture.dispose()
  }
}
