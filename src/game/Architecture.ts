import { masked, type Wall } from './StreetOcclusion'
import * as THREE from 'three'
import { fronts, onPilot, station, atStation } from './Mashtots'
import { avenueFacade } from './AvenueFacade'
import { streetEdges } from './StreetEdges'
import type { Area, WorldIndex } from '../map/WorldIndex'
import { contains, project } from '../map/WorldIndex'
import { distance, offset, type Point } from '../map/Coordinates'
import { elevation } from './Terrain'
import { Face, Massing, random, tone } from './FacadeGeometry'
import { FacadeMaterials } from './FacadeMaterials'
import { decorate, landscapes, monuments } from './Monuments'

const palette = [
  0xe9b49a, 0xf2c3a6, 0xe7b89d, 0xffdac2, 0xf6c4b7, 0xffdbb0, 0xdea389, 0xe3bb9f, 0xf8ead6, 0xeed7c0,
]
const concrete = [0xc7beb5, 0xe6dcd2, 0xc7b6ad, 0xddccb9, 0xd9c5b2, 0xbbab96, 0xf5e5d6, 0xddd5c8]
const bayColors = [0xecddca, 0xcacdcc, 0xffede0, 0xded8ce]
function hash(id: string) {
  let h = 23
  for (let i = 0; i < id.length; i++) h = (Math.imul(h, 31) + id.charCodeAt(i)) | 0
  return h >>> 0
}
function middle(a: Area) {
  const ring = a.rings[0]
  let x = 0,
    y = 0
  for (const p of ring) {
    x += p.x
    y += p.y
  }
  return { x: x / ring.length, y: y / ring.length }
}

function balcony(f: Face, x: number, y: number, w: number, c: number) {
  f.box(x, y - 0.12, w, 0.22, 1.19, 1.3, c)
  if (Math.cos(x * 5) > 0) {
    for (let i = -w / 2; i < w / 2; i += 0.22) f.panel(x + i, y + 0.1, 0.029, 0.85, 1.12, 0x373332)
  } else f.box(x, y + 0.12, w, 0.68, 1.12, 0.12, tone(c, 0.72))
  f.box(x, y + 0.92, w, 0.085, 1.18, 0.18, 0x403939)
  for (const s of [-1, 1]) {
    f.box(x + s * (w * 0.5 - 0.06), y + 0.09, 0.13, 0.85, 1.1, 1.14, tone(c, 0.85))
  }
}

function facade(
  f: Face,
  h: number,
  min: number,
  seed: number,
  c: number,
  detail: number,
  retail: boolean,
  airport: boolean,
  modern: boolean,
  levels?: number,
  apartments = false,
) {
  if (f.len < 1.82 || h - min < 1.6) return
  const R = random(seed),
    floors = levels || Math.max(1, Math.round((h - min) / (modern ? 3.65 : 3.25)))
  const step = (h - min) / floors
  const count = Math.max(1, Math.round(f.len / (modern ? 4.42 : 3.35)))
  const bay = f.len / count
  const style = airport ? 6 : Math.floor(R() * 8)
  const trim = tone(c, 0.81)
  if (detail > 0 && f.len > 3) {
    f.box(f.len * 0.5, h - 0.38, f.len + 0.16, 0.38, 0.4, 0.64, trim)
    if (!min) f.panel(f.len * 0.5, -1, f.len, 1.54, 0.021, tone(c, 0.32))
    if (detail === 2 && f.len > 5) {
      f.column(0.21, -0.2, 0.064, h + 0.28, 0.19, 0x695d53, 0.064, 0, 6)
      if (retail)
        f.box(
          f.len * 0.5,
          step - 0.34,
          f.len,
          0.23,
          1.08,
          1.11,
          [0x522f26, 0x353432, 0x604238, 0x214143][seed % 4],
        )
    }
    if (retail) f.box(f.len * 0.5, step - 0.14, f.len, 0.17, 0.59, 0.82, trim)
  }
  for (let j = 0; j < count; j++) {
    const x = (j + 0.5) * bay,
      balconies = !airport && floors > 2 && (apartments ? j % 3 !== 1 : R() < (modern ? 0.59 : 0.29))
    for (let i = 0; i < floors; i++) {
      const shop = i === 0 && retail
      const y = min + i * step
      const width = bay * (airport ? 0.974 : shop ? 0.89 : modern ? 0.64 : 0.54)
      const zinc = shop ? 8 + Math.floor(R() * 4) : style
      const z = airport ? 0.12 : 0.086
      const s = y + (shop ? 0.06 : airport ? 0.02 : 0.21) * step
      const t = (shop ? 0.91 : airport ? 0.97 : modern ? 0.68 : 0.61) * step
      const lit = R() < (shop ? 0.81 : 0.25)
      f.panel(
        x,
        s,
        width,
        t,
        z,
        airport && R() < 0.13 ? 0xff8642 : bayColors[Math.floor(R() * 4)],
        lit ? f.m.lit : f.m.glass,
        zinc,
      )
      if (!detail || airport) continue
      if (i > 0 && balconies && (detail === 2 || apartments))
        balcony(
          f,
          x,
          y + 0.17,
          bay * (apartments ? 0.72 : 0.92),
          apartments ? tone(trim, 0.6 + R() * 0.75) : trim,
        )
      else if (detail === 2 || (modern && i < 4)) f.box(x, s - 0.094, width + 0.27, 0.13, 0.22, 0.29, trim)
      if (detail === 2 && i < 4) {
        for (const n of [-1, 1]) f.box(x + n * (width / 2 + 0.06), s, 0.14, t, 0.17, 0.19, trim)
        f.box(x, s + t, width + 0.35, 0.11, 0.24, 0.29, trim)
        if (!shop && R() < 0.063 && bay > 2.72) {
          f.box(x + width * 0.53, s - 0.46, 0.72, 0.42, 0.32, 0.34, 0xb4ad9f)
          f.panel(x + width * 0.53, s - 0.41, 0.56, 0.32, 0.35, 0x635f59)
        }
      }
    }
  }
}

