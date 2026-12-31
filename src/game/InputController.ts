import type { Controls } from './CarPhysics'
const keys: Record<string, keyof Controls> = {
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  KeyW: 'gas',
  ArrowUp: 'gas',
  KeyS: 'brake',
  ArrowDown: 'brake',
  Space: 'drift',
  KeyH: 'horn',
}
const toggles: Record<string, string> = {
  Escape: 'escape',
  KeyR: 'recover',
  KeyL: 'lights',
  KeyC: 'camera',
  KeyM: 'mute',
  KeyB: 'places',
  KeyV: 'radar',
  KeyI: 'driver',
  KeyK: 'cockpit',
  KeyF: 'performance',
  KeyN: 'wet',
  KeyU: 'instruments',
}
export class InputController {
  readonly values: Controls = {
    gas: false,
    brake: false,
    left: false,
    right: false,
    drift: false,
    horn: false,
  }
  private keyboard = new Set<string>()
  private pointers = new Map<number, keyof Controls>()
  private ac = new AbortController()
  constructor(active: () => boolean, intro: () => boolean, action: (act: string) => void) {
    const options = { signal: this.ac.signal }
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.metaKey || e.ctrlKey || e.altKey) return
        const onButton = e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement
        if (e.code === 'Enter' && intro() && !onButton) {
          e.preventDefault()
          if (!e.repeat) action('start')
          return
        }
        if (e.code === 'Escape' || (active() && toggles[e.code]) || (intro() && e.code === 'KeyM')) {
          e.preventDefault()
          if (!e.repeat) action(toggles[e.code])
          return
        }
        if (
          !active() ||
          !keys[e.code] ||
          (onButton && e.code === 'Space' && e.target.matches(':focus-visible'))
        )
          return
        e.preventDefault()
        if (!e.repeat) {
          this.keyboard.add(e.code)
          this.sync()
        }
      },
      options,
    )
    window.addEventListener(
      'keyup',
      (e) => {
        this.keyboard.delete(e.code)
        this.sync()
      },
      options,
    )
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-held]')) {
      button.addEventListener(
        'pointerdown',
        (e) => {
          if (!active()) return
          e.preventDefault()
          button.setPointerCapture(e.pointerId)
          this.pointers.set(e.pointerId, button.dataset.held as keyof Controls)
          this.sync()
        },
        options,
      )
      for (const type of ['pointerup', 'lostpointercapture', 'pointercancel'] as const)
        button.addEventListener(
          type,
          (e) => {
            this.pointers.delete(e.pointerId)
            this.sync()
          },
          options,
        )
    }
    const blur = () => {
      this.clear()
      if (active()) action('pause')
    }
    window.addEventListener('blur', blur, options)
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) blur()
      },
      options,
    )
  }
  private sync() {
    for (const k of Object.keys(this.values) as (keyof Controls)[]) this.values[k] = false
    for (const key of this.keyboard) this.values[keys[key]] = true
    for (const k of this.pointers.values()) this.values[k] = true
    for (const b of document.querySelectorAll<HTMLElement>('[data-held]'))
      b.classList.toggle('pressed', this.values[b.dataset.held as keyof Controls])
  }
  clear() {
    this.keyboard.clear()
    this.pointers.clear()
    this.sync()
  }
  dispose() {
    this.ac.abort()
  }
}
