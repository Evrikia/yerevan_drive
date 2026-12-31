import * as THREE from 'three'
import { random, Massing } from './FacadeGeometry'

function sheet(side: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = side
  const g = canvas.getContext('2d')!
  g.scale(side / 1024, side / 1024)
  draw(g)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

// Tile 0..7 windows, 8..11 shops, 12..13 arches, 14 clock and 15 gold frieze.
function glazing(g: CanvasRenderingContext2D) {
  const R = random(129)
  for (let i = 0; i < 16; i++) {
    g.save()
    g.translate((i % 4) * 256, Math.floor(i / 4) * 256)
    g.beginPath()
    g.rect(0, 0, 256, 256)
    g.clip()
    const rect = (x: number, y: number, w: number, h: number, c: string) => {
      g.fillStyle = c
      g.fillRect(x, y, w, h)
    }
    const circle = (x: number, y: number, r: number, c: string) => {
      g.fillStyle = c
      g.beginPath()
      g.arc(x, y, r, 0, Math.PI * 2)
      g.fill()
    }
    if (i === 14) {
      // Government House, pale turquoise dial inside the dark bezel.
      for (const [r, c] of [
        [127, '#311f1b'],
        [123, '#ae8862'],
        [119, '#262d31'],
        [110, '#b1e5e9'],
        [107, '#82b8be'],
      ] as const)
        circle(128, 128, r, c)
      g.translate(128, 128)
      for (let j = 0; j < 60; j++) {
        rect(-1, -107, 2, 6, '#1c252c')
        if (j % 5 === 0) {
          rect(-3, -107, 6, 11, '#171f24')
          g.save()
          g.translate(0, -81)
          g.rotate((-j * Math.PI) / 30)
          g.fillStyle = '#101519'
          g.textAlign = 'center'
          g.font = 'bold 24px serif'
          g.fillText(String(j / 5 || 12), 0, 7)
          g.restore()
        }
        g.rotate(Math.PI / 30)
      }
      g.rotate(-Math.PI * 0.32)
      rect(-4, -62, 8, 80, '#1b2124')
      g.rotate(Math.PI * 0.65)
      rect(-3, -91, 6, 103, '#1b2124')
      circle(0, 0, 8, '#35251b')
    } else if (i === 15) {
      rect(0, 0, 256, 256, '#624438')
      for (let j = 0; j < 9; j++) {
        const a = j * 32
        g.strokeStyle = '#d2ab83'
        g.lineWidth = 4
        g.beginPath()
        g.moveTo(a - 32, 128)
        g.quadraticCurveTo(a, 20, a + 32, 128)
        g.quadraticCurveTo(a, 236, a - 32, 128)
        g.stroke()
        circle(a, 128, 8, '#e5b686')
      }
      for (const h of [8, 29, 221, 241]) rect(0, h, 256, 7, '#d6b391')
    } else {
      const arch = i >= 12,
        shop = i >= 8 && !arch
      if (arch) {
        g.beginPath()
        g.ellipse(128, 71, 126, 69, 0, Math.PI, Math.PI * 2)
        g.lineTo(254, 256)
        g.lineTo(2, 256)
        g.clip()
      }
      const reflecting = i % 4 === 2
      const gradient = g.createLinearGradient(0, 0, 45, 245)
      gradient.addColorStop(0, reflecting ? '#909fa4' : '#364655')
      gradient.addColorStop(0.55, reflecting ? '#5b747c' : '#253039')
      gradient.addColorStop(1, shop ? '#3a241a' : '#494949')
      g.fillStyle = gradient
      g.fillRect(0, 0, 256, 256)
      for (let j = 0; j < 18; j++) rect(R() * 256, 70 + R() * 95, 12 + R() * 58, 200, '#0c15251e')
      if (shop) {
        for (let j = 0; j < 55; j++)
          rect(255 * R(), 95 + 145 * R(), 3 + R() * 16, 16 * R(), R() > 0.5 ? '#cebc9166' : '#efdcd631')
        for (const h of [134, 171, 215]) rect(0, h, 256, 3, '#251c16')
        rect(0, 0, 256, 57, ['#664737', '#27211e', '#343e37', '#492b31'][i % 4])
        rect(0, 49, 256, 2, '#977754')
        g.fillStyle = '#ffe8c4'
        g.textAlign = 'center'
        g.font = 'bold 28px sans-serif'
        rect(66, 19, 124, 5, '#dabf9428')
      } else if (!arch && !reflecting) {
        if (i % 3 === 1) for (let j = 10; j < 117; j += 6) rect(0, j, 256, 4, '#b9b6a57f')
        else
          for (const x of [0, 207])
            for (let j = x; j < x + 49; j += 4) rect(j, 0, 4, 256, R() > 0.4 ? '#d4c8b283' : '#ebeddd63')
      }
      const bars = arch ? '#b68651' : shop || i === 3 ? '#1b201e' : i % 3 === 0 ? '#785746' : '#b6b7ae'
      const count = arch ? 6 : shop ? 4 : i % 2 ? 2 : 3
      for (let j = 0; j <= count; j++) {
        const x = (j * 256) / count - 3
        rect(x - 2, arch ? 72 : shop ? 56 : 0, 10, 256, '#0a0c0fc2')
        rect(x, arch ? 72 : shop ? 56 : 0, 5, 256, bars)
      }
      for (const y of arch ? [72, 146, 171] : shop ? [85] : [64, 248]) {
        rect(0, y - 2, 256, 11, '#141817bc')
        rect(0, y, 256, 5, bars)
      }
      if (arch) {
        g.lineWidth = 4
        g.strokeStyle = bars
        for (let k = 1; k < 8; k++) {
          const a = (k * Math.PI) / 8
          g.beginPath()
          g.moveTo(128, 72)
          g.lineTo(128 + 125 * Math.cos(a), 72 - 70 * Math.sin(a))
          g.stroke()
        }
        for (const r of [34, 64, 114]) {
          g.beginPath()
          g.ellipse(128, 72, r, 0.56 * r, 0, Math.PI, Math.PI * 2)
          g.stroke()
        }
        rect(0, 150, 256, 18, '#785045')
      }
      g.lineWidth = 12
      g.strokeStyle = '#16171a'
      g.strokeRect(0, 0, 256, 256)
      const shade = g.createLinearGradient(0, 0, 18, 32)
      shade.addColorStop(0, '#08080cd9')
      shade.addColorStop(1, '#14131700')
      g.fillStyle = shade
      g.fillRect(0, 0, 256, 256)
    }
    g.restore()
  }
}

// Branches and individual leaves, with a translucent broken silhouette even at grazing angles.
function foliage(g: CanvasRenderingContext2D) {
  const R = random(2925)
  function shoot(x: number, y: number, a: number, l: number, k: number) {
    const u = x + l * Math.cos(a),
      v = y + l * Math.sin(a)
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(u, v)
    g.strokeStyle = '#605142'
    g.lineWidth = k * 2
    g.stroke()
    if (k > 0) {
      for (let j = -1; j < 2; j++) shoot(u, v, a + j * 0.62 + R() * 0.4 - 0.2, l * (0.6 + R() * 0.19), k - 1)
    } else {
      for (let i = 0; i < 17; i++) {
        const f = 0.38 + R() * 0.43 + (1024 - v) * 0.00015
        g.fillStyle =
          'rgb(' + Math.round(190 * f) + ',' + Math.round(218 * f) + ',' + Math.round(118 * f) + ')'
        g.beginPath()
        g.ellipse(
          u + R() * 122 - 61,
          v + R() * 100 - 50,
          4 + R() * 6,
          3 + R() * 4,
          R() * Math.PI,
          0,
          Math.PI * 2,
        )
        g.fill()
      }
    }
  }
  for (let j = 0; j < 7; j++) shoot(512, 978, -Math.PI * 0.5 + (j - 3) * 0.195, 198 + R() * 35, 4)
}

export class FacadeMaterials {
  private textures: THREE.Texture[] = []
  private quality = -1
  private lowStone: THREE.MeshLambertMaterial
  private lowWindow: THREE.MeshLambertMaterial
  private lowLight: THREE.MeshLambertMaterial
  stone: THREE.MeshStandardMaterial
  solid: THREE.MeshLambertMaterial
  window: THREE.MeshStandardMaterial
  light: THREE.MeshStandardMaterial
  tree: THREE.MeshLambertMaterial
  constructor() {
    const loader = new THREE.TextureLoader()
    const load = (f: string) => {
      const map = loader.load(import.meta.env.BASE_URL + 'textures/arch/' + f + '.jpg')
      map.wrapS = map.wrapT = THREE.RepeatWrapping
      map.anisotropy = 4
      this.textures.push(map)
      return map
    }
    const map = load('Diffuse')
    map.colorSpace = THREE.SRGBColorSpace
    const shared = { vertexColors: true, side: THREE.DoubleSide }
    this.stone = new THREE.MeshStandardMaterial({
      ...shared,
      map,
      roughnessMap: load('Rough'),
      normalMap: load('nor_gl'),
      normalScale: new THREE.Vector2(0.42, 0.42),
    })
    // Adjacent courses of volcanic tuff vary from dark brown to pale peach.
    this.stone.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        '#include <map_fragment>',
        `
    #include <map_fragment>
    vec2 grid=vMapUv * vec2(4.2,6.8);
    grid.x += mod(floor(grid.y),2.)*.5;
    vec2 block=floor(grid);
    vec3 seed=fract(vec3(block.xyx)*vec3(.1031,.1030,.0973));
    seed+=dot(seed,seed.yzx+33.33);
    float noise=fract((seed.x+seed.y)*seed.z);
    vec2 edge=abs(fract(grid)-.5);
    float mortar=smoothstep(.467,.499,max(edge.x,edge.y));
    float visible=1.-smoothstep(.38,1.2,length(fwidth(grid)));
    diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.71,.66,.61),vec3(1.32,1.37,1.40),noise)*(1.-mortar*.23),visible);
   `,
      )
    }
    this.solid = new THREE.MeshLambertMaterial({ ...shared })
    const atlas = sheet(1536, glazing),
      leaves = sheet(512, foliage)
    this.textures.push(atlas, leaves)
    this.window = new THREE.MeshStandardMaterial({
      ...shared,
      map: atlas,
      alphaTest: 0.3,
      roughness: 0.22,
      metalness: 0.27,
    })
    this.window.envMapIntensity = 1.38
    this.light = this.window.clone()
    this.light.emissive.setHex(0xffae53)
    this.light.emissiveMap = atlas
    this.lowStone = new THREE.MeshLambertMaterial({ ...shared, map })
    this.lowStone.onBeforeCompile = this.stone.onBeforeCompile
    this.lowWindow = new THREE.MeshLambertMaterial({ vertexColors: true, map: atlas, alphaTest: 0.3 })
    this.lowLight = this.lowWindow.clone()
    this.lowLight.emissive.setHex(0xffae53)
    this.lowLight.emissiveMap = atlas
    this.tree = new THREE.MeshLambertMaterial({ ...shared, map: leaves, alphaTest: 0.31 })
    // Vary the illumination within each cluster rather than lighting each
    // crisscrossed leaf card as an opaque sheet.
    this.tree.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        vec3 leaf=diffuseColor.rgb;
        float speckle=texture2D(map,fract(vMapUv*3.26)).a;
        outgoingLight=mix(outgoingLight,leaf*(.65+speckle*.62)*length(irradiance)*.32,.48);
        #include <opaque_fragment>
      `,
      )
    }
  }
  setQuality(q: number) {
    if (q === this.quality) return
    this.quality = q
    for (const t of this.textures) {
      t.anisotropy = q === 0 ? 1 : q === 1 ? 2 : q === 2 ? 4 : 8
      t.needsUpdate = true
    }
  }
  setNight(night: number) {
    this.lowLight.emissiveIntensity = this.light.emissiveIntensity = night * 4.85
    this.stone.emissive.setRGB(0.055 * night, 0.019 * night, 0.007 * night)
    this.lowStone.emissive.copy(this.stone.emissive)
  }
  build(g: THREE.Group, m: Massing) {
    m.stone.mesh(g, this.quality === 0 ? this.lowStone : this.stone)
    m.solid.mesh(g, this.solid)
    m.glass.mesh(g, this.quality === 0 ? this.lowWindow : this.window, false)
    m.lit.mesh(g, this.quality === 0 ? this.lowLight : this.light, false)
    m.plants.mesh(g, this.tree)
  }
  dispose() {
    for (const mat of [
      this.stone,
      this.solid,
      this.window,
      this.light,
      this.tree,
      this.lowStone,
      this.lowWindow,
      this.lowLight,
      ...this.textures,
    ])
      mat.dispose()
  }
}