function building(m: Massing, a: Area, lod: number) {
  const spec = monuments[a.id]
  const center = middle(a)
  const seed = hash(a.id),
    old = Math.hypot(center.x, center.y) < 1700
  const modern = distance(center, { x: 134, y: 470 }) < 217 && a.height >= 19
  const airport = a.id === 'w26374409' || a.id === 'w371822640'
  const colors = old ? palette : concrete
  const artashisyan = ['w140100022', 'w140100026', 'w218006370'].includes(a.id)
  const kiosk = a.id === 'w1360325649'
  const observed: Record<string, number> = { w1360325649: 0xaa8fb1 }
  const material: Record<string, number> = {
    brick: 0xbd8167,
    concrete: 0xbdb4a5,
    tuff: 0xc18874,
    stone: 0xb9a187,
    glass: 0x647887,
    plaster: 0xe4d3b9,
    basalt: 0x675e5b,
  }
  const tint =
    fronts[a.id] ??
    observed[a.id] ??
    (artashisyan ? 0xb07964 : material[a.fabric ?? '']) ??
    (spec ? spec[1] : a.color ? Number.parseInt(a.color.slice(1), 16) : colors[seed % colors.length])
  const datum = elevation(center.x, center.y)
  const top = spec ? spec[0] : kiosk ? 3.25 : a.height
  m.ground(datum)
  const wallColor = tone(tint, 1.3)
  const retail =
    !a.minHeight &&
    !spec &&
    a.height > 5 &&
    (modern || artashisyan || a.use === 'retail' || (seed % 4 === 1 && old))
  const rings = a.rings.map((ring, k) => {
    const v = ring.map(({ x, y }) => new THREE.Vector2(x, y))
    if (THREE.ShapeUtils.isClockWise(v) === (k === 0)) v.reverse()
    return v
  })
  const triangles = THREE.ShapeUtils.triangulateShape(rings[0], rings.slice(1))
  const flat = rings.flat()
  const roofColor = old && seed % 5 === 3 ? 0x98594a : 0x8d7f72
  for (const [i, j, k] of triangles)
    m.solid.tri(
      [flat[i].x, top, -flat[i].y],
      [flat[j].x, top, -flat[j].y],
      [flat[k].x, top, -flat[k].y],
      undefined,
      roofColor,
    )
  for (const ring of rings)
    for (let i = 0; i < ring.length; i++) {
      const A = ring[i],
        B = ring[(i + 1) % ring.length]
      if (A.distanceToSquared(B) < 0.001) continue
      const f = new Face(m, A, B)
      // Foundation skirts extend to the lower end of the sampled ground.
      const floor =
        a.minHeight || Math.min(0, elevation(A.x, A.y) - datum, elevation(B.x, B.y) - datum) - 0.74
      f.panel(f.len * 0.5, floor, f.len, top - floor, 0, wallColor, m.stone, -1, 0.58)
      if (fronts[a.id] && avenueFacade(f, a.id, top, a.floors || 1, tint, lod)) continue
      if (spec && !airport) {
        const square = distance(f.at(f.len / 2), { x: 2, y: 0 })
        if (
          (square < 116 && f.len < 11) ||
          a.id === 'w446861635' ||
          (a.id === 'r17797379' && A.x < -380) ||
          (a.id === 'r20960090' && A.x < 725) ||
          (a.id === 'r2983284' && A.y < 128 && A.x < 130) ||
          (a.id === 'w482593803' && A.x < 156 && A.y > 0)
        )
          continue
      }
      if (kiosk) {
        f.box(f.len / 2, 3.13, f.len + 0.25, 0.16, 0.29, 0.37, 0x585253)
        const mid = f.at(f.len / 2)
        if (f.dy * (-1690.18 - mid.x) - f.dx * (-3712.71 - mid.y) > 0) {
          const panel = Math.min(3.64, f.len * 0.85)
          f.box(f.len / 2, 0.06, panel, 2.46, 0.12, 0.2, 0x363538)
          for (let j = -1; j <= 1; j++) {
            const x = f.len / 2 + (panel * j) / 3
            f.panel(x, 0.19, panel / 3 - 0.08, 2.08, 0.14, 0xd0cac6, m.glass, 9)
            f.box(x - panel / 6, 0.11, 0.048, 2.35, 0.161, 0.08, 0x887a6a)
          }
          f.box(f.len / 2, 2.48, Math.min(3.4, f.len * 0.9), 0.2, 1.01, 1.2, 0x908f87)
        }
        continue
      }
      facade(
        f,
        top,
        a.minHeight,
        seed + i * 137,
        tint,
        artashisyan ? Math.max(1, lod) : lod,
        retail,
        airport,
        modern,
        a.floors,
        artashisyan,
      )
    }
  if (
    !spec &&
    lod > 0 &&
    rings.length === 1 &&
    rings[0].length === 4 &&
    ['gabled', 'hipped', 'pyramidal'].includes(a.roof ?? '')
  ) {
    for (let i = 0; i < 4; i++) {
      const u = rings[0][i],
        v = rings[0][(i + 1) % 4]
      m.solid.tri([u.x, top, -u.y], [v.x, top, -v.y], [center.x, top + 1.85, -center.y], undefined, roofColor)
    }
  }
  if (spec) decorate(m, a.id)
}

