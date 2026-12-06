import { useSyncExternalStore } from 'react'
import { CODE_UNLOCKS, UNLOCKS } from '../data/album'
import { appendEvents, backfillEvents, isEvent, sanitizeEvents, type DeckEvent, type DiffHelpers, type EventKind } from '../lib/events'
import { isCompletedFocus } from '../lib/uplink'
import { sanitizeProgress } from '../lib/progress'
import { STORAGE_KEYS, readStored, writeStored } from './usePersistentState'

/** Shared activity log (decoder:v1:events), synced across tabs. Feeds the LOGS screen. */

export const eventHelpers: DiffHelpers = {
  unlockTitle: (id) => UNLOCKS.find((u) => u.id === id)?.title ?? id,
  codeItem: (hash) => CODE_UNLOCKS[hash],
  silent: (id) => UNLOCKS.find((u) => u.id === id)?.requirement.type === 'free',
}

function arr(key: string): unknown[] {
  const v = readStored<unknown>(key, [])
  return Array.isArray(v) ? v : []
}

function load(): DeckEvent[] {
  const stored = readStored<unknown>(STORAGE_KEYS.events, null)
  if (Array.isArray(stored)) return sanitizeEvents(stored)
  // First run of the log: seed it from what is already on this device.
  const seeded = backfillEvents({
    progress: sanitizeProgress(readStored<unknown>(STORAGE_KEYS.progress, null)),
    pulse: arr(STORAGE_KEYS.pulseReadings).filter(
      (r): r is { id: string; at: string; bpm: number; q: number } =>
        !!r && typeof r === 'object' && typeof (r as { id: unknown }).id === 'string' && typeof (r as { at: unknown }).at === 'string' && typeof (r as { bpm: unknown }).bpm === 'number',
    ).map((r) => ({ ...r, q: typeof r.q === 'number' ? r.q : 0 })),
    residue: arr(STORAGE_KEYS.residueSnapshots).filter(
      (r): r is { id: string; at: string } => !!r && typeof r === 'object' && typeof (r as { id: unknown }).id === 'string' && typeof (r as { at: unknown }).at === 'string',
    ),
    uplink: arr(STORAGE_KEYS.uplinkLog).filter(isCompletedFocus),
    helpers: eventHelpers,
  })
  writeStored(STORAGE_KEYS.events, seeded)
  return seeded
}

let state: DeckEvent[] = typeof window === 'undefined' ? [] : load()
const listeners = new Set<() => void>()

function commit(next: DeckEvent[]): void {
  if (next === state) return
  state = next
  writeStored(STORAGE_KEYS.events, state)
  listeners.forEach((fn) => fn())
}

export function getEvents(): DeckEvent[] {
  return state
}

let seq = 0

/** Record something that just happened. Pass `id` to make it idempotent (e.g. a reading id). */
export function logEvent(k: EventKind, m: string, opts: { id?: string; t?: number } = {}): void {
  const t = opts.t ?? Date.now()
  commit(appendEvents(state, [{ id: `${k}:${opts.id ?? `${t}-${seq++}`}`, t, k, m }]))
}

export function logEvents(list: readonly DeckEvent[]): void {
  if (list.length) commit(appendEvents(state, list))
}

export function clearEvents(): void {
  commit([])
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEYS.events) return
    const next = sanitizeEvents(readStored<unknown>(STORAGE_KEYS.events, []))
    state = next
    listeners.forEach((fn) => fn())
  })
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function useEvents(): DeckEvent[] {
  return useSyncExternalStore(subscribe, getEvents, getEvents)
}

export { isEvent }
