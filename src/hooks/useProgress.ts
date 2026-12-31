import { useSyncExternalStore } from 'react'
import { CODE_UNLOCKS, RELEASE_DATE, SIGNALS, SIGNAL_KEYS, UNLOCKS, type SkinId } from '../data/album'
import {
  applyUnlocks, dailySignal, dayKey, PLAY_TASK_SEC, recordListen, recordTask, redeemCode, sanitizeProgress, solveSignal, tasksDone,
  type DailySignal, type Progress, type RedeemResult, type TaskId, type TaskResult,
} from '../lib/progress'
import { applySkin } from '../lib/skin'
import { diffProgress } from '../lib/events'
import { isPulseOnly, PULSE_BEST_KEY, pulseUnlocks } from '../lib/pulseRewards'
import { savedGameUnlocks } from '../lib/mazeRewards'
import { MAZE_CHAR_KEY, MAZE_WORLD_KEY } from '../screens/games/mazeSave'
import { eventHelpers, getEvents, logEvent, logEvents } from './useEvents'
import { STORAGE_KEYS, clearStored, readStored, writeStored } from './usePersistentState'
import { payDailyBonus } from './useWallet'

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

/**
 * UNDERGRID boss rewards that saved games already earned (e.g. an old save that beat the WARDEN
 * gets ANXIECIDE). Reads the raw UNDERGRID saves; never removes anything.
 */
function migrateGameUnlocks(): void {
  try {
    const read = (k: string) => readStored<unknown>(k, null)
    grantUnlocks(savedGameUnlocks(read(MAZE_CHAR_KEY), read(MAZE_WORLD_KEY), read(`${MAZE_WORLD_KEY}:sublevel-8`)))
  } catch {
    // storage blocked: UNDERGRID grants the same rewards when it loads
  }
  try {
    grantPulseUnlocks(readStored<unknown>(PULSE_BEST_KEY, null))
  } catch {
    // storage blocked: PULSE grants the same rewards when it loads
  }
}

/** Call once at boot: applies the saved skin and any time-based unlocks. */
export function initProgress(): void {
  applySkin(state.skin)
  syncUnlocks()
  reconcileToday()
  migrateGameUnlocks()
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEYS.progress) return
    const next = sanitizeProgress(readStored<unknown>(STORAGE_KEYS.progress, null))
    const skinChanged = next.skin !== state.skin
    state = next
    if (skinChanged) applySkin(state.skin)
    listeners.forEach((fn) => fn())
  })
}

/** The "DAY COMPLETE" moment, shown once when the third daily task lands. */
export type Celebration = { id: number; streak: number; passUsed: boolean; newly: string[]; shards: number }

let celebration: Celebration | null = null
let celebrationSeq = 0
const celebrationListeners = new Set<() => void>()

function setCelebration(c: Celebration | null): void {
  celebration = c
  celebrationListeners.forEach((fn) => fn())
}

export function dismissCelebration(): void {
  if (celebration) setCelebration(null)
}

export function useCelebration(): Celebration | null {
  return useSyncExternalStore(
    (fn) => {
      celebrationListeners.add(fn)
      return () => celebrationListeners.delete(fn)
    },
    () => celebration,
    () => celebration,
  )
}

export type TaskOutcome = { checked: boolean; completed: boolean; passUsed: boolean; streak: number; newly: string[] }

/** Commit a task result, fold in any streak unlocks it earned, and raise the celebration when the day completes. */
function settle(r: TaskResult, ms: number, quiet = false): TaskOutcome {
  const u = withUnlocks(r.progress, ms)
  commit(u.progress)
  // Finishing all 3 tasks pays the small daily SHARDS bonus (once per day, even on a quiet catch-up).
  const shards = r.completed ? payDailyBonus(dayKey(ms)) : 0
  const streak = u.progress.streak.current
  if (r.completed && !quiet) setCelebration({ id: ++celebrationSeq, streak, passUsed: r.passUsed, newly: u.newly, shards })
  return { checked: r.checked, completed: r.completed, passUsed: r.passUsed, streak, newly: u.newly }
}

/**
 * Check off one of today's three tasks. Tasks only count for the local day they happen on, so a
 * listen that finished before midnight and is noticed after it does not count today.
 */
