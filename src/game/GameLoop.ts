import { stepCar, createCar, type CarState, type Controls } from './CarPhysics'
import { collide, clearPose } from './Collision'
import type { VehicleId } from '../data/vehicles'
import { angleDelta, type Pose } from '../map/Coordinates'
import { insideBounds, type WorldIndex } from '../map/WorldIndex'
const step = 1 / 120
export class GameLoop {
  current: CarState
  private previous: CarState
  private rendered: CarState
  private accumulator = 0
  private safeTimer = 0
  safe: Pose
  status = ''
  constructor(
    public world: WorldIndex,
    p: Pose,
  ) {
    this.safe = p
    this.current = createCar(p)
    this.previous = createCar(p)
    this.rendered = createCar(p)
  }
  teleport(p: Pose) {
    this.safe = { ...p }
    this.current = createCar(p)
    this.resetTime()
    this.status = ''
  }
  resetTime() {
    this.accumulator = 0
    Object.assign(this.previous, this.current)
    Object.assign(this.rendered, this.current)
  }
  advance(elapsed: number, input: Controls, id: VehicleId) {
    this.accumulator += Math.min(0.05, Math.max(elapsed, 0))
    const a = this.previous,
      b = this.current,
      world = this.world
    for (let i = 0; i < 6 && this.accumulator >= step - 1e-10; i++) {
      Object.assign(a, b)
      this.accumulator -= step
      const surface = world.surface(a)
      stepCar(b, input, id, surface, step)
      if (!insideBounds(b, 3) || !world.loaded(b)) {
        this.status = insideBounds(b, 3) ? 'Waiting for local roads…' : 'City limit · Reverse to return'
        Object.assign(b, a, { speed: 0, lateral: 0, yawRate: 0 })
      } else {
        this.status = insideBounds(b, 110) ? '' : 'Approaching city limit'
        const areas = world.areas(b, 5),
          roads = world.roads(b, 5)
        const hit = collide(b, a, id, areas, roads)
        this.safeTimer += step
        if (
          !hit &&
          this.safeTimer > 0.65 &&
          surface === 'asphalt' &&
          roads.length &&
          clearPose(b, areas, roads)
        ) {
          this.safeTimer = 0
          this.safe = { x: b.x, y: b.y, heading: b.heading }
        }
      }
    }
    const t = Math.min(1, Math.max(0, this.accumulator / step))
    const p = Object.assign(this.rendered, b)
    p.heading = a.heading + t * angleDelta(a.heading, b.heading)
    for (const k of ['x', 'y', 'fl', 'fr', 'rl', 'rr', 'pitch', 'roll', 'steer'] as const)
      p[k] = a[k] + (b[k] - a[k]) * t
    return p
  }
}
