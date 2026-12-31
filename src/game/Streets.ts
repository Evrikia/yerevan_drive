import { RoadReflection } from './RoadReflection'
import * as T from 'three'
import { structures } from './Structures'
import { distance, type Point } from '../map/Coordinates'
import type { WorldIndex } from '../map/WorldIndex'
import { elevation } from './Terrain'
import type { Detail, RoadBatch, SurfaceName } from './RoadMeshBuilder'

function texture(name: string, map = 'diff') {
  const t = new T.TextureLoader().load(import.meta.env.BASE_URL + 'textures/' + name + '_' + map + '_1k.jpg')
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = 4
  if (map === 'diff') t.colorSpace = T.SRGBColorSpace
  return t
}
function painted(fn: (ctx: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 256
  fn(c.getContext('2d')!)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}
function paving(name: string, tint: number, rich = true) {
  const m = new T.MeshStandardMaterial({
    map: texture(name),
    color: tint,
    side: T.DoubleSide,
    roughness: 0.95,
  })
  if (rich) {
    m.roughnessMap = texture(name, 'arm')
    m.aoMap = m.roughnessMap
    m.normalMap = texture(name, 'nor_gl')
    m.normalScale.set(0.44, 0.44)
  }
  return m
}

class Materials {
  asphalt = paving('asphalt_04', 0x90929a)
  walkway = paving('concrete_pavement', 0xe5cfb4, false)
  cover = new T.MeshStandardMaterial({
    side: T.DoubleSide,
    alphaTest: 0.45,
    metalness: 0.52,
    roughness: 0.75,
    map: painted((c) => {
      c.beginPath()
      c.arc(128, 128, 126, 0, 2 * Math.PI)
      c.clip()
      c.fillStyle = '#342f2c'
      c.fillRect(0, 0, 256, 256)
      c.strokeStyle = '#887c70'
      c.lineWidth = 4
      for (let j = 12; j <= 120; j += 11) {
        c.beginPath()
        c.arc(128, 128, j, 0, Math.PI * 2)
        c.stroke()
      }
      for (let j = 0; j < 18; j++) {
        const a = (j * Math.PI) / 9
        c.beginPath()
        c.moveTo(128, 128)
        c.lineTo(128 + 110 * Math.cos(a), 128 + 110 * Math.sin(a))
        c.stroke()
      }
    }),
  })
  paving = paving('cobblestone_floor_01', 0xfbe6d4, false)
  sidewalk = paving('concrete_pavement', 0xfff4e7)
  gravel = paving('gravel_floor', 0x988e85, false)
  ground = paving('concrete_pavement', 0xb7b0a6, false)
  park = paving('rocky_terrain_02', 0xaabc8a, false)
  paint = new T.MeshStandardMaterial({
    map: texture('asphalt_04'),
    side: T.DoubleSide,
    roughness: 0.9,
    color: new T.Color(2.7, 2.65, 2.48),
  })
  curb = new T.MeshLambertMaterial({ color: 0xbab0a1, side: T.DoubleSide })
  water = new T.MeshStandardMaterial({ color: 0x46878b, roughness: 0.2, metalness: 0.35, side: T.DoubleSide })
  steel = new T.MeshStandardMaterial({ color: 0x3b3d40, roughness: 0.38, metalness: 0.55 })
  brass = new T.MeshStandardMaterial({ color: 0x997550, metalness: 0.58 })
  cream = new T.MeshStandardMaterial({ color: 0xeee1c8 })
  led = new T.MeshBasicMaterial({ color: 0xffda9e })
  red = new T.MeshBasicMaterial({ color: 0xd63d30 })
  green = new T.MeshBasicMaterial({ color: 0x39f5a3 })
  blue = new T.MeshBasicMaterial({ color: 0x134ea8 })
  amber = new T.MeshBasicMaterial({ color: 0xf89316 })
  drain = new T.MeshLambertMaterial({
    side: T.DoubleSide,
    map: painted((c) => {
      c.fillStyle = '#514b44'
      c.fillRect(0, 0, 256, 256)
      c.fillStyle = '#1d1d1a'
      for (let i = 0; i < 10; i++) c.fillRect(16, 12 + i * 24, 224, 15)
    }),
  })
  arrow = new T.MeshLambertMaterial({
    side: T.DoubleSide,
    transparent: true,
    map: painted((c) => {
      c.fillStyle = '#ccc6b6'
      c.beginPath()
      c.moveTo(128, 0)
      c.lineTo(0, 100)
      c.lineTo(100, 68)
      c.lineTo(100, 256)
      c.lineTo(156, 256)
      c.lineTo(156, 68)
      c.lineTo(256, 100)
      c.fill()
    }),
  })
  throughRight = new T.MeshLambertMaterial({
    side: T.DoubleSide,
    alphaTest: 0.38,
    map: painted((c) => {
      c.fillStyle = '#d6d2c3'
      c.fill(
        new Path2D(
          'M82 0 L6 88 L63 61 V251 H101 V164 L168 118 H188 L160 147 L252 105 L164 65 L189 94 H154 L101 130 V61 L156 88 Z',
        ),
      )
    }),
  })
  signalStop = new T.MeshBasicMaterial()
  signalWait = new T.MeshBasicMaterial()
  signalGo = new T.MeshBasicMaterial()
  shelter = new T.MeshStandardMaterial({
    color: 0x799698,
    transparent: true,
    opacity: 0.44,
    roughness: 0.15,
    metalness: 0.38,
    depthWrite: false,
  })
  pool = new T.MeshBasicMaterial({
    map: painted((c) => {
      const grad = c.createRadialGradient(128, 128, 0, 128, 128, 128)
      grad.addColorStop(0, '#ffcc83')
      grad.addColorStop(0.46, '#d6844760')
      grad.addColorStop(1, '#cc701200')
      c.fillStyle = grad
      c.fillRect(0, 0, 256, 256)
    }),
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  sign = new T.MeshBasicMaterial({
    side: T.DoubleSide,
    map: painted((c) => {
      c.fillStyle = '#fff'
      c.fillRect(0, 0, 256, 256)
      c.fillStyle = '#114591'
      c.fillRect(7, 7, 242, 242)
      c.fillStyle = '#fff'
      c.beginPath()
      c.moveTo(128, 24)
      c.lineTo(235, 222)
      c.lineTo(20, 222)
      c.fill()
      c.strokeStyle = '#181b21'
      c.lineWidth = 14
      c.beginPath()
      c.arc(144, 99, 9, 0, 7)
      c.stroke()
      c.beginPath()
      c.moveTo(115, 204)
      c.lineTo(147, 158)
      c.lineTo(128, 117)
      c.lineTo(98, 156)
      c.stroke()
      c.beginPath()
      c.moveTo(162, 206)
      c.lineTo(126, 162)
      c.lineTo(129, 118)
      c.lineTo(159, 140)
      c.stroke()
    }),
  })
  constructor(reflection: RoadReflection) {
    this.paint.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        '#include <map_fragment>',
        `
    #include <map_fragment>
    float grain=texture2D(map,vMapUv*4.25).r;
    float erosion=smoothstep(.08,.26,grain)*.49+.51;
    diffuseColor.rgb*=erosion;
    `,
      )
    }
    const worn = texture('asphalt_02')
    this.asphalt.onBeforeCompile = (shader) => {
      shader.uniforms.wornRoad = { value: worn }
      shader.uniforms.roadFilm = reflection.film
      shader.uniforms.reflectedScene = reflection.image
      shader.uniforms.reflectedProjection = reflection.project
      shader.uniforms.reflectStrength = reflection.strength
      shader.vertexShader =
        'varying vec3 roadPosition;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n roadPosition=position;',
        )

      shader.fragmentShader =
        'varying vec3 roadPosition;uniform sampler2D wornRoad,reflectedScene;uniform float roadFilm,reflectStrength; uniform mat4 reflectedProjection;\n' +
        shader.fragmentShader
          .replace(
            '#include <map_fragment>',
            `
    #include <map_fragment>
    vec3 alt=texture2D(wornRoad, vMapUv*1.46).rgb;
    float macro=texture2D(map,vMapUv*.221).r;
    diffuseColor.rgb*=.62+macro*1.65;
    diffuseColor.rgb=mix(diffuseColor.rgb,alt*vec3(.45,.46,.49),smoothstep(.15,.36,macro)*.76);
    // Utility cuts with a fine asphalt seam. Coordinates stay fixed across
    // mesh rebuilds and origin changes, including the negative half of town.
    vec2 cell=mat2(.8,.6,-.6,.8)*vMapUv*.68;
    vec2 id=floor(cell);
    float k=fract(67.317*fract(dot(id,vec2(.0753,.0129))));
    vec2 d=abs(fract(cell)-.5)-vec2(.037+.18*k,.081+.24*k);
    float sd=max(d.x,d.y)+.012*(alt.r-.2);
    float aa=max(.0018,fwidth(sd));
    float cut=step(.94,k)*(1.-smoothstep(-aa,aa,sd));
    float seam=step(.94,k)*(1.-smoothstep(.001,.004+aa,abs(sd)));
    diffuseColor.rgb*=1.-.26*cut-.29*seam;
    vec2 local=roadPosition.xz*vec2(1.,-1.)-vec2(-211.42,587.36);
    vec2 avenue=mat2(.67568,.73719,.73719,-.67568)*local;
    float strip=(1.-smoothstep(144.,149.,abs(avenue.x-146.75)))*(1.-smoothstep(10.9,11.6,abs(avenue.y+5.5)));
    float lane=abs(fract((avenue.y-.28-.117*sin(avenue.x*.056))/3.8+.5)-.5)*3.8;
    float tracks=1.-smoothstep(.08,.47,abs(lane-.78));
    float grit=texture2D(map,vMapUv*5.73).g;
    float wetness=roadFilm*strip*clamp(.49+macro*4.1-.26*tracks-.21*cut,.24,1.);
    diffuseColor.rgb*=mix(vec3(1.),vec3(1.49,1.38,1.23)*(.97+grit*.65-tracks*.121),strip)*(1.-wetness*.56);
   `,
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `
        #include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.093+grit*.36,wetness);
      `,
          )
          .replace(
            '#include <opaque_fragment>',
            `
        if(wetness>.02){
          float fres=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),3.);
          vec3 wetLight=vec3(.12,.155,.19);
          if(reflectStrength>.5){
            vec4 projected=reflectedProjection*vec4(roadPosition,1.);
            vec2 coord=projected.xy/projected.w*.5+.5;
            coord+=vec2(alt.r-.12,grit-.12)*vec2(.015,.061);
            wetLight=texture2D(reflectedScene,clamp(coord,.002,.998)).rgb;
          }
          outgoingLight=mix(outgoingLight,wetLight,wetness*(.11+.37*fres)*(1.-smoothstep(26.,88.,length(vViewPosition))));
        }
        #include <opaque_fragment>
      `,
          )
    }
    this.asphalt.userData.extra = worn
  }
  dispose() {
    for (const m of Object.values(this) as T.Material[]) {
      for (const t of Object.values(m)) if (t instanceof T.Texture) t.dispose()
      m.userData.extra?.dispose()
      m.dispose()
    }
  }
}

