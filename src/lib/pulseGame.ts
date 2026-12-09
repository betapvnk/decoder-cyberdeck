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
  /** Walls over which difficulty eases from the start values to the cap values. */
  rampWalls: number
  /** Gap of wall 1, as a fraction of the field height. */
  startGapFrac: number
  /** Hardest gap, in flap-hop heights. */
  capGapHops: number
  startSpeed: number
  capSpeed: number
  startSpacing: number
  capSpacing: number
  adrenalineFrac: number // within this fraction of the gap height from an edge = near miss
  syncMin: number
  syncMax: number
  /** Lives per run. */
  lives: number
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
  rampWalls: 30,
  startGapFrac: 0.62,
  capGapHops: 1.45,
  startSpeed: 80,
  capSpeed: 140,
  startSpacing: 320,
  capSpacing: 240,
  adrenalineFrac: 0.16,
  syncMin: 50,
  syncMax: 100,
  lives: 3,
}

/** Height of one flap's hop in px: v² / 2g. */
export function flapHeight(t: PulseTuning = pulseTuning): number {
  return (t.flapVelocity * t.flapVelocity) / (2 * t.gravity)
}

export type Difficulty = {
  /** 0 at wall 1, 1 from wall `rampWalls` on. */
  level: number
  gap: number
  spacing: number
  speed: number
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
/** Exponential ease from a to b: constant percentage change per step. */
const geo = (a: number, b: number, k: number) => a * Math.pow(b / a, k)

export function difficultyLevel(wallIndex: number, t: PulseTuning = pulseTuning): number {
  return clamp(wallIndex / (t.rampWalls - 1), 0, 1)
}

/**
 * Difficulty of the wall being spawned, by its 0-based index only, so it shrinks
 * smoothly wall by wall (no cliff) and a respawn keeps the same difficulty.
 */
export function difficultyFor(wallIndex: number, fieldH: number, t: PulseTuning = pulseTuning): Difficulty {
  const level = difficultyLevel(wallIndex, t)
  const startGap = Math.max(fieldH * t.startGapFrac, flapHeight(t) * 3)
  const capGap = flapHeight(t) * t.capGapHops
  return {
    level,
    gap: geo(startGap, capGap, level),
    spacing: geo(t.startSpacing, t.capSpacing, level),
    speed: geo(t.startSpeed, t.capSpeed, level),
  }
}

/** Clamp a VITALS reading to a sane starting range. */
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
