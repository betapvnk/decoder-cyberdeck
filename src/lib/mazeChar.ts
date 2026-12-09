/**
 * UNDERGRID character: level, XP, stat points and hacks. Lives apart from the floor state
 * (decoder:v1:maze-char) so it carries from floor to floor and survives a floor restart.
 *
 * Level is derived from total XP, and unspent points from level minus spent points, so a
 * save can never hold an impossible combination.
 */

export type Stat = 'core' | 'ram' | 'aim'
export type HackId = 'overload' | 'firewall' | 'scan' | 'leech' | 'emp'

export const MAX_LEVEL = 20
export const BASE_HP = 100
export const HP_PER_CORE = 15
export const BASE_RAM = 20
export const RAM_PER_POINT = 8
/** Weapon damage bonus per AIM point (0.1 = +10%). */
export const AIM_PER_POINT = 0.1
/** RAM comes back one point every this many turns. */
export const RAM_REGEN_EVERY = 2
/** A RAM cell pickup restores this much. */
export const RAM_CELL = 10
/** One-time XP for things outside the floor's beat list. */
export const XP_REWARD = { terminal: 30, cache: 15 } as const

export type HackSpec = {
  id: HackId
  name: string
  /** RAM per cast. */
  cost: number
  /** Level that unlocks it. */
  level: number
  /** Reach in cells for targeted hacks (0 = self). */
  range: number
  blurb: string
  /** Taught when it unlocks. */
  tip: string
}

export const HACK_ORDER: readonly HackId[] = ['overload', 'firewall', 'scan', 'leech', 'emp']
export const HACKS: Readonly<Record<HackId, HackSpec>> = {
  overload: {
    id: 'overload',
    name: 'OVERLOAD',
    cost: 6,
    level: 1,
    range: 5,
    blurb: 'Fries a target in line: 4 damage and frozen for 3 steps (bosses: 1).',
    tip: 'OVERLOAD: face a hostile and cast it. It freezes for 3 steps while you work.',
  },
  firewall: {
    id: 'firewall',
    name: 'FIREWALL',
    cost: 8,
    level: 2,
    range: 0,
    blurb: 'Absorbs up to 30 damage for 8 steps.',
    tip: 'FIREWALL ONLINE. Cast it before you walk into fire: it eats 30 damage for 8 steps.',
  },
  scan: {
    id: 'scan',
    name: 'SCAN',
    cost: 8,
    level: 3,
    range: 0,
    blurb: 'Fills the MAP and shows hidden caches for 30 steps.',
    tip: 'SCAN ONLINE. Lost in the dark? SCAN fills the MAP and lights up hidden caches.',
  },
  leech: {
    id: 'leech',
    name: 'LEECH',
    cost: 10,
    level: 4,
    range: 3,
    blurb: 'Drains 16 HP from a target within 3 steps into you.',
    tip: 'LEECH ONLINE. Drain a hostile within 3 steps: its HP becomes yours.',
  },
  emp: {
    id: 'emp',
    name: 'EMP',
    cost: 14,
    level: 5,
    range: 4,
    blurb: 'Wrecks sentries (45), strips a boss shield, or jolts one dead door or switch per floor.',
    tip: "EMP ONLINE. It wrecks sentries, strips the WARDEN's shield, or wakes one dead door per floor.",
  },
}

export type CharState = {
  v: 1
  /** Total XP ever earned. */
  xp: number
  /** Points spent per stat. */
  core: number
  ram: number
  aim: number
  /** One-time XP keys already paid out ("kill:sublevel-7:warden", "cache:..."). */
  awarded: string[]
}

export function newChar(): CharState {
  return { v: 1, xp: 0, core: 0, ram: 0, aim: 0, awarded: [] }
}

/** XP needed to go from `level` to `level + 1`. */
export function xpToNext(level: number): number {
  if (level >= MAX_LEVEL) return Infinity
  if (level <= 1) return 60
  if (level === 2) return 80
  if (level <= 4) return 100
  return 200 + 100 * (level - 2)
}

/** Total XP needed to stand at `level`. */
export function xpForLevel(level: number): number {
  let total = 0
  for (let l = 1; l < Math.min(level, MAX_LEVEL); l++) total += xpToNext(l)
  return total
}

export function levelForXp(xp: number): number {
  let level = 1
  while (level < MAX_LEVEL && xp >= xpForLevel(level + 1)) level++
  return level
}

export const level = (c: CharState) => levelForXp(c.xp)
export const spentPoints = (c: CharState) => c.core + c.ram + c.aim
export const unspentPoints = (c: CharState) => Math.max(0, level(c) - 1 - spentPoints(c))
export const maxHp = (c: CharState) => BASE_HP + HP_PER_CORE * c.core
export const maxRam = (c: CharState) => BASE_RAM + RAM_PER_POINT * c.ram
export const aimMult = (c: CharState) => 1 + AIM_PER_POINT * c.aim
export const hasHack = (c: CharState, h: HackId) => level(c) >= HACKS[h].level
export const unlockedHacks = (c: CharState) => HACK_ORDER.filter((h) => hasHack(c, h))

/** Progress inside the current level, for the XP bar. */
export function xpProgress(c: CharState): { into: number; need: number; frac: number } {
  const l = level(c)
  if (l >= MAX_LEVEL) return { into: 0, need: 0, frac: 1 }
  const into = c.xp - xpForLevel(l)
  const need = xpToNext(l)
  return { into, need, frac: Math.max(0, Math.min(1, into / need)) }
}

/**
 * Add XP once per key. Returns the new character and every level reached on the way,
 * with the hacks each one unlocked.
 */
export function grantXp(c: CharState, amount: number, key?: string): { c: CharState; gained: number; levels: { level: number; unlocked: HackId[] }[] } {
  if (amount <= 0 || (key && c.awarded.includes(key))) return { c, gained: 0, levels: [] }
  const before = level(c)
  const next: CharState = { ...c, xp: c.xp + amount, awarded: key ? [...c.awarded, key] : c.awarded }
  const after = level(next)
  const levels: { level: number; unlocked: HackId[] }[] = []
  for (let l = before + 1; l <= after; l++) levels.push({ level: l, unlocked: HACK_ORDER.filter((h) => HACKS[h].level === l) })
  return { c: next, gained: amount, levels }
}

/** Spend one point. No-op without a point to spend. */
export function spendPoint(c: CharState, stat: Stat): CharState {
  if (unspentPoints(c) < 1) return c
  return { ...c, [stat]: c[stat] + 1 }
}

/** Debug: max level, every hack, points left to spend. */
export function maxChar(c: CharState): CharState {
  return { ...c, xp: Math.max(c.xp, xpForLevel(MAX_LEVEL)) }
}

const int = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : lo)

/** Restore a saved character; junk becomes a fresh LV 1 operator. */
export function sanitizeChar(raw: unknown): CharState {
  if (!raw || typeof raw !== 'object') return newChar()
  const r = raw as Partial<CharState>
  const c: CharState = {
    v: 1,
    xp: int(r.xp, 0, 1e7),
    core: int(r.core, 0, MAX_LEVEL),
    ram: int(r.ram, 0, MAX_LEVEL),
    aim: int(r.aim, 0, MAX_LEVEL),
    awarded: Array.isArray(r.awarded) ? [...new Set(r.awarded.filter((k): k is string => typeof k === 'string'))].slice(0, 2000) : [],
  }
  // more points spent than the level allows: refund from the top
  while (spentPoints(c) > level(c) - 1) {
    const top = (['aim', 'ram', 'core'] as const).find((k) => c[k] > 0)!
    c[top]--
  }
  return c
}