function clearGroup(g: THREE.Group) {
  for (const m of g.children) {
    if (m instanceof THREE.Mesh) m.geometry.dispose()
    if (m instanceof THREE.InstancedMesh) m.dispose()
  }
  g.clear()
}

// The common tree mesh carries its own branch topology. Instances vary in
// width, height, leaf colour and orientation without per-tree draw calls.
function grove(world: WorldIndex, g: THREE.Group, p: Point, q: number, materials: FacadeMaterials) {
  const r = [146, 218, 258, 305][q]
  const candidates: Point[] = world.objects(p, r).filter((t) => t.kind === 'tree')
  // Fill sparse areas of mapped woods where individual OSM trees are absent.
  for (let x = Math.floor((p.x - r) / 14); x <= (p.x + r) / 14; x++)
    for (let y = Math.floor((p.y - r) / 14); y <= (p.y + r) / 14; y++) {
      const R = random(x * 8737 + y * 11213),
        a = { x: x * 14 + R() * 11, y: y * 14 + R() * 11 }
      if (distance(p, a) > r || distance(a, { x: -1527, y: 312 }) < 134) continue
      if (
        world
          .areas(a, 0)
          .some((b) => (b.kind === 'forest' || (b.kind === 'park' && R() > 0.34)) && contains(a, b.rings))
      )
        candidates.push(a)
    }
  const accepted: Point[] = []
  for (let a of candidates) {
    // Several mapped tree rows intersect estimated lane widths. Retain
    // their station and move only those conflicts to the nearest verge.
    if (onPilot(a)) {
      const { s, r } = station(a)
      const edge = r < 0 ? Math.min(-17.85, r) : Math.max(6.88, r)
      a = atStation(s, edge)
      if (accepted.some((t) => distance(t, a) < 2.55)) continue
    }
    if (distance(p, a) > r || (Math.abs(a.x - 253) < 28 && a.y > 1395 && a.y < 1690)) continue
    if (
      world
        .roads(a, 2)
        .some((road) =>
          road.points.some(
            (b, j) => j && project(a, road.points[j - 1], b).distance < road.width * 0.5 + 0.68,
          ),
        )
    )
      continue
    if (world.areas(a, 0).some((v) => (v.kind === 'building' || v.kind === 'water') && contains(a, v.rings)))
      continue
    accepted.push(a)
  }
  // The 2018 view establishes a tree-lined avenue. Keep mapped trunks,
  // fill only long gaps outside the mapped carriageway and building outlines.
  for (const road of world.roads(p, r)) {
    if (road.english !== 'Mesrop Mashtots Avenue' || !road.oneway) continue
    for (let j = 1; j < road.points.length; j++) {
      const a = road.points[j - 1],
        b = road.points[j],
        angle = Math.atan2(b.x - a.x, b.y - a.y)
      if (a.y < 470) continue
      for (let d = 5; d < distance(a, b); d += 10.8) {
        const t = offset(offset(a, angle, d), angle + Math.PI / 2, road.width / 2 + 1.48)
        if (
          onPilot(t) ||
          distance(t, p) > r ||
          accepted.some((k) => distance(t, k) < 5) ||
          world.surface(t) === 'asphalt'
        )
          continue
        if (!world.areas(t, 1).some((v) => v.kind === 'building' && contains(t, v.rings))) accepted.push(t)
      }
    }
  }
  if (!accepted.length) return
  const m = new Massing()
  const f = new Face(m, { x: 0, y: 0 }, { x: 1, y: 0 })
  f.column(0, -0.23, 0.175, 4.35, 0, 0x675442, 0.079, 0.06, 7)
  const count = [9, 13, 17, 21][q]
  for (let j = 0; j < count; j++) {
    const a = j * 2.39996323,
      d = Math.cos(a),
      n = Math.sin(a)
    const branch = new Face(m, { x: 0, y: 0 }, { x: d, y: n })
    const h = 1.69 + (3.6 * j) / count
    if (j < (q === 0 ? 2 : 5)) branch.column(0, 1.78 + j * 0.12, 0.085, 1.64, 0, 0x564938, 0.025, 1.09, 5)
    const w = 2.76 - (1.12 * j) / count
    const make = (x: number, y: number, z: number) => branch.v(x, y, z)
    m.plants.tri(
      make(0.04, h, -w * 0.56),
      make(0.04, h, w * 0.56),
      make(w * 0.92, h + 2.75 + Math.sin(j) * 0.54, w),
      make(w * 0.86, h + 3.34, -w),
      0xffffff,
      3.3,
      3.3,
      -1,
      0.59,
    )
  }
  materials.build(g, m)
  const meshes = g.children.slice() as THREE.Mesh[]
  g.clear()
  for (const mesh of meshes) {
    const instances = new THREE.InstancedMesh(mesh.geometry, mesh.material, accepted.length)
    const mat = new THREE.Matrix4()
    const color = new THREE.Color(),
      size = new THREE.Vector3()
    accepted.forEach((v, i) => {
      const R = random((v.x * 12535 + v.y * 73859) | 0)
      const tall = R() > 0.83,
        k = R() * 0.5 + 0.68
      const avenue = v.y > 500 && v.y < 1520 && Math.abs(v.x - 0.915 * v.y + 760) < 38
      const { s, r } = station(v)
      const small = s > 149 && s < 173 && r < 0 && r > -22
      const w = k * (small ? 1.37 : avenue ? 2.02 : tall ? 0.71 : 1.29),
        h = k * (small ? 1.26 : avenue ? 1.93 : tall ? 1.72 : 1.08)
      mat
        .makeRotationY(R() * Math.PI * 2)
        .scale(size.set(w, h, w))
        .setPosition(v.x, elevation(v.x, v.y), -v.y)
      instances.setMatrixAt(i, mat)
      if (mesh.material === materials.tree)
        instances.setColorAt(
          i,
          color.setHex([0xc4d1a4, 0xebe2a5, 0xe0eab9, 0x97ba95, 0xc9d798][Math.floor(R() * 5)]),
        )
    })
    instances.castShadow = true
    instances.receiveShadow = true
    g.add(instances)
  }
  const pits = new Massing()
  for (const pos of accepted) {
    if (!onPilot(pos)) continue
    const { s, r: side } = station(pos)
    const frame = new Face(pits, pos, atStation(s + 1, side))
    pits.ground(elevation(pos.x, pos.y))
    frame.box(0, 0, 1.2, 0.145, 0.58, 1.16, 0x48372c)
    for (const sign of [-1, 1]) {
      frame.box(0, 0.11, 1.39, 0.073, sign * 0.63 + 0.038, 0.095, 0x968d80)
      frame.box(sign * 0.65, 0.11, 0.094, 0.073, 0.59, 1.18, 0x968d80)
    }
    // Whitewashed trunk bases and low ground planting in the 2015 image.
    const trunkSeed = random((pos.x * 12535 + pos.y * 73859) | 0)
    trunkSeed()
    const radius = (trunkSeed() * 0.5 + 0.68) * (s > 149 && s < 173 && side < 0 ? 1.37 : 2.02) * 0.175
    frame.column(0, 0.138, radius + 0.008, 0.84, 0, 0xc1bdb1, radius * 0.94, 0, 8)
    const R = random(Math.round(s * 72))
    for (let i = 0; i < 12; i++) {
      const u = R() - 0.5,
        v = R() - 0.5
      if (u * u + v * v < 0.14) continue
      frame.panel(u, 0.142, 0.14, 0.1 + R() * 0.14, v, 0x727939, pits.plants)
    }
  }
  materials.build(g, pits)
}

