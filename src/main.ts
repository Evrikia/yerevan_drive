import { pilotHeading, pilotOrigin, onPilot } from './game/Mashtots'
import 'maplibre-gl/dist/maplibre-gl.css'
import './styles.css'
import { HUD, el } from './ui/HUD'
import { WorldIndex } from './map/WorldIndex'
import { MapEngine } from './map/MapEngine'
import { resolveSpawn } from './map/SpawnResolver'
import { distance, toPoint, type Point, type Pose } from './map/Coordinates'
import { ThreeLayer } from './game/ThreeLayer'
import { CameraController } from './game/CameraController'
import { loadTerrain } from './game/Terrain'
import { GameLoop } from './game/GameLoop'
import { AudioEngine } from './game/AudioEngine'
import { InputController } from './game/InputController'
import { shared, link, load, save, qualityLevels } from './state/Storage'
import { landmarks } from './data/landmarks'
import { times, type Time } from './game/Atmosphere'
import { vehicles, type VehicleId } from './data/vehicles'

const prefs = load(),
  world = new WorldIndex(),
  hud = new HUD(prefs, world),
  audio = new AudioEngine()
const pilotStart = new URLSearchParams(location.search).get('pilot') === '1'
if (pilotStart) prefs.time = 'Daylight'
const pins = landmarks.map(toPoint)
const game = new GameLoop(world, { x: 0, y: 0, heading: 0 })
const listeners = new AbortController(),
  opts = { signal: listeners.signal }
let engine: MapEngine, layer: ThreeLayer, camera: CameraController
let readyToRender = false
let wet = false,
  cockpit = false
const fpsDisplay = document.createElement('output')
fpsDisplay.id = 'performance'
fpsDisplay.hidden = true
document.body.appendChild(fpsDisplay)
let samples = 0,
  since = 0
function instrumentation(now: number) {
  if (fpsDisplay.hidden) return
  if (!since) {
    since = now
    return
  }
  samples++
  if (now - since < 1200) return
  const canvas = engine.map.getCanvas()
  fpsDisplay.textContent =
    ((1000 * samples) / (now - since)).toFixed(1) +
    ' FPS · ' +
    canvas.width +
    ' × ' +
    canvas.height +
    ' · ' +
    ['Low', 'Medium', 'High', 'Ultra'][quality]
  samples = 0
  since = now
}
function setCabin(value: boolean) {
  cockpit = value
  document.body.classList.toggle('cockpit', value)
}
let started = false,
  loading = true,
  locked = false,
  ready = false,
  lights = prefs.time === 'Night'
let frame = 0,
  last = 0,
  revision = 0,
  anchor: Point = { x: 0, y: 0 },
  fetching = false,
  mapWarning = false
const probe = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true })
const software = !probe
probe?.getExtension('WEBGL_lose_context')?.loseContext()
let quality: 0 | 1 | 2 | 3 = software || matchMedia('(pointer: coarse)').matches ? 0 : 1
let timeBudget = 0,
  frames = 0,
  quiet = 0,
  saveAt = 0
