import metadata from '../data/districts.json'
import { landmarkEntrance } from '../data/landmarks'
import type { Point, Pose } from './Coordinates'

export type Road = {
  id: string
  points: Point[]
  width: number
  name: string
  kind: string
  oneway: boolean
  bridge: boolean
  tunnel: boolean
  lanes?: number
  layer?: number
  surface?: string
  english?: string
  junction?: string
}

export type Area = {
  id: string
  rings: Point[][]
  height: number
  minHeight: number
  kind: string
  name: string
  color?: string
  use?: string
  fabric?: string
  roof?: string
  floors?: number
}

export type StreetObject = Point & {
  kind:
    | 'crossing'
    | 'bus_stop'
    | 'traffic_signals'
    | 'tree'
    | 'street_lamp'
    | 'gate'
    | 'entrance'
    | 'manhole'
    | 'stop'
  id: string
}

type RoadRow = [string, string, number, string, number, number, number, string, number[], string, string]
type AreaRow = [string, string, number, number, string, number[][], string, string, string?, string?, number?]
type ObjectRow = [string, StreetObject['kind'], number, number]
type TileRows = [RoadRow[], AreaRow[], ObjectRow[]]
type Box = { west: number; south: number; east: number; north: number }

const [west, south, east, north] = metadata.bounds
const tileSize = metadata.size
const cellSize = 50
const cellsAcross = tileSize / cellSize
const empty = new Set<string>(metadata.empty)
const tileNumber = (x: number) => Math.floor(x / tileSize + 0.5)
const tileKey = (x: number, y: number) => x + '_' + y

/** Positive padding contracts the allowed rectangle, e.g. to warn before the limit. */
export function insideBounds(p: Point, padding = 0) {
  return p.x >= west + padding && p.x <= east - padding && p.y >= south + padding && p.y <= north - padding
}

function points(row: number[]): Point[] {
  const result: Point[] = []
  for (let i = 0; i < row.length; i += 2) result.push({ x: row[i] / 100, y: row[i + 1] / 100 })
  return result
}

function envelope(pts: Point[], margin = 0): Box {
  let west = Infinity,
    south = Infinity,
    east = -Infinity,
    north = -Infinity
  for (const p of pts) {
    west = Math.min(west, p.x)
    south = Math.min(south, p.y)
    east = Math.max(east, p.x)
    north = Math.max(north, p.y)
  }
  return { west: west - margin, south: south - margin, east: east + margin, north: north + margin }
}

function touches(b: Box, p: Point, r: number) {
  return b.west <= p.x + r && b.east >= p.x - r && b.south <= p.y + r && b.north >= p.y - r
}

export function contains(p: Point, rings: Point[][]) {
  let inside = false
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i],
        b = ring[j]
      if (a.y > p.y !== b.y > p.y && p.x < a.x + ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y)) inside = !inside
    }
  }
  return inside
}

const districts = (metadata.districts as [string, number[][]][]).map(([name, coords]) => {
  const rings = coords.map(points)
  return { name, rings, box: envelope(rings[0]) }
})

/** Exact clamped segment projection. Heading is clockwise from true north. */
export function project(p: Point, a: Point, b: Point) {
  const dx = b.x - a.x,
    dy = b.y - a.y
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)))
  const x = a.x + t * dx,
    y = a.y + t * dy
  return { x, y, heading: Math.atan2(dx, dy), distance: Math.hypot(p.x - x, p.y - y) }
}

// Store full uncut geometry in every tile it touches. Clip *only* the spatial
// index to the tile and deduplicate by stable OSM id when cells or tiles meet.
class Grid<T extends { id: string }> {
  private readonly cells = new Map<number, { box: Box; feature: T }[]>()
  constructor(
    readonly left: number,
    readonly bottom: number,
  ) {}

  private cell(value: number) {
    return Math.max(0, Math.min(cellsAcross - 1, Math.floor(value / cellSize)))
  }

  add(feature: T, box: Box) {
    const entry = { feature, box }
    const maxX = this.cell(box.east - this.left),
      maxY = this.cell(box.north - this.bottom)
    for (let x = this.cell(box.west - this.left); x <= maxX; ++x) {
      for (let y = this.cell(box.south - this.bottom); y <= maxY; ++y) {
        const key = x + cellsAcross * y
        const bucket = this.cells.get(key)
        if (bucket) bucket.push(entry)
        else this.cells.set(key, [entry])
      }
    }
  }

