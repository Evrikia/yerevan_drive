import {
  createElement,
  MapPin,
  Sunset,
  Volume2,
  VolumeX,
  Settings,
  Maximize,
  Minimize,
  Map as MapIcon,
  Share2,
  RotateCcw,
  Camera,
  Pause,
  X,
  ChevronLeft,
  ChevronRight,
  Megaphone,
  Sun,
  Moon,
  Sunrise,
  Check,
  Play,
} from 'lucide'
import { type Prefs, qualityLevels } from '../state/Storage'
import { times } from '../game/Atmosphere'
import { vehicles } from '../data/vehicles'
import { landmarks } from '../data/landmarks'
import { distance, toPoint, type Point } from '../map/Coordinates'
import { miniMap } from './MiniMap'
import type { WorldIndex } from '../map/WorldIndex'
import type { CarState } from '../game/CarPhysics'
export function el<T extends HTMLElement = HTMLElement>(id: string) {
  return document.getElementById(id)! as T
}
const Headlights: typeof Play = [['path', { d: 'M12 5Q22 5 22 12T12 19Q8 12 12 5ZM2 7H7M1 12H7M2 17H7' }]]
const icons = {
  pin: MapPin,
  sun: Sunset,
  volume: Volume2,
  mute: VolumeX,
  settings: Settings,
  full: Maximize,
  small: Minimize,
  places: MapIcon,
  share: Share2,
  recover: RotateCcw,
  camera: Camera,
  pause: Pause,
  close: X,
  left: ChevronLeft,
  right: ChevronRight,
  horn: Megaphone,
  day: Sun,
  moon: Moon,
  rise: Sunrise,
  check: Check,
  lights: Headlights,
  play: Play,
}
type Icon = keyof typeof icons
function icon(k: Icon) {
  const svg = createElement(icons[k])
  svg.setAttribute('aria-hidden', 'true')
  return svg.outerHTML
}
function button(key: string, k: Icon, name: string, cls = '') {
  return (
    '<button data-act="' +
    key +
    '" aria-label="' +
    name +
    '" title="' +
    name +
    '" class="glass ' +
    cls +
    '">' +
    icon(k) +
    '</button>'
  )
}
const panel = el<HTMLDialogElement>('panel')
const touch = el('touch')
let stamp = 0,
  lastRadar = 0
