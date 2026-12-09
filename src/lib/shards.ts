/**
 * SHARDS wallet ledger (no DOM, so tests run in node).
 * One global balance. It can never go negative, caches pay once, terminals once per day,
 * the daily bonus once per day, and purchases need the full price.
 */
import { ECONOMY, HEART_STYLES, SHOP_ITEMS, shopItem } from '../data/shop.ts'

export type Wallet = {
  v: 1
  shards: number
  /** Total ever earned (never spent down). */
  lifetime: number
  /** Cache ids already collected (one time each). */
  caches: string[]
  /** Terminal ids used on `termDay`. */
  termDay: string | null
  terms: string[]
  /** Last local day the TODAY bonus was paid. */
  dailyDay: string | null
  /** Shop item ids bought. */
  owned: string[]
  /** Equipped PULSE heart style. (The CRT skin lives in Progress.skin.) */
  heart: string
}

export function emptyWallet(): Wallet {
  return { v: 1, shards: 0, lifetime: 0, caches: [], termDay: null, terms: [], dailyDay: null, owned: [], heart: 'default' }
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/
const posInt = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0)
const strs = (v: unknown) => [...new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])]

export function sanitizeWallet(raw: unknown): Wallet {
  const base = emptyWallet()
  if (!raw || typeof raw !== 'object') return base
  const r = raw as Partial<Wallet>
  const owned = strs(r.owned).filter((id) => SHOP_ITEMS.some((i) => i.id === id))
  const heartItem = SHOP_ITEMS.find((i) => i.kind === 'heart' && i.skin === r.heart)
  const shards = posInt(r.shards)
  return {
    v: 1,
    shards,
    lifetime: Math.max(posInt(r.lifetime), shards),
    caches: strs(r.caches),
    termDay: typeof r.termDay === 'string' && DAY_RE.test(r.termDay) ? r.termDay : null,
    terms: strs(r.terms),
    dailyDay: typeof r.dailyDay === 'string' && DAY_RE.test(r.dailyDay) ? r.dailyDay : null,
    owned,
    heart: r.heart === 'default' || (heartItem && owned.includes(heartItem.id)) ? (r.heart as string) : 'default',
  }
}

export function earn(w: Wallet, n: number): Wallet {
  const amt = posInt(n)
  if (!amt) return w
  return { ...w, shards: w.shards + amt, lifetime: w.lifetime + amt }
}

/** Spend `n`. Fails (wallet unchanged) if the balance is short. Never goes negative. */
export function spend(w: Wallet, n: number): { ok: boolean; wallet: Wallet } {
  const amt = posInt(n)
  if (!amt) return { ok: true, wallet: w }
  if (w.shards < amt) return { ok: false, wallet: w }
  return { ok: true, wallet: { ...w, shards: w.shards - amt } }
}

/** A one-time cache: pays only the first time this id is collected. */
export function collectCache(w: Wallet, id: string, amount: number): { wallet: Wallet; gained: number } {
  if (w.caches.includes(id)) return { wallet: w, gained: 0 }
  const gained = posInt(amount)
  return { wallet: { ...earn(w, gained), caches: [...w.caches, id] }, gained }
}

/** Opening a terminal pays once per terminal per day. */
export function rewardTerminal(w: Wallet, id: string, day: string, amount: number = ECONOMY.terminalUse): { wallet: Wallet; gained: number } {
  const same = w.termDay === day
  if (same && w.terms.includes(id)) return { wallet: w, gained: 0 }
  const gained = posInt(amount)
  const base = same ? w : { ...w, termDay: day, terms: [] }
  return { wallet: { ...earn(base, gained), termDay: day, terms: [...base.terms, id] }, gained }
}

/** The small bonus for finishing all 3 TODAY tasks. Once per day. */
export function awardDaily(w: Wallet, day: string, amount: number = ECONOMY.dailyBonus): { wallet: Wallet; gained: number } {
  if (w.dailyDay === day) return { wallet: w, gained: 0 }
  const gained = posInt(amount)
  return { wallet: { ...earn(w, gained), dailyDay: day }, gained }
}

/** PULSE run bonus: 1 SHARD per 3 walls passed, capped. */
export function runBonus(walls: number): number {
  const n = Math.floor(Math.max(0, walls) / ECONOMY.pulseRunBonusPerWalls)
  return Math.min(ECONOMY.pulseRunBonusCap, n)
}

export type BuyResult =
  | { ok: true; wallet: Wallet }
  | { ok: false; reason: 'unknown' | 'owned' | 'poor'; need: number; wallet: Wallet }

export function buy(w: Wallet, itemId: string): BuyResult {
  const item = shopItem(itemId)
  if (!item) return { ok: false, reason: 'unknown', need: 0, wallet: w }
  if (w.owned.includes(itemId)) return { ok: false, reason: 'owned', need: 0, wallet: w }
  const s = spend(w, item.price)
  if (!s.ok) return { ok: false, reason: 'poor', need: item.price - w.shards, wallet: w }
  return { ok: true, wallet: { ...s.wallet, owned: [...s.wallet.owned, itemId] } }
}

/** Equip a PULSE heart style you own ('default' is always available). */
export function equipHeart(w: Wallet, style: string): Wallet {
  if (!(HEART_STYLES as readonly string[]).includes(style)) return w
  if (style !== 'default') {
    const item = SHOP_ITEMS.find((i) => i.kind === 'heart' && i.skin === style)
    if (!item || !w.owned.includes(item.id)) return w
  }
  return w.heart === style ? w : { ...w, heart: style }
}

export function owns(w: Wallet, itemId: string): boolean {
  return w.owned.includes(itemId)
}

/** "NEED 37 MORE SHARDS" */
export function needLabel(need: number): string {
  return `NEED ${need} MORE SHARD${need === 1 ? '' : 'S'}`
}
