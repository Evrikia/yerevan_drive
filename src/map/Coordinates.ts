export type Geo = { lat: number; lng: number }
export type Point = { x: number; y: number }
export type Pose = Point & { heading: number }
export const origin: Geo = { lat: 40.1776, lng: 44.5126 }
export const radians = Math.PI / 180
const R = 6378137 * Math.cos(origin.lat * radians)
const y0 = Math.asinh(Math.tan(origin.lat * radians))
export const metersPerWorld = R * 2 * Math.PI
export function toPoint({ lat, lng }: Geo): Point {
  return { x: R * (lng - origin.lng) * radians, y: R * (Math.asinh(Math.tan(lat * radians)) - y0) }
}
export function toGeo({ x, y }: Point): Geo {
  return { lat: Math.atan(Math.sinh(y0 + y / R)) / radians, lng: origin.lng + x / (R * radians) }
}
export function lngLat({ lat, lng }: Geo): [number, number] {
  return [lng, lat]
}
export function forward(heading: number): Point {
  return { x: Math.sin(heading), y: Math.cos(heading) }
}
export function angleDelta(a: number, b: number) {
  return Math.atan2(Math.sin(b - a), Math.cos(b - a))
}
export function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}
export function offset(p: Point, angle: number, d: number): Point {
  return { x: p.x + Math.sin(angle) * d, y: p.y + Math.cos(angle) * d }
}
