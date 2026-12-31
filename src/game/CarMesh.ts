import * as T from 'three'
import { StreetProbe } from './StreetProbe'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { vehicles, type Vehicle, type VehicleId } from '../data/vehicles'
import type { CarState } from './CarPhysics'
import { elevation } from './Terrain'

type XYZ = [number, number, number]
const sides = [-1, 1]
const tau = Math.PI * 2
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const lerpPoint = (a: XYZ, b: XYZ, t: number): XYZ => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
  mix(a[2], b[2], t),
]
const metal = (color: number, roughness: number, metalness: number) =>
  new T.MeshStandardMaterial({ color, roughness, metalness, side: T.DoubleSide })
const enamel = (color: number) =>
  new T.MeshPhysicalMaterial({
    color,
    roughness: 0.29,
    metalness: 0.38,
    clearcoat: 1,
    clearcoatRoughness: 0.108,
    side: T.DoubleSide,
  })
const illuminated = (color: number) =>
  new T.MeshStandardMaterial({ color, emissive: color, roughness: 0.25, metalness: 0.4, side: T.DoubleSide })

// Merge static pieces once per material, including the small trim and optics.
class Panels {
  private parts = new Map<T.Material, T.BufferGeometry[]>()
  add(mat: T.Material, g: T.BufferGeometry) {
    if (!this.parts.has(mat)) this.parts.set(mat, [])
    const geo = g.index ? g.toNonIndexed() : g
    geo.deleteAttribute('uv')
    this.parts.get(mat)!.push(geo)
  }
  finish(group: T.Group) {
    for (const [material, pieces] of this.parts) {
      const mesh = new T.Mesh(mergeGeometries(pieces), material)
      mesh.castShadow = !material.transparent
      mesh.receiveShadow = !material.transparent
      group.add(mesh)
      for (const geo of pieces) geo.dispose()
    }
    this.parts.clear()
  }
  box(mat: T.Material, [x, y, z]: XYZ, [w, h, l]: XYZ, bevel = 0, angle = 0) {
    const g = bevel ? new RoundedBoxGeometry(w, h, l, 1, bevel) : new T.BoxGeometry(w, h, l)
    this.add(mat, g.rotateX(angle).translate(x, y, z))
  }
  pipe(mat: T.Material, radius: number, line: XYZ[], segments = 12, round = 6) {
    const curve = new T.CatmullRomCurve3(line.map((p) => new T.Vector3(...p)))
    this.add(mat, new T.TubeGeometry(curve, segments, radius, round))
  }
  surface(
    mat: T.Material,
    cols: number,
    rows: number,
    vertex: (i: number, j: number, u: number, v: number) => XYZ,
  ) {
    const positions: number[] = [],
      indices: number[] = []
    for (let j = 0; j <= rows; ++j) {
      for (let i = 0; i <= cols; ++i) {
        const k = j * (cols + 1) + i
        positions.push(...vertex(i, j, i / cols, j / rows))
        if (i && j) indices.push(k - cols - 2, k - cols - 1, k, k - cols - 2, k, k - 1)
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    g.setIndex(indices)
    g.computeVertexNormals()
    this.add(mat, g)
  }
}

function canvasMap(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function plate(v: Vehicle, z: number, y: number, flip = false) {
  const map = canvasMap(512, 112, (c) => {
    c.fillStyle = '#e9eae6'
    c.fillRect(0, 0, 512, 112)
    c.fillStyle = '#10121b'
    c.lineWidth = 5
    c.strokeRect(3, 3, 506, 106)
    c.font = 'bold 90px Arial, sans-serif'
    c.textAlign = 'center'
    c.fillText('77 YD 077', 286, 89, 418)
    c.font = 'bold 26px Arial, sans-serif'
    c.fillText('AM', 37, 88)
    for (const [i, color] of ['#d91d35', '#194994', '#f9a332'].entries()) {
      c.fillStyle = color
      c.fillRect(17, 25 + i * 10, 41, 10)
    }
  })
  const mesh = new T.Mesh(
    new T.PlaneGeometry(0.52, 0.114),
    new T.MeshStandardMaterial({
      color: 0xf1f2f0,
      map,
      roughness: 0.38,
      emissiveMap: map,
      emissive: 0x555555,
    }),
  )
  mesh.position.set(0, y, (v.length / 2 + z) * (flip ? -1 : 1))
  if (flip) mesh.rotation.y = Math.PI
  return mesh
}

function contactShadow(v: Vehicle) {
  const map = canvasMap(96, 192, (c) => {
    c.filter = 'blur(5px)'
    c.fillStyle = '#050307'
    c.fillRect(16, 14, 64, 166)
    c.filter = 'blur(2px)'
    for (const side of sides)
      for (const end of sides) {
        c.fillRect(48 + side * 27 - 8, 96 + end * 49 - 11, 16, 22)
      }
  })
  const g = new T.PlaneGeometry(v.width * 1.48, v.length * 1.18).rotateX(-Math.PI / 2)
  const mesh = new T.Mesh(
    g,
    new T.MeshBasicMaterial({ map, transparent: true, opacity: 0.83, depthWrite: false }),
  )
  mesh.position.y = 0.021
  mesh.renderOrder = 1
  return mesh
}

function headlights(v: Vehicle) {
  const map = canvasMap(192, 384, (c) => {
    c.globalCompositeOperation = 'lighter'
    for (const side of sides) {
      c.save()
      c.translate(96 + 11 * side, 246)
      c.rotate(0.068 * side)
      c.scale(0.3, 1)
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 204)
      g.addColorStop(0, 'rgba(255,246,217,.85)')
      g.addColorStop(0.34, 'rgba(250,235,195,.5)')
      g.addColorStop(0.75, 'rgba(240,210,160,.12)')
      g.addColorStop(1, 'rgba(220,190,140,0)')
      c.fillStyle = g
      c.fillRect(-205, -205, 410, 410)
      c.restore()
    }
  })
  const mesh = new T.Mesh(
    new T.PlaneGeometry(14, 26, 6, 12).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      map,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  mesh.position.set(0, 0.052, -v.length / 2 - 12.7)
  const position = mesh.geometry.attributes.position
  if (position instanceof T.BufferAttribute) position.setUsage(T.DynamicDrawUsage)
  mesh.renderOrder = 2
  return mesh
}

function wheel(v: Vehicle, coupe: boolean) {
  // Spin around the local X axis. The machined rim faces +X.
  const r = v.radius,
    width = (v.width - v.track) * 0.88,
    face = width / 2 - 0.018
  const m = new Panels(),
    group = new T.Group()
  const rubber = metal(0x17171a, 0.87, 0.02),
    alloy = metal(0xb6baca, 0.21, 0.93),
    gunmetal = metal(0x34373c, 0.37, 0.68)
  const rim = coupe ? r * 0.765 : r * 0.705
  const cyl = (rad: number, depth: number, x: number, mat: T.Material) =>
    m.add(mat, new T.CylinderGeometry(rad, rad, depth, 40).rotateZ(-Math.PI / 2).translate(x, 0, 0))
  const torus = (rad: number, thick: number, x: number, mat: T.Material) =>
    m.add(mat, new T.TorusGeometry(rad, thick, 6, 44).rotateY(Math.PI / 2).translate(x, 0, 0))
  const section = [
    [-0.5, rim],
    [-0.5, r * 0.854],
    [-0.475, r * 0.94],
    [-0.4, r * 0.988],
    [-0.34, r],
    [-0.3, r],
    [-0.28, r * 0.98],
    [-0.26, r],
    [-0.07, r],
    [-0.05, r * 0.98],
    [-0.03, r],
    [0.13, r],
    [0.15, r * 0.98],
    [0.17, r],
    [0.3, r],
    [0.318, r * 0.98],
    [0.33, r],
    [0.4, r * 0.988],
    [0.47, r * 0.94],
    [0.5, r * 0.854],
    [0.5, rim],
  ]
  m.surface(rubber, 48, section.length - 1, (_i, j, u) => [
    width * section[j][0],
    Math.cos(u * tau) * section[j][1],
    Math.sin(u * tau) * section[j][1],
  ])
  for (let i = 0; i < 54; i++) {
    const a = (i * tau) / 54
    m.add(
      rubber,
      new T.BoxGeometry(width * 0.23, 0.003, 0.012)
        .rotateY(0.36)
        .translate(width * 0.22, r, 0)
        .rotateX(a),
    )
  }
  cyl(rim * 1.01, width * 0.54, -width * 0.22, gunmetal)
  torus(rim, 0.013, face, alloy)
  torus(rim - 0.022, 0.017, face - 0.026, gunmetal)
  torus(r * 0.91, 0.004, face + 0.015, rubber)
  cyl(rim * 0.81, 0.023, face - 0.059, alloy)
  for (let i = 0; i < 25; i++) {
    m.add(
      gunmetal,
      new T.CircleGeometry(0.007, 5)
        .rotateY(Math.PI / 2)
        .translate(face - 0.046, rim * 0.73, 0)
        .rotateX((i * tau) / 25),
    )
  }
  const spokes = coupe ? 5 : 7
  for (let i = 0; i < spokes; i++) {
    for (const sign of sides) {
      const line: XYZ[] = [
        [face - 0.029, 0.025, 0],
        [face - 0.018, 0.1, sign * 0.01],
        [face - 0.006, rim * 0.74, sign * 0.035],
        [face, rim - 0.005, sign * 0.047],
      ]
      m.add(
        alloy,
        new T.TubeGeometry(new T.CatmullRomCurve3(line.map((a) => new T.Vector3(...a))), 5, 0.013, 5).rotateX(
          (i * tau) / spokes,
        ),
      )
    }
  }
  cyl(0.061, 0.06, face - 0.022, gunmetal)
  cyl(0.031, 0.024, face + 0.002, alloy)
  for (let i = 0; i < 5; i++) {
    m.add(
      alloy,
      new T.CylinderGeometry(0.009, 0.009, 0.014, 6)
        .rotateZ(Math.PI / 2)
        .translate(face + 0.012, 0.046, 0)
        .rotateX((i * tau) / 5),
    )
  }
  m.finish(group)
  return group
}

export class CarMesh {
  readonly group = new T.Group()
  readonly probe = new StreetProbe()
  private readonly shadow: ReturnType<typeof contactShadow>
  private readonly body = new T.Group()
  private readonly nose = new T.Group()
  private readonly hubs: T.Group[] = []
  private readonly tires: T.Group[] = []
  private readonly beam: ReturnType<typeof headlights>
  private readonly spec: Vehicle
  private readonly tail = illuminated(0xff1620)
  private readonly stop = illuminated(0xa00610)
  private readonly lamp = illuminated(0xe6f4ff)
  private readonly back = illuminated(0x696769)
  private readonly panel: T.Group

  constructor(id: VehicleId) {
    const v = (this.spec = vehicles[id]),
      coupe = id === 'Sports Coupe',
      suv = id === 'SUV'
    const p = new Panels(),
      n = new Panels()
    const paint = enamel(v.paint),
      black = metal(0x111319, 0.39, 0.33),
      trim = metal(0x08080c, 0.82, 0.08)
    const chrome = metal(0xcdd1dc, 0.22, 0.91),
      brushed = metal(0x535868, 0.42, 0.77),
      glass = metal(0x101d2b, 0.133, 0.57)
    this.probe.apply(paint)
    this.probe.apply(glass)
    glass.transparent = true
    glass.opacity = 0.61
    glass.forceSinglePass = true
    const lens = metal(0x660409, 0.16, 0.46),
      carbon = metal(0x1e2027, 0.3, 0.58)
    const L = v.length * 0.5,
      W = v.width * 0.5,
      H = v.height,
      R = v.radius,
      D = v.wheelbase * 0.5
    const sill = suv ? 0.25 : 0.145,
      arch = R + 0.048,
      belt = suv ? 1.14 : coupe ? 0.91 : 0.984
    const floor = suv ? 0.32 : 0.225
    this.panel = new T.Group()
    this.body.add(this.nose, this.panel)
    this.beam = headlights(v)
    this.shadow = contactShadow(v)
    this.group.add(this.body, this.beam, this.shadow)
    const baseWheel = wheel(v, coupe)
    for (const end of sides)
      for (const side of sides) {
        const hub = new T.Group(),
          tire = baseWheel.clone()
        hub.position.set(side * v.track * 0.5, R, end * D)
        if (side < 0) tire.rotation.y = Math.PI
        this.hubs.push(hub)
        this.tires.push(tire)
        hub.add(tire)
        this.group.add(hub)
      }

    // Loft the body along the wheelbase. Sculpt the waist and fender flares,
    // leaving individual arched openings, black liners and a rolled sill.
    const span = (z: number) => {
      const t = z / L
      const flare = Math.exp(-(((Math.abs(z) - D) / 0.51) ** 2))
      const edge = Math.max(0, (Math.abs(t) - 0.77) / 0.23)
      return W * (0.967 + 0.033 * flare - 0.098 * edge ** 2.6)
    }
    const shoulder = (z: number) => {
      const t = z / L
      return (
        belt +
        0.042 * t -
        (coupe ? 0.206 : 0.138) * Math.max(0, -t) ** 3 +
        (coupe ? 0.065 : 0.036) * Math.exp(-(((Math.abs(z) - D) / 0.48) ** 2))
      )
    }
    const outer = (z: number) => {
      const dz = Math.abs(Math.abs(z) - D)
      return dz < arch ? R + Math.sqrt(Math.max(0, arch * arch - dz * dz)) : sill
    }
    const edgePoint = (side: number, z: number, i: number): XYZ => {
      const w = span(z),
        y = shoulder(z),
        gap = outer(z)
      const edge: XYZ[] = [
        [0.795 * w, y - 0.016, z],
        [0.916 * w, y + 0.006, z],
        [0.957 * w, y - 0.009, z],
        [0.983 * w, y - 0.046, z],
        [0.988 * w, y - 0.069, z],
        [w, mix(y, gap, 0.31), z],
        [0.997 * w, mix(y, gap, 0.49), z],
        [0.972 * w, mix(y, gap, 0.7), z],
        [0.962 * w, mix(y, gap, 0.92), z],
        [0.943 * w, gap, z],
        [0.695 * w, gap, z],
      ]
      const q = edge[i]
      q[0] *= side
      return q
    }
    const deckPoint = (u: number, z: number): XYZ => {
      const w = span(z),
        y = shoulder(z)
      const arc = Math.sin(Math.abs(u) * Math.PI)
      return [u * 0.795 * w, y - 0.016 + (1 - u * u) * 0.023 - Math.max(0, -z / L) * 0.024 * arc, z]
    }
    const deck = (m: Panels, start: number, end: number) =>
      m.surface(paint, 22, 28, (_i, _j, u, t) => deckPoint(2 * u - 1, mix(start, end, t)))
    const windBase = coupe ? -1.09 : -1.2,
      rearBase = suv ? L - 0.12 : coupe ? 1.63 : 1.49
    deck(n, -L, windBase + 0.07)
    deck(p, rearBase - 0.1, L)
    p.box(trim, [0, floor, 0], [W * 1.6, 0.16, L * 1.87])
    for (const side of sides) {
      n.surface(paint, 10, 42, (i, _j, _u, t) => edgePoint(side, mix(-L, windBase + 0.07, t), i))
      p.surface(paint, 10, 102, (i, _j, _u, t) => edgePoint(side, mix(windBase + 0.07, L, t), i))
      p.box(
        suv ? trim : carbon,
        [side * 0.919 * W, sill + 0.018, 0],
        [0.106, 0.092, 2 * (D - arch) + 0.072],
        0.022,
      )
      for (const end of sides) {
        const line: XYZ[] = []
        for (let i = 0; i <= 22; i++) {
          const a = (Math.PI * i) / 22,
            z = end * D + arch * Math.cos(a)
          line.push([side * span(z) * 0.964, R + arch * Math.sin(a), z])
        }
        p.pipe(suv ? trim : paint, suv ? 0.042 : 0.021, line, 26)
        p.surface(trim, 24, 1, (_i, _j, u, t) => {
          const z = end * D + arch * Math.cos(u * Math.PI)
          return [side * mix(span(z) * 0.964, 0.59, t), R + arch * Math.sin(u * Math.PI), z]
        })
        for (const corner of sides) {
          const z = end * D + corner * arch
          p.box(trim, [side * 0.795 * W, mix(sill, R, 0.5), z], [0.32, R - sill, 0.04])
        }
      }

      const doors = coupe ? [-0.91, 0.64] : [-0.96, 0.12, 1.01]
      for (const z of doors) {
        const seam: XYZ[] = []
        for (let i = 1; i < 10; i++) {
          const pt = edgePoint(side, z - 0.045 * Math.sin(i * 0.4), i)
          pt[0] += side * 0.002
          seam.push(pt)
        }
        p.pipe(trim, 0.005, seam, 15)
      }
      for (const z of coupe ? [0.48] : [-0.04, 0.84]) {
        const loc = edgePoint(side, z, 4)
        loc[0] += side * 0.009
        p.box(coupe ? carbon : chrome, loc, [0.038, 0.035, 0.192], 0.016)
      }
      const hoodSeam: XYZ[] = []
      for (let i = 0; i <= 27; i++) {
        const t = i / 27,
          z = mix(-L + 0.048, windBase - 0.07, t)
        const pt = deckPoint(side * (0.6 + t * 0.22), z)
        pt[1] += 0.002
        hoodSeam.push(pt)
      }
      n.pipe(trim, 0.004, hoodSeam, 24)
      if (coupe) {
        // Tapered side inlet behind the door, with a bright painted lower lip.
        const vent = (u: number, t: number): XYZ => {
          const z = mix(0.762, 0.93, u) - t * (0.448 - 0.46 * u)
          const h = mix(0.672 - 0.018 * u, 0.273 + 0.036 * u, t)
          const q = (shoulder(z) - h) / (shoulder(z) - sill)
          const taper =
            q < 0.49
              ? 1
              : q < 0.7
                ? mix(0.997, 0.972, (q - 0.49) / 0.21)
                : mix(0.972, 0.962, (q - 0.7) / 0.22)
          const w = span(z) * taper + 0.009
          return [side * w, h, z]
        }
        p.surface(black, 8, 10, (_i, _j, u, t) => vent(u, t))
        p.pipe(paint, 0.017, [vent(0, 0), vent(0, 0.5), vent(0, 1), vent(0.1, 1), vent(1, 1)], 14)
        p.pipe(black, 0.009, [vent(0.48, 0), vent(0.48, 0.52), vent(0.48, 1)], 8)
        n.surface(carbon, 1, 10, (_i, _j, u, t) => {
          const pt = deckPoint(side * mix(0.31, 0.46 - 0.06 * t, u), mix(-1.92, -1.58, t))
          pt[1] += 0.006
          return pt
        })
      }
    }

    // Curved greenhouse panels share boundaries with the roof and A/C pillars.
    const windTop = coupe ? -0.315 : -0.435,
      rearTop = suv ? 1.87 : coupe ? 0.535 : 0.81
    const roofWidth = (suv ? 0.798 : coupe ? 0.7 : 0.745) * W
    const roofPoint = (u: number, t: number): XYZ => [
      u * roofWidth * (1 + 0.028 * Math.sin(t * Math.PI)),
      H - 0.035 * u * u - 0.028 * (2 * t - 1) ** 2,
      mix(windTop, rearTop, t) + u * u * mix(0.063, -0.052, t),
    ]
    const pane = (rear: boolean, u: number, t: number): XYZ => {
      const top = roofPoint(u, rear ? 1 : 0)
      const z = rear ? rearBase - 0.077 * u * u : windBase + 0.099 * u * u
      const foot: XYZ = [u * span(z) * 0.849, shoulder(z) + 0.01 - 0.02 * u * u, z]
      const pt = lerpPoint(foot, top, t)
      pt[1] += 0.023 * Math.sin(t * Math.PI)
      return pt
    }
    p.surface(coupe ? carbon : paint, 18, 15, (_i, _j, u, t) => roofPoint(2 * u - 1, t))
    for (const rear of [false, true]) {
      p.surface(glass, 20, 10, (_i, _j, u, t) => pane(rear, 2 * u - 1, t))
      for (const t of [0, 1]) {
        const line = Array.from({ length: 17 }, (_, i) => pane(rear, (i - 8) / 8, t))
        p.pipe(black, 0.018, line, 20)
      }
      if (rear)
        for (let j = 1; j <= 10; j++) {
          const line = Array.from({ length: 11 }, (_, i) => pane(rear, (i - 5) * 0.186, j / 12))
          p.pipe(brushed, 0.0016, line, 10, 4)
        }
    }
    for (const side of sides) {
      const sidePane = (u: number, t: number): XYZ => {
        const a = pane(false, side, t),
          b = pane(true, side, t)
        const z = mix(a[2], b[2], u)
        const base: XYZ = [side * span(z) * 0.91, shoulder(z) + 0.002, z]
        const top = roofPoint(side, u)
        const pt = lerpPoint(base, top, t)
        pt[1] += 0.023 * Math.sin(t * Math.PI)
        pt[0] += side * 0.019 * Math.sin(t * Math.PI)
        return pt
      }
      const pillar = suv ? 0.85 : coupe ? 0.73 : 0.82
      p.surface(glass, 24, 9, (_i, _j, u, t) => sidePane(mix(0.035, pillar, u), t))
      p.surface(paint, 6, 12, (_i, _j, u, t) => lerpPoint(pane(false, side, t), sidePane(0.035, t), u))
      p.surface(paint, 8, 14, (_i, _j, u, t) => {
        const pt = lerpPoint(sidePane(pillar, t), pane(true, side, t), u)
        pt[0] += side * 0.044 * Math.sin(u * Math.PI)
        return pt
      })
      for (const u of [0, pillar, coupe ? 0.624 : 0.507]) {
        const line = Array.from({ length: 13 }, (_, i) => sidePane(u, i / 12))
        p.pipe(u === pillar ? paint : black, u === 0.507 ? 0.045 : 0.021, line)
      }
      for (const t of [0, 1]) {
        const rail = Array.from({ length: 22 }, (_, i) => sidePane(i / 21, t))
        p.pipe(t ? paint : coupe ? black : chrome, t ? 0.033 : 0.017, rail, 24)
      }
      for (const rear of [true, false]) {
        const pillarLine = Array.from({ length: 10 }, (_, i) => pane(rear, side, i / 9))
        p.pipe(paint, rear ? 0.041 : 0.029, pillarLine, 14)
      }
      if (suv) {
        const rack: XYZ[] = [
          [-0.21, H - 0.016, 0],
          [0.08, H + 0.041, 0],
          [1.58, H + 0.041, 0],
          [1.76, H - 0.016, 0],
        ]
        p.pipe(
          brushed,
          0.029,
          rack.map(([z, h]) => [side * 0.64, h, z]),
          16,
        )
      }
      const mx = side * (W + 0.081),
        my = shoulder(-0.74) + 0.112
      p.pipe(
        black,
        0.024,
        [
          [side * W * 0.88, my - 0.046, -0.818],
          [side * W, my - 0.041, -0.774],
          [mx, my, -0.742],
        ],
        6,
      )
      p.box(black, [mx, my, -0.73], [0.218, 0.116, 0.152], 0.052)
      p.box(paint, [mx, my + 0.026, -0.749], [0.219, 0.084, 0.134], 0.031)
      p.box(chrome, [mx, my, -0.65], [0.169, 0.076, 0.012], 0.008, 0.115)
      for (const row of coupe ? [0.343] : [0.346, 1.23]) {
        p.box(black, [side * 0.36, belt - 0.107, row], [0.492, 0.476, 0.186], 0.078, -0.14)
        p.box(black, [side * 0.36, belt + 0.153, row + 0.05], [0.251, 0.209, 0.156], 0.055)
      }
    }
    p.box(trim, [0, belt - 0.314, 0.444], [1.585, 0.483, rearBase + 0.65], 0.083)
    p.box(black, [0, belt - 0.067, -0.833], [1.511, 0.171, 0.536], 0.057)
    p.add(trim, new T.TorusGeometry(0.167, 0.019, 6, 28).rotateX(-0.27).translate(-0.364, belt, -0.53))

    // Both fascias are curved in plan. Project the grille, lamp layers and
    // diffuser onto the same curved surface to retain a clean grazing view.
    for (const end of sides) {
      const rear = end === 1,
        z = end * L,
        w = span(z),
        y = shoulder(z)
      const face = (x: number, h: number, out = 0): XYZ => [x * w, h, end * (L + 0.047 * (1 - x * x) + out)]
      const band = (
        mat: T.Material,
        x0: number,
        x1: number,
        y0: number,
        y1: number,
        out: number,
        tip = 0,
      ) => {
        p.surface(mat, 32, 2, (_i, _j, u, t) => {
          const x = mix(x0, x1, u)
          return face(x, mix(y0, y1, t) + tip * x * x, out)
        })
      }
      p.surface(paint, 42, 8, (_i, _j, u, t) => {
        const x = u * 1.92 - 0.96
        const h = Math.abs(x) < 0.795 ? deckPoint(x / 0.795, z)[1] : y - 0.012
        const pt = face(x, mix(sill, h, t))
        pt[2] = mix(pt[2], z, Math.max(t ** 15, (Math.abs(x) / 0.96) ** 21))
        pt[2] -= end * 0.021 * Math.sin(t * 3 * Math.PI) ** 2 * (1 - x * x)
        return pt
      })
      for (const side of sides) {
        p.surface(paint, 9, 2, (i, _j, _u, t) => {
          const q = edgePoint(side, z, i)
          return lerpPoint(q, face(side * 0.9, q[1]), t)
        })
      }
      const lampY = y - (rear ? 0.206 : 0.16)
      const strip = (mat: T.Material, side: number, line: number[][], radius: number, out: number) =>
        p.pipe(
          mat,
          radius,
          line.map(([x, h]) => face(x * side, lampY + h, out)),
          Math.max(8, line.length * 3),
        )
      const plateY = rear ? lampY - 0.214 : 0.357
      band(black, -0.936, 0.936, sill - 0.017, sill + (rear ? 0.134 : 0.088), 0.006, 0.014)
      if (rear) {
        band(black, -0.936, 0.936, lampY - 0.067, lampY + 0.128, 0.009, 0.021)
        band(carbon, -0.76, 0.76, sill + 0.074, sill + 0.161, 0.012)
        band(black, -0.55, 0.55, sill - 0.032, sill + 0.103, 0.018)
        for (let i = -3; i <= 3; i++)
          p.box(carbon, [i * 0.116, sill + 0.021, L + 0.028], [0.021, 0.116, 0.195], 0.009, -0.24)
        for (const side of sides) {
          p.surface(lens, 18, 4, (_i, _j, u, t) => {
            const x = mix(0.337, 0.927, u),
              h = lampY + 0.078 * (x * x) - 0.02 + 0.065 * (2 * t - 1)
            return face(x * side, h, 0.016 + 0.009 * Math.sin(t * Math.PI))
          })
          strip(
            this.tail,
            side,
            [
              [0.027, 0.049],
              [0.46, 0.052],
              [0.74, 0.074],
              [0.921, 0.104],
            ],
            0.013,
            0.033,
          )
          strip(
            this.tail,
            side,
            [
              [0.397, 0.048],
              [0.41, -0.009],
              [0.765, 0.015],
              [0.903, 0.049],
              [0.918, 0.1],
            ],
            0.015,
            0.034,
          )
          for (let j = 0; j < 3; j++) {
            const x = 0.699 + j * 0.063
            strip(
              this.stop,
              side,
              [
                [x, 0.031 + j * 0.011],
                [x + 0.031, 0.062 + j * 0.009],
              ],
              0.014,
              0.032,
            )
          }
          strip(
            this.back,
            side,
            [
              [0.23, -0.019],
              [0.35, -0.014],
            ],
            0.014,
            0.026,
          )
          p.pipe(
            lens,
            0.019,
            [face(side * 0.672, sill + 0.211, 0.015), face(side * 0.866, sill + 0.23, 0.015)],
            6,
          )
          for (const port of coupe ? [0.587, 0.735] : [0.665]) {
            const center = face(side * port, sill + 0.08, 0.034)
            const tube = (rad: number, mat: T.Material, dz: number) => {
              p.add(
                mat,
                new T.CylinderGeometry(rad, rad, 0.153, 30)
                  .rotateX(Math.PI / 2)
                  .translate(center[0], center[1], center[2] + dz - 0.058),
              )
            }
            tube(0.059, chrome, 0)
            tube(0.049, trim, 0.002)
            p.add(
              brushed,
              new T.TorusGeometry(0.053, 0.006, 6, 28).translate(center[0], center[1], center[2] + 0.022),
            )
          }
          p.pipe(
            trim,
            0.005,
            [
              face(side * 0.778, lampY - 0.014, 0.011),
              face(side * 0.704, lampY - 0.146, 0.011),
              face(side * 0.392, plateY - 0.116, 0.01),
              face(0, plateY - 0.116, 0.01),
            ],
            18,
          )
        }
        p.pipe(
          chrome,
          0.011,
          [
            face(-0.078, lampY + 0.025, 0.029),
            face(0, lampY - 0.026, 0.031),
            face(0.078, lampY + 0.025, 0.029),
          ],
          8,
        )
        p.pipe(chrome, 0.009, [face(-0.045, lampY + 0.026, 0.029), face(0.045, lampY + 0.026, 0.029)], 4)
        if (coupe) {
          // Floating lip over the rear deck, with endplates and a third stop lamp.
          const blade = (x: number, t: number): XYZ => [
            x * W * 0.921,
            y + 0.093 + 0.026 * x * x + 0.048 * t,
            L - 0.154 + 0.17 * t - 0.115 * x * x,
          ]
          p.surface(carbon, 32, 4, (_i, _j, u, t) => blade(u * 2 - 1, t))
          p.pipe(
            black,
            0.015,
            Array.from({ length: 21 }, (_, i) => blade(i / 10 - 1, 1)),
            22,
          )
          p.pipe(
            paint,
            0.019,
            Array.from({ length: 21 }, (_, i) => blade(i / 10 - 1, 0)),
            22,
          )
          for (const side of sides) {
            p.box(black, [side * 0.507, y + 0.033, L - 0.116], [0.041, 0.185, 0.132], 0.017, 0.297)
            p.box(carbon, [side * 0.893, y + 0.136, L - 0.184], [0.024, 0.093, 0.204], 0.011, -0.246)
          }
        }
        p.box(this.stop, [0, y + 0.012, L - 0.035], [0.361, 0.022, 0.038], 0.008)
      } else {
        band(black, -0.944, 0.944, sill + 0.012, Math.max(0.451, lampY - 0.068), 0.014, 0.004)
        for (let j = 0; j < 5; j++)
          band(carbon, -0.908, 0.908, sill + 0.054 + 0.04 * j, sill + 0.066 + 0.04 * j, 0.022)
        for (const side of sides) {
          p.surface(black, 16, 4, (_i, _j, u, t) => {
            const x = mix(0.344, 0.915, u)
            return face(
              x * side,
              lampY - 0.045 + x * x * 0.09 + 0.069 * (2 * t - 1),
              0.015 + 0.009 * Math.sin(t * Math.PI),
            )
          })
          strip(
            this.lamp,
            side,
            [
              [0.369, -0.047],
              [0.388, 0.01],
              [0.69, 0.051],
              [0.881, 0.089],
            ],
            0.016,
            0.032,
          )
          for (let i = 0; i < 2; i++) {
            const loc = face(side * (0.594 + i * 0.134), lampY + i * 0.019 - 0.007, 0.031)
            p.add(this.lamp, new T.SphereGeometry(0.034, 14, 8).scale(1.46, 0.77, 0.485).translate(...loc))
          }
          p.pipe(
            paint,
            0.033,
            [face(side * 0.661, sill + 0.064, 0.03), face(side * 0.587, lampY - 0.052, 0.03)],
            6,
          )
        }
      }
      p.box(black, [0, plateY, end * (L + 0.059)], [0.548, 0.138, 0.049], 0.013)
      this.panel.add(plate(v, 0.085, plateY, !rear))
    }
    p.finish(this.panel)
    n.finish(this.nose)
    this.updatePose(0, 0)
  }

  // Project the footprint onto the same modelled terrain as the roads. Its
  // vertices are local to the pitched and banked chassis, so remove the
  // chassis tangent plane before applying the terrain height.
  private drapeLights(surface: typeof elevation) {
    this.group.updateMatrix()
    const e = this.group.matrix.elements
    const position = this.beam.geometry.attributes.position
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i),
        z = position.getZ(i) + this.beam.position.z
      const east = e[0] * x + e[8] * z + e[12],
        north = -(e[2] * x + e[10] * z + e[14])
      const planeHeight = e[1] * x + e[9] * z + e[13]
      position.setY(i, (surface(east, north) - planeHeight) / e[5])
    }
    position.needsUpdate = true
  }

  private updatePose(pitch: number, roll: number) {
    const h = this.spec.radius
    this.body.rotation.set(pitch, 0, roll)
    this.body.position.set(h * Math.sin(roll), 0, -h * Math.sin(pitch))
  }

  update(
    s: CarState,
    _dt: number,
    headlights: boolean,
    night: number,
    hood: boolean,
    surface = elevation,
    driver = false,
  ) {
    this.nose.visible = this.shadow.visible = !driver
    this.panel.visible = !hood
    this.tail.emissive.setHex(s.braking ? 0xff5240 : 0xff1620)
    this.tail.emissiveIntensity = s.braking ? 2.3 : 0.86 + night * 0.58
    this.stop.emissive.setHex(s.braking ? 0xff4630 : 0xa00610)
    this.stop.emissiveIntensity = s.braking ? 3.4 : 0.095
    this.back.emissiveIntensity = s.gear < 0 ? 6 : 0.055
    this.lamp.emissiveIntensity = headlights ? 2.6 : 0.028
    this.beam.visible = headlights
    this.beam.material.opacity = 0.022 + night * 0.115
    if (headlights) this.drapeLights(surface)
    this.group.updateMatrix()
    this.updatePose(s.pitch, s.roll)
    const v = this.spec
    for (let i = 0; i < 4; i++) {
      const side = i % 2 ? 1 : -1
      const hub = this.hubs[i],
        tire = this.tires[i]
      hub.visible = !hood
      const e = this.group.matrix.elements,
        px = hub.position.x,
        pz = hub.position.z
      const ground = surface(e[0] * px + e[8] * pz + e[12], -(e[2] * px + e[10] * pz + e[14]))
      hub.position.y = v.radius + Math.max(-0.1, Math.min(0.1, ground - e[13] - e[1] * px - e[9] * pz))
      const tan = Math.tan(s.steer)
      hub.rotation.y = i < 2 ? -Math.atan(tan / (1 - (side * v.track * tan) / (2 * v.wheelbase))) : 0
      const dist = i === 0 ? s.fl : i === 1 ? s.fr : i === 2 ? s.rl : s.rr
      tire.rotation.x = -dist / v.radius
    }
  }
  dispose() {
    this.probe.dispose()
    const geometries = new Set<T.BufferGeometry>(),
      materials = new Set<T.Material>()
    this.group.traverse((obj) => {
      if (obj instanceof T.Mesh) {
        geometries.add(obj.geometry)
        materials.add(obj.material)
      }
    })
    for (const geo of geometries) geo.dispose()
    for (const mat of materials) {
      if (mat instanceof T.MeshStandardMaterial || mat instanceof T.MeshBasicMaterial) mat.map?.dispose()
      mat.dispose()
    }
    this.group.removeFromParent()
    this.group.clear()
  }
}