export class HUD {
  private deadline = 0
  private notice = ''
  private page = ''
  private last = ''
  constructor(
    private prefs: Prefs,
    private world: WorldIndex,
  ) {
    document
      .querySelectorAll<HTMLElement>('[data-icon]')
      .forEach((t) => (t.innerHTML = icon(t.dataset.icon as Icon)))
    const hold = (k: string, label: string, glyph?: Icon) =>
      '<button data-held="' +
      k +
      '" aria-label="' +
      label +
      '" class="glass">' +
      (glyph ? icon(glyph) : label) +
      '</button>'
    touch.innerHTML =
      '<div>' +
      hold('left', 'Steer left', 'left') +
      hold('right', 'Steer right', 'right') +
      '</div><div>' +
      hold('horn', 'Horn', 'horn') +
      hold('drift', 'Drift') +
      hold('brake', 'Brake') +
      hold('gas', 'Gas') +
      '</div>'
    el('lamp').innerHTML = icon('lights')
    this.refresh(false, false)
  }
  refresh(active: boolean, lights: boolean) {
    const p = this.prefs
    const sound = button('mute', p.muted ? 'mute' : 'volume', p.muted ? 'Unmute (M)' : 'Mute (M)')
    const full = document.fullscreenEnabled
      ? button('full', document.fullscreenElement ? 'small' : 'full', 'Toggle fullscreen', 'desktop')
      : ''
    const settings = button('settings', 'settings', 'Settings')
    el('toolbar').innerHTML = active
      ? button('places', 'places', 'Landmarks (B)') +
        button('camera', 'camera', 'Change camera (C)') +
        button('lights', 'lights', 'Headlights (L)', lights ? 'on' : '') +
        button('recover', 'recover', 'Recover (R)') +
        button('share', 'share', 'Share location', 'wide') +
        sound +
        settings +
        button('pause', 'pause', 'Pause (Esc)')
      : sound + settings + full
    el('clock').textContent = p.time
    el('clockIcon').innerHTML = icon((['rise', 'sun', 'sun', 'sun', 'moon'] as Icon[])[times.indexOf(p.time)])
    el('minimap').hidden = !p.radar
    el('lamp').classList.toggle('on', lights)
    if (panel.open && this.page === 'settings') {
      const focus = document.activeElement?.getAttribute('data-act')
      this.settings()
      if (focus) panel.querySelector<HTMLButtonElement>('[data-act="' + focus + '"]')?.focus()
    }
  }
  private show(title: string, html: string, page: string) {
    this.page = page
    el('panelTitle').textContent = title
    el('content').innerHTML = html
    if (!panel.open) panel.showModal()
  }
  get open() {
    return panel.open
  }
  close() {
    if (panel.open) panel.close()
    this.page = ''
  }
  settings() {
    const p = this.prefs
    function row(title: string, field: string, list: readonly string[], value: string) {
      return (
        '<fieldset><legend>' +
        title +
        '</legend><div>' +
        list
          .map(
            (v) =>
              '<button data-act="' +
              field +
              ':' +
              v +
              '" aria-pressed="' +
              (value === v) +
              '">' +
              v +
              '</button>',
          )
          .join('') +
        '</div></fieldset>'
      )
    }
    this.show(
      'Settings',
      row('Vehicle', 'model', Object.keys(vehicles), p.model) +
        row('Time of day', 'time', times, p.time) +
        row('Graphics', 'quality', qualityLevels, p.quality) +
        '<div class="switches">' +
        [
          ['Sound', 'mute', !p.muted],
          ['Mini-map', 'radar', p.radar],
        ]
          .map(
            ([name, key, yes]) =>
              '<button data-act="' +
              key +
              '" role="switch" aria-checked="' +
              yes +
              '">' +
              name +
              '<i></i></button>',
          )
          .join('') +
        '</div><button class="primary" data-act="close">DONE</button>',
      'settings',
    )
  }
  pause() {
    this.show(
      'Paused',
      '<p>' +
        this.prefs.best +
        ' km/h top speed &nbsp; · &nbsp; ' +
        this.prefs.found.length +
        ' of 8 places discovered</p>' +
        '<button class="primary" data-act="close">RESUME ' +
        icon('play') +
        '</button>' +
        '<div class="options">' +
        ['places', 'settings', 'share']
          .map(
            (key, i) =>
              '<button data-act="' +
              key +
              '">' +
              icon(key as Icon) +
              ['Landmarks', 'Settings', 'Share location'][i] +
              '</button>',
          )
          .join('') +
        '</div>' +
        '<div class="options"><button data-act="driver">Toggle driver view</button><button data-act="instruments">' +
        (document.body.classList.contains('hide-instruments')
          ? 'Show instruments'
          : 'Hide instruments · tap to restore') +
        '</button></div>' +
        '<div class="options"><button data-act="pilot">Mashtots · 293 m pilot</button><button data-act="wet">Wet / dry road · N</button></div>' +
        '<div class="options"><button data-act="cockpit">Cockpit · K</button><button data-act="performance">Frame rate · F</button></div>' +
        '<p class="desktop guide">WASD or arrows to drive · Space to drift · H for horn · C for camera · I for driver view · U for instruments · L for lights · R to recover · V for mini-map · M for sound · B for landmarks</p>',
      'pause',
    )
  }
  places(p: Point) {
    const html = landmarks
      .map((l, i) => {
        const d = distance(toPoint(l), p),
          visited = this.prefs.found.includes(i)
        return (
          '<button class="place" data-act="travel:' +
          i +
          '">' +
          icon(visited ? 'check' : 'pin') +
          '<span>' +
          l.name +
          '<small>' +
          (visited ? 'Discovered' : 'Undiscovered') +
          ' · ' +
          (d > 999 ? (d / 1000).toFixed(1) + ' km' : Math.round(d) + ' m') +
          '</small></span>' +
          icon('right') +
          '</button>'
        )
      })
      .join('')
    this.show(
      'Landmarks',
      '<p>Choose a destination to fast travel.</p><button class="place" data-act="pilot">' +
        icon('pin') +
        '<span>Mashtots Avenue<small>293 m pilot · Pushkin Street</small></span>' +
        icon('right') +
        '</button>' +
        html,
      'places',
    )
  }
  copy(url: string) {
    this.show(
      'Share location',
      '<p>Copy this link to share your position and heading.</p><input readonly aria-label="Location link" id="link">',
      'share',
    )
    const field = el<HTMLInputElement>('link')
    field.value = url
    field.select()
  }
  notify(text: string, ms = 2100) {
    this.deadline = performance.now() + ms
    this.notice = text
  }
  loading(label = '') {
    el('loading').hidden = !label
    el('loading').querySelector('b')!.textContent = label
  }
  issue(msg: string, retry: () => void, label = 'Retry') {
    const alert = el('alert')
    alert.hidden = false
    alert.querySelector('b')!.textContent = msg
    const btn = alert.querySelector('button')!
    btn.textContent = label
    btn.onclick = () => {
      alert.hidden = true
      retry()
    }
  }
  update(s: CarState, status: string, active: boolean, now: number, q: number) {
    const text = now < this.deadline ? this.notice : status
    if (this.last !== text) {
      this.last = text
      el('status').textContent = text
      el('status').hidden = !text
    }
    if (!active) return
    if (now - stamp > 85) {
      el('speed').textContent = String(Math.round(Math.hypot(s.speed, s.lateral) * 3.6))
      el('gear').textContent = s.gear < 0 ? 'R' : String(s.gear)
      el('district').textContent = this.world.district(s)
      el('street').textContent = this.world.street(s) || 'Off road'
      document.querySelector<HTMLElement>('.revs i')!.style.width = Math.round(s.rpm / 72) + '%'
      stamp = now
    }
    if (now - lastRadar > [240, 135, 90, 65][q] && this.prefs.radar) {
      miniMap(el('minimap').querySelector('canvas')!, this.world, s)
      lastRadar = now
    }
  }
}
