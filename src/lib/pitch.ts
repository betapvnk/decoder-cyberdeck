/**
 * Pure pitch-detection and note math for the Tuner. No DOM, no Web Audio.
 * Detection is YIN (de Cheveigné & Kawahara, 2002) with parabolic interpolation.
 */

export type PitchResult = {
  /** Fundamental in Hz. */
  freq: number
  /** 0..1, how periodic the signal is (1 - YIN aperiodicity). */
  clarity: number
  /** Signal level, RMS. */
  rms: number
}

export type PitchOptions = {
  minFreq?: number
  maxFreq?: number
  /** YIN absolute threshold. Lower is stricter. */
  threshold?: number
  /** Below this RMS the input counts as silence. */
  gate?: number
  /** Minimum clarity to report a pitch. */
  minClarity?: number
}

export const DEFAULTS = { minFreq: 35, maxFreq: 1500, threshold: 0.15, gate: 0.01, minClarity: 0.8 } as const

export function rms(buf: ArrayLike<number>): number {
  let sum = 0
  for (let i = 0; i < buf.length; i += 1) sum += buf[i] * buf[i]
  return buf.length ? Math.sqrt(sum / buf.length) : 0
}

/** Detect the fundamental in `buf`, or null for silence / noise / unpitched sound. */
export function detectPitch(buf: ArrayLike<number>, sampleRate: number, opts: PitchOptions = {}): PitchResult | null {
  const o = { ...DEFAULTS, ...opts }
  const level = rms(buf)
  if (!(level >= o.gate)) return null

  const tauMin = Math.max(2, Math.floor(sampleRate / o.maxFreq))
  const tauMax = Math.min(Math.floor(sampleRate / o.minFreq), buf.length - 2)
  const w = Math.min(Math.floor(buf.length / 2), buf.length - tauMax)
  if (w < tauMin * 2 || tauMax <= tauMin + 2) return null

  // Difference function d(tau), then cumulative mean normalised difference.
  const cmnd = new Float32Array(tauMax + 1)
  cmnd[0] = 1
  let running = 0
  for (let tau = 1; tau <= tauMax; tau += 1) {
    let d = 0
    for (let i = 0; i < w; i += 1) {
      const delta = buf[i] - buf[i + tau]
      d += delta * delta
    }
    running += d
    cmnd[tau] = running > 0 ? (d * tau) / running : 1
  }

  // First dip under the threshold, walked down to its local minimum.
  let tau = -1
  for (let t = tauMin; t < tauMax; t += 1) {
    if (cmnd[t] < o.threshold) {
      while (t + 1 < tauMax && cmnd[t + 1] < cmnd[t]) t += 1
      tau = t
      break
    }
  }
  if (tau < 0) return null

  const clarity = 1 - cmnd[tau]
  if (clarity < o.minClarity) return null

  // Parabolic interpolation around the minimum for sub-sample precision.
  let better = tau
  if (tau > 1 && tau < tauMax) {
    const a = cmnd[tau - 1]
    const b = cmnd[tau]
    const c = cmnd[tau + 1]
    const denom = a - 2 * b + c
    if (denom !== 0) better = tau + (a - c) / (2 * denom)
  }
  const freq = sampleRate / better
  if (!Number.isFinite(freq) || freq < o.minFreq || freq > o.maxFreq) return null
  return { freq, clarity, rms: level }
}

/* ---------- Note math ---------- */

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const

export const A4_MIN = 430
export const A4_MAX = 450
export const A4_DEFAULT = 440
export const IN_TUNE_CENTS = 5

export function clampA4(a4: number): number {
  if (!Number.isFinite(a4)) return A4_DEFAULT
  return Math.min(A4_MAX, Math.max(A4_MIN, Math.round(a4)))
}

export function midiToFreq(midi: number, a4 = A4_DEFAULT): number {
  return a4 * 2 ** ((midi - 69) / 12)
}

export function freqToMidi(freq: number, a4 = A4_DEFAULT): number {
  return 69 + 12 * Math.log2(freq / a4)
}

