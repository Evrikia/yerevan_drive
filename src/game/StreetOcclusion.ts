import type { Box3, Vector3 } from 'three'
import type { Point } from '../map/Coordinates'

// An opaque exterior wall projects a convex occlusion volume. Reject the
// whole batch only when ALL eight corners of its bounds lie inside one such
// volume. Testing the extremes vertically at each corner covers all eight.
export type Wall = { a: Point; b: Point; bottom: number; top: number }
export function masked(eye: Vector3, box: Box3, wall: Wall) {
  const { a, b, top, bottom } = wall
  const dx = b.x - a.x,
    dy = b.y - a.y
  const originX = a.x - eye.x,
    originY = a.y + eye.z
  const det = originX * dy - originY * dx
  if (Math.abs(det) < 0.1) return false
  for (const x of [box.min.x, box.max.x])
    for (const z of [box.min.z, box.max.z]) {
      const rx = x - eye.x,
        ry = eye.z - z
      const denom = rx * dy - ry * dx
      if (Math.abs(denom) < 0.001) return false
      const depth = det / denom,
        across = (originX * ry - originY * rx) / denom
      if (depth <= 0 || depth >= 0.999 || across < 0.002 || across > 0.998) return false
      if (eye.y + (box.max.y - eye.y) * depth > top || eye.y + (box.min.y - eye.y) * depth < bottom)
        return false
    }
  return true
}
