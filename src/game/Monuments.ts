import { Face, Massing, along, tone } from './FacadeGeometry'
import { elevation } from './Terrain'
import { distance, type Point } from '../map/Coordinates'

export const monuments: Record<string, [number, number]> = {
  w31664493: [24, 0xfcc0a2],
  w482593803: [18.5, 0xfcbca0],
  w31854855: [24, 0xffc1ae],
  w31624091: [23, 0xffefd4],
  w531981199: [22, 0xfac3a8],
  r2983284: [16.2, 0xfff4d0],
  r17797379: [15.6, 0xffdd96],
  r20960090: [21.8, 0xbbb3a8],
  w446861635: [6.5, 0x806f5e],
  w26374409: [21, 0x9fafbd],
  w371822640: [16, 0xbeb7ac],
}

function wall(m: Massing, line: number[][], bays: number, fn: (f: Face, i: number) => void) {
  along(
    m,
    line.map(([x, y]) => ({ x, y })),
    bays,
    fn,
  )
}
function cornice(f: Face, y: number, col: number) {
  const x = f.len * 0.5
  f.box(x, y - 1, f.len + 0.16, 0.36, 1.28, 1.75, tone(col, 0.52))
  f.box(x, y - 0.62, f.len + 0.18, 0.32, 1.7, 2.2, col)
  f.box(x, y - 0.28, f.len + 0.1, 0.46, 1.44, 1.85, tone(col, 0.79))
  for (let i = 0.4; i < f.len; i += 0.74) f.box(i, y - 1.24, 0.33, 0.32, 1.44, 0.67, col)
}
function arcade(f: Face, i: number, h: number, col: number, main: boolean) {
  const x = f.len * 0.5,
    r = x * 0.76,
    top = h - 6
  // Cladding extended to meet each chord of the curved footprint.
  f.box(x, -3, f.len + 0.04, h + 3, 0.37, 1.14, tone(col, 1.6), f.m.stone)
  f.panel(x, 0.08, r * 2, top - 2, 0.426, 0xffffff, i % 3 === 0 ? f.m.glass : f.m.lit, 12)
  f.arch(x, 0.07, r, top - 2, 0.43, 1.08, col)
  f.arch(x, 0.07, r + 0.46, top - 1.54, 0.24, 0.81, tone(col, 1.19))
  f.box(x, -0.6, f.len, 0.7, 1.1, 1.25, 0x5f4b44)
  f.box(x, top, f.len + 0.12, 0.3, 1.12, 1.65, col)
  f.panel(x, top - 0.83, f.len, 0.81, 0.52, 0xffffff, f.m.glass, 15)
  f.panel(x, top + 0.33, f.len, h - top - 1.1, 0.4, 0x603e36)
  const n = main ? 3 : 2
  for (let j = 0; j < n; j++) {
    const a = ((j + 0.5) * f.len) / n
    f.panel(a, top + 0.35, (f.len / n) * 0.69, h - top - 1.56, 0.44, 0xac8e7d, f.m.glass, i % 4)
    f.column((j * f.len) / n, top + 0.26, 0.38, h - top - 1.4, 0.93, col, 0.3)
    f.box((j * f.len) / n, h - 1.56, 0.94, 0.43, 1.41, 1, col)
  }
  cornice(f, h, col)
}

