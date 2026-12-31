import * as T from 'three'
import { Face, Massing } from './FacadeGeometry'
import { decorate } from './Monuments'
import { elevation } from './Terrain'
import { distance, type Point } from '../map/Coordinates'

// Preserve the real separation and parallax of the two landmarks along
// Mashtots. These long-range meshes are replaced by the local footprint LOD.
export class Sightlines {
  readonly group = new T.Group()
  private material = new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true, fog: false })
  private hill = new T.Mesh(
    new T.PlaneGeometry(1792, 1792, 98, 98).rotateX(-Math.PI / 2),
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, fog: false }),
  )
  private anchors = [
    { id: 'r20960090', x: 705, y: 1610, group: new T.Group() },
    { id: 'w446861635', x: 1026, y: 1954, group: new T.Group() },
  ]
  constructor() {
    for (const a of this.anchors) {
      const m = new Massing()
      m.ground(elevation(a.x, a.y))
      if (a.id === 'w446861635') {
        const f = new Face(m, { x: 1015, y: 1964 }, { x: 1037, y: 1943 })
        f.box(f.len / 2, -14, 21, 18.1, 9.34, 19, 0x6c6055)
      }
      if (a.id === 'r20960090') {
        const f = new Face(m, { x: 687.27, y: 1625.09 }, { x: 723.24, y: 1590.09 })
        f.box(f.len / 2, -21, f.len, 42.7, 0.08, 34, 0xbeb7ac)
        f.box(f.len / 2, -24, f.len * 1.5, 22, 6, 24, 0x736b65)
        for (let i = 0; i < 9; i++) f.box(f.len / 2, -2.4 - i * 1.15, 26 + i, 1.2, 9 + i * 2, 5, 0x9e9a90)
      }
      decorate(m, a.id)
      for (const b of [m.stone, m.solid, m.glass, m.lit]) b.mesh(a.group, this.material, false)
      this.group.add(a.group)
    }
    const g = this.hill.geometry,
      attr = g.attributes.position
    const colors: number[] = []
    for (let i = 0; i < attr.count; i++) {
      const x = attr.getX(i) + 860,
        y = 1800 - attr.getZ(i)
      const fade = Math.max(0, Math.min(1, (y - 1150) / 480))
      // Continue the DEM down the slope, behind the museum and the avenue.
      attr.setXYZ(i, x, elevation(x, y) - 1.1 - 10 * (1 - fade) - Math.max(0, 1050 - y), -y)
      const c = new T.Color(y > 1750 ? 0x91917b : 0xa7a093)
      c.multiplyScalar(0.85 + 0.28 * Math.cos(x * 11.721 + y * 6.87) ** 2)
      colors.push(c.r, c.g, c.b)
    }
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    g.computeVertexNormals()
    this.group.add(this.hill)
    // Coarse, inferred patches of hillside vegetation following the DEM.
    const scrub = new Massing()
    for (let i = 0; i < 57; i++) {
      const x = 612 + i * 8.1
      for (let j = 0; j < 28; j++) {
        const y = 1640 + j * 13
        const seed = Math.sin(i * 32.963 + j * 3.45) * 0.5 + 0.5
        if (seed < 0.41 || Math.hypot(x - 1026, y - 1954) < 22) continue
        const f = new Face(scrub, { x, y }, { x: x + 1, y: y - 1 })
        f.column(
          0,
          elevation(x, y) - 5,
          5 + seed * 7,
          6 + seed * 7,
          0,
          seed > 0.73 ? 0x5a673f : 0x7f8158,
          2,
          0,
          5,
        )
      }
    }
    scrub.solid.mesh(this.group, this.material, false)
    for (const material of [this.material, this.hill.material])
      material.onBeforeCompile = (s) => {
        s.vertexShader = s.vertexShader.replace(
          '#include <project_vertex>',
          '#include <project_vertex>\n if(gl_Position.w>0.) gl_Position.z=min(gl_Position.z,gl_Position.w*.999997);',
        )
      }
    this.group.traverse((c) => (c.frustumCulled = false))
  }
  update(p: Point, r: number, night: number) {
    const inCorridor = p.y > 240 && p.y < 1585 && Math.abs(p.x - 0.915 * p.y + 765) < 230
    this.group.visible = inCorridor
    if (!inCorridor) return
    for (const a of this.anchors) a.group.visible = distance(a, p) > r
    this.hill.visible = true
    this.material.emissive.setScalar(0.047 * (1 - night))
    this.hill.material.emissive.setScalar(0.064 * (1 - night))
  }
  dispose() {
    this.group.traverse((c) => {
      if (c instanceof T.Mesh) c.geometry.dispose()
    })
    this.material.dispose()
    this.hill.material.dispose()
  }
}
