import type { Point } from '../map/Coordinates'

// Stations in local metres along the northbound OSM ways 307787275,
// 135473434, 288103367. Positive lateral distances face southeast.
export const pilotOrigin = { x: -211.42, y: 587.36 }
export const pilotLength = Math.hypot(198.3, 216.36)
export const pilotHeading = Math.atan2(198.3, 216.36)
const sin = Math.sin(pilotHeading),
  cos = Math.cos(pilotHeading)
export function atStation(s: number, r: number) {
  return { x: pilotOrigin.x + s * sin + r * cos, y: pilotOrigin.y + s * cos - r * sin }
}
export function station(p: Point) {
  const dx = p.x - pilotOrigin.x,
    dy = p.y - pilotOrigin.y
  return { s: dx * sin + dy * cos, r: dx * cos - dy * sin }
}
export function onPilot(p: Point, margin = 0) {
  const { s, r } = station(p)
  return s >= -margin && s <= pilotLength + margin && r >= -28 - margin && r <= 16 + margin
}
// Fade the photographic grade as the camera rounds the last corner.
export function pilotBlend(p: Point) {
  const { s, r } = station(p)
  const t = Math.min(1, Math.max(0, -s, s - pilotLength, -28 - r, r - 16) / 35)
  return 1 - t * t * (3 - 2 * t)
}
// These are deliberate placeholder palettes, except for the red block at 27.
// Only the avenue-facing bays at that address use photographic observations.
export const fronts: Readonly<Record<string, number>> = {
  w33292330: 0xb69981,
  w33292765: 0xb89987,
  w82550775: 0xcaa28d,
  w82550784: 0xa58c7f,
  w98621070: 0xb99881,
  w98621071: 0xaa8371,
  w173656555: 0xb58974,
  w218703431: 0xb48773,
  w218703432: 0xbca594,
  w218703436: 0xc99178,
  w220625973: 0xaf9381,
  w223846608: 0x837971,
  w476047383: 0xb06746,
  w476047385: 0xac8672,
  w476047387: 0xad8d78,
  w631060830: 0xc4a592,
  w1457643781: 0x8d8580,
  w1457643782: 0xa68a77,
}
