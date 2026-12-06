import { useSyncExternalStore } from 'react'
import { CODE_UNLOCKS, RELEASE_DATE, SIGNALS, SIGNAL_KEYS, UNLOCKS, type SkinId } from '../data/album'
import {
  applyUnlocks, dailySignal, dayKey, recordPull, redeemCode, sanitizeProgress, solveSignal,
  type DailySignal, type Progress, type RedeemResult,
} from '../lib/progress'
import { applySkin } from '../lib/skin'
import { diffProgress } from '../lib/events'
import { eventHelpers, logEvent, logEvents } from './useEvents'
import { STORAGE_KEYS, readStored, writeStored } from './usePersistentState'

/** Shared album-layer progress store (decoder:v1:progress), synced across tabs. */

export const RELEASE_MS = Date.parse(RELEASE_DATE)

let state: Progress = sanitizeProgress(readStored<unknown>(STORAGE_KEYS.progress, null))
const listeners = new Set<() => void>()

function commit(next: Progress): void {
  if (next === state) return
  const skinChanged = next.skin !== state.skin
  const events = diffProgress(state, next, Date.now(), eventHelpers)
  state = next
  writeStored(STORAGE_KEYS.progress, state)
  logEvents(events)
  if (skinChanged) applySkin(state.skin)
  listeners.forEach((fn) => fn())
}

/** Fold in unlocks earned by streak / signals / release date. */
function withUnlocks(p: Progress, ms = Date.now()): { progress: Progress; newly: string[] } {
  return applyUnlocks(p, UNLOCKS, ms, RELEASE_MS)
}

export function getProgress(): Progress {
  return state
}

/** Call once at boot: applies the saved skin and any time-based unlocks. */
export function initProgress(): void {
  applySkin(state.skin)
  syncUnlocks()
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEYS.progress) return
    const next = sanitizeProgress(readStored<unknown>(STORAGE_KEYS.progress, null))
    const skinChanged = next.skin !== state.skin
    state = next
    if (skinChanged) applySkin(state.skin)
    listeners.forEach((fn) => fn())
  })
}

export function syncUnlocks(ms = Date.now()): string[] {
  const r = withUnlocks(state, ms)
  commit(r.progress)
  return r.newly
}

export function logOraclePull(ms = Date.now()) {
  const r = recordPull(state, ms)
  const u = withUnlocks(r.progress, ms)
  logEvent('oracle', `ORACLE CONSULTED · #${u.progress.pulls}`, { t: ms })
  commit(u.progress)
  return { counted: r.counted, graceUsed: r.graceUsed, streak: u.progress.streak.current, newly: u.newly }
}

export function todaysSignal(ms = Date.now()): DailySignal {
  return dailySignal(dayKey(ms), SIGNALS, SIGNAL_KEYS)
}

export function submitSignal(answer: string, ms = Date.now()) {
  const signal = todaysSignal(ms)
  const r = solveSignal(state, signal, answer)
  const u = withUnlocks(r.progress, ms)
  commit(u.progress)
  return { correct: r.correct, already: r.already, solved: u.progress.solved.length, newly: u.newly, signal }
}

export async function redeem(code: string): Promise<RedeemResult> {
  const r = await redeemCode(state, code, CODE_UNLOCKS)
  commit(r.progress)
  return r
}

export function setSkin(skin: SkinId): void {
  commit({ ...state, skin })
}

export function unlockTitle(id: string): string {
  return UNLOCKS.find((u) => u.id === id)?.title ?? id
}

/** Grant ARCHIVE items earned outside the usual streak / signal / code paths (QR shards, field notes). */
export function grantUnlocks(ids: readonly string[]): string[] {
  const newly = ids.filter((id) => UNLOCKS.some((u) => u.id === id) && !state.unlocked.includes(id))
  if (!newly.length) return []
  commit({ ...state, unlocked: [...state.unlocked, ...newly] })
  return newly
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function useProgress(): Progress {
  return useSyncExternalStore(subscribe, getProgress, getProgress)
}
