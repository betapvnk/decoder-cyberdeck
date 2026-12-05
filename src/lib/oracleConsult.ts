/** Timing and status copy for the Oracle consultation sequence. */

export const CONSULT_MIN_MS = 1500
export const CONSULT_MAX_MS = 2500
export const REDUCED_CONSULT_MS = 600
export const GLYPH_STAGGER_MIN_MS = 150
export const GLYPH_STAGGER_MAX_MS = 250
export const TEXT_STAGGER_MS = 90

const OPENERS = [
  '> READING RESIDUAL…',
  '> OPENING THE LATTICE…',
  '> LISTENING FOR THE HUM…',
  '> SWEEPING THE METAL FRAME…',
] as const

const MIDS = [
  '> SYNCING FRAGMENTS 12/12',
  '> TRACING CURRENT THROUGH THE VEIN',
  '> CHECKING THE BOUNDARY RING',
  '> WINDING TENSION ON THE COIL',
  '> DUSTING RESIDUAL MARKS',
] as const

const ALIGNS = [
  '> ALIGNING PAST / PRESENT / FUTURE',
  '> STITCHING THE THREE GATES',
  '> LOCKING THE SPREAD AXIS',
] as const

const LOCKS = [
  '> SIGNAL LOCKED',
  '> RESIDUAL LOCKED',
  '> SPREAD STABLE',
] as const

function pick<T>(pool: readonly T[], seed: number, salt: number): T {
  return pool[Math.abs(seed + salt * 17) % pool.length]!
}

/** Four staggered terminal status lines, varied by pull seed. */
export function pickConsultStatus(seed: number): string[] {
  return [
    pick(OPENERS, seed, 1),
    pick(MIDS, seed, 2),
    pick(ALIGNS, seed, 3),
    pick(LOCKS, seed, 4),
  ]
}

export function consultDuration(rand: () => number = Math.random): number {
  return CONSULT_MIN_MS + Math.floor(rand() * (CONSULT_MAX_MS - CONSULT_MIN_MS + 1))
}

export function glyphStagger(rand: () => number = Math.random): number {
  return GLYPH_STAGGER_MIN_MS + Math.floor(rand() * (GLYPH_STAGGER_MAX_MS - GLYPH_STAGGER_MIN_MS + 1))
}
