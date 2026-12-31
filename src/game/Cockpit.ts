import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { CarState } from './CarPhysics'
import { vehicles, type VehicleId } from '../data/vehicles'

// The cabin is a separate near-field scene. Its depth range is independent
// of the city, so steering rim stitching and the bezels never clip into terrain.
export class Cockpit {
  private scene = new T.Scene()
  private camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 8)
  private rear = new T.PerspectiveCamera(18, 3.85, 0.18, 900)
  private mirror = new T.WebGLRenderTarget(416, 108)
  private rim = new T.Group()
  private binnacle = new T.Group()
  private glass = new T.Group()
  private pillars = [new T.Group(), new T.Group()]
  private panel = document.createElement('canvas')
  private cluster = new T.CanvasTexture(this.panel)
  private sun = new T.DirectionalLight(0xffeed4, 2.5)
  private accent = new T.MeshStandardMaterial({ roughness: 0.36, metalness: 0.4 })
  private last = ''
  private lastMirror = -Infinity
  private previous = new T.Vector3(Infinity, 0, 0)
  constructor() {
    const cabin = this.scene
    this.camera.position.z = 4
    this.sun.position.set(-2, 5, 1)
    cabin.add(
      this.sun,
      new T.HemisphereLight(0xc5d5ff, 0xa28d83, 1.2),
      this.binnacle,
      this.glass,
      ...this.pillars,
    )
    const leather = new T.MeshStandardMaterial({ color: 0x27292e, roughness: 0.66 })
    const rubber = new T.MeshStandardMaterial({ color: 0x111216, roughness: 0.84 })
    const silver = new T.MeshStandardMaterial({ color: 0x9a9da4, metalness: 0.34, roughness: 0.34 })
    const box = (
      parent: T.Object3D,
      m: T.Material,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      r = 0.01,
    ) => {
      const shape = new T.Mesh(new RoundedBoxGeometry(w, h, d, 2, r), m)
      shape.position.set(x, y, z)
      parent.add(shape)
      return shape
    }
    box(cabin, leather, 0, -0.92, -0.2, 7, 0.62, 0.73, 0.15)
    box(cabin, rubber, 0, -0.86, 0.17, 7, 0.12, 0.047)
    box(cabin, silver, 0, -0.788, 0.168, 7, 0.012, 0.04)
    box(cabin, this.accent, 0, -0.927, 0.16, 7, 0.012, 0.04)
    for (const side of [-1, 1]) {
      const column = this.pillars[(side + 1) / 2]
      box(column, rubber, 0, 0, 0, 0.138, 2.52, 0.19, 0.044)
      box(column, leather, side * 0.037, 0, 0.074, 0.152, 2.49, 0.15, 0.049)
      box(column, silver, -side * 0.06, 0, 0.095, 0.007, 2.44, 0.016)
      for (let i = 0; i < 12; i++)
        box(cabin, rubber, side * (0.73 + i * 0.04), -0.86, 0.185, 0.013, 0.101, 0.026, 0.004)
    }
    box(cabin, rubber, 0, 1.06, 0.1, 7, 0.142, 0.25)
    const b = this.binnacle
    box(b, rubber, 0, -0.842, 0.195, 1.06, 0.63, 0.37, 0.18)
    box(b, leather, 0, -0.716, 0.19, 1.09, 0.394, 0.32, 0.154)
    box(b, silver, 0, -0.854, 0.378, 0.79, 0.399, 0.03, 0.022)
    this.panel.width = 640
    this.panel.height = 312
    this.cluster.colorSpace = T.SRGBColorSpace
    this.cluster.generateMipmaps = false
    this.cluster.minFilter = T.LinearFilter
    const display = new T.Mesh(
      new T.PlaneGeometry(0.77, 0.379),
      new T.MeshBasicMaterial({ map: this.cluster }),
    )
    display.position.set(0, -0.854, 0.399)
    b.add(display)
    this.rim.position.set(0, -1.046, 0.59)
    this.rim.rotation.x = -0.27
    b.add(this.rim)
    this.rim.add(new T.Mesh(new T.TorusGeometry(0.443, 0.055, 14, 84), leather))
    const weave = new T.Mesh(new T.TorusGeometry(0.404, 0.004, 5, 84), silver)
    weave.position.z = 0.04
    this.rim.add(weave)
    for (const sign of [-1, 1]) {
      box(this.rim, rubber, 0.278 * sign, -0.021, 0.01, 0.28, 0.092, 0.063, 0.028).rotation.z = 0.214 * sign
      box(this.rim, silver, 0.282 * sign, -0.049, 0.041, 0.26, 0.013, 0.026).rotation.z = 0.214 * sign
      box(this.rim, rubber, sign * 0.29, 0.012, -0.08, 0.062, 0.247, 0.04, 0.017)
    }
    box(this.rim, this.accent, 0, 0.444, 0.002, 0.026, 0.108, 0.113, 0.025)
    box(this.rim, rubber, 0, -0.062, 0.041, 0.393, 0.284, 0.13, 0.087)
    box(this.rim, silver, 0, -0.255, 0.008, 0.071, 0.3, 0.066)
    const mirror = this.glass
    box(mirror, rubber, 0, 0.149, 0, 0.05, 0.25, 0.054)
    box(mirror, rubber, 0, 0, 0, 0.776, 0.227, 0.074, 0.039)
    box(mirror, silver, 0, 0, 0.034, 0.731, 0.196, 0.015)
    const rearView = new T.Mesh(
      new T.PlaneGeometry(0.718, 0.186),
      new T.MeshBasicMaterial({ map: this.mirror.texture, color: 0xeeffff }),
    )
    rearView.position.z = 0.045
    const uv = rearView.geometry.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i))
    mirror.add(rearView)
  }
  private instruments(p: CarState, lights: boolean, model: VehicleId) {
    const speed = Math.round(Math.abs(p.speed) * 3.6)
    const rev = Math.round(p.rpm / 50)
    const key = [speed, rev, lights, p.gear, model].join('/')
    if (key === this.last) return
    this.last = key
    const g = this.panel.getContext('2d')!
    const backing = g.createLinearGradient(0, 0, 0, 310)
    backing.addColorStop(0, '#17212d')
    backing.addColorStop(1, '#020305')
    g.fillStyle = backing
    g.fillRect(0, 0, 640, 312)
    g.textAlign = 'center'
    for (let i = 0; i < 38; i++) {
      g.fillStyle = i > rev / 4 ? '#35404b' : i >= 32 ? '#ff4c32' : '#bdefff'
      g.fillRect(76 + i * 13, 61 - i * 0.66, 9, 15 + i * 0.66)
    }
    g.fillStyle = '#f4ffff'
    g.font = 'bold 106px Arial'
    g.fillText(String(speed), 320, 184)
    g.fillStyle = '#afbec8'
    g.font = 'bold 27px Arial'
    g.fillText('km/h', 320, 221)
    g.fillText(model.toUpperCase(), 320, 271)
    g.fillStyle = '#f4faff'
    g.font = 'bold 49px Arial'
    g.fillText(p.gear < 0 ? 'R' : 'D' + p.gear, 493, 169)
    g.fillStyle = lights ? '#56e693' : '#84929c'
    g.font = 'bold 25px Arial'
    g.fillText(lights ? 'LIGHTS' : 'AUTO', 145, 162)
    this.cluster.needsUpdate = true
  }
  render(
    renderer: T.WebGLRenderer,
    city: T.Scene,
    p: CarState,
    height: number,
    model: VehicleId,
    night: number,
    lights: boolean,
    quality: number,
  ) {
    const aspect = renderer.domElement.width / renderer.domElement.height
    this.camera.left = -aspect
    this.camera.right = aspect
    this.camera.updateProjectionMatrix()
    this.pillars.forEach((g, i) => {
      const sign = i * 2 - 1
      g.rotation.z = sign * 0.31
      g.position.set(sign * (aspect + 0.111), 0.03, -0.39)
      g.visible = aspect > 1.05
    })
    this.binnacle.position.x = -0.072 * aspect
    this.rim.rotation.z = -p.steer * 9.3
    this.glass.position.set(Math.max(0, Math.min(0.47 * aspect, aspect - 0.43)), 0.835, 0)
    this.glass.scale.setScalar(Math.min(1, aspect * 1.19))
    this.sun.intensity = 2.7 - night * 2.32
    this.accent.color.setHex(vehicles[model].paint)
    this.instruments(p, lights, model)
    const now = performance.now()
    this.rear.position.set(p.x, height + vehicles[model].height - 0.13, -p.y)
    if (
      now - this.lastMirror > 1000 / [8, 15, 24, 30][quality] ||
      this.previous.distanceTo(this.rear.position) > 4
    ) {
      this.previous.copy(this.rear.position)
      this.lastMirror = now
      this.rear.rotation.set(-0.035, Math.PI - p.heading, 0, 'YXZ')
      renderer.setRenderTarget(this.mirror)
      renderer.clear()
      renderer.render(city, this.rear)
      renderer.setRenderTarget(null)
    }
    renderer.clearDepth()
    renderer.render(this.scene, this.camera)
  }
  dispose() {
    const materials = new Set<T.Material>()
    this.scene.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose()
        materials.add(o.material)
      }
    })
    materials.forEach((m) => m.dispose())
    this.cluster.dispose()
    this.mirror.dispose()
  }
}
