import { useSyncExternalStore } from 'react'
import { STORAGE_KEYS, readStored, writeStored } from './usePersistentState'

/** First-run intro: shown once (flag in localStorage), replayable from SYS, the guides, or `intro`. */

let open = typeof window !== 'undefined' && readStored<unknown>(STORAGE_KEYS.introSeen, false) !== true
const listeners = new Set<() => void>()

function set(next: boolean): void {
  if (next === open) return
  open = next
  listeners.forEach((fn) => fn())
}

export function openIntro(): void {
  set(true)
}

/** Closing (finish or SKIP) marks the intro as seen. */
export function closeIntro(): void {
  writeStored(STORAGE_KEYS.introSeen, true)
  set(false)
}

export function useIntroOpen(): boolean {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    () => open,
    () => open,
  )
}
