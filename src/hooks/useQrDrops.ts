import { useSyncExternalStore } from 'react'
import { STORAGE_KEYS, readStored, writeStored } from './usePersistentState'
import { getProgress, grantUnlocks } from './useProgress'
import { logEvent } from './useEvents'
import {
  awardPoolDrop,
  considerQrDrop,
  dropLogLine,
  remainingToday,
  sanitizeQrState,
  usedToday,
  type AwardedDrop,
  type DropSource,
  type QrDropState,
  type QrScanOptions,
  type QrScanResult,
} from '../lib/qrDrops'

/** Shared field-code drop store (decoder:v1:qr-drops), synced across tabs. */

let state: QrDropState = typeof window === 'undefined' ? sanitizeQrState(null) : sanitizeQrState(readStored<unknown>(STORAGE_KEYS.qrDrops, null))
const listeners = new Set<() => void>()

function commit(next: QrDropState): void {
  if (next === state) return
  state = next
  writeStored(STORAGE_KEYS.qrDrops, state)
  listeners.forEach((fn) => fn())
}

export function getQrState(): QrDropState {
  return state
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEYS.qrDrops) return
    state = sanitizeQrState(readStored<unknown>(STORAGE_KEYS.qrDrops, null))
    listeners.forEach((fn) => fn())
  })
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function useQrDrops(): QrDropState {
  return useSyncExternalStore(subscribe, getQrState, getQrState)
}

/** Run a non-DECODER QR through the drop table. Logs ALBUM feed lines and grants ARCHIVE items. */
export async function applyQrScan(text: string, ms = Date.now(), opts: QrScanOptions = {}): Promise<QrScanResult> {
  const result = await considerQrDrop(state, text, getProgress(), ms, opts)
  if (result.status !== 'drop') return result
  commit(result.state)
  logEvent('drop', dropLogLine(result.drop), { id: `t${result.state.total}`, t: ms })
  if (result.drop.unlocked.length) grantUnlocks(result.drop.unlocked)
  return result
}

/** Award a drop from the shared pool without using the daily QR cap or a payload hash. */
export function applyPoolDrop(ms = Date.now(), opts: QrScanOptions = {}, source: DropSource = 'UPLINK'): AwardedDrop | null {
  const awarded = awardPoolDrop(state, getProgress(), opts)
  if (!awarded) return null
  commit(awarded.state)
  logEvent('drop', dropLogLine(awarded.drop, source), { id: `${source.toLowerCase()}:${ms}`, t: ms })
  if (awarded.drop.unlocked.length) grantUnlocks(awarded.drop.unlocked)
  return awarded.drop
}

export { remainingToday, usedToday }
