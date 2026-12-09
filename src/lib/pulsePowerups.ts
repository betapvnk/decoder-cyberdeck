/**
 * PULSE power-ups and pickup placement (no DOM, so tests run in node).
 *
 * SHIELD  absorbs one hit (one free per run, and found in gaps)
 * SLOW    scroll slows for 4 s
 * MAGNET  pulls nearby shards in for 6 s
 * WIDE    every gap opens wider for 5 s
 */
import { ECONOMY } from '../data/shop.ts'

export type PowerKind = 'shield' | 'slow' | 'magnet' | 'wide'
export const POWER_KINDS: readonly PowerKind[] = ['shield', 'slow', 'magnet', 'wide']

export const POWER_LABEL: Record<PowerKind, string> = {
  shield: 'SHIELD',
  slow: 'SLOW-MO',
  magnet: 'MAGNET',
  wide: 'WIDE GAP',
}

export const powerTuning = {
  /** Seconds each timed power-up lasts. */
  duration: { slow: 4, magnet: 6, wide: 5 },
  slowScale: 0.55,
  wideScale: 1.38,
  magnetRadius: 150,
  magnetSpeed: 420,
  /** Never before this wall index (0-based), then at least this many walls apart. */
  firstPowerWall: 3,
  minPowerGap: 5,
  powerChance: 0.14,
  shardChance: 0.4,
  weights: { shield: 3, slow: 3, magnet: 2, wide: 2 } as Record<PowerKind, number>,
} as const

export type PowerState = { shield: boolean; slow: number; magnet: number; wide: number }

export function freshPower(freeShield = true): PowerState {
  return { shield: freeShield, slow: 0, magnet: 0, wide: 0 }
}

/** Pick up a power-up. Timed ones refresh to full; a second shield does not stack. */
export function applyPickup(p: PowerState, kind: PowerKind): PowerState {
  if (kind === 'shield') return { ...p, shield: true }
  return { ...p, [kind]: powerTuning.duration[kind] }
}

/** Count the timers down. They stop at 0. */
export function tickPower(p: PowerState, dt: number): PowerState {
  if (p.slow <= 0 && p.magnet <= 0 && p.wide <= 0) return p
  return {
    ...p,
    slow: Math.max(0, p.slow - dt),
    magnet: Math.max(0, p.magnet - dt),
    wide: Math.max(0, p.wide - dt),
  }
}

/** A hit lands. The shield eats it (and breaks) if there is one. */
export function absorbHit(p: PowerState): { absorbed: boolean; power: PowerState } {
  return p.shield ? { absorbed: true, power: { ...p, shield: false } } : { absorbed: false, power: p }
}

export function scrollScale(p: PowerState): number {
  return p.slow > 0 ? powerTuning.slowScale : 1
}

/** 0..1 of the timer left, for the HUD bar. */
export function timerFrac(p: PowerState, kind: Exclude<PowerKind, 'shield'>): number {
  return Math.max(0, Math.min(1, p[kind] / powerTuning.duration[kind]))
}

export type WallPlan = { shard: boolean; power: PowerKind | null }

/**
 * What floats in the gap of wall `index`. `lastPower` is the index of the wall that last
 * got a power-up (or -Infinity). `rand` returns [0,1). Power-ups never stack with a shard.
 */
export function planWall(index: number, lastPower: number, rand: () => number): WallPlan {
  const t = powerTuning
  if (index >= t.firstPowerWall && index - lastPower >= t.minPowerGap && rand() < t.powerChance) {
    let roll = rand() * POWER_KINDS.reduce((s, k) => s + t.weights[k], 0)
    for (const k of POWER_KINDS) {
      roll -= t.weights[k]
      if (roll < 0) return { shard: false, power: k }
    }
    return { shard: false, power: 'shield' }
  }
  const shard = index >= 1 && rand() < t.shardChance
  return { shard, power: null }
}

/** Magnet: move a shard toward the heart. Returns the new position. */
export function magnetPull(
  sx: number, sy: number, hx: number, hy: number, dt: number,
): { x: number; y: number; pulled: boolean } {
  const dx = hx - sx
  const dy = hy - sy
  const dist = Math.hypot(dx, dy)
  if (dist > powerTuning.magnetRadius || dist < 1e-6) return { x: sx, y: sy, pulled: false }
  const step = Math.min(dist, powerTuning.magnetSpeed * dt * (1 + (1 - dist / powerTuning.magnetRadius)))
  return { x: sx + (dx / dist) * step, y: sy + (dy / dist) * step, pulled: true }
}

/** Shards a run is worth, for the game-over line. */
export function runShardsTotal(picked: number, bonus: number): number {
  return picked * ECONOMY.pulsePickup + bonus
}
