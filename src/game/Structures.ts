import * as T from 'three'
import { distance, offset, type Point } from '../map/Coordinates'
import type { Road } from '../map/WorldIndex'
import { profile } from './RoadProfile'
import { elevation } from './Terrain'

// Build each deck independently so a perpendicular ground road can pass below.
export function structures(
  group: T.Group,
  roads: Road[],
  m: { asphalt: T.Material; curb: T.Material; paint: T.Material },
) {
  const deck: number[] = [],
    edge: number[] = [],
    paint: number[] = []
  const paths = roads.filter((r) => r.bridge || r.tunnel).map((r) => ({ r, ...profile(r) }))
  for (const { r, s, at } of paths) {
    const w = r.width / 2,
      pts = r.points,
      lanes = r.lanes ?? Math.max(1, Math.round(r.width / 3.4))
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1],
        b = pts[i],
        len = distance(a, b)
      if (len < 0.01) continue
      const angle = Math.atan2(b.x - a.x, b.y - a.y)
      const node = (j: number) => {
        const x = pts[Math.max(0, j - 1)],
          y = pts[Math.min(j + 1, pts.length - 1)]
        return Math.atan2(y.x - x.x, y.y - x.y) + Math.PI / 2
      }
      const u = node(i - 1),
        v = node(i)
      for (let j = 0; j < len; j += 2) {
        function point(d: number, across: number, h: number) {
          const t = d / len
          const dir = u + Math.atan2(Math.sin(v - u), Math.cos(v - u)) * t
          const q = offset(offset(a, angle, d), dir, across)
          return [q.x, at(q).height + h, -q.y]
        }
        const end = Math.min(j + 2, len)
        function quad(dst: number[], l: number, k: number, z: number, Z = z) {
          const A = point(j, l, z),
            B = point(j, k, Z),
            C = point(end, k, Z),
            D = point(end, l, z)
          dst.push(...A, ...B, ...C, ...A, ...C, ...D)
        }
        quad(deck, -w, 0, 0)
        quad(deck, 0, w, 0)
        for (const side of [-1, 1]) {
          const x = side * w
          quad(edge, x, x, r.bridge ? -1.1 : 0, r.bridge ? 0.62 : 5)
          quad(edge, x, x + side * 0.26, r.bridge ? 0.62 : 5)
          if (r.bridge) quad(edge, x + side * 0.26, x + side * 0.26, -1.1, 0.62)
          quad(paint, x - side * 0.28, x - side * 0.41, 0.018)
        }
        if (r.tunnel) quad(edge, -w, w, 5)
        else quad(edge, -w, w, -1.1)
        for (let l = 1; l < lanes; l++)
          if ((s[i - 1] + j) % 8 < 3.4) {
            const x = (r.width * l) / lanes - w
            quad(paint, x - 0.07, x + 0.07, 0.018)
          }
      }
    }
  }
  for (const [v, material] of [
    [deck, m.asphalt],
    [edge, m.curb],
    [paint, m.paint],
  ] as const) {
    if (!v.length) continue
    const geo = new T.BufferGeometry(),
      uv: number[] = []
    for (let i = 0; i < v.length; i += 3) uv.push(v[i] / 5.8, -v[i + 2] / 5.8)
    geo.setAttribute('position', new T.Float32BufferAttribute(v, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.computeVertexNormals()
    const mesh = new T.Mesh(geo, material)
    mesh.castShadow = material === m.curb
    mesh.receiveShadow = true
    group.add(mesh)
  }
  const tunnels = paths.filter((t) => t.r.tunnel)
  return (p: Point) => {
    let h = elevation(p.x, p.y)
    for (const t of tunnels) {
      const at = t.at(p)
      if (at.distance <= t.r.width / 2 + 5) h = Math.min(h, at.height - 0.3)
    }
    return h
  }
}
