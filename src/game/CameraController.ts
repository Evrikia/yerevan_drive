import type { Map } from 'maplibre-gl'
import { type Point, angleDelta, lngLat, metersPerWorld, offset, radians, toGeo } from '../map/Coordinates'
import type { WorldIndex } from '../map/WorldIndex'
import type { CarState } from './CarPhysics'
import { grade as roadGrade } from './RoadProfile'
export const cameras = ['Chase', 'Overview', 'Hood'] as const
function inside(p: Point, ring: Point[]) {
  let yes = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i],
      b = ring[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) yes = !yes
  }
  return yes
}
export class CameraController {
  hoodHeight = 1.38
  mode = 0
  driver = false
  reset = true
  bearing = 0
  private back = 0
  private high = 0
  private pitch = 0
  private fov = 0
  private left = 0
  private top = 0
  private elapsed = 0
  private last = ''
  constructor(
    private map: Map,
    private world: WorldIndex,
  ) {}
  cycle() {
    this.mode = this.driver ? 0 : (this.mode + 1) % 3
    this.driver = false
    this.reset = true
    return cameras[this.mode]
  }
  sync(p: CarState, intro: boolean, dt: number) {
    const map = this.map,
      w = map.getContainer().clientWidth,
      h = map.getContainer().clientHeight
    if (!h || !w) return
    const aspect = w / h,
      portrait = aspect < 1,
      driver = !intro && this.driver,
      high = !driver && this.mode === 1,
      hood = driver || this.mode === 2
    const speed = Math.min(1, Math.abs(p.speed) / 42)
    this.elapsed += dt
    const orbit = intro ? (-43 + Math.sin(this.elapsed * 0.2) * 2.2) * radians : 0
    let back = intro
      ? portrait
        ? 6.3 / aspect
        : Math.max(6.15, 12.9 / aspect)
      : high
        ? 24
        : hood
          ? driver
            ? 0.15
            : -0.64
          : 7.4 + speed * 2.3 + Math.max(0, 1 - aspect) * 3
    let height = intro
      ? portrait
        ? 2.15
        : 2.14
      : high
        ? 37
        : hood
          ? this.hoodHeight - (driver ? 0.16 : 0)
          : 3.75 + speed * 0.6
    const follow = this.reset || hood ? 1 : 1 - Math.exp(-dt * (intro ? 4 : 11))
    this.bearing += angleDelta(this.bearing, p.heading + orbit) * follow
    if (Math.abs(angleDelta(this.bearing, p.heading + orbit)) < 1e-5) this.bearing = p.heading + orbit
    const grade = roadGrade(this.world, p, this.bearing)
    let pitch = (intro ? 85 : high ? 37 : hood ? (driver ? 85 : 82) : 74) + grade / radians
    if (!intro && !hood) {
      const behind = offset(p, this.bearing, -back)
      const blockers = this.world
        .areas(behind, back)
        .filter((a) => a.kind === 'building' && a.minHeight < height && a.height > 1.5)
      for (let i = 3; i <= back + 1; i++) {
        const q = offset(p, this.bearing, -i)
        if (blockers.some((a) => inside(q, a.rings[0]) && !a.rings.slice(1).some((r) => inside(q, r)))) {
          if (high) {
            back = 0
            pitch = 12
            break
          }
          back = Math.max(1.8, i - 1.5)
          height = 3.3
          pitch = 90 - Math.atan((height - 1.2) / (back + 1.4)) / radians
          break
        }
      }
    }
    const blend = this.reset ? 1 : 1 - Math.exp(-dt * 6)
    const lerp = (a: number, b: number) => (Math.abs(b - a) < 0.0001 ? b : a + (b - a) * blend)
    this.back = lerp(this.back, back)
    this.high = lerp(this.high, height)
    this.pitch = lerp(this.pitch, Math.min(85, pitch))
    this.fov = lerp(
      this.fov,
      intro ? (portrait ? 57 : 45) : hood ? (driver ? 57 : 65) : high ? 56 : portrait ? 66 : 54,
    )
    this.left = lerp(this.left, intro && !portrait ? 0.33 : 0)
    this.top = lerp(this.top, intro ? (portrait ? 0.47 : 0.13) : high ? 0.15 : 0.09)
    const a = (90 - this.pitch) * radians
    // Keep the camera above the map plane on steep ascents, including
    // portrait previews where the camera is farther behind the vehicle.
    const dist = Math.max(0.55, this.high - Math.tan(grade) * this.back) / Math.sin(a)
    const pivot = driver ? offset(p, this.bearing - Math.PI / 2, 0.35) : p
    const center = offset(pivot, this.bearing, dist * Math.cos(a) - this.back)
    const zoom = Math.log2((metersPerWorld * h) / (1024 * dist * Math.tan(this.fov * radians * 0.5)))
    const key = [
      center.x,
      center.y,
      this.bearing,
      zoom,
      this.pitch,
      this.fov,
      w,
      h,
      this.left,
      this.top,
    ].join(',')
    if (key === this.last && !this.reset) return
    this.reset = false
    this.last = key
    if (Math.abs(map.getVerticalFieldOfView() - this.fov) > 0.0001) map.setVerticalFieldOfView(this.fov)
    map.jumpTo({
      center: lngLat(toGeo(center)),
      bearing: this.bearing / radians,
      pitch: this.pitch,
      zoom,
      padding: { left: Math.max(0, w * this.left), right: 0, top: Math.max(0, h * this.top), bottom: 0 },
    })
  }
}
