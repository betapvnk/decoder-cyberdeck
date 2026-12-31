import { isCrisisQuestion } from './oracleCrisis.ts'
/**
 * Oracle rewards: a second way to unlock the four streak demos. Pure and deterministic:
 * the rare drop depends only on the install id and the completed-reading number.
 */
export type OracleSecret = { unlock: string; line: string; wrap: string }

/** Secret word → the song it unlocks and the special reading. Add a row to add a word. */
export const ORACLE_SECRETS: Readonly<Record<string, OracleSecret>> = {
  zophiel: {
    unlock: 'track-09',
    line: 'You have spoken a name the Wire remembers. Far below the hum, Zophiel turns toward you, and every line between you begins to sing.',
    wrap: 'So the answer is to listen: the Wire has been holding a song for whoever called its name.',
  },
}

export const ORACLE_MILESTONES: readonly { readings: number; unlock: string }[] = [
  { readings: 5, unlock: 'track-08' },
  { readings: 15, unlock: 'track-10' },
]

export const ORACLE_RARE = { unlock: 'track-11', chance: 0.04, pity: 30 } as const

export type OracleRewardState = {
  v: 1
  count: number
  installId: string
  /** Every song the Oracle has granted; lets boot restore a grant if progress was not saved. */
  earned: string[]
}

const count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0)
const record = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Whole words only, ignoring case; punctuation and quotes around the word are fine. */
export function containsSecret(question: string, word: string): boolean {
  const q = question.normalize('NFKC')
  const w = word.normalize('NFKC').trim()
  if (!w) return false
  return new RegExp(`(?:^|[^\\p{L}\\p{N}\\p{M}_])${escapeRegex(w)}(?=$|[^\\p{L}\\p{N}\\p{M}_])`, 'iu').test(q)
}

export function matchSecrets(question: string, secrets: Readonly<Record<string, OracleSecret>> = ORACLE_SECRETS): OracleSecret[] {
  return Object.entries(secrets).filter(([word]) => containsSecret(question, word)).map(([, s]) => s)
}

/** FNV-1a followed by an avalanche mix, mapped to [0, 1). */
export function oracleRoll(installId: string, reading: number): number {
  const s = `${installId}:oracle-rare:${reading}`
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  h ^= h >>> 16
  h = Math.imul(h, 0x85ebca6b)
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35)
  h ^= h >>> 16
  return (h >>> 0) / 4294967296
}

export function rareDrop(installId: string, reading: number): boolean {
  if (!Number.isInteger(reading) || reading < 1) return false
  return reading >= ORACLE_RARE.pity || oracleRoll(installId, reading) < ORACLE_RARE.chance
}

/** Load a saved counter, or create one from the history and the lifetime Oracle asks. Only migrates once. */
export function restoreOracleRewards(saved: unknown, history: unknown, pulls: unknown, newInstallId: () => string): OracleRewardState {
  const s = record(saved)
  if (s && s.v === 1 && typeof s.installId === 'string' && s.installId.length > 0) {
    return {
      v: 1,
      count: count(s.count),
      installId: s.installId,
      earned: Array.isArray(s.earned) ? [...new Set(s.earned.filter((x): x is string => typeof x === 'string'))] : [],
    }
  }
  const rows = Array.isArray(history)
    ? history.filter((h) => {
        const r = record(h)
        return !!r && typeof r.id === 'number' && typeof r.question === 'string' && !!record(r.draws) && !!record(r.readings)
      })
    : []
  const total = Math.max(rows.length, count(pulls))
  const installId = newInstallId()
  const earned: string[] = []
  for (const m of ORACLE_MILESTONES) if (total >= m.readings) earned.push(m.unlock)
  for (const h of rows) {
    for (const secret of matchSecrets((h as { question: string }).question)) {
      if (!earned.includes(secret.unlock)) earned.push(secret.unlock)
    }
  }
  for (let n = 1; n <= Math.min(total, ORACLE_RARE.pity); n++) {
    if (rareDrop(installId, n)) {
      earned.push(ORACLE_RARE.unlock)
      break
    }
  }
  return { v: 1, count: total, installId, earned }
}

/** Record one completed reading. Returns only songs that were still locked. */
export function completeOracleReading(
  prev: OracleRewardState,
  question: string,
  unlocked: readonly string[],
): { state: OracleRewardState; newly: string[] } {
  if (isCrisisQuestion(question)) return { state: prev, newly: [] }
  const total = prev.count + 1
  const candidates = matchSecrets(question).map((s) => s.unlock)
  for (const m of ORACLE_MILESTONES) if (total >= m.readings) candidates.push(m.unlock)
  if (rareDrop(prev.installId, total)) candidates.push(ORACLE_RARE.unlock)
  const newly = [...new Set(candidates)].filter((id) => !unlocked.includes(id) && !prev.earned.includes(id))
  return {
    state: { ...prev, count: total, earned: [...prev.earned, ...newly] },
    newly,
  }
}

/** Cryptic alternate-route text. Never names a secret word. */
export function oracleUnlockHint(id: string): string | null {
  if (id === ORACLE_RARE.unlock) return 'SOMETIMES THE ORACLE ANSWERS WITH A SONG'
  if (ORACLE_MILESTONES.some((m) => m.unlock === id) || Object.values(ORACLE_SECRETS).some((s) => s.unlock === id)) {
    return 'ASK THE ORACLE'
  }
  return null
}

export function dualUnlockHint(id: string, days: number): string | null {
  const alt = oracleUnlockHint(id)
  if (!alt) return null
  return `STREAK ${days} DAYS // ${alt === 'ASK THE ORACLE' ? 'OR ' : ''}${alt}`
}
