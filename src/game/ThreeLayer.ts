import {
  MercatorCoordinate,
  type CustomRenderMethodInput,
  type Map,
  type CustomLayerInterface,
} from 'maplibre-gl'
import * as T from 'three'
import { metersPerWorld, origin, lngLat } from '../map/Coordinates'
import type { WorldIndex } from '../map/WorldIndex'
import { Architecture } from './Architecture'
import { Atmosphere, type Time } from './Atmosphere'
import { CarMesh } from './CarMesh'
import type { VehicleId } from '../data/vehicles'
import type { CarState } from './CarPhysics'
import { elevation, slope } from './Terrain'
import { Streets } from './Streets'

export class ThreeLayer implements CustomLayerInterface {
  readonly id = 'drive'
  readonly type = 'custom'
  readonly renderingMode = '3d'
  readonly scene = new T.Scene()
  readonly camera = new T.Camera()
  private renderer!: T.WebGLRenderer
  private map!: Map
  private car: CarMesh
  private idCar: VehicleId
  private atmosphere = new Atmosphere(this.scene)
  private buildings: Architecture
  private streets: Streets
  private origin = MercatorCoordinate.fromLngLat(lngLat(origin))
  private local = new T.Matrix4()
  private combined = new T.Matrix4()
  frame?: {
    pose: CarState
    dt: number
    model: VehicleId
    hood: boolean
    headlights: boolean
    time: Time
    quality: 0 | 1 | 2
  }
  ready = false
  constructor(world: WorldIndex, model: VehicleId) {
    this.idCar = model
    this.car = new CarMesh(model)
    this.buildings = new Architecture(world)
    this.streets = new Streets(world)
    this.scene.add(this.streets.group, this.buildings.group, this.car.group)
    this.camera.matrixAutoUpdate = false
    this.camera.matrixWorldAutoUpdate = false
  }
  onAdd(map: Map, gl: WebGLRenderingContext | WebGL2RenderingContext) {
    this.map = map
    this.renderer = new T.WebGLRenderer({ canvas: map.getCanvas(), context: gl })
    this.renderer.autoClear = false
    this.renderer.shadowMap.type = T.PCFShadowMap
  }
  render(gl: WebGLRenderingContext | WebGL2RenderingContext, info: CustomRenderMethodInput) {
    if (!this.frame) return
    const { pose: p, dt, model, hood, headlights, time, quality } = this.frame
    const altitude = elevation(p.x, p.y)
    const s = 1 / metersPerWorld
    const z = MercatorCoordinate.fromLngLat(this.map.getCenter()).meterInMercatorCoordinateUnits()
    // Local frames use EPSG:3857's sphere for x/y and MapLibre's mean Earth
    // radius for altitude. Public projection data is in CSS pixels at this zoom.
    this.local.set(s, 0, 0, this.origin.x, 0, 0, s, this.origin.y, 0, z, 0, -z * altitude, 0, 0, 0, 1)
    const ppm = 512 * 2 ** this.map.getZoom() * s
    this.combined
      .fromArray(info.defaultProjectionData.mainMatrix)
      .multiply(this.local)
      .multiplyScalar(1 / ppm)
    const camera = this.camera
    camera.projectionMatrix.fromArray(info.projectionMatrix)
    camera.projectionMatrix.elements[14] /= ppm
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    camera.matrixWorldInverse.multiplyMatrices(camera.projectionMatrixInverse, this.combined)
    camera.matrixWorld.copy(camera.matrixWorldInverse).invert()
    camera.position.setFromMatrixPosition(camera.matrixWorld)
    if (model !== this.idCar) {
      this.car.dispose()
      this.idCar = model
      this.car = new CarMesh(model)
      this.scene.add(this.car.group)
    }
    this.atmosphere.update(p, time, dt, quality, camera)
    const night = this.atmosphere.night
    this.streets.update(p, quality, night)
    this.buildings.update(p, quality, night)
    this.car.group.position.set(p.x, altitude + 0.006, -p.y)
    this.car.group.rotation.set(slope(p, p.heading), -p.heading, slope(p, p.heading + Math.PI / 2, 0.82), 'YXZ')
    this.car.update(p, dt, headlights, night, hood)
    const renderer = this.renderer
    renderer.resetState()
    renderer.setViewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
    renderer.shadowMap.enabled = quality > 0
    renderer.render(this.scene, camera)
    renderer.resetState()
    this.ready = this.streets.ready(p)
  }
  stats() {
    return { ...this.renderer.info.memory, ...this.renderer.info.render }
  }
  onRemove() {
    this.car.dispose()
    this.atmosphere.dispose()
    this.buildings.dispose()
    this.streets.dispose()
    this.renderer?.dispose()
  }
}
