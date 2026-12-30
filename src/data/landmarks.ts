import { distance, toPoint, type Geo, type Point } from '../map/Coordinates'

export type Landmark = Geo & { name: string }

// Geographic points of interest. Never replace these with the car's road pose.
export const landmarks: Landmark[] = [
  { name: 'Republic Square', lat: 40.1776, lng: 44.5126 },
  { name: 'Cascade Complex', lat: 40.1912, lng: 44.5156 },
  { name: 'Mother Armenia / Victory Park', lat: 40.1953, lng: 44.5249 },
  { name: 'Matenadaran', lat: 40.192, lng: 44.5214 },
  { name: 'Northern Avenue', lat: 40.1815, lng: 44.5142 },
  { name: 'Hrazdan Gorge / Stadium', lat: 40.1806, lng: 44.4946 },
  { name: 'Yerevan Train Station / Sasuntsi Davit Square', lat: 40.1553, lng: 44.5078 },
  { name: 'Zvartnots International Airport', lat: 40.1473, lng: 44.3959 },
]

// Search hints, not unconditional spawns. Favour streets close to the entrance
// over a service alley, an airfield track, or a dead end beside the monument.
// Each is projected on an actual road and must pass the same clearance checks.
export const entrances: (Point & { way: string; reverse?: boolean })[] = [
  { x: -24, y: -6.876, way: '688970721' }, // Republic Square, clockwise bearing 137.5°
  { x: 308, y: 1429, way: '58632003', reverse: true }, // approach the Cascade from the east
  { x: 1068, y: 2001, way: '30098397', reverse: true },
  { x: 754, y: 1554, way: '56196503' },
  { x: 144, y: 442, way: '668720114' },
  { x: -1422, y: 398, way: '34951996' },
  { x: -285, y: -2447, way: '30099343' },
  { x: -9665, y: -2822, way: '442956948' }, // terminal arrivals lane, north of airfield pin
]
const pins = landmarks.map(toPoint)

export function landmarkEntrance(p: Point) {
  return entrances[pins.findIndex((pin) => distance(pin, p) < 0.01)]
}
