import type { CarState, Controls } from './CarPhysics'

/** Continuous engine, road contact and horn voices. No samples or network loads. */
function buildVoices(context: AudioContext) {
  const master = context.createGain()
  master.gain.value = 0
  master.connect(context.destination)
  const running: AudioScheduledSourceNode[] = []

  function bus() {
    const gain = context.createGain()
    gain.gain.value = 0
    gain.connect(master)
    return gain
  }
  function voice(hz: number, harmonics: number[], target: AudioNode) {
    const oscillator = context.createOscillator()
    oscillator.frequency.value = hz
    const real = new Float32Array(harmonics.length + 1)
    oscillator.setPeriodicWave(context.createPeriodicWave(real, Float32Array.of(0, ...harmonics)))
    oscillator.connect(target)
    oscillator.start()
    running.push(oscillator)
    return oscillator
  }
  const engine = bus(),
    intake = bus(),
    road = bus(),
    horn = bus()
  const lowpass = context.createBiquadFilter()
  lowpass.type = 'lowpass'
  lowpass.Q.value = 0.55
  lowpass.frequency.value = 400
  lowpass.connect(engine)
  // Two firing events per crankshaft revolution, with quieter rotational
  // harmonics and a small irregularity at low rpm.
  const exhaust = voice(29, [1, 0.53, 0.22, 0.24, 0.19, 0.09, 0.1, 0.09, 0.07, 0.065, 0.03, 0.05], lowpass)
  const crank = voice(14.5, [0.18, 0.03, 0.68, 0.02, 0.32, 0.09, 0.16, 0.04, 0.17], lowpass)
  const wobble = context.createGain()
  wobble.gain.value = 11
  wobble.connect(exhaust.detune)
  wobble.connect(crank.detune)
  voice(9.1, [1, 0.5, 0.14], wobble)

  const noise = context.createBufferSource()
  const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate)
  const channel = buffer.getChannelData(0)
  for (let i = 0; i < channel.length; ++i) channel[i] = Math.random() * 2 - 1
  noise.buffer = buffer
  noise.loop = true
  function filtered(target: AudioNode, q: number) {
    const filter = context.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = q
    noise.connect(filter)
    filter.connect(target)
    return filter
  }
  const intakeFilter = filtered(intake, 1.1)
  const tireFilter = filtered(road, 0.57)
  noise.start()
  running.push(noise)
  voice(402, [0.85, 0.32, 0.24, 0.1, 0.18, 0.12, 0.06], horn)
  voice(508, [0.95, 0.32, 0.12, 0.1, 0.08], horn)

  function target(param: AudioParam, value: number, lag = 0.045) {
    param.setTargetAtTime(value, context.currentTime, lag)
  }
  return {
    context,
    active(on: boolean) {
      target(master.gain, on ? 0.52 : 0, 0.008)
      if (!on) target(horn.gain, 0, 0.004)
    },
    update(s: CarState, input: Controls) {
      const rev = s.rpm / 60
      const shift = s.shiftTimer > 0.04
      const load = ((input.gas && !s.braking) || (s.gear < 0 && input.brake)) && !shift ? 1 : 0
      const speed = Math.min(1, Math.hypot(s.speed, s.lateral) / 55)
      target(exhaust.frequency, rev * 2, 0.021)
      target(crank.frequency, rev, 0.023)
      target(wobble.gain, 12 / (1 + rev * 0.032))
      target(lowpass.frequency, 190 + rev * (6 + 5 * load))
      target(engine.gain, (0.084 + 0.071 * load + 0.00043 * rev) * (shift ? 0.58 : 1), 0.028)
      target(intakeFilter.frequency, 125 + rev * 3)
      target(intake.gain, 0.052 + 0.09 * load)
      target(tireFilter.frequency, 460 + speed * 1090 + s.slip * 1860)
      target(tireFilter.Q, 0.56 + 5 * s.slip)
      target(road.gain, 0.115 * speed + 0.56 * s.slip * Math.min(1, speed * 12))
      target(horn.gain, input.horn ? 0.23 : 0, input.horn ? 0.006 : 0.023)
    },
    dispose() {
      for (const node of running) {
        node.stop()
        node.disconnect()
      }
      master.disconnect()
    },
  }
}

export class AudioEngine {
  private voices?: ReturnType<typeof buildVoices>
  private active = false
  private suspension?: ReturnType<typeof setTimeout>

  /** Must be called directly inside a user gesture. Audio is always optional. */
  unlock() {
    if (typeof AudioContext === 'undefined') return
    try {
      if (!this.voices || this.voices.context.state === 'closed') {
        const context = new AudioContext({ latencyHint: 'interactive' })
        try {
          this.voices = buildVoices(context)
        } catch {
          void context.close().catch(() => {})
          return
        }
      }
      this.setActive(true)
    } catch {
      // Browsers and embedded views may explicitly disallow an audio context.
    }
  }

  setActive(active: boolean) {
    this.active = active
    const voices = this.voices
    if (!voices) return
    clearTimeout(this.suspension)
    voices.active(active)
    if (active) {
      if (voices.context.state !== 'running') void voices.context.resume().catch(() => {})
    } else {
      this.suspension = setTimeout(() => {
        if (!this.active) void voices.context.suspend().catch(() => {})
      }, 65)
    }
  }

  update(state: CarState, input: Controls) {
    if (this.active && this.voices?.context.state === 'running') this.voices.update(state, input)
  }

  dispose() {
    clearTimeout(this.suspension)
    if (!this.voices) return
    this.voices.dispose()
    void this.voices.context.close().catch(() => {})
    this.voices = undefined
  }
}