type Chunk = { group: THREE.Group; key: string; bounds: THREE.Box3; distant: boolean }
export class Architecture {
  readonly group = new THREE.Group()
  private materials = new FacadeMaterials()
  private chunks = new Map<string, Chunk>()
  private woods = new THREE.Group()
  private special = new THREE.Group()
  private anchor?: Point
  private walls: Wall[] = []
  private quality = -1
  cull(eye: THREE.Vector3) {
    for (const { group, bounds, distant } of this.chunks.values()) {
      group.visible = !distant || !this.walls.some((w) => masked(eye, bounds, w))
    }
  }
  constructor(private world: WorldIndex) {
    this.group.add(this.woods, this.special)
  }
  update(p: Point, quality: 0 | 1 | 2 | 3, night: number) {
    this.materials.setNight(night)
    if (this.anchor && this.quality === quality && distance(p, this.anchor) < 48) return
    this.anchor = { x: p.x, y: p.y }
    this.quality = quality
    this.materials.setQuality(quality)
    this.walls = []
    const local = onPilot(p, 60)
    const next = new Map<string, Area[]>()
    const r = [236, 298, 340, 390][quality]
    for (const a of this.world.areas(p, r)) {
      if (a.kind !== 'building' || !a.rings[0]?.length) continue
      const center = middle(a)
      const grid = local ? 77 : 132
      const x = Math.round(center.x / grid),
        y = Math.round(center.y / grid)
      const dist = distance(p, { x: x * grid, y: y * grid })
      if (local && fronts[a.id] && !a.minHeight) {
        const ring = a.rings[0]
        const datum = elevation(center.x, center.y)
        for (let i = 0; i < ring.length; i++) {
          const left = ring[i],
            right = ring[(i + 1) % ring.length]
          if (distance(left, right) > 15)
            this.walls.push({ a: left, b: right, bottom: datum, top: datum + a.height - 0.05 })
        }
      }
      if (dist > r + 75 && !monuments[a.id]) continue
      const behindRow = local && !fronts[a.id] && !monuments[a.id] && Math.abs(station(center).r + 5) > 40
      const tier =
        fronts[a.id] && distance(center, p) < 108
          ? 2
          : behindRow
            ? dist < 85
              ? 1
              : 0
            : dist < [83, 115, 135, 160][quality]
              ? 2
              : dist < [152, 198, 226, 253][quality]
                ? 1
                : 0
      const id = x + ',' + y + ',' + tier + ',' + grid
      if (!next.has(id)) next.set(id, [])
      next.get(id)!.push(a)
    }
    for (const [id, chunk] of this.chunks) {
      if (next.has(id)) continue
      clearGroup(chunk.group)
      this.group.remove(chunk.group)
      this.chunks.delete(id)
    }
    for (const [id, areas] of next) {
      const key = quality + ':' + areas.map((a) => a.id).join('/')
      const old = this.chunks.get(id)
      if (old?.key === key) continue
      const group = old?.group ?? new THREE.Group()
      if (old) clearGroup(group)
      else this.group.add(group)
      const m = new Massing()
      for (const area of areas) building(m, area, Number(id.split(',')[2]))
      this.materials.build(group, m)
      const bounds = new THREE.Box3().setFromObject(group)
      // Keep local shadow casters even if a frontage blocks the eye.
      this.chunks.set(id, { group, key, bounds, distant: local && Number(id.split(',')[2]) === 0 })
    }
    clearGroup(this.woods)
    grove(this.world, this.woods, p, quality, this.materials)
    clearGroup(this.special)
    const m = new Massing()
    streetEdges(m, this.world, p, quality)
    landscapes(m, p)
    this.materials.build(this.special, m)
  }
  dispose() {
    this.materials.dispose()
    for (const chunk of this.chunks.values()) clearGroup(chunk.group)
    this.chunks.clear()
    clearGroup(this.woods)
    clearGroup(this.special)
    this.group.clear()
  }
}