function government(m: Massing) {
  const c = 0xc18c76
  wall(
    m,
    [
      [93.6, -13],
      [96.26, -33],
      [96, -44.68],
      [93, -56.5],
      [90, -64],
      [84, -71.6],
    ],
    7,
    (f, i) => arcade(f, i, 24, c, true),
  )
  const f = new Face(m, { x: 92, y: -4 }, { x: 92, y: -18 })
  // Four-sided lantern, deep entrance and the two visible clock faces.
  f.box(7, -3, 14, 28, 0.15, 14, tone(c, 1.58), m.stone)
  f.box(7, 25, 14.8, 0.68, 0.53, 14.8, c)
  f.box(7, 31.9, 15, 0.84, 0.55, 15, c)
  f.box(7, 32.8, 14.4, 0.56, 0.27, 14.4, tone(c, 0.62))
  f.box(7, 33.39, 15.3, 0.23, 0.69, 15.3, c)
  const edge = [f.at(0, 0), f.at(14, 0), f.at(14, -14), f.at(0, -14)]
  for (let j = 0; j < 4; j++) {
    const a = new Face(m, edge[j], edge[(j + 1) % 4])
    a.box(7, 24.22, 14.12, 0.34, 0.37, 0.58, tone(c, 0.61))
    a.panel(7, 24.58, 14, 0.4, 0.34, 0xffffff, m.glass, 15)
    for (let i = 0; i < 6; i++) {
      const x = 0.51 + i * 2.58
      a.column(x, 25.6, 0.56, 6.4, -0.44, tone(c, 1.25), 0.46)
      for (const y of [25.65, 31.43]) a.box(x, y, 1.35, 0.52, 0.24, 1.38, c)
    }
    if (j === 0 || j === 3) {
      a.panel(7, 17.94, 4.97, 4.97, 0.41, 0xffffff, m.lit, 14)
      for (const x of [3.27, 10.73]) {
        a.panel(x, 11.5, 1.74, 3.22, 0.268, 0xc9a288, m.glass, 13)
        a.arch(x, 11.5, 0.87, 3.22, 0.15, 0.56, c)
      }
      a.panel(7, -1, 6, 9.4, 0.34, 0x726457, m.glass, 12)
      a.arch(7, -1, 3, 9.4, 0.49, 0.69, c)
      a.arch(7, -1, 3.5, 9.9, 0.33, 0.47, tone(c, 0.75))
    }
  }
  f.column(7, 33.6, 0.115, 11.6, -6.5, 0xecdac7, 0.075)
  f.column(12, 33.6, 0.12, 15.1, -8, 0xc3a692, 0.06)
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 8; j++) {
      const p = (u: number, n: number) =>
        f.v(7 - u * 0.59, 44.8 - n * 0.81 - (0.42 * u) / 8 + 0.12 * Math.sin(u), -6.5 + 0.35 * Math.sin(u))
      m.solid.tri(p(j, i), p(j + 1, i), p(j + 1, i + 1), p(j, i + 1), [0xe32332, 0x194cb1, 0xff9811][i])
    }
}

function gallery(m: Massing) {
  const f = new Face(m, { x: 76.29, y: 126.92 }, { x: 129.66, y: 78.06 })
  const c = 0xe3d1a9,
    x = f.len / 2
  for (const s of [-1, 1])
    for (let i = 0; i < 5; i++) {
      const u = x + s * (9 + i * 6)
      f.panel(u, 0.4, 4.6, 10.2, 0.1, 0xc3beb0, m.glass, 13)
      f.arch(u, 0.4, 2.3, 10.2, 0.51, 1, c)
    }
  f.panel(x, -1, 11.2, 14.6, 0.19, 0xb8aea3, m.glass, 13)
  for (let i = 0; i < 3; i++) f.arch(x, -1, 5.6 + i * 0.6, 14.6 + i * 0.6, 0.6, 1.28 + i * 0.54, c)
  f.box(x, 16.2, 25, 10, -8, 17, 0xffeac2, m.stone)
  for (let i = -3; i <= 3; i++) f.panel(x + i * 3.16, 17.25, 2.06, 7, -7.95, 0xf4ebe5, m.glass, 6)
  f.box(x, 26.1, 26, 0.54, -7.4, 18, c)
  for (let i = 0; i < 14; i++)
    f.box(x, 26.64 + i * 0.22, 26 - i * 1.08, 0.23, -7.4 - i * 0.45, 18 - i * 0.9, 0x695950)
  for (const s of [-1, 1]) m.solid.tri(f.v(x, 19.2, 2), f.v(x, 16.1, 2), f.v(x + s * 12, 16.1, 2), undefined, c)
  cornice(f, 16.2, c)
}

