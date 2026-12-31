import { radians, type Geo } from '../map/Coordinates'

// Fractional-year approximation of solar declination and the equation of time.
// Local civil hour in Armenia, UTC+4. The result is east, up, south.
export function solarDirection({ lat, lng }: Geo, hour: number, date = new Date('2026-12-15T00:00:00Z')) {
  const day = (date.getTime() - Date.UTC(date.getUTCFullYear(), 0, 1)) / 86400000
  const g = ((2 * Math.PI) / 365) * (day + (hour - 12) / 24)
  const c = Math.cos,
    s = Math.sin
  const eq =
    229.18 * (0.000075 + 0.001868 * c(g) - 0.032077 * s(g) - 0.014615 * c(2 * g) - 0.040849 * s(2 * g))
  const dec =
    0.006918 -
    0.399912 * c(g) +
    0.070257 * s(g) -
    0.006758 * c(2 * g) +
    0.000907 * s(2 * g) -
    0.002697 * c(3 * g) +
    0.00148 * s(3 * g)
  const h = (hour * 15 + eq / 4 + lng - 60 - 180) * radians,
    phi = lat * radians
  return [
    -c(dec) * s(h),
    s(phi) * s(dec) + c(phi) * c(dec) * c(h),
    s(phi) * c(dec) * c(h) - c(phi) * s(dec),
  ] as const
}
export const solarTimes = { Daylight: 13.31, Morning: 10.25, 'Golden Hour': 16.45, Dusk: 17.8, Night: 21 }
