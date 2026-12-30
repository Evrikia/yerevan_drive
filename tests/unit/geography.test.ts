import { readFile } from 'node:fs/promises'
import { describe, test, expect } from 'vitest'
import { clearPose } from '../../src/game/Collision'
import { landmarks } from '../../src/data/landmarks'
import { distance, angleDelta, toPoint, type Point, type Pose } from '../../src/map/Coordinates'
import { resolveSpawn } from '../../src/map/SpawnResolver'
import { WorldIndex, insideBounds, contains, project } from '../../src/map/WorldIndex'

async function local(key: string) {
  return new Response(new Uint8Array(await readFile('public/data/' + key + '.bin')))
}
const start = { x: 0, y: 0 }

// Actual OSM nodes reached via the directed road network by scripts/geo-route.py.
const checkpoints: Record<string, number[]> = {
  'Nork-Marash': [2358.75, 327.38],
  Shengavit: [-3273.2, -6145.19],
  Nubarashen: [3225.53, -8487.84],
  'Malatia-Sebastia': [-5671.06, -532.64],
  Ajapnyak: [-5802.32, 3658.82],
  Davtashen: [-1765.4, 4729.82],
  Erebuni: [4030.87, -4283.51],
  Kentron: [-346.96, 57.15],
  'Kanaker-Zeytun': [2586.51, 4421.57],
  Arabkir: [318.51, 4133.2],
  Avan: [4341.77, 5106.79],
  'Nor Nork': [4792.33, 1047.88],
}

function usable(world: WorldIndex, p: Pose) {
  expect(world.loaded(p)).toBe(true)
  expect(clearPose(p, world.areas(p, 5), world.roads(p, 5))).toBe(true)
  expect(world.surface(p)).toBe('asphalt')
  const aligned = world.roads(p, 1).some((road) =>
    road.points.slice(1).some((b, i) => {
      const q = project(p, road.points[i], b)
      const error = Math.abs(angleDelta(q.heading, p.heading))
      return q.distance < 0.01 && (error < 0.001 || (!road.oneway && Math.PI - error < 0.001))
    }),
  )
  expect(aligned).toBe(true)
}

describe('OSM geometry', () => {
  test.each(landmarks)('$name has a clear, direction-correct road spawn', async (pin) => {
    const world = new WorldIndex(local),
      point = toPoint(pin)
    await world.load(point)
    const spawn = resolveSpawn(world, point)
    expect(spawn).toBeTruthy()
    expect(distance(spawn!, point)).toBeLessThan(pin === landmarks[7] ? 650 : 170)
    usable(world, spawn!)
    if (pin === landmarks[0]) {
      expect(world.street(spawn!)).toBe('Հանրապետության հրապարակ')
      expect(spawn!.x).toBeCloseTo(-24, 1)
    }
  })

  test('directed-network checkpoints are in the expected district and drivable', async () => {
    const world = new WorldIndex(local)
    for (const [district, [x, y]] of Object.entries(checkpoints)) {
      const p = { x, y }
      expect(insideBounds(p)).toBe(true)
      expect(world.district(p)).toEqual(district)
      await world.load(p)
      const spawn = resolveSpawn(world, p)!
      expect(distance(spawn, p)).toBeLessThan(5)
      usable(world, spawn)
    }
    expect(world.district({ x: -12500, y: 5000 })).toBe('Outskirts')
    expect(world.loaded(start)).toBe(false)
  })

  test('tile-edge deduplication preserves full road geometry and named-road continuity', async () => {
    const world = new WorldIndex(local)
    const seam = { x: 400, y: 0 }
    await world.load(seam)
    const roads = world.roads(seam, 200)
    expect(roads.length).toBeGreaterThan(10)
    expect(new Set(roads.map((r) => r.id)).size).toBe(roads.length)
    const crossing = roads.find((r) => r.points.some((p) => p.x < 400) && r.points.some((p) => p.x > 400))
    expect(crossing).toBeTruthy()
    expect(world.loaded(seam)).toBe(true)
    expect(world.street({ x: 9999, y: 9999, heading: 1 })).toBe('')
  })

  test('missing tile retry preserves the previous neighborhood and clear shared positions', async () => {
    let broken = false
    const world = new WorldIndex(async (key) => (broken ? new Response(null, { status: 503 }) : local(key)))
    expect(resolveSpawn(world, start)).toBeNull()
    await world.load(start)
    const shared = { x: 0, y: 0, heading: Math.PI / 2 }
    expect(resolveSpawn(world, shared, shared.heading)).toEqual(shared)
    expect(resolveSpawn(world, start, Infinity)).toBeNull()
    expect(resolveSpawn(world, { x: NaN, y: 0 })).toBeNull()
    const far = toPoint(landmarks[6])
    broken = true
    await expect(world.load(far)).rejects.toThrow('503')
    expect(world.loaded(start)).toBe(true)
    expect(world.loaded(far)).toBe(false)
    broken = false
    await world.load(far)
    expect(world.loaded(far)).toBe(true)
    world.dispose()
    expect(world.loaded(far)).toBe(false)
  })

  test('stale requests cannot install their tiles after a later jump', async () => {
    let release!: () => void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    const world = new WorldIndex(async (key) => {
      if (key === '0_0') await gate
      return local(key)
    })
    const first = world.load(start)
    const far = toPoint(landmarks[3])
    await world.load(far)
    release()
    await first
    expect(world.loaded(far)).toBe(true)
    expect(world.loaded(start)).toBe(false)
  })

  test('point-in-polygon includes courtyards as holes with either winding', () => {
    const box = (r: number) => [
      { x: r, y: r },
      { x: -r, y: r },
      { x: -r, y: -r },
      { x: r, y: -r },
    ]
    expect(contains(start, [box(4), box(2)])).toBe(false)
    expect(contains({ x: 3, y: 0 }, [box(4), box(2).reverse()])).toBe(true)
  })
})

test('full airport route clearance at one-meter intervals', async () => {
  const route: Point[] = JSON.parse(await readFile('tests/unit/airport-route.json', 'utf8'))
  const world = new WorldIndex(local)
  const blocked = new Set<string>()
  let anchor = { x: Infinity, y: Infinity }
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1],
      b = route[i],
      steps = Math.ceil(distance(a, b))
    const heading = Math.atan2(b.x - a.x, b.y - a.y)
    for (let j = 0; j <= steps; j++) {
      const p = { x: a.x + ((b.x - a.x) * j) / steps, y: a.y + ((b.y - a.y) * j) / steps, heading }
      if (distance(anchor, p) > 200) {
        await world.load(p)
        anchor = p
      }
      if (!world.loaded(p)) throw Error('Unloaded ' + JSON.stringify(p))
      const areas = world.areas(p, 5),
        roads = world.roads(p, 5)
      for (const area of areas) {
        if (!clearPose(p, [area], roads)) blocked.add(area.id)
      }
    }
  }
  expect([...blocked]).toEqual([])
}, 20000)
