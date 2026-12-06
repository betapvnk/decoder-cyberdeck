/**
 * Pure photoplethysmography (PPG) helpers for the Pulse tool.
 *
 * A fingertip over the camera (ideally lit by the flash) gets slightly darker
 * every time a heartbeat pushes blood into it. We average the frame colour,
 * keep ~10 s of timestamped samples, filter out drift and noise, and estimate
 * BPM from peak spacing cross-checked with autocorrelation.
 *
 * No DOM access here, so it can be unit-tested with synthetic signals.
 */

export const PPG_FS = 30
export const PPG_WINDOW_MS = 10_000
export const PPG_LOCK_MS = 6_000
export const PPG_WAVE_MS = 5_000
export const MIN_BPM = 42
export const MAX_BPM = 210

export type FrameColor = { r: number; g: number; b: number }
export type PpgSample = { t: number; v: number }

export type PpgPhase = 'nofinger' | 'acquiring' | 'locked'

export type PpgEstimate = {
  bpm: number
  /** 0–1 signal quality. */
  confidence: number
  bpmPeaks: number | null
  bpmAuto: number | null
  peaks: number
}

export type PpgState = {
  phase: PpgPhase
  covered: boolean
  /** 0–1 progress toward the lock window. */
  progress: number
  /** Locked BPM (rounded), or null until locked. */
  bpm: number | null
  /** Best guess while acquiring, may wobble. */
  provisional: number | null
  confidence: number
  /** Last ~5 s of the filtered waveform, scaled to [-1, 1], beats pointing up. */
  wave: number[]
}

/** Finger over the lens: mostly red, not black, not a white/open scene. */
export function isFingerCovered({ r, g, b }: FrameColor): boolean {
  if (r < 40) return false
  if (r + g + b > 750) return false
  return r > g * 1.35 && r > b * 1.35
}

/** The value we track per frame. Red dominates; green adds pulse when the torch saturates red. */
export function frameValue({ r, g }: FrameColor): number {
  return r + g
}

/** Linearly resample timestamped samples onto a uniform grid at `fs` Hz. */
export function resample(samples: readonly PpgSample[], fs = PPG_FS): number[] {
  if (samples.length < 2) return samples.map((s) => s.v)
  const t0 = samples[0]!.t
  const t1 = samples[samples.length - 1]!.t
  const n = Math.floor(((t1 - t0) / 1000) * fs) + 1
  const out = new Array<number>(n)
  let j = 0
  for (let i = 0; i < n; i += 1) {
    const t = t0 + (i * 1000) / fs
    while (j < samples.length - 2 && samples[j + 1]!.t < t) j += 1
    const a = samples[j]!
    const b = samples[j + 1]!
    const span = b.t - a.t
    const k = span > 0 ? Math.min(1, Math.max(0, (t - a.t) / span)) : 0
    out[i] = a.v + (b.v - a.v) * k
  }
  return out
}

/** Centred moving average; the window shrinks at the edges. */
export function movingAverage(x: readonly number[], width: number): number[] {
  const n = x.length
  const half = Math.max(0, Math.floor(width / 2))
  const prefix = new Float64Array(n + 1)
  for (let i = 0; i < n; i += 1) prefix[i + 1] = prefix[i]! + x[i]!
  const out = new Array<number>(n)
  for (let i = 0; i < n; i += 1) {
    const lo = Math.max(0, i - half)
    const hi = Math.min(n, i + half + 1)
    out[i] = (prefix[hi]! - prefix[lo]!) / (hi - lo)
  }
  return out
}

/**
 * Band-pass ≈0.7–3.5 Hz: detrend by subtracting a 1.2 s moving average
 * (kills drift / slow light changes), then smooth with two short moving
 * averages (kills sensor noise). Output is zero-mean, unit-variance.
 */
