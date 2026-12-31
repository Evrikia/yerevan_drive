import type { GameLoop } from '../../src/game/GameLoop'
import { angleDelta, distance, type Point } from '../../src/map/Coordinates'
import { project } from '../../src/map/WorldIndex'
import route from './airport-route.json'

// Use the same digital controls as a player, without mutating velocity or pose.
export function routeDriver(game: GameLoop) {
  const world = game.world
  const car = game.current
  let anchor: Point = { ...car },
    idx = 0,
    peakError = 0,
    offRoad = 0,
    loads = 1
  const end = route.at(-1)!
  const bearing = (a: Point, b: Point) => Math.atan2(b.x - a.x, b.y - a.y)
  return async (until = Infinity, ticks = 48000) => {
    for (let tick = 0; tick < ticks && car.distance < until; tick++) {
      if (distance(car, end) < 2) break
      if (distance(car, anchor) > 118) {
        anchor = { x: car.x, y: car.y }
        await world.load(anchor)
        loads++
      }
      let hit = project(car, route[idx], route[idx + 1])
      while (idx < route.length - 2) {
        const next = project(car, route[idx + 1], route[idx + 2])
        if (next.distance > hit.distance + 0.00001) break
        idx++
        hit = next
      }
      peakError = Math.max(hit.distance, peakError)
      if (peakError > 7 || game.status)
        throw Error('Route departed at ' + idx + ' ' + JSON.stringify(car) + ' ' + game.status)
      if (world.surface(car) !== 'asphalt') offRoad++
      function ahead(length: number) {
        let q: Point = hit
        for (let j = idx + 1; j < route.length; j++) {
          const b = route[j],
            d = distance(q, b)
          if (d > length) return { x: q.x + ((b.x - q.x) * length) / d, y: q.y + ((b.y - q.y) * length) / d }
          length -= d
          q = b
        }
        return end
      }
      const bend = Math.abs(angleDelta(bearing(hit, ahead(4)), bearing(hit, ahead(23))))
      const aim = ahead(4.5 + car.speed * 0.44)
      const demand = angleDelta(car.heading, bearing(car, aim)) - car.steer * 0.41 - car.yawRate * 0.07
      const speed = bend > 0.21 ? 5 : bend > 0.08 ? 8 : 12
      game.advance(
        0.05,
        {
          gas: car.speed < speed,
          brake: car.speed > speed + 1,
          left: demand < -0.014,
          right: demand > 0.014,
          drift: false,
          horn: false,
        },
        'Sports Coupe',
      )
    }
    return { idx, distanceMetres: car.distance, peakError, offRoad, loads, remaining: distance(car, end) }
  }
}