function station(m: Massing) {
  wall(
    m,
    [
      [-380.78, -2434],
      [-383, -2522],
    ],
    13,
    (f, i) => arcade(f, i, 15.6, 0xe0b575, false),
  )
  const f = new Face(m, { x: -386, y: -2469 }, { x: -386, y: -2492 })
  f.box(11.5, -4, 23, 24, 0.72, 23, 0xffe7a5, m.stone)
  f.panel(11.5, 0.01, 11.6, 15.4, 0.76, 0xffffff, m.lit, 12)
  f.arch(11.5, 0.01, 5.8, 15.4, 0.62, 1.26, 0xe9c582)
  cornice(f, 20, 0xdcb067)
  f.box(11.5, 20, 17, 4, -2, 16, 0xffdea0, m.stone)
  f.box(11.5, 24, 14, 9, -3.5, 13, 0xffdea0, m.stone)
  for (let i = 0; i < 5; i++) f.panel(6 + i * 2.76, 24.21, 2, 7, -3.44, 0xffeac4, m.lit, 13)
  f.box(11.5, 33, 15, 0.61, -3, 14, 0xd5aa6e)
  f.box(11.5, 33.61, 5, 5.5, -7.5, 5, 0xe9c174)
  f.column(11.5, 39, 0.87, 18.2, -10, 0xf0be60, 0.25)
  f.column(11.5, 57.2, 1.1, 1.77, -10, 0xefc34b, 0.2)
}
function manuscriptMuseum(m: Massing) {
  const f = new Face(m, { x: 687.27, y: 1625.09 }, { x: 723.24, y: 1590.09 })
  const x = f.len / 2,
    c = 0x968d85
  f.box(x, 2, 36, 18, 0.18, 0.32, tone(c, 0.6))
  f.box(x, 2, 34, 17, 0.24, 0.33, c)
  for (const s of [-1, 1])
    for (const t of [9, 13]) {
      f.panel(x + s * t, 2.2, 2, 14, 0.28, 0x494641)
      f.box(x + s * t, 2.2, 1.6, 13.7, 0.8, 0.61, c)
    }
  f.panel(x, 1, 8, 14.2, 0.34, 0xbfbeb8, m.glass, 13)
  for (let i = 0; i < 4; i++)
    f.arch(x, 1, 4 + i * 0.5, 14.2 + i * 0.5, 0.53, 0.65 + i * 0.4, tone(c, i % 2 ? 0.81 : 1.02))
  cornice(f, 21.8, c)
}

function victory(m: Massing) {
  const f = new Face(m, { x: 1015, y: 1964 }, { x: 1037, y: 1943 })
  const x = f.len / 2,
    c = 0x514941,
    b = 0x483f35
  f.box(x, 4, 20, 12, 9.2, 18, 0x8a7561, m.stone)
  f.box(x, 16, 16, 6, 7.5, 15, 0x806b58, m.stone)
  f.box(x, 22, 14, 6, 7, 14, 0x766251, m.stone)
  f.panel(x, 0, 5.6, 10, 9.3, 0x99948d, m.glass, 12)
  for (let i = 0; i < 3; i++) f.arch(x, 0, 2.8 + i * 0.63, 10 + i * 0.63, 0.66, 9.6 + i * 0.16, c)
  // Bronze silhouette over the museum. Flared long coat, sword and scabbard.
  f.column(x, 28, 4.55, 10, 0, b, 2.54, -0.45, 14)
  f.column(x - 0.45, 38, 2.6, 5.5, 0, b, 3.63, 0.27)
  for (const s of [-1, 1]) {
    f.column(x + 3.5 * s, 38.4, 0.95, 5, 1, b, 1.31, 0.19 * s)
    f.column(x + 1.2 * s, 37.9, 0.64, 2.1, 3, b, 0.83, 2.45 * s)
  }
  f.column(x, 43.5, 3.85, 1.1, 0, b, 1.34)
  f.column(x, 44.6, 1.25, 3.5, 0, b, 1.55)
  f.column(x, 48.1, 1.56, 1.05, 0, b, 0.14)
  f.box(x + 1.6, 38.52, 18, 0.59, 4.76, 0.4, 0x8c8165)
  f.box(x - 5.64, 37.8, 0.34, 2.09, 4.9, 0.62, 0x807659)
}