export function bandpass(x: readonly number[], fs = PPG_FS): number[] {
  if (x.length === 0) return []
  const trend = movingAverage(x, Math.round(fs * 1.2))
  const hp = x.map((v, i) => v - trend[i]!)
  const w = Math.max(1, Math.round(fs * 0.1))
  const lp = movingAverage(movingAverage(hp, w), w)
  const mean = lp.reduce((a, b) => a + b, 0) / lp.length
  const centred = lp.map((v) => v - mean)
  const sd = Math.sqrt(centred.reduce((a, b) => a + b * b, 0) / centred.length) || 1
  return centred.map((v) => v / sd)
}

function median(values: readonly number[]): number {
  const s = [...values].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2
}

function parabolicOffset(a: number, b: number, c: number): number {
  const d = a - 2 * b + c
  return d === 0 ? 0 : Math.max(-0.5, Math.min(0.5, (0.5 * (a - c)) / d))
}

/** Normalised autocorrelation BPM. Returns [bpm, peak correlation] or null. */
export function autocorrBpm(x: readonly number[], fs = PPG_FS): [number, number] | null {
  const lagMin = Math.floor((fs * 60) / MAX_BPM)
  const lagMax = Math.min(Math.ceil((fs * 60) / MIN_BPM), Math.floor(x.length / 2))
  if (lagMax <= lagMin + 2) return null
  const r = new Array<number>(lagMax + 2).fill(0)
  for (let lag = lagMin - 1; lag <= lagMax + 1; lag += 1) {
    let num = 0
    let ea = 0
    let eb = 0
    for (let i = 0; i + lag < x.length; i += 1) {
      num += x[i]! * x[i + lag]!
      ea += x[i]! * x[i]!
      eb += x[i + lag]! * x[i + lag]!
    }
    r[lag] = ea > 0 && eb > 0 ? num / Math.sqrt(ea * eb) : 0
  }
  let best = -1
  let bestVal = -Infinity
  for (let lag = lagMin; lag <= lagMax; lag += 1) {
    if (r[lag]! > bestVal) { bestVal = r[lag]!; best = lag }
  }
  if (best < 0 || bestVal <= 0) return null
  // Prefer the shortest lag that is a local max close to the best (avoids halving the BPM).
  for (let lag = lagMin; lag < best; lag += 1) {
    if (r[lag]! >= 0.88 * bestVal && r[lag]! >= r[lag - 1]! && r[lag]! >= r[lag + 1]!) { best = lag; bestVal = r[lag]!; break }
  }
  const refined = best + parabolicOffset(r[best - 1]!, r[best]!, r[best + 1]!)
  return [(60 * fs) / refined, bestVal]
}

/** Peak positions (fractional sample index) with a minimum spacing. */
export function findPeaks(x: readonly number[], minDist: number, threshold = 0.3): number[] {
  const half = Math.max(1, Math.floor(minDist / 2))
  const peaks: number[] = []
  for (let i = 1; i < x.length - 1; i += 1) {
    const v = x[i]!
    if (v < threshold) continue
    let isMax = true
    for (let k = Math.max(0, i - half); k <= Math.min(x.length - 1, i + half); k += 1) {
      if (x[k]! > v || (x[k]! === v && k < i)) { isMax = false; break }
    }
    if (!isMax) continue
    const pos = i + parabolicOffset(x[i - 1]!, v, x[i + 1]!)
    if (peaks.length && pos - peaks[peaks.length - 1]! < minDist) continue
    peaks.push(pos)
  }
  return peaks
}

