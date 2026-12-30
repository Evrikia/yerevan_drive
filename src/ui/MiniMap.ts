import { landmarks } from '../data/landmarks'
import type { WorldIndex } from '../map/WorldIndex'
import { toPoint, type Point, type Pose } from '../map/Coordinates'
const pins = landmarks.map(toPoint)
export function miniMap(canvas: HTMLCanvasElement, world: WorldIndex, pose: Pose) {
  const c = canvas.getContext('2d')!,
    w = canvas.width / 2
  c.setTransform(1, 0, 0, 1, w, w)
  c.fillStyle = '#171b22'
  c.fillRect(-w, -w, 2 * w, 2 * w)
  const s = w / 145
  c.scale(s, s)
  function path(points: Point[]) {
    points.forEach((p, i) => (i ? c.lineTo(p.x - pose.x, pose.y - p.y) : c.moveTo(p.x - pose.x, pose.y - p.y)))
  }
  for (const a of world.areas(pose, 160)) {
    c.fillStyle =
      a.kind === 'water' ? '#284961' : a.kind === 'park' || a.kind === 'forest' ? '#2f4a3c' : '#262b32'
    c.beginPath()
    a.rings.forEach(path)
    c.fill('evenodd')
  }
  c.lineCap = c.lineJoin = 'round'
  const roads = world.roads(pose, 160)
  for (const outside of [true, false])
    for (const r of roads) {
      c.beginPath()
      path(r.points)
      c.lineWidth = Math.max(3, r.width) + (outside ? 2.7 : 0)
      c.strokeStyle = outside
        ? '#0e1116'
        : r.kind === 'service'
          ? '#444850'
          : r.width >= 8
            ? '#a1a4aa'
            : '#686e78'
      c.stroke()
    }
  c.fillStyle = '#ffc044'
  c.strokeStyle = '#121416'
  c.lineWidth = 3
  for (const pin of pins) {
    c.beginPath()
    c.arc(pin.x - pose.x, pose.y - pin.y, 6, 0, Math.PI * 2)
    c.stroke()
    c.fill()
  }
  c.fillStyle = '#fff'
  c.font = 'bold 19px sans-serif'
  c.textAlign = 'center'
  c.strokeText('N', 0, -114)
  c.fillText('N', 0, -114)
  c.rotate(pose.heading)
  c.fillStyle = '#ffb935'
  c.lineWidth = 4
  c.strokeStyle = 'white'
  c.beginPath()
  c.moveTo(0, -18)
  c.lineTo(12, 13)
  c.lineTo(0, 8)
  c.lineTo(-12, 13)
  c.closePath()
  c.stroke()
  c.fill()
}
