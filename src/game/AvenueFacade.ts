import { Face, tone, random } from './FacadeGeometry'
import { elevation } from './Terrain'
import { station } from './Mashtots'

// Source observations and unresolved portions are recorded in docs/mashtots.
// Keep the base of the storefront close to the DEM on the longer blocks.
export function avenueFacade(
  f: Face,
  id: string,
  top: number,
  floors: number,
  color: number,
  detail: number,
) {
  const start = station(f.at(0)),
    end = station(f.at(f.len))
  if (f.len < 3 || (end.s - start.s) * Math.sign(-start.r) < f.len * 0.85) return false
  const historic = id === 'w476047383'
  const seed = Number(id.slice(1)),
    rand = random(seed)
  const n = historic ? 12 : Math.max(1, Math.round(f.len / (3.06 + rand() * 0.9)))
  const bay = f.len / n,
    mid = f.len / 2,
    stone = tone(color, 0.78),
    shadow = tone(color, 0.34)
  const level = floors === 1 ? top - 0.1 : 3.68
  const rise = (top - level) / Math.max(1, floors - 1)
  const near = detail === 2
  const ledge = (h: number, z: number, w: number, c: number) => f.box(mid, h, f.len + 0.07, w, z, z + 0.04, c)
  ledge(top - 0.25, 0.46, 0.19, stone)
  ledge(top - 0.08, 0.6, 0.12, tone(color, 1.23))
  if (floors > 1) ledge(level - 0.17, 0.27, 0.15, stone)
  if (near) {
    for (let x = 0.38; x < f.len; x += 0.78) f.box(x, top - 0.42, 0.19, 0.19, 0.37, 0.38, stone)
    for (const x of [0.18, f.len - 0.18]) f.column(x, -0.31, 0.058, top + 0.2, 0.29, 0x635e58, 0.062, 0, 6)
  }
  for (let j = 0; j < n; j++) {
    const x = (j + 0.5) * bay,
      v = f.at(x),
      ground = elevation(v.x, v.y) - f.m.solid.base
    const base = Math.min(ground + 0.24, level - 1.78)
    const isEntry = historic && (j === 2 || j === 8)
    const trimmed = historic && (j < 2 || j === 3 || j === 6 || j === 9)
    const balcony = historic ? j === 1 || j === 3 || j === 9 : (j + seed) % 4 === 0
    const metal = [0x443e3c, 0x43332c, 0x504841, 0x353435, 0x4e4844][(Math.floor(j / 3) + seed) % 5]
    if (trimmed) f.panel(x, -0.25, bay, top + 0.03, 0.025, 0xdcd2c4)
    if (isEntry) {
      f.box(x, -0.36, bay * 0.93, top + 0.58, 0.2, 0.3, color, f.m.stone)
      f.box(x, top - 0.03, bay + 0.26, 0.43, 0.57, 0.63, stone)
      f.box(x, top + 0.38, bay + 0.31, 0.13, 0.64, 0.75, color)
      f.box(x, base - 0.32, 1.94, 2.71, 0.24, 0.1, 0x36261e)
      for (const side of [-1, 1]) {
        f.panel(x + side * 0.44, base + 0.15, 0.76, 1.62, 0.26, 0x645043, f.m.glass, 1)
        f.box(x + side * 0.45, base + 0.06, 0.89, 0.16, 0.29, 0.06, metal)
        f.column(x + side * 1.25, base - 0.16, 0.107, top - base - 0.38, 0.3, stone)
      }
      f.arch(x, base + 2.43, 0.84, 6.27, 0.19, 0.4, stone)
      // The shallow fan-shaped relief and concentric moulding in ArmAg (7).
      if (near) {
        f.arch(x, base + 7.6, 0.67, 0.98, 0.082, 0.453, shadow)
        for (let k = 0; k < 12; k++) {
          const a = (Math.PI * k) / 12,
            b = (Math.PI * (k + 1)) / 12
          const pt = (ang: number, d: number, z: number) =>
            f.v(x + Math.cos(ang) * d, base + 7.91 + Math.sin(ang) * d, z)
          f.m.solid.tri(
            pt(a, 0.055, 0.52),
            pt(a, 0.64, 0.315),
            pt(b, 0.64, 0.315),
            pt(b, 0.055, 0.52),
            tone(color, k % 2 ? 0.61 : 0.88),
          )
        }
        f.box(x, base + 7.78, 1.69, 0.14, 0.42, 0.2, stone)
        f.box(x, base + 8.71, 2.66, 0.089, 0.33, 0.14, stone)
        for (const sign of [-1, 1]) {
          f.column(x + sign * 0.93, base + 2.59, 0.07, 5.17, 0.411, stone)
          f.box(x + sign * 1.18, base + 7.76, 0.32, 0.19, 0.46, 0.31, tone(color, 0.89))
        }
      }
      f.panel(x, base + 3.53, 1.44, 4.09, 0.27, 0xd1d1d2, f.m.glass, 2)
      f.box(x, base + 3.33, 2.15, 0.2, 0.53, 0.4, stone)
      f.box(x, base + 2.55, 1.72, 0.61, 0.28, 0.13, color)
      f.box(x, base + 2.44, 1.96, 0.1, 0.36, 0.17, stone)
      if (j === 2) {
        // Numerals on the dark transom, visible in ArmAg (6).
        f.box(x, base + 1.91, 0.54, 0.43, 0.32, 0.08, 0x252622)
        const stroke = (x1: number, y1: number, x2: number, y2: number) => {
          const k = 0.021 / Math.hypot(x2 - x1, y2 - y1),
            u = k * (y2 - y1),
            v = k * (x1 - x2)
          const pt = (dx: number, dy: number) => f.v(x + dx, base + 2.1 + dy, 0.327)
          f.m.solid.tri(
            pt(x1 + u, y1 + v),
            pt(x2 + u, y2 + v),
            pt(x2 - u, y2 - v),
            pt(x1 - u, y1 - v),
            0xe7e0ca,
          )
        }
        stroke(-0.195, 0.079, -0.154, 0.133)
        stroke(-0.161, 0.129, -0.06, 0.129)
        stroke(-0.06, 0.14, -0.042, 0.054)
        stroke(-0.042, 0.065, -0.18, -0.084)
        stroke(-0.198, -0.083, -0.023, -0.083)
        stroke(0.011, 0.13, 0.196, 0.13)
        stroke(0.182, 0.14, 0.071, -0.092)
      }
      continue
    }
    // Glazing, bronze mullions, recessed plinths and unlettered shop fascias.
    const w = bay * 0.87,
      sill = base - 0.11,
      shopH = level - sill - 0.74
    f.panel(x, base - 1.7, bay, 1.7, 0.044, shadow)
    f.box(x, sill - 0.07, w + 0.22, shopH + 0.15, 0.085, 0.13, metal)
    f.panel(x, sill, w, shopH, 0.1, 0xc9cac4, f.m.lit, 8 + Math.floor(rand() * 4), 0.6)
    f.box(x, level - 0.74, bay - 0.018, 0.48, 0.18, 0.22, metal)
    if (detail) {
      if (historic && j === 3) {
        f.box(x, level - 0.64, bay - 0.05, 0.59, 0.41, 0.46, 0xb7a289)
        f.box(x, 0.14, bay * 0.67, level - 0.93, 0.19, 0.14, 0x6d655f)
        f.panel(x, 0.22, bay * 0.61, level - 1.08, 0.23, 0xc0c6b7, f.m.glass, 10)
      }
      f.box(x, level - 0.32, bay, 0.058, 0.47, 0.48, tone(metal, 1.42))
      f.box(x, sill - 0.14, w + 0.33, 0.17, 0.39, 0.46, 0x88807a)
      for (const side of [-1, 1]) f.box(x + side * w * 0.48, sill, 0.063, shopH, 0.161, 0.09, metal)
      if (near) for (const dx of [-0.16, 0.16]) f.box(x + dx * w, sill, 0.037, shopH, 0.15, 0.057, metal)
    }
    for (let i = 1; i < floors; i++) {
      const y = level + (i - 1) * rise
      const width = bay * (balcony ? 0.71 : 0.46),
        h = rise * (balcony ? 0.8 : 0.65),
        bottom = y + (balcony ? 0.07 : 0.18) * rise
      f.panel(x, bottom - 0.042, width + 0.2, h + 0.15, 0.065, 0x3e322b)
      f.panel(
        x,
        bottom,
        width,
        h,
        0.083,
        trimmed ? 0xeacfb3 : 0xdfd7c9,
        rand() < 0.23 ? f.m.lit : f.m.glass,
        (seed + j) % 4,
      )
      if (!detail) continue
      f.box(x, bottom - 0.1, width + 0.31, 0.103, 0.24, 0.29, stone)
      if (near)
        for (const side of [-1, 1])
          f.box(
            x + side * (width / 2 + 0.09),
            bottom,
            0.11,
            h + 0.11,
            0.155,
            0.17,
            trimmed ? 0xdacaba : color,
          )
      if (balcony) {
        const rail = bay * 0.84
        f.box(x, y - 0.07, rail, 0.16, 1.06, 1.14, trimmed ? 0xcac3b5 : stone)
        f.box(x, y + 0.95, rail, 0.059, 1.04, 0.072, metal)
        for (const sign of [-1, 1])
          f.box(x + sign * (rail * 0.5 - 0.04), y + 0.95, 0.073, 0.061, 1.04, 1.12, metal)
        if (near)
          for (let k = -8; k <= 8; k++) f.panel(x + (rail * k) / 16.3, y + 0.08, 0.033, 0.89, 1.012, metal)
        if (near && i === floors - 1) f.box(x, y + rise - 0.47, rail + 0.18, 0.08, 1.25, 1.26, 0x706660)
      }
    }
  }
  return true
}
