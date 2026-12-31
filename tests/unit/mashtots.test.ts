import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { Box3, Vector3 } from 'three'
import { expect, test } from 'vitest'
import {
  atStation,
  station,
  onPilot,
  pilotLength,
  pilotBlend,
  pilotOrigin,
  pilotHeading,
  fronts,
} from '../../src/game/Mashtots'
import { masked } from '../../src/game/StreetOcclusion'
import { WorldIndex } from '../../src/map/WorldIndex'
import { GameLoop } from '../../src/game/GameLoop'
import { resolveSpawn } from '../../src/map/SpawnResolver'
import { buildRoads } from '../../src/game/RoadMeshBuilder'
import sources from '../../audit/mashtots.json'
import original from '../../audit/references.json'
import { avenueFacade } from '../../src/game/AvenueFacade'
import { Face, Massing } from '../../src/game/FacadeGeometry'
import { distance } from '../../src/map/Coordinates'

const openWorld = () =>
  new WorldIndex(async (key) => new Response(new Uint8Array(readFileSync('public/data/' + key + '.bin'))))
test('pilot stations are in local metres and leave the other approaches unchanged', () => {
  expect(pilotLength).toBeCloseTo(293.5, 1)
  expect(distance(atStation(0, 0), atStation(0, 1))).toBeCloseTo(1, 8)
  const { s, r } = station(atStation(123, -11))
  expect(r).toBeCloseTo(-11, 6)
  expect(s).toBeCloseTo(123, 6)
  expect(pilotBlend(atStation(-40, 0))).toBe(0)
  expect(pilotBlend(atStation(123, -11))).toBe(1)
  expect(onPilot({ x: 0, y: 0 })).toBe(false)
})
test('both Pushkin approaches have a through/right arrow, suspended lights and clear asphalt', async () => {
  const world = openWorld(),
    p = atStation(135, 0)
  await world.load(p)
  const batch = buildRoads({
    p,
    roads: world.roads(p, 198),
    areas: [],
    objects: world.objects(p, 180),
    radius: 180,
  })
  expect(batch.details.filter((d) => d.kind === 'suspended')).toHaveLength(2)
  expect(batch.details.filter((d) => d.kind === 'avenueLamp')).toHaveLength(6)
  expect(batch.details.filter((d) => d.kind === 'bus_stop' && onPilot(d.point))).toHaveLength(2)
  expect(batch.layers.throughRight).toHaveLength(36)
  for (const layer of Object.values(batch.layers)) expect(layer.every(Number.isFinite)).toBe(true)
  const ids = new Set(world.areas(p, 240).map((a) => a.id))
  expect(Object.keys(fronts).filter((id) => ids.has(id))).toHaveLength(18)
  const batch2 = buildRoads({ p: { x: 0, y: 0 }, roads: [], areas: [], objects: [], radius: 60 })
  expect(batch2.layers.throughRight).toBeUndefined()
})
test('the sports coupe crosses the full segment using normal controls', async () => {
  const world = openWorld()
  await world.load(pilotOrigin)
  const start = resolveSpawn(world, pilotOrigin, pilotHeading)!
  expect(distance(start, pilotOrigin)).toBeLessThan(1)
  const game = new GameLoop(world, start)
  for (let i = 0; i < 600 && game.current.distance < pilotLength; i++) {
    game.advance(
      0.05,
      { gas: true, brake: false, drift: false, left: false, right: false, horn: false },
      'Sports Coupe',
    )
    expect(world.surface(game.current)).toBe('asphalt')
  }
  expect(station(game.current).s).toBeGreaterThanOrEqual(pilotLength - 0.2)
})
test('occlusion rejects only complete groups behind an opaque wall', () => {
  const eye = new Vector3(0, 2, 0),
    wall = { a: { x: -4, y: 4 }, b: { x: 4, y: 4 }, bottom: 0, top: 5 }
  const bounds = new Box3(new Vector3(-2, 0, -12), new Vector3(2, 4, -9))
  expect(masked(eye, bounds, wall)).toBe(true)
  expect(masked(eye, bounds, { ...wall, b: wall.a, a: wall.b })).toBe(true)
  expect(masked(eye, bounds.clone().translate(new Vector3(0, 0, 10)), wall)).toBe(false)
  expect(masked(eye, bounds.clone().translate(new Vector3(9, 0, 0)), wall)).toBe(false)
  expect(masked(eye, bounds.clone().translate(new Vector3(0, 9, 0)), wall)).toBe(false)
})
test('the historical front is oriented towards the avenue', () => {
  const m = new Massing()
  const a = atStation(144.5, -27.4),
    b = atStation(186.4, -27)
  expect(avenueFacade(new Face(m, a, b), 'w476047383', 12.8, 4, fronts.w476047383, 2)).toBe(true)
  expect(avenueFacade(new Face(m, b, a), 'w476047383', 12.8, 4, fronts.w476047383, 2)).toBe(false)
  for (const batch of [m.stone, m.solid, m.lit, m.glass]) {
    expect(batch.p.every(Number.isFinite)).toBe(true)
    expect(batch.p.length).toBeGreaterThan(0)
  }
})
test('all distributed reference copies match the privacy and credit records', () => {
  for (const row of [...original, ...sources]) {
    expect(row.url).toMatch(/^https:\/\/commons.wikimedia.org\/wiki\/File:/)
    expect(row.license).toMatch(/^https:\/\/creativecommons.org\//)
    if (!row.file) continue
    const digest = createHash('sha256')
      .update(readFileSync('audit/photos/' + row.file))
      .digest('hex')
    expect(digest).toBe(row.sha256)
    expect(digest).not.toBe(row.originalSha256)
  }
})