  collect(p: Point, radius: number, output: Map<string, T>) {
    const maxX = this.cell(p.x + radius - this.left),
      maxY = this.cell(p.y + radius - this.bottom)
    for (let x = this.cell(p.x - radius - this.left); x <= maxX; ++x) {
      for (let y = this.cell(p.y - radius - this.bottom); y <= maxY; ++y) {
        const entries = this.cells.get(x + cellsAcross * y)
        if (!entries) continue
        for (const { feature, box } of entries) {
          if (touches(box, p, radius)) output.set(feature.id, feature)
        }
      }
    }
  }
}

function index(rows: TileRows, tx: number, ty: number) {
  const left = (tx - 0.5) * tileSize,
    bottom = (ty - 0.5) * tileSize
  const roads = new Grid<Road>(left, bottom)
  const areas = new Grid<Area>(left, bottom)
  const objects = new Grid<StreetObject>(left, bottom)
  for (const [id, kind, width, name, flags, lanes, layer, surface, coords, english, junction] of rows[0]) {
    const path = points(coords)
    roads.add(
      {
        id,
        kind,
        width,
        name,
        points: path,
        oneway: !!(flags & 1),
        bridge: !!(flags & 2),
        tunnel: !!(flags & 4),
        lanes: lanes || undefined,
        layer,
        surface,
        english,
        junction,
      },
      envelope(path, width / 2),
    )
  }
  for (const [id, kind, height, minHeight, name, coords, color, use, fabric, roof, floors] of rows[1]) {
    const rings = coords.map(points)
    areas.add(
      { id, kind, height, minHeight, name, rings, color: color || undefined, use, fabric, roof, floors },
      envelope(rings[0]),
    )
  }
  for (const [id, kind, x, y] of rows[2]) {
    const p = { x: x / 100, y: y / 100 }
    objects.add({ ...p, id, kind }, envelope([p]))
  }
  return { roads, areas, objects }
}

type Tile = ReturnType<typeof index>
type TileFetcher = (key: string, signal: AbortSignal) => Promise<Response>

const fetchTile: TileFetcher = (key, signal) =>
  fetch(import.meta.env.BASE_URL + 'data/' + key + '.bin', { signal })

async function readTile(request: TileFetcher, x: number, y: number, signal: AbortSignal) {
  const key = tileKey(x, y)
  if (empty.has(key)) return index([[], [], []], x, y)
  const res = await request(key, signal)
  if (!res.ok || !res.body) throw new Error('Road tile ' + key + ' unavailable (' + res.status + ')')
  const raw = res.body.pipeThrough(new DecompressionStream('gzip'))
  return index(await new Response(raw).json(), x, y)
}

export class WorldIndex {
  private readonly tiles = new Map<string, Tile>()
  private readonly pending = new Map<string, { promise: Promise<Tile>; abort: AbortController }>()
  private generation = 0
  private lastName = ''
  constructor(private readonly request: TileFetcher = fetchTile) {}

  /** Install a complete, current neighborhood atomically. The previous known
   * good neighborhood survives network failures and superseded teleports. */
  async load(p: Point): Promise<void> {
    if (!insideBounds(p)) throw new RangeError('Outside the driving area')
    const generation = ++this.generation
    const needed = new Map<string, Promise<Tile>>()
    const radius = tileSize / 2 - 0.01
    // The airport pin is on the airfield. Cover the actual arrivals lane
    // as well when it falls outside the standard neighborhood of the pin.
    const entry = landmarkEntrance(p)
    const extra = entry && Math.hypot(entry.x - p.x, entry.y - p.y) > 200 ? entry : p
    for (
      let i = tileNumber(Math.min(p.x, extra.x) - radius);
      i <= tileNumber(Math.max(p.x, extra.x) + radius);
      i++
    ) {
      for (
        let j = tileNumber(Math.min(p.y, extra.y) - radius);
        j <= tileNumber(Math.max(p.y, extra.y) + radius);
        j++
      ) {
        const key = tileKey(i, j)
        const cached = this.tiles.get(key)
        if (cached) {
          needed.set(key, Promise.resolve(cached))
          continue
        }
        let task = this.pending.get(key)
        if (!task) {
          const abort = new AbortController()
          const timer = setTimeout(() => abort.abort(), 10000)
          const promise = readTile(this.request, i, j, abort.signal).finally(() => {
            clearTimeout(timer)
            if (this.pending.get(key)?.abort === abort) this.pending.delete(key)
          })
          this.pending.set(key, (task = { promise, abort }))
        }
        needed.set(key, task.promise)
      }
    }
    for (const [key, task] of this.pending) {
      if (!needed.has(key)) {
        task.abort.abort()
        this.pending.delete(key)
      }
    }
    const next = await Promise.all(needed.values())
    if (generation !== this.generation) return
    let i = 0
    for (const key of needed.keys()) {
      this.tiles.delete(key)
      this.tiles.set(key, next[i++])
    }
    // LRU includes the previous neighborhood, useful if travel resolves poorly.
    while (this.tiles.size > 9) this.tiles.delete(this.tiles.keys().next().value!)
  }

