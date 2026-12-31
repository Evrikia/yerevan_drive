import { vehicles, type VehicleId } from '../data/vehicles'
import type { Point, Pose } from '../map/Coordinates'
import type { Area, Road } from '../map/WorldIndex'
import type { CarState } from './CarPhysics'

function along(x: number, y: number, dx: number, dy: number): number {
  return Math.max(0, Math.min(1, (x * dx + y * dy) / (dx * dx + dy * dy || 1)))
}

function separated(pose: Pose, area: Area, roads: Road[]): boolean {
  if (area.kind === 'barrier') {
    if (area.height < 0.39 || area.use === 'hedge') return true
    // Ignore barrier lines where a mapped motor lane passes through a gate.
    for (const road of roads) {
      for (let i = 1; i < road.points.length; i++) {
        const a = road.points[i - 1],
          b = road.points[i],
          dx = b.x - a.x,
          dy = b.y - a.y
        const t = along(pose.x - a.x, pose.y - a.y, dx, dy)
        if (Math.hypot(pose.x - a.x - dx * t, pose.y - a.y - dy * t) < road.width / 2 - 0.6) return true
      }
    }
    return false
  }
  if (
    area.kind !== 'building' &&
    area.kind !== 'water' &&
    area.kind !== 'runway' &&
    area.kind !== 'restricted'
  )
    return true
  if (area.kind === 'building' && area.minHeight >= 2.2) return true
  for (const road of roads) {
    if (!road.tunnel && !(area.kind === 'water' && road.bridge)) continue
    const points = road.points
    for (let i = 1; i < points.length; ++i) {
      const a = points[i - 1],
        b = points[i]
      const x = pose.x - a.x,
        y = pose.y - a.y
      const dx = b.x - a.x,
        dy = b.y - a.y
      const t = along(x, y, dx, dy)
      if ((x - dx * t) ** 2 + (y - dy * t) ** 2 <= (road.width / 2) ** 2) return true
    }
  }
  return false
}

// Even/odd ring crossing accommodates holes without relying on winding.
function containsPoint(x: number, y: number, rings: Point[][]): boolean {
  let inside = false
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[j],
        b = ring[i]
      if (a.y > y !== b.y > y && x < a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y)) inside = !inside
    }
  }
  return inside
}

/** Test the full oriented rectangular envelope when choosing a static spawn. */
export function clearPose(pose: Pose, areas: Area[], roads: Road[], length = 4.94, width = 2): boolean {
  const sin = Math.sin(pose.heading),
    cos = Math.cos(pose.heading)
  const u = width * 0.5,
    v = length * 0.5
  for (const area of areas) {
    if (separated(pose, area, roads)) continue
    if (area.kind !== 'barrier' && containsPoint(pose.x, pose.y, area.rings)) return false
    for (const ring of area.rings) {
      for (
        let i = area.kind === 'barrier' ? 1 : 0, j = i === 1 ? 0 : ring.length - 1;
        i < ring.length;
        j = i++
      ) {
        const a = ring[j],
          b = ring[i]
        const ax = (a.x - pose.x) * cos - (a.y - pose.y) * sin
        const ay = (a.x - pose.x) * sin + (a.y - pose.y) * cos
        const bx = (b.x - pose.x) * cos - (b.y - pose.y) * sin
        const by = (b.x - pose.x) * sin + (b.y - pose.y) * cos
        if (Math.min(ax, bx) > u || Math.max(ax, bx) < -u || Math.min(ay, by) > v || Math.max(ay, by) < -v)
          continue
        // Segment normal is the third separating axis.
        if (Math.abs(ax * by - ay * bx) <= u * Math.abs(by - ay) + v * Math.abs(bx - ax)) return false
      }
    }
  }
  return true
}

class Contact {
  x = 0
  y = 0
  squared = Infinity

  project(px: number, py: number, ax: number, ay: number, dx: number, dy: number, sign: number) {
    const t = along(px - ax, py - ay, dx, dy)
    const x = px - ax - dx * t,
      y = py - ay - dy * t
    const d = x * x + y * y
    if (d < this.squared) {
      this.x = x * sign
      this.y = y * sign
      this.squared = d
    }
  }
}
const nearest = new Contact()

/** Swept capsule with at most 28 cm of translation + rotation per substep.
 * Only local candidates supplied by the world spatial index are tested.
 */
export function collide(s: CarState, previous: Pose, id: VehicleId, areas: Area[], roads: Road[]): boolean {
  if (!areas.length) return false
  const v = vehicles[id],
    radius = v.width * 0.5,
    halfAxis = v.length * 0.5 - radius
  const sin = Math.sin(s.heading),
    cos = Math.cos(s.heading)
  const yaw = Math.atan2(Math.sin(s.heading - previous.heading), Math.cos(s.heading - previous.heading))
  const dx = s.x - previous.x,
    dy = s.y - previous.y
  const count = Math.max(1, Math.ceil((Math.hypot(dx, dy) + Math.abs(yaw) * halfAxis) / 0.28))
  let stepX = dx / count,
    stepY = dy / count
  let vx = sin * s.speed + cos * s.lateral,
    vy = cos * s.speed - sin * s.lateral
  let hit = false
  s.x = previous.x
  s.y = previous.y
  for (let k = 1; k <= count; ++k) {
    const heading = previous.heading + (yaw * k) / count
    const ux = halfAxis * Math.sin(heading),
      uy = halfAxis * Math.cos(heading)
    s.x += stepX
    s.y += stepY
    for (const area of areas) {
      if (separated(s, area, roads)) continue
      const ax = s.x - ux,
        ay = s.y - uy,
        bx = s.x + ux,
        by = s.y + uy
      nearest.squared = Infinity
      const inside = area.kind !== 'barrier' && containsPoint(s.x, s.y, area.rings)
      for (const ring of area.rings) {
        for (
          let i = area.kind === 'barrier' ? 1 : 0, j = i === 1 ? 0 : ring.length - 1;
          i < ring.length;
          j = i++
        ) {
          const a = ring[j],
            b = ring[i]
          const ex = b.x - a.x,
            ey = b.y - a.y
          if (inside) {
            // Handle late geometry by finding the shortest way back to air.
            nearest.project(s.x, s.y, a.x, a.y, ex, ey, -1)
            continue
          }
          nearest.project(ax, ay, a.x, a.y, ex, ey, 1)
          nearest.project(bx, by, a.x, a.y, ex, ey, 1)
          nearest.project(a.x, a.y, ax, ay, ux * 2, uy * 2, -1)
        }
      }
      if (nearest.squared === Infinity || (!inside && nearest.squared >= radius * radius)) continue
      const dist = Math.sqrt(nearest.squared)
      const norm = Math.hypot(dx, dy) || 1
      const nx = dist > 1e-7 ? nearest.x / dist : dx || dy ? -dx / norm : 1
      const ny = dist > 1e-7 ? nearest.y / dist : -dy / norm
      const push = inside ? dist + radius + Math.abs(nx * ux + ny * uy) : radius - dist
      s.x += nx * (push + 0.002)
      s.y += ny * (push + 0.002)
      const inward = Math.min(0, vx * nx + vy * ny)
      vx -= 1.075 * inward * nx
      vy -= 1.075 * inward * ny
      const rejected = Math.min(0, stepX * nx + stepY * ny)
      stepX -= rejected * nx
      stepY -= rejected * ny
      hit = true
    }
  }
  if (hit) {
    s.speed = vx * sin + vy * cos
    s.lateral = vx * cos - vy * sin
    s.yawRate *= 0.55
  }
  return hit
}
