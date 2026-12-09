import { useSyncExternalStore } from 'react'
import { dayKey } from '../lib/progress'
import {
  awardDaily, buy, collectCache, equipHeart as equipHeartIn, earn, rewardTerminal, runBonus, sanitizeWallet,
  type BuyResult, type Wallet,
} from '../lib/shards'
import { STORAGE_KEYS, readStored, writeStored } from './usePersistentState'

/** Shared SHARDS wallet (decoder:v1:wallet), synced across tabs. */

let state: Wallet = sanitizeWallet(readStored<unknown>(STORAGE_KEYS.wallet, null))
const listeners = new Set<() => void>()

function commit(next: Wallet): void {
  if (next === state) return
  state = next
  writeStored(STORAGE_KEYS.wallet, state)
  listeners.forEach((fn) => fn())
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEYS.wallet) return
    state = sanitizeWallet(readStored<unknown>(STORAGE_KEYS.wallet, null))
    listeners.forEach((fn) => fn())
  })
}

export function getWallet(): Wallet {
  return state
}

export function useWallet(): Wallet {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    () => state,
    () => state,
  )
}

/** Add SHARDS (PULSE pickups). */
export function earnShards(n: number): void {
  commit(earn(state, n))
}

/** PULSE run bonus for `walls` passed. Returns what was paid. */
export function payRunBonus(walls: number): number {
  const n = runBonus(walls)
  commit(earn(state, n))
  return n
}

/** Collect a one-time cache. Returns SHARDS gained (0 if already taken). */
export function takeCache(id: string, amount: number): number {
  const r = collectCache(state, id, amount)
  commit(r.wallet)
  return r.gained
}

/** Reward opening a terminal (once per terminal per day). */
export function payTerminalReward(id: string): number {
  const r = rewardTerminal(state, id, dayKey())
  commit(r.wallet)
  return r.gained
}

/** The finish-3-tasks bonus (once per day). */
export function payDailyBonus(day: string): number {
  const r = awardDaily(state, day)
  commit(r.wallet)
  return r.gained
}

export function buyItem(id: string): BuyResult {
  const r = buy(state, id)
  if (r.ok) commit(r.wallet)
  return r
}

export function equipHeart(style: string): void {
  commit(equipHeartIn(state, style))
}
