import { readFile } from 'node:fs/promises'
import { expect, test } from 'vitest'
import { GameLoop } from '../../src/game/GameLoop'
import { routeDriver } from './route-driver'
import { WorldIndex } from '../../src/map/WorldIndex'
import { resolveSpawn } from '../../src/map/SpawnResolver'
import route from './airport-route.json'

// A test driver follows the real directed polyline using the same six booleans
// as the keyboard. Never set a pose or a velocity after spawning.
test('a continuous drive from the square to Zvartnots crosses the local tile boundaries', async () => {
  const world = new WorldIndex(
    async (key) => new Response(new Uint8Array(await readFile('public/data/' + key + '.bin'))),
  )
  await world.load({ x: 0, y: 0 })
  const game = new GameLoop(world, resolveSpawn(world, { x: 0, y: 0 })!)
  const run = routeDriver(game)
  const result = await run()
  console.log(result)
  expect(result.remaining).toBeLessThan(2)
  expect(result.idx).toBe(route.length - 2)
  expect(result.distanceMetres).toBeGreaterThan(11900)
  expect(result.loads).toBeGreaterThan(90)
  expect(result.offRoad).toBe(0)
}, 120000)
