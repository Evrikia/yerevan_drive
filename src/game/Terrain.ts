import { type Point } from '../map/Coordinates'
let city: Uint16Array | undefined, region: Uint16Array | undefined

export async function loadTerrain() {
  const grid = async (name: string) => {
    const r = await fetch(import.meta.env.BASE_URL + 'data/' + name + '.bin', {
      signal: AbortSignal.timeout(12000),
    })
    const b = await r.arrayBuffer()
    if (!r.ok || b.byteLength !== 513 * 513 * 2) throw Error('Terrain unavailable')
    return new Uint16Array(b)
  }
  ;[city, region] = await Promise.all([grid('terrain'), grid('horizon')])
}
function cubic(a: number, b: number, c: number, d: number, t: number) {
  return b + t * 0.5 * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
}
function scan(a: Uint16Array, i: number, t: number) {
  return cubic(a[i - 1], a[i], a[i + 1], a[i + 2], t)
}
function height(a: Uint16Array | undefined, x: number, y: number, s: number) {
  if (!a) return 0
  const u = Math.min(510.9999, Math.max(1, x / s + 256)),
    v = Math.min(510.9999, Math.max(1, y / s + 256))
  const i = Math.floor(u),
    j = Math.floor(v),
    k = i + j * 513,
    t = u - i
  return 0.1 * cubic(scan(a, k - 513, t), scan(a, k, t), scan(a, k + 513, t), scan(a, k + 1026, t), v - j)
}
export function elevation(x: number, y: number) {
  return height(city, x, y, 64)
}
export function slope({ x, y }: Point, bearing: number, d = 1.35) {
  const dx = Math.sin(bearing) * d,
    dy = Math.cos(bearing) * d
  return Math.atan2(elevation(x + dx, y + dy) - elevation(x - dx, y - dy), 2 * d)
}

// Build a radial depth profile from the real DEM, including both Ararat summits.
// The vertex shader places it at infinity so it never intersects local scenery.
export function horizonProfile(p: Point) {
  const profile = new Uint8Array(2048 * 4)
  const eye = elevation(p.x, p.y) + 3
  for (let i = 0; i < 2048; i++) {
    const a = (Math.PI * i) / 1024,
      dx = Math.sin(a),
      dy = Math.cos(a)
    let top = -0.05,
      alt = 0,
      depth = 0,
      lighting = 0
    for (let d = 1800; d <= 63500; d += 240) {
      const x = p.x + dx * d,
        y = p.y + dy * d,
        h = height(region, x, y, 320)
      const m = (h - eye) / d - d / 12742000
      if (m > top) {
        top = m
        alt = h
        depth = d
        lighting = (height(region, x + 310, y, 320) - height(region, x - 310, y, 320)) / 640
      }
    }
    const b = i * 4
    profile[b] = Math.max(0, Math.min(255, Math.round(1024 * (top + 0.05))))
    profile[b + 1] = Math.min(255, alt / 21)
    profile[b + 2] = Math.min(255, depth / 250)
    profile[b + 3] = Math.min(255, Math.max(0, 128 + lighting * 260))
  }
  return profile
}
