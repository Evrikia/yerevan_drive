import { vehicles, type VehicleId } from '../data/vehicles'
import { times, type Time } from '../game/Atmosphere'
import { toPoint, type Pose, toGeo, radians } from '../map/Coordinates'
import { insideBounds } from '../map/WorldIndex'
export const qualityLevels = ['Auto', 'Low', 'Medium', 'High', 'Ultra'] as const
export type Prefs = {
  model: VehicleId
  time: Time
  quality: (typeof qualityLevels)[number]
  muted: boolean
  radar: boolean
  best: number
  found: number[]
}
const key = 'yerevan-drive:v1'
export function load(): Prefs {
  const def: Prefs = {
    model: 'Sports Coupe',
    time: 'Golden Hour',
    quality: 'Auto',
    muted: false,
    radar: true,
    best: 0,
    found: [],
  }
  try {
    const obj = JSON.parse(localStorage.getItem(key) || '{}')
    if (Object.hasOwn(vehicles, obj.model) && typeof obj.model === 'string') def.model = obj.model
    if (times.includes(obj.time)) def.time = obj.time
    if (qualityLevels.includes(obj.quality)) def.quality = obj.quality
    if (Number.isFinite(obj.best) && obj.best > 0 && obj.best < 500) def.best = obj.best
    if (Array.isArray(obj.found))
      def.found = [
        ...new Set<number>(obj.found.filter((n: number) => Number.isInteger(n) && n >= 0 && n < 8)),
      ]
    def.muted = obj.muted === true
    def.radar = obj.radar !== false
  } catch {
    /* The session remains usable without persistence. */
  }
  return def
}
export function save(prefs: Prefs) {
  if (import.meta.env.DEV && new URLSearchParams(location.search).has('audit')) return
  try {
    localStorage.setItem(key, JSON.stringify(prefs))
  } catch {
    /* Private storage is optional. */
  }
}
const normalize = (h: number) => ((h % 360) + 360) % 360
export function link(p: Pose, base: string) {
  const { lat, lng } = toGeo(p)
  const url = new URL(base)
  url.search = new URLSearchParams({
    lat: lat.toFixed(6),
    lng: lng.toFixed(6),
    heading: normalize(Math.round((p.heading / radians) * 10) / 10).toFixed(1),
  }).toString()
  url.hash = ''
  return url.href
}
export function shared(url: string): Pose | null | undefined {
  const q = new URL(url).searchParams
  const keys = ['lat', 'lng', 'heading']
  if (!keys.some((k) => q.has(k))) return undefined
  if (keys.some((k) => q.getAll(k).length !== 1 || !/^[-+]?(?:\d+\.?\d*|\.\d+)$/.test(q.get(k)!))) return null
  const [lat, lng, heading] = keys.map((k) => Number(q.get(k)))
  if (![lat, lng, heading].every(Number.isFinite) || lat < 39 || lat > 41 || lng < 43 || lng > 46) return null
  const p = toPoint({ lat, lng })
  return insideBounds(p, 3) ? { ...p, heading: normalize(heading) * radians } : null
}
