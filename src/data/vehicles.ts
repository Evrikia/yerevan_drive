// SI units except for the integer paint colour and the gear ratios.
export type VehicleId = 'Sedan' | 'Sports Coupe' | 'SUV'
export interface Vehicle {
  length: number
  width: number
  height: number
  wheelbase: number
  track: number
  radius: number
  mass: number
  thrust: number
  brakeForce: number
  drag: number
  topSpeed: number
  steerLimit: number
  grip: number
  roll: number
  paint: number
  ratios: readonly number[]
}
export const vehicles: Record<VehicleId, Vehicle> = {
  Sedan: {
    length: 4.78,
    width: 1.87,
    height: 1.46,
    wheelbase: 2.84,
    track: 1.6,
    radius: 0.336,
    mass: 1540,
    thrust: 8450,
    brakeForce: 16100,
    drag: 0.48,
    topSpeed: 58.3,
    steerLimit: 0.6,
    grip: 1.0,
    roll: 0.044,
    paint: 0xe3e9ef,
    ratios: [14.6, 9.7, 6.9, 5.25, 4.25, 3.45],
  },
  'Sports Coupe': {
    length: 4.54,
    width: 1.96,
    height: 1.305,
    wheelbase: 2.69,
    track: 1.65,
    radius: 0.351,
    mass: 1380,
    thrust: 11300,
    brakeForce: 17100,
    drag: 0.44,
    topSpeed: 76.4,
    steerLimit: 0.56,
    grip: 1.16,
    roll: 0.029,
    paint: 0xe61716,
    ratios: [15.3, 10.1, 7.25, 5.6, 4.55, 3.68, 3.03],
  },
  SUV: {
    length: 4.94,
    width: 2.0,
    height: 1.79,
    wheelbase: 2.96,
    track: 1.7,
    radius: 0.39,
    mass: 2190,
    thrust: 10100,
    brakeForce: 21100,
    drag: 0.73,
    topSpeed: 52.8,
    steerLimit: 0.58,
    grip: 0.92,
    roll: 0.067,
    paint: 0x2766aa,
    ratios: [17.8, 11.6, 8.2, 6.2, 5.05, 4.12],
  },
}
