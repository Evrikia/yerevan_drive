import { atStation, onPilot } from './Mashtots'
import { type Point, distance, offset } from '../map/Coordinates'
import { project, type WorldIndex } from '../map/WorldIndex'
import { Massing, Face } from './FacadeGeometry'
import { elevation } from './Terrain'

function line(m: Massing, a: Point, b: Point, h: number, thickness: number, color: number, sag = 0) {
  const za = elevation(a.x, a.y) + h,
    zb = elevation(b.x, b.y) + h
  const f = new Face(m, a, b)
  const count = sag ? 7 : 1
  const pt = (k: number, y: number, z: number) =>
    f.v(k * f.len, za + (zb - za) * k - sag * 4 * k * (1 - k) + y, z)
  for (let i = 0; i < count; i++) {
    const u = i / count,
      v = (i + 1) / count
    m.solid.tri(pt(u, 0, 0), pt(v, 0, 0), pt(v, thickness, 0), pt(u, thickness, 0), color)
    m.solid.tri(pt(u, 0, 0), pt(v, 0, 0), pt(v, 0, thickness), pt(u, 0, thickness), color)
  }
}
export function streetEdges(m: Massing, world: WorldIndex, p: Point, q: number) {
  const radius = [108, 144, 168, 212][q]
  m.ground(0)
  for (const a of world.areas(p, radius)) {
    const pts = a.rings[0]
    if (a.kind !== 'barrier' && a.kind !== 'wire') continue
    for (let i = 1; i < pts.length; i++) {
      const l = pts[i - 1],
        r = pts[i]
      if (project(p, l, r).distance > radius || distance(l, r) < 0.12) continue
      if (a.kind === 'wire') {
        line(m, l, r, a.height, 0.047, 0x353330, 0.8)
        continue
      }
      const f = new Face(m, l, r),
        kind = a.use,
        h = a.height
      const fence = kind === 'fence' || kind === 'guard_rail'
      const color =
        kind === 'hedge' ? 0x637045 : kind === 'retaining_wall' ? 0x77695d : fence ? 0x47474a : 0xaf9584
      const n = Math.ceil(f.len / (fence ? 2.9 : 5.5))
      for (let j = 0; j < n; j++) {
        const w = f.len / n,
          x = (j + 0.5) * w
        const b = f.at(x),
          z = elevation(b.x, b.y)
        if (fence) {
          f.box(x, z - 0.15, 0.08, h + 0.2, 0.04, 0.08, color)
          f.box(x, z + h - 0.12, w, 0.1, 0.08, 0.16, color)
          if (kind === 'fence') {
            f.box(x, z + 0.24, w, 0.06, 0.04, 0.08, color)
            for (let k = -w * 0.5; k < w * 0.5; k += 0.31) f.panel(x + k, z + 0.24, 0.035, h - 0.3, 0, color)
          }
        } else {
          f.box(x, z - 0.46, w + 0.025, h + 0.46, 0.18, 0.36, color, kind === 'hedge' ? m.solid : m.stone)
          f.box(x, z + h - 0.06, w, 0.085, 0.216, 0.432, 0x9e9387)
        }
      }
    }
  }
  for (const o of world.objects(p, radius)) {
    if (o.kind !== 'entrance' && o.kind !== 'gate') continue
    let best = 2.2,
      side: Face | undefined
    for (const a of world.areas(o, 2.3)) {
      if (a.kind !== (o.kind === 'gate' ? 'barrier' : 'building')) continue
      const ring = a.rings[0]
      for (let j = 0; j < ring.length; j++) {
        const a = ring[j],
          b = ring[(j + 1) % ring.length]
        if (distance(a, b) < 0.5) continue
        const h = project(o, a, b)
        if (h.distance < best) {
          best = h.distance
          side = new Face(m, a, b)
        }
      }
    }
    if (!side) continue
    const t = Math.atan2(side.dx, side.dy)
    const gate = o.kind === 'gate',
      width = gate ? 3.4 : 1.48
    const face = new Face(m, offset(o, t, -width / 2), offset(o, t, width / 2)),
      y = elevation(o.x, o.y) + 0.06
    face.box(width / 2, y, width + 0.3, 2.68, 0.2, 0.4, 0x685f57)
    face.box(width / 2, y, width, 2.55, 0.23, 0.46, gate ? 0x565d5f : 0x302925)
    face.box(width / 2, y + 2.65, width + 0.42, 0.15, 0.84, 1.68, 0x97887b)
    if (!gate) {
      face.box(width / 2, y + 0.84, width * 0.78, 1.34, 0.25, 0.5, 0x495962)
      face.box(width / 2, y, 0.04, 2.55, 0.28, 0.56, 0xb7a893)
      face.box(width / 2, y - 0.14, width + 0.42, 0.19, 0.78, 1.56, 0x949189)
    }
  }
  // Historical canopy and suspended lines along the Mashtots sightline.
  for (const r of world.roads(p, radius)) {
    if (r.english !== 'Mesrop Mashtots Avenue' || r.points[0].y < 530) continue
    for (let i = 1; i < r.points.length; i++) {
      const a = r.points[i - 1],
        b = r.points[i]
      if (a.y > b.y) continue
      const u = Math.atan2(b.x - a.x, b.y - a.y)
      for (let d = 13; d < distance(a, b); d += 45) {
        const center = offset(offset(a, u, d), u - Math.PI / 2, 5.6)
        if (onPilot(center)) continue
        line(
          m,
          offset(center, u - Math.PI / 2, 17),
          offset(center, u + Math.PI / 2, 17),
          7.38,
          0.033,
          0x312c28,
          0.54,
        )
      }
    }
  }
  // The 2015 and 2018 frames show a suspended network. Anchor spacings
  // and sag are estimated. Leave the carriageways clear of vertical supports.
  if (onPilot(p, radius)) {
    const spans = [7, 47, 85, 117, 134.5, 153, 193, 233, 273]
    for (const [i, s] of spans.entries()) {
      if (distance(p, atStation(s, -5)) > radius + 45) continue
      const left = atStation(s, -19.95),
        right = atStation(s, 7.3)
      line(m, left, right, 7.39, 0.031, 0x393839, 0.48)
      for (const q of [left, right]) {
        const f = new Face(m, q, atStation(s, -5))
        const z = elevation(q.x, q.y)
        f.column(0, z - 0.1, 0.133, 7.87, 0, 0x676763, 0.073, 0, 7)
        f.column(0, z, 0.179, 0.91, 0, 0x514f4e, 0.147, 0, 7)
        f.column(0, z + 7.31, 0.125, 0.18, 0, 0x343536)
      }
      if (!i) continue
      for (const t of [-11.65, -10.9, -0.12, 0.63]) {
        const a = atStation(spans[i - 1], t),
          b = atStation(s, t)
        line(m, a, b, 6.68, 0.025, 0x25262a, 0.23)
        new Face(m, b, a).column(0, elevation(b.x, b.y) + 6.65, 0.037, 0.41, 0, 0x292929, 0.036, 0, 4)
      }
    }
  }
  // Gorgagortsneri Street. Pipe type and relationship to the entrance
  // from the May 2024 reference. Dimensions and anchors are inferred.
  const p0 = { x: -1690.18, y: -3712.71 }
  if (distance(p, p0) < radius + 31) {
    const pt = (ahead: number, right: number) => offset(offset(p0, 0.855, ahead), 0.855 + Math.PI / 2, right)
    const path = [pt(8, -10), pt(8, 3.45), pt(14, 7.2), pt(22, 7.2), pt(24, 11)]
    for (let i = 1; i < path.length; i++) line(m, path[i - 1], path[i], 4.95, 0.125, 0xad8336)
    for (const r of path) new Face(m, r, p0).column(0, elevation(r.x, r.y) - 0.14, 0.069, 5.23, 0, 0xbb8e40)
    const poles = [pt(16, -3), pt(32, 10), pt(44, 15)]
    for (const r of poles)
      new Face(m, r, p0).column(0, elevation(r.x, r.y) - 0.25, 0.14, 7.63, 0, 0x70665c, 0.083)
    for (const h of [6.5, 6.92, 7.3]) {
      line(m, pt(3, 10), poles[0], h, 0.031, 0x373436, 0.4)
      line(m, poles[0], poles[1], h, 0.031, 0x373436, 0.3)
      line(m, poles[1], poles[2], h, 0.031, 0x373436, 0.5)
    }
  }
  // Artashisyan apartment frontage, estimated attachments above the road.
  const origin = { x: -2802, y: -2507.5 }
  if (distance(p, origin) < radius + 90) {
    const pt = (ahead: number, right: number) =>
      offset(offset(origin, 0.785, ahead), 0.785 + Math.PI / 2, right)
    for (const d of [14, 47, 81, 115]) {
      const pole = pt(d, -10)
      new Face(m, pole, origin).column(0, elevation(pole.x, pole.y) - 0.18, 0.127, 9.35, 0, 0x756859, 0.08)
      line(m, pole, pt(d + 9, 12), 8.21, 0.038, 0x393633, 0.69)
      line(m, pole, pt(d - 4, 12), 7.94, 0.039, 0x393633, 0.41)
      if (d < 115) line(m, pole, pt(d + 34, -10), 8.76, 0.04, 0x393633, 0.86)
    }
  }
}