export function decorate(m: Massing, id: string) {
  switch (id) {
    case 'w31664493':
      government(m)
      break
    case 'w482593803':
      wall(
        m,
        [
          [153.3, 38.33],
          [109.68, 4.17],
        ],
        8,
        (f, i) => arcade(f, i, 18.5, 0xc38f78, false),
      )
      break
    case 'w31854855':
      wall(
        m,
        [
          [-81.7, 2.5],
          [-95, 21.9],
          [-100, 36],
          [-100.35, 48.64],
          [-98, 61.4],
          [-101.43, 69.24],
        ],
        8,
        (f, i) => arcade(f, i, 24, 0xc88972, true),
      )
      break
    case 'w31624091':
      wall(
        m,
        [
          [-80, 88.6],
          [-70.36, 96.94],
          [-62.16, 100.92],
          [-45.79, 105.4],
          [-36.37, 106.04],
          [-26.66, 105.4],
          [-14.3, 101.3],
        ],
        8,
        (f, i) => arcade(f, i, 23, 0xe5cfaa, true),
      )
      break
    case 'w531981199':
      wall(
        m,
        [
          [52.97, -93.03],
          [25.64, -96.31],
          [8.52, -91.5],
          [-13.29, -77.08],
        ],
        8,
        (f, i) => arcade(f, i, 22, 0xc98e7f, true),
      )
      break
    case 'r2983284':
      gallery(m)
      break
    case 'r17797379':
      station(m)
      break
    case 'r20960090':
      manuscriptMuseum(m)
      break
    case 'w446861635':
      victory(m)
      break
    case 'w26374409': {
      const a = new Face(m, { x: -9471, y: -2802.7 }, { x: -9662, y: -2759.2 })
      a.box(99, 9.3, 163, 1, 11.2, 13, 0xcbcbc1)
      for (let i = 0; i < 22; i++) a.column(19 + i * 7.5, -4, 0.26, 13.3, 8.1, 0xa6b3b6)
      break
    }
  }
}

// Non-building outlines of the stairs and stadium, sampled in the same local frame.
export function landscapes(m: Massing, p: Point) {
  if (distance(p, { x: 252, y: 1525 }) < 415) {
    const f = new Face(m, { x: 222.34, y: 1402.34 }, { x: 270.23, y: 1400.81 })
    const ground = (d: number) => {
      const a = f.at(24, -d)
      return elevation(a.x, a.y)
    }
    const stone = 0xe6dac3
    m.ground(0)
    for (let n = 0; n < 5; n++) {
      const d0 = n * 54,
        d1 = d0 + 54
      const h0 = ground(d0) + 0.6,
        h1 = ground(d1) + 1.9
      for (let i = 0; i < 36; i++) {
        const d = d0 + i * 1.5
        const h = h0 + ((h1 - h0) * (i + 1)) / 36
        for (const s of [-1, 1]) f.box(24 + s * 18, h - 4, 11.36, 4, -d, 1.56, stone)
      }
      f.box(24, h0 - 6, 26, h1 - h0 + 6, -d0 - 17, 37.3, 0xfff4db, m.stone)
      f.box(24, h0 - 5, 26, 5.1, -d0, 17, stone)
      const wall = new Face(m, f.at(0, -d0 - 17), f.at(48, -d0 - 17))
      for (let j = -1; j <= 1; j++) {
        f.panel(24 + j * 8, h0 + 0.2, 6.16, h1 - h0 - 1, -d0 - 16.92, 0x726a63)
        wall.arch(24 + j * 8, h0 + 0.2, 3.1, h1 - h0 - 1, 0.56, 0.9, stone)
      }
    }
  }
  if (distance(p, { x: -1526, y: 312 }) < 450) {
    const pos = (i: number) => ({
      x: -1527 + 96 * Math.cos((i * Math.PI) / 28) - 31 * Math.sin((i * Math.PI) / 28),
      y: 312 + 27 * Math.cos((i * Math.PI) / 28) + 128 * Math.sin((i * Math.PI) / 28),
    })
    m.ground(elevation(-1527, 312))
    for (let i = 0; i < 56; i++) {
      const f = new Face(m, pos(i), pos(i + 1)),
        x = f.len / 2,
        h = 18 + 5 * Math.cos((i * Math.PI) / 14)
      f.box(x, -15, f.len + 0.25, 15 + h, 0, 4, 0xbebaba, m.stone)
      f.box(x, -11, 1.32, h + 12, 1.52, 1.73, 0x95928a)
      f.box(x, h - 2, f.len + 0.52, 1.7, 0.76, 2, 0xa9afa9)
      for (let j = 0; j < 3; j++)
        f.box(x, h - j * 3 - 3.2, f.len - 1, 2.9, -4 - j * 5, 5, [0x225991, 0xca3233, 0xe8ae33][j])
      if (i % 14 === 5) {
        f.box(x, h, 1, 27, 0.6, 1, 0x8a8f93)
        f.box(x, h + 27, 9, 7.5, 0.61, 1, 0x68696b)
        for (let j = 0; j < 6; j++)
          for (let k = 0; k < 4; k++)
            f.panel(x + j * 1.4 - 3.5, h + 28 + k * 1.61, 1.2, 1.23, 0.67, 0xffffff, m.lit, 6)
      }
    }
  }
}