  loaded(p: Point): boolean {
    if (!insideBounds(p)) return false
    for (let i = tileNumber(p.x - 15); i <= tileNumber(p.x + 15); i++) {
      for (let j = tileNumber(p.y - 15); j <= tileNumber(p.y + 15); j++) {
        if (!this.tiles.has(tileKey(i, j))) return false
      }
    }
    return true
  }

  private nearby<T extends { id: string }>(p: Point, r: number, get: (tile: Tile) => Grid<T>) {
    const found = new Map<string, T>()
    for (let i = tileNumber(p.x - r); i <= tileNumber(p.x + r); i++) {
      for (let j = tileNumber(p.y - r); j <= tileNumber(p.y + r); j++) {
        const tile = this.tiles.get(tileKey(i, j))
        if (tile) get(tile).collect(p, r, found)
      }
    }
    return [...found.values()]
  }

  roads(p: Point, r: number): Road[] {
    return this.nearby(p, r, (t) => t.roads)
  }
  areas(p: Point, r: number): Area[] {
    return this.nearby(p, r, (t) => t.areas)
  }
  objects(p: Point, r: number): StreetObject[] {
    return this.nearby(p, r, (t) => t.objects)
  }

  district(p: Point): string {
    for (const d of districts) if (touches(d.box, p, 0) && contains(p, d.rings)) return d.name
    return 'Outskirts'
  }

  street(p: Pose): string {
    let best = Infinity,
      name = ''
    for (const road of this.roads(p, 22)) {
      if (!road.name) continue
      for (let i = 1; i < road.points.length; i++) {
        const q = project(p, road.points[i - 1], road.points[i])
        if (q.distance > road.width * 0.5 + 14) continue
        const alignment = Math.abs(Math.cos(q.heading - p.heading))
        const score = q.distance + 5 * (1 - alignment) - (road.name === this.lastName ? 2 : 0)
        if (score < best) {
          best = score
          name = road.name
        }
      }
    }
    this.lastName = name
    return name
  }

  surface(p: Point): 'asphalt' | 'grass' | 'loose' {
    let loose = false
    for (const road of this.roads(p, 0)) {
      const pts = road.points
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1],
          b = pts[i],
          dx = b.x - a.x,
          dy = b.y - a.y,
          x = p.x - a.x,
          y = p.y - a.y
        const t = Math.max(0, Math.min(1, (x * dx + y * dy) / (dx * dx + dy * dy || 1)))
        if ((x - t * dx) ** 2 + (y - t * dy) ** 2 > (road.width * 0.5) ** 2) continue
        if (
          !/gravel|unpaved|dirt|ground|sand|earth|mud/.test(road.surface || '') &&
          (road.kind !== 'track' || road.surface === 'asphalt')
        )
          return 'asphalt'
        loose = true
      }
    }
    if (!loose) {
      for (const a of this.areas(p, 0)) {
        if (a.kind === 'paving' && contains(p, a.rings)) return 'asphalt'
        if ((a.kind === 'park' || a.kind === 'forest') && contains(p, a.rings)) return 'grass'
      }
    }
    return 'loose'
  }

  dispose() {
    this.generation++
    for (const task of this.pending.values()) task.abort.abort()
    this.pending.clear()
    this.tiles.clear()
  }
}
