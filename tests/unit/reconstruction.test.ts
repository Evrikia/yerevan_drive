import { expect, test } from 'vitest'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { origin, toPoint } from '../../src/map/Coordinates'
import { WorldIndex, insideBounds, type Area, type Road } from '../../src/map/WorldIndex'
import { clearPose } from '../../src/game/Collision'
import { solarDirection, solarTimes } from '../../src/game/Sun'
import { profile, roadBed } from '../../src/game/RoadProfile'
import { qualityLevels } from '../../src/state/Storage'
import summary from '../../audit/summary.json'
import references from '../../audit/references.json'
import views from '../../audit/views.json'

const base: Road = {
  id: 'a',
  name: '',
  width: 8,
  points: [
    { x: 0, y: -90 },
    { x: 0, y: 90 },
  ],
  oneway: false,
  bridge: false,
  tunnel: false,
  kind: 'primary',
}
test('crossing profiles meet their endpoints but keep separate driving heights', () => {
  const bridge = { ...base, bridge: true },
    tunnel = { ...base, tunnel: true }
  const lower = {
    ...base,
    points: [
      { x: -90, y: 0 },
      { x: 90, y: 0 },
    ],
  }
  const world = new WorldIndex()
  world.roads = () => [lower, bridge]
  const deck = profile(bridge),
    bore = profile(tunnel)
  for (const p of base.points) expect(deck.at(p).height).toBeCloseTo(bore.at(p).height)
  const center = { x: 0, y: 0, heading: 0 }
  expect(roadBed(world, center)(0, 0)).toBeGreaterThan(4)
  expect(roadBed(world, { ...center, heading: Math.PI / 2 })(0, 0)).toEqual(0)
  expect(bore.at(center).height).toBeLessThan(-4)
  expect(deck.at({ x: 3, y: 0 }).height).toBeLessThan(deck.at(center).height)
})
test('an open barrier has no phantom closing edge and leaves mapped gates clear', () => {
  const wall: Area = {
    id: 'w',
    name: '',
    height: 2,
    minHeight: 0,
    kind: 'barrier',
    rings: [
      [
        { x: -6, y: -6 },
        { x: -6, y: 6 },
        { x: 6, y: 6 },
      ],
    ],
  }
  expect(clearPose({ x: 0, y: 0, heading: 0 }, [wall], [])).toBe(true)
  expect(clearPose({ x: 0, y: 6, heading: 0 }, [wall], [])).toBe(false)
  expect(clearPose({ x: 0, y: 6, heading: 0 }, [wall], [base])).toBe(true)
})
test('winter sun rises in the southeast and sets in the southwest in local civil time', () => {
  const morning = solarDirection(origin, solarTimes.Morning),
    late = solarDirection(origin, solarTimes['Golden Hour'])
  expect(morning[0]).toBeGreaterThan(0)
  expect(late[0]).toBeLessThan(0)
  for (const v of [morning, late]) {
    expect(v[1]).toBeGreaterThan(0)
    expect(v[2]).toBeGreaterThan(0)
    expect(Math.hypot(...v)).toBeCloseTo(1, 8)
  }
  expect(solarDirection(origin, solarTimes.Night)[1]).toBeLessThan(0)
  expect(qualityLevels).toContain('Ultra')
})
test('each reference is associated with a camera, plausible axis and a distinct road part', () => {
  expect(new Set(references.map((p) => p.segment)).size).toBe(references.length)
  for (const photo of references) {
    const view = views.find((v) => v.id === photo.camera)!
    expect(view.image).toEqual(photo.file)
    expect(view.way).toEqual(Number(photo.segment.split('/')[0]))
    expect(insideBounds(toPoint(view))).toBe(true)
    expect(Math.abs(view.heading - photo.baselineBearing)).toBeLessThan(10)
    expect(view.eye).toBeLessThan(2)
    expect(view.height).toBeGreaterThan(400)
  }
})
test('inventory, per-segment gaps and aggregate distance balance without assigning survey precision', () => {
  const db = JSON.parse(gunzipSync(readFileSync('audit/inventory.bin')).toString())
  const gaps = gunzipSync(readFileSync('audit/gaps.csv.gz')).toString().trimEnd().split('\n')
  expect(db.segments).toHaveLength(summary.segments)
  expect(gaps).toHaveLength(summary.segments + 1)
  expect(db.bounds).toEqual(summary.bounds)
  const keys = new Set<string>(),
    counts: Record<string, number> = {},
    metres: Record<string, number> = {}
  for (let i = 0; i < db.segments.length; i++) {
    const s = db.segments[i],
      key = s.slice(0, 3).join('/'),
      kind = s[8]
    if (!gaps[i + 1].startsWith(key + ',')) throw Error(key)
    keys.add(key)
    counts[kind] = (counts[kind] || 0) + 1
    metres[kind] = (metres[kind] || 0) + s[9]
  }
  expect(keys.size).toBe(summary.segments)
  expect(counts).toEqual(summary.counts)
  for (const [k, m] of Object.entries(summary.metres))
    expect(Math.abs(metres[k] - m)).toBeLessThan(counts[k] * 0.00051)
  for (const p of references) expect(keys.has(p.segment)).toBe(true)
  expect(summary.independentCurbSamples).toEqual(0)
  expect(db.unreferencedInstalledWays).toEqual([])
  expect(db.crossings.filter((c: string[]) => c[4].startsWith('unjoined'))).toHaveLength(2)
}, 60000)
