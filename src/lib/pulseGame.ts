/**
 * PULSE game rules and tuning (no DOM, so tests can run it in node).
 *
 * Difficulty is driven by the game's heart-rate readout (BPM): it starts at the
 * player's starting BPM (60, or their VITALS reading) and climbs with every wall.
 * Early walls are very forgiving; by ~160 BPM it is about Flappy Bird level and capped.
 */

export type PulseTuning = {
  gravity: number // px/s²
  flapVelocity: number // px/s upward per tap
  maxFall: number
  wallWidth: number
  heartRadius: number // collision radius
  baseBpm: number
  bpmPerWall: number
  adrenalineBonus: number
  bpmCap: number
  /** BPM where difficulty reaches Flappy-Bird level; above it the ramp flattens. */
  flappyBpm: number
  /** Fraction of the remaining difficulty added per BPM past flappyBpm. */
  tailRate: number
  /** First N walls are nearly impossible to hit. */
  easyWalls: number
  /** Gap for the first `easyWalls` walls, as a fraction of the field height. */
  easyGapFrac: number
  easySpacingMul: number
  adrenalineFrac: number // within this fraction of the gap height from an edge = near miss
  syncMin: number
  syncMax: number
}

export const pulseTuning: PulseTuning = {
  gravity: 900,
  flapVelocity: 300,
  maxFall: 520,
  wallWidth: 54,
  heartRadius: 12,
  baseBpm: 60,
  bpmPerWall: 5,
  adrenalineBonus: 3,
  bpmCap: 200,
  flappyBpm: 160,
  tailRate: 0.01,
  easyWalls: 3,
  easyGapFrac: 0.62,
  easySpacingMul: 1.2,
  adrenalineFrac: 0.16,
  syncMin: 50,
  syncMax: 100,
}

/** Height of one flap's hop in px: v² / 2g. */
export function flapHeight(t: PulseTuning = pulseTuning): number {
  return (t.flapVelocity * t.flapVelocity) / (2 * t.gravity)
}

export type Difficulty = {
  /** 0 at the start BPM, 1 at flappyBpm, approaching 1.25 above. */
  level: number
  gap: number
  spacing: number
  speed: number
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const lerp = (a: number, b: number, k: number) => a + (b - a) * k

export function difficultyLevel(bpm: number, t: PulseTuning = pulseTuning): number {
  const span = t.flappyBpm - t.baseBpm
  if (bpm <= t.flappyBpm) return clamp((bpm - t.baseBpm) / span, 0, 1)
  const over = Math.min(bpm, t.bpmCap) - t.flappyBpm
  return 1 + 0.25 * (1 - Math.exp(-t.tailRate * over * 4))
}

/** Difficulty for the wall being spawned: `wallIndex` is 0-based. */
export function difficultyFor(bpm: number, wallIndex: number, t: PulseTuning = pulseTuning): Difficulty {
  const level = difficultyLevel(bpm, t)
  const hop = flapHeight(t)
  // Gap in flap-hops: 1.8 at the start, 1.2 at Flappy level, never below ~1.1.
  let gap = hop * lerp(1.8, 1.2, level)
  // Spacing between walls: generous early, tighter later (capped).
  let spacing = lerp(300, 215, level)
  // Scroll speed: slow early, Flappy-ish at 160.
  const speed = lerp(80, 150, level)
  if (wallIndex < t.easyWalls) spacing *= t.easySpacingMul
  gap = Math.max(gap, t.heartRadius * 2 + 40)
  return { level, gap, spacing, speed }
}

/** Clamp a VITALS reading to a sane starting range. */
/** Gap for one spawned wall, in px, given the field height. */
export function gapFor(bpm: number, wallIndex: number, fieldH: number, t: PulseTuning = pulseTuning): number {
  if (wallIndex < t.easyWalls) return Math.max(difficultyFor(bpm, wallIndex, t).gap, fieldH * t.easyGapFrac)
  return difficultyFor(bpm, wallIndex, t).gap
}

export function clampSyncBpm(bpm: number, t: PulseTuning = pulseTuning): number {
  return Math.round(clamp(bpm, t.syncMin, t.syncMax))
}

export function addBpm(bpm: number, delta: number, t: PulseTuning = pulseTuning): number {
  return Math.min(t.bpmCap, bpm + delta)
}

/**
 * One heartbeat trace, u in 0..1 across the screen. Returns -up/+down in units of
 * amplitude: small P bump, Q dip, tall sharp R spike, S dip, T bump.
 */
export function ecgY(u: number): number {
  const bump = (c: number, w: number, h: number) => h * Math.exp(-Math.pow((u - c) / w, 2))
  const tri = (a: number, b: number, c: number, h: number) => {
    if (u <= a || u >= c) return 0
    return u < b ? (h * (u - a)) / (b - a) : (h * (c - u)) / (c - b)
  }
  return (
    -bump(0.3, 0.035, 0.16) + // P
    tri(0.42, 0.44, 0.455, 0.22) - // Q
    tri(0.455, 0.475, 0.495, 1) + // R
    tri(0.495, 0.505, 0.525, 0.38) - // S
    bump(0.66, 0.05, 0.28) // T
  )
}
