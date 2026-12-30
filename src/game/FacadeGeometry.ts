import * as THREE from 'three'
import type { Point } from '../map/Coordinates'

type V = [number, number, number]
const swatches = new Map<number, THREE.Color>()
export function tone(rgb: number, light = 1) {
  let c = swatches.get(rgb)
  if (!c) {
    c = new THREE.Color(rgb)
    swatches.set(rgb, c)
  }
  return c.clone().multiplyScalar(light).getHex()
}

export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

/** Build local geometry directly into one indexed vertex stream per material. */
export class Batch {
  base = 0
  p: number[] = []
  n: number[] = []
  c: number[] = []
  uv: number[] = []
  idx: number[] = []
  tri(a: V, b: V, c: V, d: V | undefined, col: number, w = 1, h = 1, tile = -1, ao = 1) {
    const i = this.p.length / 3
    const bx = b[0] - a[0],
      by = b[1] - a[1],
      bz = b[2] - a[2],
      cx = c[0] - a[0],
      cy = c[1] - a[1],
      cz = c[2] - a[2]
    const x = by * cz - bz * cy,
      y = bz * cx - bx * cz,
      z = bx * cy - by * cx,
      l = Math.sqrt(x * x + y * y + z * z) || 1
    let color = swatches.get(col)
    if (!color) {
      color = new THREE.Color(col)
      swatches.set(col, color)
    }
    for (let j = 0; j < (d ? 4 : 3); j++) {
      const v = j === 0 ? a : j === 1 ? b : j === 2 ? c : d!
      this.p.push(v[0], v[1] + this.base, v[2])
      this.n.push(x / l, y / l, z / l)
      const f = j < 2 ? ao : 1
      this.c.push(color.r * f, color.g * f, color.b * f)
      const u = j === 1 || j === 2 ? 1 : 0,
        vv = j >= 2 ? 1 : 0
      if (tile < 0) this.uv.push((u * w) / 3.3, (vv * h) / 3.3)
      else
        this.uv.push(((tile % 4) + 0.008 + 0.984 * u) / 4, 1 - (Math.floor(tile / 4) + 0.992 - 0.984 * vv) / 4)
    }
    this.idx.push(i, i + 1, i + 2)
    if (d) this.idx.push(i, i + 2, i + 3)
  }
  mesh(group: THREE.Group, material: THREE.Material, shadow = true) {
    if (!this.idx.length) return
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    g.setIndex(this.idx)
    const m = new THREE.Mesh(g, material)
    m.castShadow = shadow
    m.receiveShadow = true
    group.add(m)
  }
}

export class Massing {
  ground(base: number) {
    this.solid.base = this.stone.base = this.glass.base = this.lit.base = this.plants.base = base
  }
  stone = new Batch()
  solid = new Batch()
  glass = new Batch()
  lit = new Batch()
  plants = new Batch()
}

/** Project a counterclockwise footprint edge onto the local x axis. +z faces outwards. */
export class Face {
  x: number
  y: number
  dx: number
  dy: number
  len: number
  m: Massing
  constructor(m: Massing, a: Point, b: Point) {
    this.x = a.x
    this.y = a.y
    this.len = Math.hypot(b.x - a.x, b.y - a.y) || 1
    this.dx = (b.x - a.x) / this.len
    this.dy = (b.y - a.y) / this.len
    this.m = m
  }
  at(x: number, z = 0) {
    return { x: this.x + x * this.dx + z * this.dy, y: this.y + x * this.dy - z * this.dx }
  }
  v(x: number, h: number, z = 0): V {
    return [this.x + x * this.dx + z * this.dy, h, -this.y - x * this.dy + z * this.dx]
  }
  panel(
    x: number,
    h: number,
    w: number,
    t: number,
    z: number,
    c: number,
    target = this.m.solid,
    tile = -1,
    ao = 1,
  ) {
    const l = x - w / 2,
      r = x + w / 2
    target.tri(this.v(l, h, z), this.v(r, h, z), this.v(r, h + t, z), this.v(l, h + t, z), c, w, t, tile, ao)
  }
  box(x: number, h: number, w: number, t: number, z: number, d: number, c: number, b = this.m.solid) {
    const l = x - w / 2,
      r = x + w / 2,
      y = h + t,
      p = z - d
    const a = this.v(l, h, z),
      ab = this.v(r, h, z),
      ac = this.v(r, y, z),
      ad = this.v(l, y, z)
    const e = this.v(l, h, p),
      f = this.v(r, h, p),
      g = this.v(r, y, p),
      i = this.v(l, y, p)
    b.tri(a, ab, ac, ad, c, w, t)
    b.tri(f, e, i, g, c, w, t)
    b.tri(ab, f, g, ac, c, d, t)
    b.tri(e, a, ad, i, c, d, t)
    b.tri(ad, ac, g, i, c, w, d)
    b.tri(e, f, ab, a, c, w, d)
  }
  // A voussoir ring with a recessed inner reveal, continued down both jambs.
  arch(x: number, h: number, r: number, t: number, w: number, z: number, col: number) {
    const b = this.m.solid
    const top = t + h - r
    for (const s of [-1, 1]) {
      this.box(x + (r + w * 0.5) * s, h, w, t - r, z, z + 0.05, col)
      this.box(x + (r + w * 0.5) * s, top - 0.16, w + 0.16, 0.18, z + 0.08, z + 0.12, tone(col, 1.2))
    }
    for (let i = 0; i < 18; i++) {
      const a = (i * Math.PI) / 18,
        v = ((i + 1) * Math.PI) / 18
      const p = (u: number, d: number, depth: number) =>
        this.v(x + d * Math.cos(u), top + d * Math.sin(u), depth)
      b.tri(
        p(a, r, z),
        p(a, r + w, z),
        p(v, r + w, z),
        p(v, r, z),
        tone(col, [0.86, 1.08, 0.97, 0.94, 1][i % 5]),
      )
      b.tri(p(a, r, 0), p(a, r, z), p(v, r, z), p(v, r, 0), tone(col, 0.53))
      b.tri(p(a, r + w, z), p(a, r + w, 0), p(v, r + w, 0), p(v, r + w, z), col)
    }
  }
  // A tapered column with flat shading around its circumference.
  column(x: number, h: number, r: number, t: number, z: number, col: number, rTop = r, lean = 0, sides = 10) {
    const circle = (i: number, y: number, rad: number, offset: number) =>
      this.v(
        x + offset + Math.cos((i * 2 * Math.PI) / sides) * rad,
        y,
        z + Math.sin((i * 2 * Math.PI) / sides) * rad,
      )
    for (let i = 0; i < sides; i++)
      this.m.solid.tri(
        circle(i + 1, h, r, 0),
        circle(i, h, r, 0),
        circle(i, h + t, rTop, lean),
        circle(i + 1, h + t, rTop, lean),
        col,
        1,
        1,
        -1,
        0.68,
      )
  }
}

/** Arc lengths preserve the bay rhythm around faceted curved buildings. */
export function along(m: Massing, line: Point[], bays: number, fn: (f: Face, i: number) => void) {
  const parts = line.slice(1).map((p, i) => new Face(m, line[i], p))
  const step = parts.reduce((s, p) => s + p.len, 0) / bays
  function at(i: number) {
    let d = i * step
    for (const p of parts) {
      if (d <= p.len) return p.at(d)
      d -= p.len
    }
    return line[line.length - 1]
  }
  for (let i = 0; i < bays; i++) fn(new Face(m, at(i), at(i + 1)), i)
}
