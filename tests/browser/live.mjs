import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { VectorTile } from '@mapbox/vector-tile'
import Pbf from 'pbf'
const fetchBytes = (url) =>
  execFileSync('curl', ['--compressed', '-fsSL', '--max-time', '30', url], { maxBuffer: 5e6 })
const root = 'https://tiles.openfreemap.org'
const style = JSON.parse(fetchBytes(root + '/styles/liberty'))
const source = style.sources.openmaptiles.url
assert.equal(source, root + '/planet')
const meta = JSON.parse(fetchBytes(source))
assert.ok(meta.tiles[0].startsWith(root + '/planet/'))
const lat = 40.1776,
  lng = 44.5126,
  z = 14
const x = Math.floor(((lng + 180) / 360) * 2 ** z),
  y = Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * 2 ** z)
const url = meta.tiles[0].replace('{z}', z).replace('{x}', x).replace('{y}', y)
const tile = new VectorTile(new Pbf(fetchBytes(url)))
for (const id of ['building', 'transportation', 'transportation_name', 'water', 'park']) {
  const layer = tile.layers[id]
  console.log(id, layer?.length || 0)
  if (['building', 'transportation', 'transportation_name'].includes(id)) assert.ok(layer?.length)
}
console.log('Live OpenFreeMap Liberty and Yerevan tile', url)