/** Estimate BPM from a filtered, uniformly sampled waveform (beats pointing up). */
export function estimateBpm(filtered: readonly number[], fs = PPG_FS): PpgEstimate | null {
  if (filtered.length < fs * 3) return null
  const ac = autocorrBpm(filtered, fs)
  const minDist = ac ? Math.max((fs * 60) / MAX_BPM, ((60 * fs) / ac[0]) * 0.6) : (fs * 60) / MAX_BPM
  const peaks = findPeaks(filtered, minDist)
  let bpmPeaks: number | null = null
  let regularity = 0
  if (peaks.length >= 3) {
    const ibis = peaks.slice(1).map((p, i) => (p - peaks[i]!) / fs)
    const med = median(ibis)
    bpmPeaks = 60 / med
    const mad = median(ibis.map((v) => Math.abs(v - med)))
    regularity = Math.max(0, 1 - (mad / med) * 4)
  }
  if (!ac && bpmPeaks == null) return null
  const bpmAuto = ac ? ac[0] : null
  const acQuality = ac ? Math.max(0, Math.min(1, ac[1])) : 0
  let bpm: number
  let confidence: number
  if (bpmAuto != null && bpmPeaks != null && Math.abs(bpmPeaks - bpmAuto) / bpmAuto < 0.1) {
    bpm = (bpmPeaks + bpmAuto) / 2
    confidence = acQuality * (0.5 + 0.5 * regularity)
  } else if (bpmAuto != null) {
    bpm = bpmAuto
    confidence = acQuality * 0.5
  } else {
    bpm = bpmPeaks!
    confidence = regularity * 0.3
  }
  if (bpm < MIN_BPM || bpm > MAX_BPM) return null
  return { bpm, confidence, bpmPeaks, bpmAuto, peaks: peaks.length }
}

const EMPTY_STATE: PpgState = {
  phase: 'nofinger', covered: false, progress: 0, bpm: null, provisional: null, confidence: 0, wave: [],
}

/**
 * Streaming tracker: push one averaged frame colour at a time.
 * Resets whenever the finger lifts; locks after PPG_LOCK_MS of steady signal.
 */
export class PpgTracker {
  private samples: PpgSample[] = []
  private coveredSince: number | null = null
  private recent: number[] = []
  private lastEstimateAt = -Infinity
  private locked: number | null = null
  private lastConfidence = 0
  state: PpgState = EMPTY_STATE

  reset(): void {
    this.samples = []
    this.coveredSince = null
    this.recent = []
    this.lastEstimateAt = -Infinity
    this.locked = null
    this.lastConfidence = 0
    this.state = EMPTY_STATE
  }

  push(t: number, color: FrameColor): PpgState {
    if (!isFingerCovered(color)) {
      this.reset()
      return this.state
    }
    if (this.coveredSince == null) this.coveredSince = t
    this.samples.push({ t, v: frameValue(color) })
    while (this.samples.length && this.samples[0]!.t < t - PPG_WINDOW_MS) this.samples.shift()

    const uniform = resample(this.samples)
    const filtered = uniform.length >= PPG_FS ? bandpass(uniform).map((v) => -v) : []
    const elapsed = t - this.coveredSince
    // Skip the first second: auto-exposure settles after the finger lands.
    if (elapsed > 1000 && t - this.lastEstimateAt >= 250) {
      this.lastEstimateAt = t
      const est = estimateBpm(filtered)
      this.lastConfidence = est?.confidence ?? 0
      if (est && est.confidence >= 0.3) {
        this.recent.push(est.bpm)
        if (this.recent.length > 6) this.recent.shift()
      }
      const window = this.recent.slice(-4)
      const med = window.length ? median(window) : null
      const stable = window.length >= 4 && med != null && window.every((b) => Math.abs(b - med) <= 4)
      if (this.locked == null) {
        if (elapsed >= PPG_LOCK_MS && stable && this.lastConfidence >= 0.45) this.locked = med
      } else if (med != null && this.lastConfidence >= 0.35) {
        this.locked = med
      }
    }

    const waveN = Math.round((PPG_WAVE_MS / 1000) * PPG_FS)
    const tail = filtered.slice(-waveN)
    const peak = tail.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1
    const recentMed = this.recent.length ? median(this.recent) : null
    this.state = {
      phase: this.locked != null ? 'locked' : 'acquiring',
      covered: true,
      progress: Math.min(1, elapsed / PPG_LOCK_MS),
      bpm: this.locked != null ? Math.round(this.locked) : null,
      provisional: recentMed != null ? Math.round(recentMed) : null,
      confidence: this.lastConfidence,
      wave: tail.map((v) => v / peak),
    }
    return this.state
  }
}