export function centsBetween(freq: number, ref: number): number {
  return 1200 * Math.log2(freq / ref)
}

export function midiName(midi: number): { name: string; octave: number } {
  const n = ((midi % 12) + 12) % 12
  return { name: NOTE_NAMES[n], octave: Math.floor(midi / 12) - 1 }
}

export type NoteInfo = {
  midi: number
  name: string
  octave: number
  /** Frequency of the nearest equal-tempered note. */
  target: number
  /** Signed cents from that note, -50..+50. */
  cents: number
}

export function nearestNote(freq: number, a4 = A4_DEFAULT): NoteInfo {
  const midi = Math.round(freqToMidi(freq, a4))
  const target = midiToFreq(midi, a4)
  return { midi, ...midiName(midi), target, cents: centsBetween(freq, target) }
}

/* ---------- Instrument presets ---------- */

export type InstrumentId = 'chromatic' | 'guitar' | 'bass' | 'ukulele'

export type InstrumentString = { label: string; midi: number }

export const INSTRUMENTS: Record<InstrumentId, { label: string; strings: InstrumentString[] }> = {
  chromatic: { label: 'CHROM', strings: [] },
  guitar: {
    label: 'GUITAR',
    strings: [
      { label: 'E2', midi: 40 },
      { label: 'A2', midi: 45 },
      { label: 'D3', midi: 50 },
      { label: 'G3', midi: 55 },
      { label: 'B3', midi: 59 },
      { label: 'E4', midi: 64 },
    ],
  },
  bass: {
    label: 'BASS',
    strings: [
      { label: 'E1', midi: 28 },
      { label: 'A1', midi: 33 },
      { label: 'D2', midi: 38 },
      { label: 'G2', midi: 43 },
    ],
  },
  ukulele: {
    label: 'UKE',
    // Standard re-entrant GCEA tuning. Shown low-to-high in pitch order.
    strings: [
      { label: 'C4', midi: 60 },
      { label: 'E4', midi: 64 },
      { label: 'G4', midi: 67 },
      { label: 'A4', midi: 69 },
    ],
  },
}

/** Index of the string whose pitch is closest (in cents) to `freq`, or -1 for none. */
export function nearestString(freq: number, instrument: InstrumentId, a4 = A4_DEFAULT): number {
  const strings = INSTRUMENTS[instrument].strings
  let best = -1
  let bestDist = Infinity
  strings.forEach((s, i) => {
    const dist = Math.abs(centsBetween(freq, midiToFreq(s.midi, a4)))
    if (dist < bestDist) {
      bestDist = dist
      best = i
    }
  })
  return best
}

/* ---------- Smoothing ---------- */

/**
 * Steadies the readout: a median over the last few detections, and a short hold
 * after the signal drops so the needle does not flicker between plucks.
 */
export class PitchSmoother {
  private recent: number[] = []
  private lastAt = -Infinity
  private last: number | null = null

  private readonly size: number
  private readonly holdMs: number

  constructor(size = 5, holdMs = 600) {
    this.size = size
    this.holdMs = holdMs
  }

  push(freq: number | null, nowMs: number): { freq: number | null; held: boolean } {
    if (freq != null) {
      // A big jump (new note) restarts the median so the needle follows quickly.
      const prev = this.recent[this.recent.length - 1]
      if (prev != null && Math.abs(centsBetween(freq, prev)) > 80) this.recent = []
      this.recent.push(freq)
      if (this.recent.length > this.size) this.recent.shift()
      const sorted = [...this.recent].sort((a, b) => a - b)
      this.last = sorted[Math.floor(sorted.length / 2)]
      this.lastAt = nowMs
      return { freq: this.last, held: false }
    }
    if (this.last != null && nowMs - this.lastAt <= this.holdMs) return { freq: this.last, held: true }
    this.reset()
    return { freq: null, held: false }
  }

  reset(): void {
    this.recent = []
    this.last = null
    this.lastAt = -Infinity
  }
}