export function completeTask(task: TaskId | 'uplink', ms = Date.now()): TaskOutcome | null {
  if (dayKey(ms) !== dayKey()) return null
  // 'uplink' is the retired third task: finishing one today still counts as "Play a song".
  const id: TaskId = task === 'uplink' ? 'play' : task
  return settle(recordTask(state, id, ms), ms)
}

/** Pick up tasks already logged today (events log, solved signal), e.g. right after an update. Silent. */
export function reconcileToday(ms = Date.now()): void {
  const today = dayKey(ms)
  const kinds = new Set(getEvents().filter((e) => e.t > 0 && !e.day && dayKey(e.t) === today).map((e) => e.k))
  // 'uplink' events from earlier today still tick the third task (Play a song) so nobody loses the day.
  for (const [kind, task] of [['oracle', 'oracle'], ['uplink', 'play']] as const) {
    if (kinds.has(kind) && !tasksDone(state, ms)[task]) settle(recordTask(state, task, ms), ms, true)
  }
  if (state.daily.day === today && state.daily.listenSec >= PLAY_TASK_SEC && !tasksDone(state, ms).play) {
    settle(recordTask(state, 'play', ms), ms, true)
  }
}

/** Credit real playback seconds (already filtered for seeks). Crossing 30s ticks "Play a song". */
export function creditListen(seconds: number, ms = Date.now()): TaskOutcome | null {
  if (dayKey(ms) !== dayKey()) return null
  const r = recordListen(state, seconds, ms)
  if (r.progress === state) return null
  if (r.earned) {
    logEvent('track', 'LISTENED · 30S TODAY', { id: `play:${dayKey(ms)}`, t: ms })
    return settle(recordTask(r.progress, 'play', ms), ms)
  }
  // Keep sub-second totals in memory; write storage on each whole second so timeupdate is cheap.
  if (Math.floor(r.progress.daily.listenSec) === Math.floor(state.daily.listenSec) && r.progress.daily.day === state.daily.day) {
    state = r.progress
    return null
  }
  commit(r.progress)
  return null
}

export function syncUnlocks(ms = Date.now()): string[] {
  const r = withUnlocks(state, ms)
  commit(r.progress)
  return r.newly
}

export function logOraclePull(ms = Date.now()) {
  logEvent('oracle', `ORACLE CONSULTED · #${state.pulls + 1}`, { t: ms })
  const r = recordTask({ ...state, pulls: state.pulls + 1 }, 'oracle', ms)
  return settle(r, ms)
}

export function todaysSignal(ms = Date.now()): DailySignal {
  return dailySignal(dayKey(ms), SIGNALS, SIGNAL_KEYS)
}

export function submitSignal(answer: string, ms = Date.now()) {
  const signal = todaysSignal(ms)
  const r = solveSignal(state, signal, answer)
  if (r.correct && !r.already) {
    const o = settle(recordTask(r.progress, 'signal', ms), ms)
    return { correct: true, already: false, solved: r.progress.solved.length, newly: o.newly, completed: o.completed, signal }
  }
  return { correct: r.correct, already: r.already, solved: state.solved.length, newly: [] as string[], completed: false, signal }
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
  const newly = ids.filter((id) => UNLOCKS.some((u) => u.id === id) && !isPulseOnly(id, UNLOCKS) && !state.unlocked.includes(id))
  if (!newly.length) return []
  commit({ ...state, unlocked: [...state.unlocked, ...newly] })
  return newly
}

/** Grant PULSE rewards for a run's BPM, or for a best BPM saved before these rewards existed. */
export function grantPulseUnlocks(bpm: unknown): string[] {
  const newly = pulseUnlocks(bpm, UNLOCKS, state.unlocked)
  if (!newly.length) return []
  commit({ ...state, unlocked: [...state.unlocked, ...newly] })
  return newly
}

/** Only called from PULSE's ?pulsedbg controls, so the reward can be tested again. */
export function resetPulseUnlocksForDebug(): void {
  clearStored(PULSE_BEST_KEY)
  const unlocked = state.unlocked.filter((id) => !isPulseOnly(id, UNLOCKS))
  if (unlocked.length !== state.unlocked.length) commit({ ...state, unlocked })
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function useProgress(): Progress {
  return useSyncExternalStore(subscribe, getProgress, getProgress)
}
