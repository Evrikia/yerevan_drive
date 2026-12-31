import { atStation, onPilot, pilotHeading, pilotLength, station } from './Mashtots'
import Clipper from 'clipper-lib'
import { ShapeUtils, Vector2 } from 'three'
import { distance, offset, type Point } from '../map/Coordinates'
import { project, type Area, type Road, type StreetObject } from '../map/WorldIndex'

const unit = 100
const toInt = (p: Point) => ({ X: Math.round(p.x * unit), Y: Math.round(p.y * unit) })
const fromInt = ({ X, Y }: Clipper.IntPoint) => new Vector2(X / unit, Y / unit)
function outline(lines: Clipper.Paths, width: number, closed: boolean) {
  const c = new Clipper.ClipperOffset(2, 6)
  c.AddPaths(
    lines,
    Clipper.JoinType.jtRound,
    closed ? Clipper.EndType.etClosedPolygon : Clipper.EndType.etOpenRound,
  )
  const result: Clipper.Paths = []
  c.Execute(result, width * unit)
  return result
}
function combine(subject: Clipper.Paths, clip: Clipper.Paths = [], difference = false) {
  const c = new Clipper.Clipper(),
    result = new Clipper.PolyTree()
  c.AddPaths(subject, Clipper.PolyType.ptSubject, true)
  c.AddPaths(clip, Clipper.PolyType.ptClip, true)
  c.Execute(
    difference ? Clipper.ClipType.ctDifference : Clipper.ClipType.ctUnion,
    result,
    Clipper.PolyFillType.pftNonZero,
    Clipper.PolyFillType.pftNonZero,
  )
  return result
}
function paths(t: Clipper.PolyTree) {
  return Clipper.Clipper.PolyTreeToPaths(t)
}

export type SurfaceName =
  | 'asphalt'
  | 'paving'
  | 'sidewalk'
  | 'curb'
  | 'park'
  | 'water'
  | 'paint'
  | 'gravel'
  | 'drain'
  | 'arrow'
  | 'throughRight'
  | 'walkway'
  | 'cover'
