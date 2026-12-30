import { readFile } from 'node:fs/promises'
import { describe, test, expect } from 'vitest'
import { GameLoop } from '../../src/game/GameLoop'
import { WorldIndex } from '../../src/map/WorldIndex'
import { angleDelta, distance, toPoint, toGeo, radians, forward } from '../../src/map/Coordinates'
import { shared, link } from '../../src/state/Storage'
import { buildRoads } from '../../src/game/RoadMeshBuilder'
import { Vector3 } from 'three'

const p = { x: -24, y: -6.876, heading: 137.5 * radians }
const controls = { gas: true, left: false, right: false, horn: false, drift: false, brake: false }
async function city() {
  const world = new WorldIndex(
    async (key) => new Response(new Uint8Array(await readFile('public/data/' + key + '.bin'))),
  )
  await world.load(p)
  return world
}
describe('driving session', () => {
  test('camera and local -Z car axis agree on every cardinal bearing', () => {
    for (let h = 0; h <= 360; h += 90) {
      const m = new Vector3(0, 0, -1).applyAxisAngle(new Vector3(0, 1, 0), -h * radians)
      const q = forward(h * radians)
      expect(m.x).toBeCloseTo(q.x)
      expect(-m.z).toBeCloseTo(q.y)
    }
    expect(angleDelta(359 * radians, 1 * radians)).toBeCloseTo(2 * radians)
  })
  test('valid share links retain deployment path, invalid ones fail safely', () => {
    const target = { ...p, heading: -370 * radians }
    for (const base of ['https://localhost/', 'https://example.org/projects/drive/']) {
      const url = link(target, base + '?a=b#c'),
        result = shared(url)!
      expect(url.startsWith(base + '?lat=')).toBeTruthy()
      expect(distance(result, target)).toBeLessThan(0.1)
      expect(result.heading).toBeCloseTo(350 * radians)
      expect(distance(toPoint(toGeo(result)), result)).toBeLessThan(0.00001)
    }
    for (const args of [
      'lat=&lng=44&heading=0',
      'lat=90&lng=23&heading=NaN',
      'lat=40.17&lng=44.51',
      'lat=40.18&lng=44.51&heading=1&heading=2',
      'lat=40.18&lng=440&heading=1',
    ])
      expect(shared('https://localhost/?' + args)).toBeNull()
  })
  test('fixed-step integration is independent of the render clock on local streets', async () => {
    const world = await city()
    function replay(fps: number) {
      const loop = new GameLoop(world, p)
      for (let i = 0; i < fps * 4; i++)
        loop.advance(1 / fps, { ...controls, left: i >= fps * 2 && i < fps * 3 }, 'Sports Coupe')
      return loop.current
    }
    const baseline = replay(120)
    for (const fps of [30, 60]) {
      const end = replay(fps)
      expect(distance(end, baseline)).toBeLessThan(0.5)
      expect(Math.abs(angleDelta(end.heading, baseline.heading))).toBeLessThan(radians)
    }
    const loop = new GameLoop(world, p)
    loop.advance(10, controls, 'SUV')
    expect(distance(p, loop.current)).toBeLessThan(0.05)
  })
  test('a real road union around Republic Square produces finite road, curb and crossing geometry', async () => {
    const w = await city()
    const { layers } = buildRoads({
      p,
      radius: 180,
      areas: w.areas(p, 180),
      roads: w.roads(p, 180),
      objects: w.objects(p, 180),
    })
    for (const key of ['asphalt', 'curb', 'paint', 'sidewalk'] as const) {
      const values = layers[key]!
      expect(values.length).toBeGreaterThan(100)
      expect(values.length % 9).toEqual(0)
      expect(values.every(Number.isFinite)).toBe(true)
    }
  })
})
