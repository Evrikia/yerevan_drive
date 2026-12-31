import { distance, offset, type Point, type Pose } from '../map/Coordinates'
import { project, type Road, type WorldIndex } from '../map/WorldIndex'
import { elevation } from './Terrain'

// Separate grade structures retain their own stationing. Interpolate abutment
// heights, with a modest inferred camber. No survey of clearance is available.
export function profile(r: Road) {
  const s = [0]
  for (let i = 1; i < r.points.length; i++) s.push(s[i - 1] + distance(r.points[i - 1], r.points[i]))
  const length = s.at(-1)!,
    a = r.points[0],
    b = r.points.at(-1)!
  const z0 = elevation(a.x, a.y),
    z1 = elevation(b.x, b.y)
  function at(p: Point) {
    let best = Infinity,
      station = 0
    for (let i = 1; i < s.length; i++) {
      const q = project(p, r.points[i - 1], r.points[i])
      if (q.distance < best) {
        best = q.distance
        station = s[i - 1] + distance(q, r.points[i - 1])
      }
    }
    const t = station / (length || 1),
      blend = Math.min(1, station / 7, (length - station) / 7)
    const ground = elevation(p.x, p.y)
    const chord = z0 + (z1 - z0) * t
    const lift = Math.sin(Math.PI * t) ** 2
    const deck = r.bridge
      ? Math.max(chord, ground) + Math.min(length * 0.027, 5.6) * lift
      : Math.min(ground, chord) - Math.min(5.1, length * 0.035) * lift
    return {
      height: ground + (deck - ground + 0.06 - Math.min(best, r.width / 2) * 0.011) * blend,
      distance: best,
    }
  }
  return { s, length, at }
}

const cache = new WeakMap<Road, ReturnType<typeof profile>>()
export function roadBed(world: WorldIndex, p: Pose) {
  const nearby = world.roads(p, 4)
  let score = Infinity,
    road: Road | undefined
  for (const r of nearby) {
    for (let i = 1; i < r.points.length; i++) {
      const q = project(p, r.points[i - 1], r.points[i])
      if (q.distance > r.width / 2 + 0.15) continue
      const cost = q.distance / r.width + 1 - Math.abs(Math.cos(q.heading - p.heading))
      if (cost < score) {
        score = cost
        road = r
      }
    }
  }
  if (road && (road.bridge || road.tunnel)) {
    if (!cache.has(road)) cache.set(road, profile(road))
    const path = cache.get(road)!
    return (x: number, y: number) => path.at({ x, y }).height
  }
  return elevation
}
export function grade(world: WorldIndex, p: Pose, a: number, d = 1.35) {
  const surface = roadBed(world, p),
    f = offset(p, a, d),
    b = offset(p, a, -d)
  return Math.atan2(surface(f.x, f.y) - surface(b.x, b.y), 2 * d)
}
