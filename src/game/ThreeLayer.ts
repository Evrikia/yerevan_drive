import { Cockpit } from './Cockpit'
import { StreetLens } from './StreetLens'
import { pilotBlend } from './Mashtots'
import {
  MercatorCoordinate,
  type CustomRenderMethodInput,
  type Map,
  type CustomLayerInterface,
} from 'maplibre-gl'
import * as T from 'three'
import { Sightlines } from './Sightlines'
import { metersPerWorld, origin, lngLat } from '../map/Coordinates'
import type { WorldIndex } from '../map/WorldIndex'
import { Architecture } from './Architecture'
import { Atmosphere, type Time } from './Atmosphere'
import { CarMesh } from './CarMesh'
import type { VehicleId } from '../data/vehicles'
import type { CarState } from './CarPhysics'
import { roadBed, grade } from './RoadProfile'
import { Streets } from './Streets'

export class ThreeLayer implements CustomLayerInterface {
  readonly id = 'drive'
  readonly type = 'custom'
  readonly renderingMode = '3d'
  readonly scene = new T.Scene()
  readonly camera = new T.Camera()
  private renderer!: T.WebGLRenderer
  private map!: Map
  private cockpit?: Cockpit
  private lens = new StreetLens()
  private skyline = new Sightlines()
  inspect?: (cam: T.Camera) => void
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
    driver: boolean
    wet: boolean
    driving: boolean
    cockpit: boolean
    headlights: boolean
    time: Time
    quality: 0 | 1 | 2 | 3
  }
  ready = false
  private beams = [-1, 1].map((side) => {
    const light = new T.SpotLight(0xfff2dc, 0, 48, 0.36, 0.69, 1.72)
    light.position.set(side * 0.68, 0.68, -2.45)
    light.target.position.set(side * 1.4, -0.3, -23)
    return light
  })
  private mount() {
    for (const light of this.beams) this.car.group.add(light, light.target)
  }
  constructor(
    private world: WorldIndex,
    model: VehicleId,
  ) {
    this.idCar = model
    this.car = new CarMesh(model)
    this.buildings = new Architecture(world)
    this.streets = new Streets(world)
    this.mount()
    this.scene.add(this.skyline.group, this.streets.group, this.buildings.group, this.car.group)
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
    const surface = roadBed(this.world, p),
      altitude = surface(p.x, p.y)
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
      this.mount()
      this.scene.add(this.car.group)
    }
    if (import.meta.env.DEV) {
      this.car.group.visible = !this.inspect
      this.inspect?.(camera)
    }
    this.atmosphere.update(p, time, dt, quality)
    const night = this.atmosphere.night
    this.streets.update(p, quality, night, this.frame.driving ? dt : 0)
    this.buildings.update(p, quality, night)
    this.buildings.cull(camera.position)
    this.skyline.update(p, [236, 298, 340, 390][quality], night)
    this.car.group.position.set(p.x, altitude + 0.006, -p.y)
    this.car.group.rotation.set(
      grade(this.world, p, p.heading),
      -p.heading,
      grade(this.world, p, p.heading + Math.PI / 2, 0.82),
      'YXZ',
    )
    this.car.probe.update(this.world, p, altitude, quality)
    this.car.update(p, dt, headlights, night, hood, surface, this.frame.driver)
    for (const light of this.beams) light.intensity = headlights ? 12 + night * 92 : 0
    const renderer = this.renderer
    renderer.resetState()
    renderer.setViewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
    // The optical audit pose can face across the map projection. Its sky
    // must not inherit terrain depth from the unrelated driving camera.
    if (this.inspect) renderer.clearDepth()
    renderer.shadowMap.enabled = quality > 0
    const blend = pilotBlend(p)
    renderer.info.autoReset = false
    renderer.info.reset()
    renderer.shadowMap.autoUpdate = false
    renderer.shadowMap.needsUpdate = quality > 0
    this.streets.reflection.update(
      renderer,
      this.scene,
      camera,
      this.streets.group,
      p,
      quality,
      this.frame.wet && blend > 0,
    )
    this.lens.render(renderer, this.scene, camera, blend, this.frame.driving ? p.speed : 0, night, quality)
    if (this.frame.cockpit && !this.inspect) {
      this.cockpit ??= new Cockpit()
      this.cockpit.render(renderer, this.scene, p, altitude, model, night, headlights, quality)
    }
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
    this.cockpit?.dispose()
    this.lens.dispose()
    this.skyline.dispose()
    this.renderer?.dispose()
  }
}
