import { describe, expect, it } from 'vitest'
import { vehicles, type VehicleId } from '../../src/data/vehicles'
import { createCar, stepCar, type CarState, type Controls } from '../../src/game/CarPhysics'
import { clearPose, collide } from '../../src/game/Collision'
import type { Area, Road } from '../../src/map/WorldIndex'
import { angleDelta, distance } from '../../src/map/Coordinates'

const coupe: VehicleId = 'Sports Coupe'
const origin = { x: 0, y: 0, heading: 0 }
const idle: Controls = { gas: false, brake: false, left: false, right: false, drift: false, horn: false }
const gas = { ...idle, gas: true }
const brake = { ...idle, brake: true }
const dt = 1 / 120
function run(state: CarState, input: Controls, seconds: number, id: VehicleId = coupe) {
  for (let i = 0; i < Math.round(seconds / dt); i++) stepCar(state, input, id, 'asphalt', dt)
  return state
}

describe('vehicle dynamics', () => {
  it.each([
    [0, 0, 1],
    [Math.PI / 2, 1, 0],
    [Math.PI, 0, -1],
    [(3 * Math.PI) / 2, -1, 0],
  ])('moves forward and backward on heading %f', (heading, east, north) => {
    for (const input of [gas, brake]) {
      const car = run(createCar({ ...origin, heading }), input, 2)
      const sign = input.gas ? 1 : -1
      expect(car.distance).toBeGreaterThan(2)
      expect(car.x / car.distance).toBeCloseTo(east * sign, 6)
      expect(car.y / car.distance).toBeCloseTo(north * sign, 6)
      expect(car.fl).toBeCloseTo(car.rr, 6)
      expect(car.fr).toBeCloseTo(sign * car.distance, 6)
      expect(car.rl).toBeCloseTo(car.fr, 6)
    }
  })

  it('brakes to a full stop, holds briefly, then reverses with opposite yaw', () => {
    const car = run(createCar(origin), gas, 1)
    for (let i = 0; i < 120 && car.speed > 0; ++i) stepCar(car, brake, coupe, 'asphalt', dt)
    expect(car.speed).toBe(0)
    expect(car.braking).toBe(true)
    expect(run(car, brake, 0.112).speed).toBe(0)
    run(car, { ...brake, right: true }, 0.7)
    expect(car.speed).toBeLessThan(-1)
    expect(car.gear).toBe(-1)
    expect(car.braking).toBe(false)
    expect(car.yawRate).toBeLessThan(0)
  })

  it('follows a full sustained steering circle, including independent wheel paths', () => {
    const car = createCar(origin)
    const steer = { ...idle, right: true }
    // Cruise fixture holds the same forward speed to measure the path itself.
    for (let i = 0; i < 100; ++i) {
      car.speed = 8
      stepCar(car, steer, coupe, 'asphalt', dt)
    }
    const start = { ...car }
    let angle = 0
    for (let i = 0; i < 1600 && angle < 2 * Math.PI; ++i) {
      car.speed = 8
      stepCar(car, steer, coupe, 'asphalt', dt)
      angle += car.yawRate * dt
    }
    expect(Math.abs(angle - 2 * Math.PI)).toBeLessThan(0.014)
    expect(distance(start, car)).toBeLessThan(0.12)
    expect(car.fl).toBeGreaterThan(car.rl)
    expect(car.rl).toBeGreaterThan(car.rr)
    expect(car.fr).toBeGreaterThan(car.rr)
  })

  it('replays timed fixed steps at 30, 60, and 120 Hz', () => {
    function replay(hz: number) {
      const car = createCar(origin)
      let accumulator = 0
      for (let frame = 0; frame < hz * 9; frame++) {
        const t = frame / hz
        const input = {
          ...idle,
          gas: t < 5,
          brake: t >= 6,
          left: t >= 1 && t < 2,
          right: t >= 3 && t < 5,
          drift: t >= 4 && t < 4.5,
        }
        accumulator += Math.min(0.05, 1 / hz)
        while (accumulator + 1e-10 >= dt) {
          stepCar(car, input, coupe, 'asphalt', dt)
          accumulator -= dt
        }
      }
      return car
    }
    const baseline = replay(120)
    for (const actual of [replay(30), replay(60)]) {
      expect(distance(actual, baseline)).toBeLessThan(0.5)
      expect(Math.abs(angleDelta(actual.heading, baseline.heading))).toBeLessThan(Math.PI / 180)
    }
  })

  it('distinguishes acceleration, grip and rolling resistance', () => {
    expect(run(createCar(origin), gas, 2, coupe).speed).toBeGreaterThan(
      run(createCar(origin), gas, 2, 'Sedan').speed,
    )
    expect(run(createCar(origin), gas, 2, 'Sedan').speed).toBeGreaterThan(
      run(createCar(origin), gas, 2, 'SUV').speed,
    )
    const results = (['asphalt', 'loose', 'grass'] as const).map((surface) => {
      const car = { ...createCar(origin), speed: 20, lateral: 4 }
      for (let i = 0; i < 18; ++i) stepCar(car, idle, coupe, surface, dt)
      return car
    })
    for (let i = 0; i < 2; ++i) {
      expect(results[i].speed).toBeGreaterThan(results[i + 1].speed)
      expect(results[i].lateral).toBeLessThan(results[i + 1].lateral)
    }
  })

  it('slides under handbrake and recovers grip progressively', () => {
    const start = run(createCar(origin), gas, 2.5)
    const corner = { ...idle, right: true }
    const normal = run({ ...start }, corner, 0.65)
    const sliding = run({ ...start }, { ...corner, drift: true }, 0.65)
    expect(sliding.slip).toBeGreaterThan(normal.slip)
    expect(Math.abs(sliding.lateral)).toBeGreaterThan(Math.abs(normal.lateral))
    expect(run(sliding, idle, 0.1).gripLoss).toBeGreaterThan(0.6)
    expect(run(sliding, idle, 1.5).slip).toBeLessThan(0.02)
  })

  it.each(Object.keys(vehicles) as VehicleId[])(
    'shifts with a rev drop and stays under the speed limit in the %s',
    (id) => {
      const car = createCar(origin)
      let firstShift = 0,
        low = Infinity
      for (let i = 0; i < 120 * 60; ++i) {
        stepCar(car, gas, id, 'asphalt', dt)
        if (car.gear === 2) {
          if (!firstShift) firstShift = car.rpm
          low = Math.min(low, car.rpm)
        }
      }
      expect(firstShift - low).toBeGreaterThan(900)
      expect(car.speed).toBeLessThanOrEqual(vehicles[id].topSpeed)
      expect(car.speed).toBeGreaterThan(vehicles[id].topSpeed * 0.95)
    },
  )
})

