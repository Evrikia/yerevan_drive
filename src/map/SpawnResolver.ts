import { clearPose } from '../game/Collision'
import { landmarkEntrance } from '../data/landmarks'
import { distance, type Point, type Pose } from './Coordinates'
import { insideBounds, project, type WorldIndex } from './WorldIndex'

function usable(world: WorldIndex, pose: Pose) {
  return (
    insideBounds(pose, 3) && world.loaded(pose) && clearPose(pose, world.areas(pose, 5), world.roads(pose, 5))
  )
}

/** Pure, synchronous resolution against a loaded neighborhood. The caller owns
 * pausing, request generations and restoring the previous safe pose on null. */
export function resolveSpawn(world: WorldIndex, p: Point, sharedHeading?: number): Pose | null {
  if (!insideBounds(p)) return null
  if (sharedHeading !== undefined) {
    if (!Number.isFinite(sharedHeading)) return null
    const shared = { x: p.x, y: p.y, heading: sharedHeading }
    if (usable(world, shared)) return shared
  }
  const entrance = sharedHeading === undefined ? landmarkEntrance(p) : undefined
  const target = entrance || p
  const candidates: { pose: Pose; score: number }[] = []
  for (const road of world.roads(target, 360)) {
    if (road.tunnel || road.kind === 'track' || road.width < 3) continue
    const preferred = road.id === entrance?.way
    const penalty =
      (preferred ? -100 : 0) +
      (road.kind === 'service' ? 18 : 0) +
      (road.width < 5 ? 5 : 0) +
      (road.name ? 0 : 4)
    for (let i = 1; i < road.points.length; i++) {
      const a = road.points[i - 1],
        b = road.points[i]
      if (distance(a, b) < 0.25) continue
      const q = project(target, a, b)
      if (q.distance > 360) continue
      const heading = q.heading + (!road.oneway && preferred && entrance?.reverse ? Math.PI : 0)
      candidates.push({ pose: { x: q.x, y: q.y, heading }, score: q.distance + penalty })
    }
  }
  candidates.sort((a, b) => a.score - b.score)
  for (const { pose } of candidates) {
    if (usable(world, pose)) return pose
  }
  return null
}