export type Detail = {
  point: Point
  a: number
  kind: 'light' | 'bus_stop' | 'traffic_signals' | 'bridge' | 'sign' | 'suspended' | 'avenueLamp'
}
export type RoadInput = { p: Point; roads: Road[]; areas: Area[]; objects: StreetObject[]; radius: number }
export type RoadBatch = { layers: Partial<Record<SurfaceName, Float32Array>>; details: Detail[] }
const midpoint = (p: Point, q: Point) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 })
const sq = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2
// Compute in the worker at centimetre precision. A union allows slip roads and
// adjoining streets to share the same curb, with no internal end caps.
export function buildRoads({ p, roads, areas, objects, radius }: RoadInput): RoadBatch {
  const buffers: Partial<Record<SurfaceName, number[]>> = {},
    details: Detail[] = []
  const data = (key: SurfaceName) => buffers[key] ?? (buffers[key] = [])
  function tri(out: number[], a: Point, b: Point, c: Point, h: number) {
    const x = sq(a, b),
      y = sq(b, c),
      z = sq(c, a),
      m = Math.max(x, y, z)
    // Long skinny triangles on the DEM must also be split.
    if (m > (sq(a, p) > 90 * 90 ? 225 : 64)) {
      if (m === x) {
        const t = midpoint(a, b)
        tri(out, a, t, c, h)
        tri(out, t, b, c, h)
      } else if (m === y) {
        const t = midpoint(b, c)
        tri(out, a, b, t, h)
        tri(out, a, t, c, h)
      } else {
        const t = midpoint(c, a)
        tri(out, a, b, t, h)
        tri(out, t, b, c, h)
      }
      return
    }
    out.push(a.x, a.y, h, b.x, b.y, h, c.x, c.y, h)
  }
  const r = radius + 8
  const boundary = [
    [
      [1, 1],
      [-1, 1],
      [-1, -1],
      [1, -1],
    ].map(([dx, dy]) => toInt({ x: p.x + r * dx, y: p.y + r * dy })),
  ]
  function cut(polys: Clipper.Paths) {
    const c = new Clipper.Clipper(),
      result = new Clipper.PolyTree()
    c.AddPaths(polys, Clipper.PolyType.ptSubject, true)
    c.AddPaths(boundary, Clipper.PolyType.ptClip, true)
    c.Execute(
      Clipper.ClipType.ctIntersection,
      result,
      Clipper.PolyFillType.pftNonZero,
      Clipper.PolyFillType.pftNonZero,
    )
    return result
  }
  function fill(tree: Clipper.PolyTree, key: SurfaceName, h: number) {
    const out = data(key)
    for (const poly of Clipper.JS.PolyTreeToExPolygons(tree)) {
      const outer = poly.outer.map(fromInt),
        holes = poly.holes.map((h) => h.map(fromInt))
      const faces = ShapeUtils.triangulateShape(outer, holes),
        points = outer.concat(...holes)
      for (const [i, j, k] of faces) tri(out, points[i], points[j], points[k], h)
    }
  }
  const byWidth = new Map<number, Clipper.Paths>(),
    unpaved: Clipper.Paths = []
  const pavement: Clipper.Paths = []
  for (const road of roads) {
    if (road.bridge || road.tunnel) continue
    const points = road.points.map(toInt)
    if (/gravel|unpaved|dirt|ground|sand|earth|mud/.test(road.surface || '') || road.kind === 'track') {
      unpaved.push(...outline([points], road.width * 0.5, false))
      continue
    }
    if (!byWidth.has(road.width)) byWidth.set(road.width, [])
    byWidth.get(road.width)!.push(points)
  }
  for (const [w, lines] of byWidth) pavement.push(...outline(lines, w / 2, false))
  // Cover sub-metre seams between the two separately mapped one-way
  // carriageways. The historical photo shows paint across continuous asphalt.
  const avenue = roads.some((road) => road.id === '307787275' || road.id === '135473434')
  const divider = (s: number) => atStation(s, -5.68 + 0.47 * Math.max(0, 1 - Math.abs(s - 134) / 150))
  if (avenue) pavement.push(...outline([[0, 134, pilotLength].map((s) => toInt(divider(s)))], 0.63, false))
  const drive = cut(pavement)
  const edges = paths(drive)
  fill(drive, 'asphalt', 0)
  if (unpaved.length) fill(cut(unpaved), 'gravel', -0.024)
  const outside = outline(edges, 2.1, true)
  fill(combine(outside, edges, true), 'sidewalk', 0.103)
  // Form the exposed curb faces.
  for (const ring of edges) {
    const pts = ring.map(fromInt)
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i],
        b = pts[(i + 1) % pts.length],
        n = Math.ceil(distance(a, b) / 4)
      for (let j = 0; j < n; j++) {
        const q = a.clone().lerp(b, j / n),
          s = a.clone().lerp(b, (j + 1) / n)
        data('curb').push(
          q.x,
          q.y,
          -0.06,
          s.x,
          s.y,
          -0.06,
          s.x,
          s.y,
          0.109,
          q.x,
          q.y,
          -0.06,
          s.x,
          s.y,
          0.109,
          q.x,
          q.y,
          0.109,
        )
      }
    }
  }
  for (const area of areas) {
    if (area.kind === 'walk') {
      const path = outline([area.rings[0].map(toInt)], area.height / 2, false)
      fill(combine(paths(cut(path)), edges, true), 'walkway', 0.034)
      continue
    }
    const key = area.kind === 'forest' ? 'park' : area.kind
    if (key !== 'park' && key !== 'paving' && key !== 'water') continue
    const lines = area.rings.map((ring) => ring.map(toInt))
    fill(cut(lines), key, key === 'park' ? -0.053 : key === 'paving' ? -0.034 : -0.067)
  }
  function rect(kind: SurfaceName, c: Point, a: number, width: number, l: number, h: number) {
    const A = offset(c, a, l / 2),
      B = offset(c, a, -l / 2)
    const left = a - Math.PI / 2
    const v0 = offset(A, left, width / 2),
      v1 = offset(A, left, -width / 2),
      v2 = offset(B, left, width / 2),
      v3 = offset(B, left, -width / 2)
    data(kind).push(v0.x, v0.y, h, v2.x, v2.y, h, v1.x, v1.y, h, v1.x, v1.y, h, v2.x, v2.y, h, v3.x, v3.y, h)
  }
  if (avenue) {
    for (const [first, last] of [
      [0, 120.5],
      [152.5, pilotLength],
    ]) {
      for (let s = first; s < last; s += 2) {
        const len = Math.min(2, last - s),
          q = divider(s + len / 2)
        if (distance(q, p) > r) continue
        for (const side of [-1, 1])
          rect(
            'paint',
            offset(q, pilotHeading + Math.PI / 2, side * 0.134),
            pilotHeading,
            0.113,
            len + 0.006,
            0.016,
          )
      }
    }
    for (const sign of [1, -1]) {
      const angle = pilotHeading + (sign === 1 ? 0 : Math.PI)
      const lateral = sign === 1 ? 0.44 : -11.02
      const stop = atStation(sign === 1 ? 119.7 : 153.2, lateral)
      if (distance(stop, p) > r) continue
      rect('paint', stop, angle, 10.83, 0.39, 0.017)
      // OSM 307787275 and 379701520, through|through|through;right.
      for (const lane of [-1, 0, 1])
        rect(
          lane === 1 ? 'throughRight' : 'arrow',
          offset(offset(stop, angle, -10.5), angle + Math.PI / 2, lane * 3.8),
          angle,
          lane === 1 ? 1.78 : 1.05,
          3.8,
          0.016,
        )
    }
  }
  const exits: Point[] = []
  const pathsByNode = new Map<string, number>()
  for (const road of roads)
    for (const pt of [road.points[0], road.points.at(-1)!]) {
      const key = pt.x + ' ' + pt.y
      pathsByNode.set(key, (pathsByNode.get(key) || 0) + 1)
    }
  for (const [key, n] of pathsByNode)
    if (n > 2) {
      const [x, y] = key.split(' ').map(Number)
      exits.push({ x, y })
    }
  const nearJunction = (p: Point) => exits.some((e) => sq(p, e) < 45)
  const onStreet = (q: Point) =>
    edges.reduce((n, line) => n + (Clipper.Clipper.PointInPolygon(toInt(q), line) !== 0 ? 1 : 0), 0) % 2
  for (const road of roads) {
    const pts = road.points,
      lanes = road.lanes ?? Math.max(1, Math.round(road.width / 3.4))
    if (road.tunnel || road.bridge) continue
    if ((road.kind === 'residential' && !road.lanes) || road.kind === 'living_street') continue
    if (road.width < 4.9 || road.kind === 'service' || road.kind === 'track') continue
    let total = 0
    for (let i = 1; i < pts.length; i++) {
      const u = pts[i - 1],
        v = pts[i],
        len = distance(u, v),
        a = Math.atan2(v.x - u.x, v.y - u.y),
        rt = a + Math.PI / 2
      if (project(p, u, v).distance > r || len < 0.04) {
        total += len
        continue
      }
      const along = (s: number, d = 0) => offset(offset(u, a, s), rt, d)
      for (let k = 0; k <= lanes; k++) {
        const edge = k === 0 || k === lanes
        const lane = road.width * (k / lanes - 0.5) + (k === 0 ? 0.38 : k === lanes ? -0.38 : 0)
        const solid = edge || (!road.oneway && lanes > 2 && k === lanes / 2)
        const spacing = solid ? 3 : 8
        for (let t = -(total % spacing); t < len; t += spacing) {
          const l = Math.max(0, t),
            end = Math.min(len, t + (solid ? spacing : 3.1))
          if (end - l < 0.02) continue
          const q = along((l + end) / 2, lane)
          if (distance(q, p) > r || nearJunction(q)) continue
          if (road.english === 'Mesrop Mashtots Avenue' && k === 0 && onPilot(q)) continue
          if (edge && onStreet(along((l + end) / 2, lane + Math.sign(lane) * 1.1))) continue
          rect('paint', q, a, edge ? 0.122 : 0.155, end - l + 0.012, 0.012)
        }
      }
      const interval = road.kind === 'trunk' ? 35 : 29 + (Number(road.id) % 14)
      for (let d = 12 - (total % interval); d < len; d += interval) {
        if (d < 0) continue
        const mid = along(d)
        if (distance(mid, p) > r || nearJunction(mid) || onPilot(mid)) continue
        for (const side of [-1, 1]) {
          const q = along(d, side * (road.width / 2 + 0.8))
          if (
            distance(q, { x: -24, y: -6.876 }) < 11 ||
            onStreet(q) ||
            objects.some((o) => o.kind === 'street_lamp' && sq(o, q) < 425) ||
            (side < 0 && road.oneway && Math.hypot(q.x, q.y) > 145) ||
            details.some((o) => o.kind === 'light' && sq(o.point, q) < 70)
          )
            continue
          details.push({ kind: 'light', point: q, a: a + (side > 0 ? 0 : Math.PI) })
          if (side === 1 && (Number(road.id) + i) % 3 === 0)
            rect('cover', along(d + 1, road.width * 0.23), a, 0.68, 0.68, 0.014)
          if (side === 1) rect('drain', along(d, road.width / 2 - 0.22), a, 0.29, 0.58, 0.014)
        }
      }
      if (
        len > 41 &&
        !onPilot(along(len - 16)) &&
        road.oneway &&
        lanes > 1 &&
        distance(along(len - 16), p) < r
      )
        for (let j = 0; j < lanes; j++)
          rect('arrow', along(len - 16, road.width * ((j + 0.5) / lanes - 0.5)), a, 1.05, 3.8, 0.013)
      total += len
    }
  }
  for (const obj of objects) {
    if (obj.kind === 'tree' || obj.kind === 'entrance' || obj.kind === 'gate') continue
    if (obj.kind === 'manhole') {
      rect('cover', obj, 0, 0.7, 0.7, 0.015)
      continue
    }
    let best = Infinity,
      width = 0,
      a = 0,
      pos: Point = obj
    for (const road of roads)
      for (let i = 1; i < road.points.length; i++) {
        const hit = project(obj, road.points[i - 1], road.points[i])
        if (hit.distance < best) {
          best = hit.distance
          pos = hit
          a = hit.heading
          width = road.width
        }
      }
    // Ground details never project through a deck or across its tunnel.
    if (
      roads.some(
        (r) =>
          (r.bridge || r.tunnel) &&
          r.points.some((b, i) => i && project(obj, r.points[i - 1], b).distance < r.width / 2 + 0.28),
      )
    )
      continue
    if (onPilot(obj, 2)) {
      const { r: side } = station(obj)
      const heading = pilotHeading + (side < -5 ? Math.PI : 0)
      if (obj.kind === 'traffic_signals') {
        details.push({ point: obj, kind: 'suspended', a: heading })
        continue
      }
      if (obj.kind === 'street_lamp') {
        details.push({ point: obj, kind: 'avenueLamp', a: heading })
        continue
      }
      if (obj.kind === 'bus_stop') {
        details.push({ point: obj, kind: obj.kind, a: heading + Math.PI / 2 })
        continue
      }
    }
    if (obj.kind === 'street_lamp') {
      if (!onStreet(obj)) details.push({ point: obj, kind: 'light', a })
      continue
    }
    if (obj.kind === 'stop' || obj.kind === 'traffic_signals') {
      rect('paint', offset(pos, a, -3.4), a, width * 0.45, 0.38, 0.014)
      if (obj.kind === 'stop') continue
    }
    if (best > 12 || width < 3) continue
    const right = a + Math.PI / 2
    let q = offset(pos, right, width / 2 + 0.68)
    if (onStreet(q)) q = offset(pos, right, -width / 2 - 0.68)
    if (obj.kind === 'crossing') {
      for (let x = 0.55 - width / 2; x < width / 2 - 0.2; x += 0.88)
        rect('paint', offset(pos, right, x), a, 0.43, 3.3, 0.015)
      if (!onStreet(q)) details.push({ point: q, kind: 'sign', a })
    } else if (!onStreet(q)) details.push({ point: q, kind: obj.kind, a })
  }
  const layers: RoadBatch['layers'] = {}
  for (const name of Object.keys(buffers) as SurfaceName[])
    if (buffers[name]!.length) layers[name] = new Float32Array(buffers[name]!)
  return { layers, details }
}
