import { vehicles, type VehicleId } from '../data/vehicles'
import type { Pose } from '../map/Coordinates'

export type Controls = {
  gas: boolean
  brake: boolean
  left: boolean
  right: boolean
  drift: boolean
  horn: boolean
}

export type CarState = Pose & {
  speed: number
  lateral: number
  steer: number
  yawRate: number
  gripLoss: number
  rpm: number
  gear: number
  slip: number
  braking: boolean
  pitch: number
  roll: number
  shiftTimer: number
  reverseTimer: number
  distance: number
  fl: number
  fr: number
  rl: number
  rr: number
}

export function createCar({ x, y, heading }: Pose): CarState {
  return {
    x,
    y,
    heading,
    speed: 0,
    lateral: 0,
    steer: 0,
    yawRate: 0,
    gripLoss: 0,
    rpm: 850,
    gear: 1,
    slip: 0,
    braking: false,
    pitch: 0,
    roll: 0,
    shiftTimer: 0,
    reverseTimer: 0,
    distance: 0,
    fl: 0,
    fr: 0,
    rl: 0,
    rr: 0,
  }
}

const surfaces = {
  asphalt: { grip: 1, rolling: 0.2, drag: 0 },
  grass: { grip: 0.46, rolling: 1.28, drag: 0.0078 },
  loose: { grip: 0.64, rolling: 0.72, drag: 0.003 },
}
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))
const approach = (x: number, target: number, rate: number, dt: number) =>
  x + (target - x) * (1 - Math.exp(-rate * dt))
const resist = (v: number, delta: number) => Math.sign(v) * Math.max(0, Math.abs(v) - delta)
const tau = Math.PI * 2

/** Advance the rear-drive bicycle model by one fixed step. Bearings increase clockwise. */
export function stepCar(
  s: CarState,
  input: Controls,
  id: VehicleId,
  surface: keyof typeof surfaces,
  dt: number,
) {
  const v = vehicles[id],
    ground = surfaces[surface]
  const grip = ground.grip * v.grip
  const initial = s.speed,
    speed = Math.abs(initial)
  const demand = Number(input.right) - Number(input.left)
  const maxSteer = v.steerLimit / (1 + (speed / 11) ** 1.56)
  s.steer = approach(s.steer, demand * maxSteer, demand ? 8.4 : 12, dt)
  s.gripLoss = approach(s.gripLoss, input.drift ? 1 : 0, input.drift ? 12 : 3.1, dt)

  // A held brake must first come to a physical stop. A short stationary dwell
  // separates an emergency stop from intentional reverse.
  const backward = input.brake && !input.gas
  const stopping = (input.brake && initial > 0) || (input.gas && initial < 0) || (input.gas && input.brake)
  s.reverseTimer = backward && initial <= 0 ? s.reverseTimer + dt : 0
  const reverse = backward && !stopping && (initial < 0 || s.reverseTimer >= 0.18)
  s.braking = stopping || input.drift || (input.brake && !reverse)
  const throttle = (input.gas || reverse) && !stopping
  s.shiftTimer = Math.max(0, s.shiftTimer - dt)
  const wheelRPM = (speed * 60) / (tau * v.radius)
  if (initial < 0 || reverse) {
    s.gear = -1
  } else {
    s.gear = Math.max(1, s.gear)
    const rpm = wheelRPM * v.ratios[s.gear - 1]
    if (s.shiftTimer === 0 && rpm > 6540 && s.gear < v.ratios.length) {
      s.gear++
      s.shiftTimer = 0.16
    } else if (s.shiftTimer === 0 && rpm < 3150 && s.gear > 1) {
      s.gear--
      s.shiftTimer = 0.12
    }
  }
  const acceleration = Math.min(grip * 9.81, v.thrust / v.mass)
  const resistance = ground.rolling + (ground.drag + v.drag / v.mass) * initial ** 2
  if (throttle) {
    const power = (s.shiftTimer > 0.05 ? 0.27 : 1) / (1 + speed / 48)
    s.speed += dt * acceleration * (reverse ? -0.57 : power)
  }
  const braking = stopping ? (v.brakeForce / v.mass) * ground.grip : 0
  s.speed = resist(s.speed, (braking + resistance + (input.drift ? 5.8 : 0)) * dt)
  s.speed = clamp(s.speed, -11, v.topSpeed)

  // Steer the chassis first, preserving the world velocity. Relax lateral slip
  // at a rate determined by the surface and how much rear grip was released.
  const drift = s.gripLoss * Math.min(1, speed / 5)
  const maxYaw = (grip * 11.8 + 6 * drift) / Math.max(4, speed)
  const bicycle = (Math.tan(s.steer) * s.speed) / v.wheelbase
  s.yawRate = approach(s.yawRate, clamp(bicycle * (1 + 0.72 * drift), -maxYaw, maxYaw), 11 - 6 * drift, dt)
  if (s.speed === 0 && Math.abs(s.lateral) < 0.02) s.yawRate = s.lateral = 0
  const rot = s.yawRate * dt
  const long = s.speed * Math.cos(rot) + s.lateral * Math.sin(rot)
  const side = s.lateral * Math.cos(rot) - s.speed * Math.sin(rot)
  s.speed = clamp(long, -11, v.topSpeed)
  s.lateral = side * Math.exp(-dt * grip * (13 - 11.9 * drift))
  s.heading = (tau + s.heading + rot) % tau
  const sin = Math.sin(s.heading),
    cos = Math.cos(s.heading)
  s.x += dt * (s.speed * sin + s.lateral * cos)
  s.y += dt * (s.speed * cos - s.lateral * sin)
  s.distance += Math.hypot(s.speed, s.lateral) * dt

  // Integrate four individual wheel distances. The outer wheel travels farther
  // in a bend, and the front pair also rolls through a larger turning radius.
  const ds = s.speed * dt,
    offset = rot * v.track * 0.5
  const lateralTurn = rot * v.wheelbase
  s.fl += Math.sign(ds) * Math.hypot(ds + offset, lateralTurn)
  s.fr += Math.sign(ds) * Math.hypot(ds - offset, lateralTurn)
  s.rl += ds + offset
  s.rr += ds - offset
  s.roll = approach(s.roll, v.roll * clamp((s.yawRate * s.speed) / 10, -1.2, 1.2), 8, dt)
  s.pitch = approach(s.pitch, v.roll * 0.66 * clamp((s.speed - initial) / (dt * 9), -1, 1), 8, dt)
  s.slip = clamp(Math.abs(s.lateral) / 4 + drift * 0.58 + (stopping ? 0.12 : 0) * Math.min(1, speed / 8), 0, 1)
  const ratio = v.ratios[Math.max(0, s.gear - 1)]
  const targetRPM = Math.max(850 + (throttle ? 900 : 0), wheelRPM * ratio) + (throttle ? drift * 1250 : 0)
  s.rpm = approach(s.rpm, Math.min(7200, targetRPM), 16, dt)
}
