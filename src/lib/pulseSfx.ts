/**
 * PULSE sound effects: a short flatline beep and a defibrillator thump.
 * Uses its own small AudioContext that makes sound only (no media element is routed
 * through it), so the Decoder player and its background / lock-screen playback are untouched.
 * Must be called from a user gesture the first time (a tap), like any web audio.
 */
let ctx: AudioContext | null = null

function audio(): AudioContext | null {
  try {
    if (!ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return null
      ctx = new Ctor()
    }
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
    return ctx
  } catch {
    return null
  }
}

/** Call on the first tap so later beeps are allowed to play. */
export function primeSfx(): void {
  audio()
}

/** Long monotone flatline tone, ~1.4 s, quiet. */
export function flatlineBeep(): void {
  const c = audio()
  if (!c) return
  const t = c.currentTime
  const osc = c.createOscillator()
  const gain = c.createGain()
  osc.type = 'sine'
  osc.frequency.value = 880
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(0.07, t + 0.03)
  gain.gain.setValueAtTime(0.07, t + 1.1)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.4)
  osc.connect(gain).connect(c.destination)
  osc.start(t)
  osc.stop(t + 1.45)
}

/** Defibrillator thump: a low, fast pitch drop with a click. */
export function defibThump(): void {
  const c = audio()
  if (!c) return
  const t = c.currentTime
  const osc = c.createOscillator()
  const gain = c.createGain()
  osc.type = 'triangle'
  osc.frequency.setValueAtTime(160, t)
  osc.frequency.exponentialRampToValueAtTime(38, t + 0.28)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(0.22, t + 0.01)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.4)
  osc.connect(gain).connect(c.destination)
  osc.start(t)
  osc.stop(t + 0.42)
}

function blip(freqs: number[], dur: number, vol: number, type: OscillatorType = 'square'): void {
  const c = audio()
  if (!c) return
  const t = c.currentTime
  const osc = c.createOscillator()
  const gain = c.createGain()
  osc.type = type
  freqs.forEach((f, i) => osc.frequency.setValueAtTime(f, t + (i * dur) / freqs.length))
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.01)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(gain).connect(c.destination)
  osc.start(t)
  osc.stop(t + dur + 0.02)
}

/** Tiny two-note chirp for a SHARD. */
export function shardBlip(): void {
  blip([1320, 1760], 0.1, 0.035)
}

/** Rising three-note chime for a power-up. */
export function powerChime(): void {
  blip([520, 780, 1040], 0.26, 0.05, 'triangle')
}

/** Low crunch when the shield eats a hit. */
export function shieldBreak(): void {
  blip([300, 180, 90], 0.3, 0.07, 'sawtooth')
}
