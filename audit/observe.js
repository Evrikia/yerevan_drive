// Vite dev only. Project a freely oriented optical camera in the same
// metric scene. The game world and WebGL context remain the originals.
import { toPoint, radians } from '../src/map/Coordinates.ts'
import { elevation } from '../src/game/Terrain.ts'
import { roadBed } from '../src/game/RoadProfile.ts'
import { insideBounds } from '../src/map/WorldIndex.ts'

export async function observe(view) {
  const d = window.drive
  if (!d) throw Error('Start with npm run dev')
  const p = { ...toPoint(view), heading: view.heading * radians }
  if (!insideBounds(p)) throw Error('Choose a position in the driving area')
  if (!d.playing()) d.act('close')
  d.act('time:' + view.lighting)
  d.act('pause')
  await d.world.load(p)
  const z = view.altitude ?? roadBed(d.world, p)(p.x, p.y) + view.eye
  const start = performance.now()
  for (const id of ['building-3d', 'park', 'water', 'roads'])
    d.map.setLayoutProperty(id, 'visibility', 'none')
  d.game.teleport(p)
  d.camera.reset = true
  d.layer.inspect = (cam) => {
    const m = cam.matrixWorld,
      rot = m.clone()
    m.makeRotationY(-p.heading)
      .multiply(rot.makeRotationX(view.pitch * radians))
      .multiply(rot.makeRotationZ(view.roll * radians))
    m.setPosition(p.x, z, -p.y)
    cam.position.setFromMatrixPosition(m)
    cam.matrixWorldInverse.copy(m).invert()
    const h = 0.12 * Math.tan((view.fov * radians) / 2),
      w = (h * view.width) / view.height
    cam.projectionMatrix.makePerspective(-w, w, h, -h, 0.12, 4200)
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
  }
  await new Promise((resolve, reject) => {
    function check() {
      if (performance.now() - start > 90000) return reject(Error('Scene timed out'))
      const st = d.layer.streets
      if (
        d.layer.frame.pose === d.game.current &&
        !d.camera.reset &&
        !st.busy &&
        !st.current &&
        d.layer.ready &&
        performance.now() - start > 1250
      )
        resolve()
      else requestAnimationFrame(check)
    }
    check()
  })
  const frame = await new Promise((resolve) => {
    d.map.once('render', () => resolve(d.map.getCanvas().toDataURL('image/jpeg', 0.96)))
    d.map.triggerRepaint()
  })
  return {
    frame,
    metadata: {
      ...view,
      quality: d.prefs.quality,
      altitude: z,
      terrain: elevation(p.x, p.y),
      width: innerWidth,
      height: innerHeight,
      buffer: [d.map.getCanvas().width, d.map.getCanvas().height],
    },
  }
}