function box(x0: number, y0: number, x1: number, y1: number, kind = 'building'): Area {
  return {
    id: '1',
    name: '',
    kind,
    height: 10,
    minHeight: 0,
    rings: [
      [
        { x: x0, y: y0 },
        { x: x1, y: y0 },
        { x: x1, y: y1 },
        { x: x0, y: y1 },
        { x: x0, y: y0 },
      ],
    ],
  }
}
const wall = box(-10, 3, 10, 3.01)

describe('swept capsule collision and spawn clearance', () => {
  it('stops a top-speed head-on impact on a thin wall including a long integration interval', () => {
    const car = { ...createCar(origin), speed: vehicles[coupe].topSpeed, y: vehicles[coupe].topSpeed * 0.05 }
    expect(collide(car, origin, coupe, [wall], [])).toBe(true)
    expect(car.y).toBeLessThan(3 - vehicles[coupe].length / 2)
    expect(car.speed).toBeLessThan(0)
    expect(car.speed).toBeGreaterThan(-6)
  })

  it('removes normal velocity and keeps tangential velocity in a glancing hit', () => {
    const previous = { ...origin, heading: Math.PI / 4 }
    const car = { ...createCar(previous), speed: Math.SQRT2 * 20, y: 2, x: 2 }
    expect(collide(car, previous, coupe, [wall], [])).toBe(true)
    expect((car.speed + car.lateral) / Math.SQRT2).toBeCloseTo(20)
    expect((car.speed - car.lateral) / Math.SQRT2).toBeLessThan(0)
    expect(car.x).toBeCloseTo(2)
  })

  it('allows courtyard spawns but rejects corners touching the inside wall', () => {
    const courtyard = box(-20, -20, 20, 20)
    courtyard.rings.push(box(-3, -3, 3, 3).rings[0])
    expect(clearPose(origin, [courtyard], [])).toBe(true)
    expect(clearPose({ ...origin, x: 1, heading: Math.PI / 4 }, [courtyard], [])).toBe(false)
    const car = { ...createCar(origin), y: 1, speed: 12 }
    expect(collide(car, origin, coupe, [courtyard], [])).toBe(true)
    expect(car.y).toBeLessThan(0.74)
    expect(car.y).toBeGreaterThan(0.7)
  })

  it('uses the road deck over water, under a tunnel and under elevated structures', () => {
    const water = box(-30, -30, 30, 30, 'water')
    const bridge: Road = {
      id: '2',
      points: [
        { x: 0, y: -40 },
        { x: 0, y: 40 },
      ],
      width: 8,
      name: '',
      kind: 'primary',
      oneway: false,
      bridge: true,
      tunnel: false,
    }
    expect(clearPose(origin, [water], [])).toBe(false)
    expect(clearPose(origin, [water], [bridge])).toBe(true)
    expect(clearPose({ ...origin, x: 5 }, [water], [bridge])).toBe(false)
    expect(collide(createCar(origin), origin, coupe, [water], [bridge])).toBe(false)
    const building = box(-10, -10, 10, 10)
    expect(clearPose(origin, [building], [bridge])).toBe(false)
    expect(clearPose(origin, [building], [{ ...bridge, bridge: false, tunnel: true }])).toBe(true)
    expect(clearPose(origin, [{ ...building, minHeight: 2.5 }], [])).toBe(true)
  })

  it('handles geometry arriving late and duplicated tile edges without doubling the impulse', () => {
    const overlap = box(-3, -2, 3, 7)
    const car = createCar(origin)
    expect(collide(car, origin, coupe, [overlap], [])).toBe(true)
    expect(clearPose(car, [overlap], [], vehicles[coupe].length, vehicles[coupe].width)).toBe(true)
    const a = { ...createCar(origin), speed: 20, y: 1.6 },
      b = { ...a }
    collide(a, origin, coupe, [wall], [])
    collide(b, origin, coupe, [wall, wall], [])
    expect(b).toEqual(a)
  })
})
