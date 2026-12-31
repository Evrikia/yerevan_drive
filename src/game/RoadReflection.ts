import * as T from 'three'
import { elevation } from './Terrain'
import type { Point } from '../map/Coordinates'

// Reflect the complete optical transform across the local tangent plane of
// the DEM. The extra flip restores winding for the reflected camera.
export class RoadReflection {
  readonly film = { value: 0 }
  readonly image = { value: null as T.Texture | null }
  readonly project = { value: new T.Matrix4() }
  readonly strength = { value: 0 }
  private target?: T.WebGLRenderTarget
  private reflected = new T.Camera()
  private normal = new T.Vector3()
  private flip = new T.Matrix4().makeScale(-1, 1, 1)
  private plane = new T.Matrix4()
  private yFlip = new T.Matrix4().makeScale(1, -1, 1)
  update(
    renderer: T.WebGLRenderer,
    scene: T.Scene,
    camera: T.Camera,
    ground: T.Group,
    p: Point,
    quality: number,
    wet: boolean,
  ) {
    this.film.value = wet ? 1 : 0
    this.strength.value = 0
    if (!wet || quality === 0) return
    const w = [0, 320, 480, 640][quality]
    const size = renderer.getDrawingBufferSize(new T.Vector2())
    const h = Math.round((w * size.y) / Math.max(1, size.x))
    this.target ??= new T.WebGLRenderTarget(w, h)
    this.target.setSize(w, Math.max(h, 1))
    const mirror = this.reflected
    const x = p.x,
      y = p.y,
      z = elevation(x, y)
    const n = this.normal
      .set(
        (elevation(x - 2, y) - elevation(x + 2, y)) / 4,
        1,
        (elevation(x, y + 2) - elevation(x, y - 2)) / 4,
      )
      .normalize()
    const tangent = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), n)
    this.plane.makeRotationFromQuaternion(tangent).setPosition(x, z, -y)
    mirror.matrixAutoUpdate = mirror.matrixWorldAutoUpdate = false
    mirror.matrixWorld
      .copy(this.plane)
      .multiply(this.yFlip)
      .multiply(this.plane.invert())
      .multiply(camera.matrixWorld)
      .multiply(this.flip)
    mirror.matrixWorldInverse.copy(mirror.matrixWorld).invert()
    mirror.projectionMatrix.multiplyMatrices(this.flip, camera.projectionMatrix).multiply(this.flip)
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert()
    mirror.position.setFromMatrixPosition(mirror.matrixWorld)
    this.project.value.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse)
    const old = ground.visible
    ground.visible = false
    renderer.setRenderTarget(this.target)
    renderer.clear()
    renderer.render(scene, mirror)
    renderer.setRenderTarget(null)
    ground.visible = old
    this.image.value = this.target.texture
    this.strength.value = 1
  }
  dispose() {
    this.target?.dispose()
  }
}