const playing = () => started && !loading && !locked && !hud.open
const input = new InputController(playing, () => !started && !hud.open, act)
function sync() {
  input.clear()
  game.resetTime()
  last = 0
  document.body.dataset.mode = started ? 'drive' : 'intro'
  audio.setActive(playing() && !prefs.muted)
  hud.refresh(started, lights)
  save(prefs)
}
function start() {
  if (started) return
  if (!prefs.muted) audio.unlock()
  started = true
  sync()
}
function adapt(dt: number) {
  if (prefs.quality !== 'Auto' || !playing()) return
  timeBudget += dt
  frames++
  if (timeBudget < 3) return
  const fps = frames / timeBudget
  if (fps < 39 && quality > 0) {
    quality = quality === 2 ? 1 : 0
    quiet = 0
    adjust()
  } else if (fps > 56 && quality < 2 && ++quiet >= 3) {
    quality = quality === 0 ? 1 : 2
    quiet = 0
    adjust()
  } else if (fps <= 56) quiet = 0
  timeBudget = frames = 0
}
function adjust() {
  if (prefs.quality !== 'Auto') quality = ({ Low: 0, Medium: 1, High: 2, Ultra: 3 } as const)[prefs.quality]
  else if (quality === 3) quality = 1
  const next = Math.min(devicePixelRatio, [software ? 0.76 : 0.88, 1.2, 1.8, 2][quality])
  if (engine.map.getPixelRatio() !== next) engine.map.setPixelRatio(next)
}
function act(key: string) {
  if (locked) return
  const [k, v] = key.split(':')
  if (k === 'start' && !hud.open) {
    start()
    return
  }
  if (k === 'full') {
    void (
      document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
    ).catch(() => hud.notify('Fullscreen unavailable'))
    return
  }
  if (k === 'close' || (k === 'escape' && hud.open)) {
    hud.close()
    sync()
    return
  }
  if (k === 'settings') {
    hud.settings()
    sync()
    return
  }
  if (k === 'mute') {
    prefs.muted = !prefs.muted
    if (!prefs.muted && started) audio.unlock()
  } else if (k === 'radar') prefs.radar = !prefs.radar
  else if (k === 'model' && Object.hasOwn(vehicles, v)) {
    prefs.model = v as VehicleId
    game.teleport(game.current)
  } else if (k === 'time' && times.includes(v as Time)) {
    prefs.time = v as Time
    lights = v === 'Night' || v === 'Dusk'
  } else if (k === 'quality' && qualityLevels.some((t) => t === v)) {
    prefs.quality = v as typeof prefs.quality
    adjust()
  } else if (!started || loading) return
  else if (k === 'pause' || k === 'escape') {
    hud.pause()
    sync()
    return
  } else if (k === 'places') {
    hud.places(game.current)
    sync()
    return
  } else if (k === 'pilot') {
    void travel(pilotOrigin, pilotHeading)
    return
  } else if (k === 'wet') {
    wet = !wet
    if (hud.open) {
      hud.close()
      sync()
    }
    hud.notify(wet ? 'Wet asphalt · Mashtots pilot' : 'Dry asphalt')
  } else if (k === 'travel') {
    void travel(pins[Number(v)], undefined, Number(v))
    return
  } else if (k === 'performance') {
    fpsDisplay.hidden = !fpsDisplay.hidden
    fpsDisplay.textContent = 'Measuring FPS…'
    samples = since = 0
    if (hud.open) {
      hud.close()
      sync()
    }
    return
  } else if (k === 'instruments' || k === 'driver' || k === 'cockpit') {
    if (k === 'instruments') document.body.classList.toggle('hide-instruments')
    else {
      camera.driver = k === 'cockpit' ? !cockpit : cockpit || !camera.driver
      setCabin(k === 'cockpit' && camera.driver)
      camera.reset = true
    }
    if (hud.open) {
      hud.close()
      sync()
    }
    return
  } else if (k === 'camera') {
    setCabin(false)
    hud.notify(camera.cycle() + ' camera')
  } else if (k === 'lights') lights = !lights
  else if (k === 'recover') {
    void travel(game.current, undefined, -1)
    return
  } else if (k === 'share') {
    const url = link(game.current, location.href)
    hud.close()
    sync()
    void (async () => {
      try {
        await navigator.clipboard.writeText(url)
        hud.notify('Location link copied')
      } catch {
        hud.copy(url)
        sync()
      }
    })()
    return
  }
  hud.refresh(started, lights)
  audio.setActive(playing() && !prefs.muted)
  save(prefs)
}
document.addEventListener(
  'click',
  (e) => {
    if (
      playing() &&
      document.body.classList.contains('hide-instruments') &&
      !(e.target as Element).closest('a,button')
    ) {
      document.body.classList.remove('hide-instruments')
      return
    }
    const b = (e.target as Element).closest<HTMLElement>('[data-act]')
    if (b) {
      if (e.detail) b.blur()
      act(b.dataset.act!)
    }
  },
  opts,
)
el('panel').addEventListener(
  'cancel',
  (e) => {
    e.preventDefault()
    act('close')
  },
  opts,
)
el('panel').addEventListener(
  'click',
  (e) => {
    if (
      e.target === el('panel') &&
      (e.clientX < el('panel').getBoundingClientRect().left ||
        e.clientX > el('panel').getBoundingClientRect().right)
    )
      act('close')
  },
  opts,
)
document.addEventListener('fullscreenchange', () => hud.refresh(started, lights), opts)
async function travel(p: Point, heading?: number, index?: number) {
  const ticket = ++revision
  readyToRender = false
  loading = true
  fetching = false
  hud.close()
  sync()
  hud.loading(
    index === -1
      ? 'Finding a clear road'
      : index === undefined
        ? p === pilotOrigin
          ? 'Loading Mashtots Avenue'
          : 'Loading shared location'
        : 'Loading ' + landmarks[index].name.split(' /')[0],
  )
  try {
    await world.load(p)
    if (revision !== ticket) return
    const pose = resolveSpawn(world, p, heading)
    if (!pose) throw Error('No free road')
    if (distance(pose, p) > 110) await world.load(pose)
    if (revision !== ticket) return
    game.teleport(pose)
    anchor = { ...pose }
    ready = true
    readyToRender = true
    camera.reset = true
    layer.ready = false
    if (index != null && index >= 0 && !prefs.found.includes(index)) prefs.found.push(index)
    el('pin').textContent =
      index != null && index >= 0
        ? landmarks[index].name.split(' /')[0]
        : onPilot(p, 1)
          ? 'Mashtots Avenue · Pilot'
          : 'Shared location'
    if (heading !== undefined && distance(pose, p) > 1) hud.notify('Moved to a nearby clear street')
  } catch {
    if (ticket !== revision) return
    if (ready) {
      readyToRender = true
      game.teleport(game.safe)
      camera.reset = true
      loading = false
      hud.loading()
      sync()
      hud.issue('Road unavailable. Restored your safe position.', () => void travel(p, heading, index))
    } else {
      hud.loading()
      hud.issue(
        'Local roads could not load.',
        () => void travel(pins[0], undefined, 0),
        'Retry at Republic Square',
      )
    }
  }
}
function fetchRoads(p: Point) {
  if (fetching || loading || distance(anchor, p) < 118) return
  const ahead = Math.min(82, Math.max(-25, game.current.speed * 1.5))
  const q = {
      x: p.x + Math.sin(game.current.heading) * ahead,
      y: p.y + Math.cos(game.current.heading) * ahead,
    },
    ticket = revision
  fetching = true
  world
    .load(q)
    .then(() => {
      if (ticket === revision) {
        anchor = q
        fetching = false
      }
    })
    .catch(() => {
      if (ticket !== revision) return
      hud.issue('Nearby roads unavailable.', () => {
        fetching = false
        fetchRoads(game.current)
      })
    })
}
function tick(now: number) {
  frame = requestAnimationFrame(tick)
  if (!ready || !readyToRender || locked || document.hidden) return
  const elapsed = last ? Math.max(0, (now - last) / 1000) : 0
  last = now
  const dt = Math.min(0.33, elapsed)
  if (loading && layer.ready && layer.frame?.pose === game.current) {
    loading = false
    hud.loading()
    sync()
  }
  const active = playing()
  const p = active ? game.advance(elapsed, input.values, prefs.model) : game.current
  if (active) {
    prefs.best = Math.max(prefs.best, Math.round(Math.abs(p.speed) * 3.6))
    for (let i = 0; i < pins.length; i++)
      if (
        !prefs.found.includes(i) &&
        distance(pins[i], p) < (i === 7 ? 650 : i === 5 || i === 6 ? 165 : 100)
      ) {
        prefs.found.push(i)
        save(prefs)
        hud.notify('Discovered ' + landmarks[i].name.split(' /')[0])
      }
    if (now - saveAt > 4000) {
      save(prefs)
      saveAt = now
    }
    fetchRoads(p)
    audio.update(p, input.values)
  }
  adapt(elapsed)
  hud.update(p, game.status, started, now, quality)
  camera.hoodHeight = prefs.model === 'SUV' ? 1.68 : prefs.model === 'Sedan' ? 1.53 : 1.39
  camera.sync(p, !started, dt)
  engine.refresh(p, prefs.time === 'Night')
  layer.frame = {
    pose: p,
    dt,
    model: prefs.model,
    hood: started && (camera.mode === 2 || camera.driver),
    driver: started && camera.driver,
    wet,
    driving: active,
    cockpit: started && cockpit,
    headlights: lights,
    time: prefs.time,
    quality,
  }
  engine.map.triggerRepaint()
}
function fatal(msg: string) {
  locked = true
  hud.close()
  sync()
  hud.loading()
  hud.issue(msg, () => location.reload(), 'Reload')
}
async function init() {
  try {
    engine = new MapEngine(
      el('map'),
      (kind) => {
        if (kind === 'style') {
          fatal('Map style unavailable.')
          return
        }
        if (!mapWarning) {
          mapWarning = true
          hud.notify('Distant map offline · Local roads available', 3000)
          const retry = el('retryMap')
          retry.hidden = false
          retry.onclick = () => {
            const source = engine.map.getSource<import('maplibre-gl').VectorTileSource>('openmaptiles')
            mapWarning = false
            retry.hidden = true
            source?.setUrl('https://tiles.openfreemap.org/planet')
          }
        }
      },
      !software && prefs.quality !== 'Low',
    )
  } catch {
    fatal('WebGL 2 unavailable. Enable hardware acceleration to drive.')
    return
  }
  const { map } = engine
  let generation = 0
  let prepared = false
  function attach() {
    if (locked || !prepared || listeners.signal.aborted || map.getLayer('drive')) return
    try {
      layer = new ThreeLayer(world, prefs.model)
      map.addLayer(layer)
      if (!camera) map.on('render', () => instrumentation(performance.now()))
      el('alert').hidden = true
      if (!camera) {
        camera = new CameraController(map, world)
        adjust()
        frame = requestAnimationFrame(tick)
      }
      const pose = ready
        ? game.safe
        : pilotStart
          ? { ...pilotOrigin, heading: pilotHeading }
          : shared(location.href)
      if (pose === null) hud.notify('Invalid location · Starting at Republic Square')
      if (pose) void travel(pose, pose.heading)
      else void travel(pins[0], undefined, 0)
    } catch {
      fatal(generation ? 'Graphics could not be restored.' : 'Graphics could not start.')
    }
  }
  map.on('webglcontextlost', () => {
    const lost = ++generation
    revision++
    readyToRender = false
    locked = true
    hud.close()
    sync()
    hud.loading('Restoring graphics…')
    setTimeout(() => {
      if (locked && generation === lost && !listeners.signal.aborted) fatal('Graphics could not be restored.')
    }, 12000)
  })
  map.on('webglcontextrestored', () => {
    if (!locked) return
    // MapLibre emits this event before its replacement style is loaded.
    // The previous style already called onRemove and terminated the road worker.
    const lost = generation
    const restore = () => {
      if (generation !== lost || listeners.signal.aborted) return
      locked = false
      attach()
    }
    if (map.getLayer('background')) restore()
    else map.once('style.load', restore)
  })
  const style = new Promise<void>((ok) => {
    if (map.getLayer('background')) ok()
    else map.once('style.load', () => ok())
  })
  try {
    await Promise.all([loadTerrain(), style])
  } catch {
    fatal('Terrain could not load.')
    return
  }
  prepared = true
  attach()
}
function dispose() {
  cancelAnimationFrame(frame)
  revision++
  listeners.abort()
  fpsDisplay.remove()
  audio.dispose()
  input.dispose()
  world.dispose()
  engine?.map.remove()
}
window.addEventListener(
  'pagehide',
  (e) => {
    save(prefs)
    if (!e.persisted) dispose()
  },
  opts,
)
if (import.meta.hot) import.meta.hot.dispose(dispose)
if (import.meta.env.DEV || import.meta.env.VITE_TEST === '1') {
  Object.assign(window, {
    drive: {
      game,
      world,
      prefs,
      act,
      travel,
      input,
      playing,
      get layer() {
        return layer
      },
      get map() {
        return engine.map
      },
      get camera() {
        return camera
      },
      get quality() {
        return quality
      },
    },
  })
}
void init()
