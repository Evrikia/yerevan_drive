import {
  Map as LibreMap,
  setWorkerCount,
  setWorkerUrl,
  type StyleSpecification,
  type FilterSpecification,
} from 'maplibre-gl'
import worker from 'maplibre-gl/dist/maplibre-gl-csp-worker.js?url'
import { lngLat, origin, toGeo, distance, type Point } from './Coordinates'

// Liberty / OpenMapTiles fields inspected against https://tiles.openfreemap.org/planet.
// Close streets, names and buildings use the matching offline OSM source, at full detail.
export const sources = {
  url: 'https://tiles.openfreemap.org/planet',
  library: 'https://tiles.openfreemap.org/styles/liberty',
  roads: 'transportation',
  names: 'transportation_name',
  green: 'park',
  water: 'water',
  building: 'building',
  height: 'render_height',
  base: 'render_min_height',
  hidden: 'hide_3d',
  tint: 'colour',
} as const
const context = { source: 'openmaptiles' }
function distant(p: Point): FilterSpecification {
  return [
    'all',
    ['!', ['has', sources.hidden]],
    ['>', ['distance', { type: 'Point', coordinates: lngLat(toGeo(p)) }], 290],
  ]
}
function style(): StyleSpecification {
  return {
    version: 8,
    name: 'Liberty • Yerevan Drive',
    projection: { type: 'mercator' },
    sources: { openmaptiles: { type: 'vector', url: sources.url } },
    layers: [
      { id: 'background', type: 'background', paint: { 'background-color': '#cda982' } },
      {
        id: 'park',
        type: 'fill',
        ...context,
        'source-layer': sources.green,
        paint: { 'fill-color': '#767653' },
      },
      {
        id: 'water',
        type: 'fill',
        ...context,
        'source-layer': sources.water,
        paint: { 'fill-color': '#627175' },
      },
      {
        id: 'roads',
        type: 'line',
        ...context,
        'source-layer': sources.roads,
        paint: {
          'line-color': '#595654',
          'line-width': ['interpolate', ['exponential', 2], ['zoom'], 14, 2, 22, 512],
        },
      },
      {
        id: 'building-3d',
        type: 'fill-extrusion',
        ...context,
        'source-layer': sources.building,
        filter: distant({ x: 0, y: 0 }),
        paint: {
          'fill-extrusion-height': ['min', 160, ['max', 2, ['to-number', ['get', sources.height], 14]]],
          'fill-extrusion-base': ['max', 0, ['to-number', ['get', sources.base], 0]],
          'fill-extrusion-color': ['to-color', ['get', sources.tint], '#b7a091'],
        },
      },
    ],
  }
}
export class MapEngine {
  map: LibreMap
  private anchor = { x: 0, y: 0 }
  private night = false
  constructor(container: HTMLElement, issue: (kind: 'tile' | 'style') => void, antialias = true) {
    setWorkerUrl(worker)
    setWorkerCount(2)
    this.map = new LibreMap({
      container,
      center: lngLat(origin),
      zoom: 19,
      maxZoom: 25,
      maxPitch: 85,
      interactive: false,
      attributionControl: false,
      renderWorldCopies: false,
      fadeDuration: 0,
      pixelRatio: Math.min(devicePixelRatio, 1.25),
      canvasContextAttributes: { antialias },
      maxTileCacheSize: 30,
      style: style(),
    })
    this.map.on('error', (e) => issue('sourceId' in e || this.map.getLayer('background') ? 'tile' : 'style'))
  }
  refresh(p: Point, night: boolean) {
    if (distance(this.anchor, p) > 79) {
      this.anchor = { x: p.x, y: p.y }
      this.map.setFilter('building-3d', distant(p))
    }
    if (this.night !== night) {
      this.night = night
      this.map.setPaintProperty('background', 'background-color', night ? '#151b29' : '#cda982')
      this.map.setPaintProperty('roads', 'line-color', night ? '#232432' : '#595654')
      this.map.setPaintProperty(
        'building-3d',
        'fill-extrusion-color',
        night ? '#28273b' : ['to-color', ['get', sources.tint], '#b7a091'],
      )
    }
  }
}