function fixtures(group: T.Group, m: Materials, items: Detail[]) {
  const proto = {
    pole: new T.CylinderGeometry(0.7, 1, 1, 10),
    lamp: new T.SphereGeometry(1, 10, 8),
    box: new T.BoxGeometry(),
    pool: new T.PlaneGeometry().rotateX(-Math.PI / 2),
    sign: new T.PlaneGeometry(),
  }
  const batches = new Map<T.Material, Map<T.BufferGeometry, T.Matrix4[]>>()
  const basis = new T.Object3D(),
    local = new T.Object3D()
  function add(
    geo: keyof typeof proto,
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rz = 0,
  ) {
    local.position.set(x, y, z)
    local.rotation.set(0, 0, rz)
    local.scale.set(w, h, d)
    local.updateMatrix()
    if (!batches.has(mat)) batches.set(mat, new Map())
    const byGeo = batches.get(mat)!,
      source = proto[geo]
    if (!byGeo.has(source)) byGeo.set(source, [])
    byGeo.get(source)!.push(new T.Matrix4().multiplyMatrices(basis.matrix, local.matrix))
  }
  for (const { point: q, kind, a } of items) {
    basis.position.set(q.x, elevation(q.x, q.y), -q.y)
    basis.rotation.y = -a
    basis.updateMatrix()
    if (kind === 'suspended') {
      add('box', m.steel, 0, 6.58, 0, 0.06, 0.89, 0.06)
      add('box', m.steel, 0, 5.79, 0, 0.51, 1.42, 0.32)
      for (const [i, bulb] of [m.signalStop, m.signalWait, m.signalGo].entries()) {
        add('box', m.steel, 0, 6.39 - 0.398 * i, 0.25, 0.38, 0.043, 0.31)
        add('lamp', bulb, 0, 6.19 - 0.398 * i, 0.177, 0.151, 0.151, 0.045)
      }
    } else if (kind === 'avenueLamp') {
      add('box', m.steel, 0, 6.34, 0, 0.46, 0.16, 0.73)
      add('lamp', m.led, 0, 6.25, 0, 0.192, 0.086, 0.323)
      add('box', m.steel, 0, 6.81, 0, 0.037, 0.84, 0.037)
      add('pool', m.pool, 0, 0.14, 0, 10, 1, 13)
    } else if (kind === 'light') {
      add('pole', m.steel, 0, 3.55, 0, 0.093, 7.3, 0.093)
      add('pole', m.steel, 0, 0.68, 0, 0.2, 1.32, 0.2)
      for (const y of [1.21, 5.65, 6.89]) add('pole', m.brass, 0, y, 0, 0.14, 0.13, 0.14)
      const square = Math.hypot(q.x, q.y) < 137
      for (const s of square ? [-1, 1] : [-1]) {
        add('pole', m.steel, 0.68 * s, 6.6, 0, 0.06, 1.52, 0.061, -s * 1.14)
        add('pole', m.steel, 1.36 * s, 7.12, 0, 0.062, 0.5, 0.062)
        add('pole', m.steel, 1.36 * s, 7.31, 0, 0.31, 0.12, 0.31)
        add('lamp', m.led, 1.36 * s, 7.61, 0, 0.264, 0.35, 0.264)
        add('pole', m.steel, 1.36 * s, 7.94, 0, 0.24, 0.12, 0.24)
        add('lamp', m.brass, 1.36 * s, 8.08, 0, 0.058, 0.14, 0.058)
      }
      if (square) {
        add('box', m.steel, 0.47, 5.54, 0, 1, 0.036, 0.05)
        for (const [i, mat] of [m.red, m.blue, m.amber].entries())
          add('box', mat, 0.51, 5.25 - i * 0.55, 0, 0.82, 0.554, 0.024)
      }
      add('pool', m.pool, -2, 0.17, 0, 14, 1, 15)
    } else if (kind === 'bridge') {
      add('box', m.steel, 0, 0.47, 0, 0.13, 0.96, 0.13)
      add('box', m.cream, 0, 0.77, 0, 0.14, 0.27, 3.15)
    } else if (kind === 'bus_stop') {
      for (const x of [-1.45, 1.45]) add('box', m.steel, x, 1.26, 0, 0.081, 2.6, 0.083)
      add('box', m.shelter, 0, 1.37, -0.34, 2.87, 2.28, 0.062)
      for (const x of [-1.45, 1.45]) add('box', m.shelter, x, 1.35, 0.12, 0.056, 2.22, 0.95)
      for (const y of [0.24, 1.03, 2.49]) add('box', m.steel, 0, y, -0.32, 2.94, 0.055, 0.08)
      add('box', m.blue, 0, 2.61, 0, 3.5, 0.16, 1.46)
      add('box', m.brass, 0, 0.54, 0, 2.7, 0.12, 0.5)
      add('box', m.steel, 0, 0.3, 0, 1.8, 0.6, 0.15)
    } else if (kind === 'traffic_signals') {
      add('pole', m.steel, 0, 1.8, 0, 0.071, 3.7, 0.071)
      add('box', m.steel, 0, 3.49, 0, 0.44, 1.28, 0.28)
      for (let i = 0; i < 3; i++)
        add('lamp', i === 2 ? m.green : m.steel, 0, 3.87 - i * 0.38, 0.15, 0.146, 0.146, 0.056)
    } else {
      add('pole', m.steel, 0, 1.38, 0, 0.045, 2.76, 0.045)
      add('sign', m.sign, 0, 2.86, 0.06, 0.77, 0.77, 1)
    }
  }
  for (const [mat, source] of batches)
    for (const [geo, transforms] of source) {
      const mesh = new T.InstancedMesh(geo, mat, transforms.length)
      mesh.castShadow = mat !== m.pool
      transforms.forEach((t, i) => mesh.setMatrixAt(i, t))
      group.add(mesh)
    }
}
function clear(g: T.Group) {
  for (const child of g.children)
    if (child instanceof T.Mesh) {
      child.geometry.dispose()
      if (child instanceof T.InstancedMesh) child.dispose()
    }
  g.clear()
}
export class Streets {
  readonly group = new T.Group()
  readonly reflection = new RoadReflection()
  readonly mats = new Materials(this.reflection)
  private cycle = 0
  private lowGround = new T.MeshLambertMaterial({ map: this.mats.ground.map, color: 0xb7b0a6 })
  private worker = new Worker(new URL('./road.worker.ts', import.meta.url), { type: 'module' })
  private center: Point = { x: Infinity, y: Infinity }
  private busy = false
  private quality = -1
  private cheap = new Map<SurfaceName, T.MeshLambertMaterial>()
  private current?: RoadBatch
  private pending?: Point
  constructor(private world: WorldIndex) {
    this.worker.onmessage = ({ data }) => {
      this.current = data
      this.busy = false
    }
    this.worker.onerror = () => {
      this.busy = false
      this.quality = -1
    }
  }
  update(p: Point, quality: number, night: number, dt = 0) {
    this.cycle = (this.cycle + dt) % 50
    this.mats.signalGo.color.setHex(this.cycle < 28 ? 0x32ff92 : 0x123532)
    this.mats.signalWait.color.setHex(this.cycle >= 28 && this.cycle < 31 ? 0xffb422 : 0x2d261c)
    this.mats.signalStop.color.setHex(this.cycle >= 31 ? 0xff3423 : 0x2d1715)
    this.mats.pool.opacity = night * 0.84
    this.mats.pool.visible = night > 0.1
    this.mats.led.color.setRGB(1 + night * 3, 0.78 + night * 2, 0.46 + night)
    if (this.current && this.pending) {
      if (distance(p, this.pending) < 130) {
        this.center = this.pending
        this.rebuild(this.current)
      } else this.quality = -1
      this.current = undefined
    }
    if (!this.busy && (distance(this.center, p) > 75 || quality !== this.quality)) {
      const radius = [175, 218, 255, 300][quality]
      this.pending = { x: p.x, y: p.y }
      this.quality = quality
      this.busy = true
      const roads = this.world.roads(p, radius + 18)
      const areas = this.world
        .areas(p, radius)
        .filter((a) => ['paving', 'walk', 'forest', 'park', 'water'].includes(a.kind))
      this.worker.postMessage({
        p: this.pending,
        roads,
        areas,
        radius,
        objects: this.world.objects(p, radius),
      })
      if (distance(this.center, p) > 160) clear(this.group)
    }
  }
  ready(p: Point) {
    return distance(this.center, p) < 165
  }
  private rebuild(batch: RoadBatch) {
    const { x, y } = this.center
    clear(this.group)
    const terrain = structures(
      this.group,
      this.world.roads(this.center, [194, 238, 278, 324][this.quality]),
      this.mats,
    )
    const ground = new T.PlaneGeometry(680, 680, 94, 94).rotateX(-Math.PI / 2)
    const pos = ground.getAttribute('position'),
      uv = ground.getAttribute('uv')
    for (let i = 0; i < pos.count; i++) {
      const X = x + pos.getX(i),
        Y = y - pos.getZ(i)
      pos.setXYZ(i, X, terrain({ x: X, y: Y }) - 0.139, -Y)
      uv.setXY(i, X / 6, Y / 6)
    }
    ground.computeVertexNormals()
    const base = new T.Mesh(ground, this.quality === 0 ? this.lowGround : this.mats.ground)
    base.receiveShadow = true
    this.group.add(base)
    for (const key of Object.keys(batch.layers) as SurfaceName[]) {
      const v = batch.layers[key]!,
        uv = new Float32Array((v.length / 3) * 2)
      const scale = key === 'sidewalk' ? 3 : key === 'park' ? 14 : key === 'paving' ? 3.5 : 5.8
      for (let i = 0, u = 0; i < v.length; i += 3, u += 2) {
        const x = v[i],
          y = v[i + 1],
          z = v[i + 2]
        v[i + 1] = elevation(x, y) + z
        v[i + 2] = -y
        if (key === 'throughRight' || key === 'arrow' || key === 'drain' || key === 'cover') {
          const n = (i / 3) % 6
          uv[u] = n === 2 || n === 3 || n === 5 ? 1 : 0
          uv[u + 1] = n === 0 || n === 2 || n === 3 ? 1 : 0
        } else {
          uv[u] = x / scale
          uv[u + 1] = y / scale
        }
      }
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.BufferAttribute(v, 3))
      geo.setAttribute('uv', new T.BufferAttribute(uv, 2))
      geo.computeVertexNormals()
      let mat: T.Material = this.mats[key]
      if (this.quality === 0 && mat instanceof T.MeshStandardMaterial && key !== 'cover') {
        if (!this.cheap.has(key)) {
          const flat = new T.MeshLambertMaterial({ map: mat.map, color: mat.color, side: T.DoubleSide })
          if (key === 'asphalt') flat.onBeforeCompile = this.mats.asphalt.onBeforeCompile
          if (key === 'paint') flat.onBeforeCompile = this.mats.paint.onBeforeCompile
          this.cheap.set(key, flat)
        }
        mat = this.cheap.get(key)!
      }
      const mesh = new T.Mesh(geo, mat)
      mesh.receiveShadow = true
      this.group.add(mesh)
    }
    fixtures(this.group, this.mats, batch.details)
  }
  dispose() {
    this.reflection.dispose()
    this.worker.terminate()
    this.cheap.forEach((m) => m.dispose())
    clear(this.group)
    this.lowGround.dispose()
    this.mats.dispose()
  }
}
