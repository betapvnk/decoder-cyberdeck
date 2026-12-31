import { completeOracleReading, restoreOracleRewards, type OracleRewardState } from '../lib/oracleRewards'
import { STORAGE_KEYS, readStored, writeStored } from './usePersistentState'
import { isCrisisQuestion } from '../lib/oracleCrisis'
import { getProgress, grantUnlocks } from './useProgress'

const KEY = 'decoder:v1:oracle-rewards'
let memory: OracleRewardState | null = null

function newInstallId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  } catch {
    /* fall through */
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`
}

function load(): OracleRewardState {
  const saved = readStored<unknown>(KEY, null)
  const valid = saved && typeof saved === 'object' && (saved as OracleRewardState).v === 1 &&
    typeof (saved as OracleRewardState).installId === 'string' && (saved as OracleRewardState).installId.length > 0
  if (!valid && memory) return memory
  const next = restoreOracleRewards(saved, readStored<unknown>(STORAGE_KEYS.oracleHistory, null), getProgress().pulls, newInstallId)
  memory = next
  writeStored(KEY, next)
  return next
}

/** Boot: migrate old saves once and restore any Oracle songs already earned. Silent. */
export function initOracleRewards(): void {
  const s = load()
  grantUnlocks(s.earned)
}

/** Count one fully completed Oracle reading and grant what it unlocks. */
export function recordOracleRewards(question: string): string[] {
  if (isCrisisQuestion(question)) return []
  const r = completeOracleReading(load(), question, getProgress().unlocked)
  memory = r.state
  writeStored(KEY, r.state)
  return grantUnlocks(r.newly)
}
