/**
 * Beat clock for TRANSMISSIONS visuals. Driven by the HTMLAudioElement's
 * currentTime plus each track's BPM — never by an AudioContext, so iOS
 * background and lock-screen playback stay untouched.
 */

/** Phase in [0, 1) of the current beat, or 0 if the clock is not usable. */
export function beatPhase(currentTime: number, bpm: number, offset = 0): number {
  if (!Number.isFinite(currentTime) || !Number.isFinite(bpm) || bpm <= 0) return 0
  const period = 60 / bpm
  const off = Number.isFinite(offset) ? offset : 0
  const phase = ((currentTime - off) / period) % 1
  return phase < 0 ? phase + 1 : phase
}

/** Whole beats elapsed on the same clock (for a downbeat kick every 4). */
export function beatIndex(currentTime: number, bpm: number, offset = 0): number {
  if (!Number.isFinite(currentTime) || !Number.isFinite(bpm) || bpm <= 0) return 0
  const period = 60 / bpm
  const off = Number.isFinite(offset) ? offset : 0
  return Math.floor((currentTime - off) / period)
}

/**
 * Cover bounce: 1 + amount at the start of the beat (phase 0), ease-out
 * snap back to 1 by the end of the beat.
 */
export function beatScale(phase: number, amount = 0.05): number {
  const p = Math.min(1, Math.max(0, phase))
  return 1 + amount * (1 - p) ** 3
}
