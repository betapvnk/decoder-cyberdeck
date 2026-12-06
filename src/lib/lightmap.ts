/**
 * Pure helpers for the Residue light map: downsample a camera frame to a small
 * grid of brightness values, normalise, and keep a decaying "afterglow".
 * No DOM access, so it is unit-tested with synthetic frames.
 *
 * Values are RELATIVE brightness (0–1), not lux and not heat.
 */

export const CAM_GRID = { cols: 16, rows: 12 } as const
/** Off-screen canvas the video is drawn into; a multiple of CAM_GRID. */
export const CAM_SAMPLE = { w: 64, h: 48 } as const

export type DecayId = 'short' | 'med' | 'long'
/** Afterglow half-life in ms: the time for a trail to fade to 50%. */
export const DECAY_HALF_LIFE_MS: Record<DecayId, number> = { short: 500, med: 2000, long: 6000 }

export type GainMode = 'auto' | 'abs'
export type GainState = { lo: number; hi: number }
export const INITIAL_GAIN: GainState = { lo: 0, hi: 1 }

/** Rec. 709 luma of 0–255 channel values, returned 0–1. */
export function lumaRec709(r: number, g: number, b: number): number {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
}

/** Source rectangle that centre-crops (cover) a video of vw×vh onto a tw×th target. Works for portrait or landscape. */
export function coverCrop(vw: number, vh: number, tw: number, th: number) {
  const target = tw / th
  const src = vw / vh
  if (src > target) {
    const sw = vh * target
    return { sx: (vw - sw) / 2, sy: 0, sw, sh: vh }
  }
  const sh = vw / target
  return { sx: 0, sy: (vh - sh) / 2, sw: vw, sh }
}

/** Box-average RGBA pixels (w×h) into cols×rows of Rec. 709 brightness, 0–1. Row-major. */
export function downsampleLuma(
  rgba: ArrayLike<number>,
  w: number,
  h: number,
  cols: number,
  rows: number,
): number[] {
  const out = new Array<number>(cols * rows).fill(0)
  const counts = new Array<number>(cols * rows).fill(0)
  for (let y = 0; y < h; y += 1) {
    const cy = Math.min(rows - 1, Math.floor((y * rows) / h))
    for (let x = 0; x < w; x += 1) {
      const cx = Math.min(cols - 1, Math.floor((x * cols) / w))
      const i = (y * w + x) * 4
      const c = cy * cols + cx
      out[c]! += lumaRec709(rgba[i]!, rgba[i + 1]!, rgba[i + 2]!)
      counts[c]! += 1
    }
  }
  return out.map((v, i) => (counts[i]! > 0 ? v / counts[i]! : 0))
}

/**
 * AUTO gain: stretch the scene's own min..max to 0..1, eased over frames so it
 * does not pump. A minimum span stops sensor noise being amplified in a flat scene.
 * ABS gain: values pass through unchanged.
 */
export function applyGain(
  live: readonly number[],
  mode: GainMode,
  state: GainState,
  ease = 0.15,
): { norm: number[]; state: GainState } {
  if (mode === 'abs') return { norm: live.map((v) => clamp01(v)), state }
  let lo = Infinity
  let hi = -Infinity
  for (const v of live) {
    if (v < lo) lo = v
    if (v > hi) hi = v
  }
  if (!Number.isFinite(lo)) return { norm: [], state }
  const next: GainState = { lo: state.lo + (lo - state.lo) * ease, hi: state.hi + (hi - state.hi) * ease }
  const span = Math.max(0.15, next.hi - next.lo)
  return { norm: live.map((v) => clamp01((v - next.lo) / span)), state: next }
}

/** Fraction of brightness kept after dtMs for a given half-life. */
export function decayFactor(dtMs: number, halfLifeMs: number): number {
  return Math.pow(0.5, Math.max(0, dtMs) / Math.max(1, halfLifeMs))
}

/** Phosphor persistence: each cell keeps max(live, previous × decay). */
export function stepGlow(
  glow: readonly number[] | null,
  live: readonly number[],
  dtMs: number,
  halfLifeMs: number,
): number[] {
  const k = decayFactor(dtMs, halfLifeMs)
  return live.map((v, i) => Math.max(v, (glow?.[i] ?? 0) * k))
}

export type LightStats = {
  hot: { x: number; y: number; v: number }
  /** Mean live brightness, relative 0–100. */
  avg: number
  /** Share of the grid that is lit only by afterglow, 0–100. */
  residuePct: number
}

export const AFTERGLOW_MIN = 0.1
export const AFTERGLOW_MARGIN = 0.06

export function lightStats(live: readonly number[], glow: readonly number[], cols: number): LightStats {
  let best = 0
  let bestV = -1
  let sum = 0
  let trail = 0
  for (let i = 0; i < glow.length; i += 1) {
    const g = glow[i]!
    const l = live[i] ?? 0
    if (g > bestV) { bestV = g; best = i }
    sum += l
    if (g >= AFTERGLOW_MIN && g - l > AFTERGLOW_MARGIN) trail += 1
  }
  const n = Math.max(1, glow.length)
  return {
    hot: { x: best % cols, y: Math.floor(best / cols), v: Math.round(Math.max(0, bestV) * 100) },
    avg: Math.round((sum / n) * 100),
    residuePct: Math.round((trail / n) * 100),
  }
}

/** Quantise 0–1 cells to 0–99 integers for compact storage. */
export function quantize(cells: readonly number[]): number[] {
  return cells.map((v) => Math.round(clamp01(v) * 99))
}

export function dequantize(cells: readonly number[]): number[] {
  return cells.map((v) => clamp01(v / 99))
}

export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v
}
