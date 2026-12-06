/** Fetch and cache FX rates. Works offline from the last successful fetch. */

export const FX_STORAGE_KEY = 'decoder:v1:fx-rates'
export const FX_BASE = 'USD'
export const FX_STALE_MS = 12 * 60 * 60 * 1000

export const FX_CODES = [
  'USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD', 'CHF', 'CNY', 'MXN', 'KRW',
  'INR', 'BRL', 'SEK', 'NZD', 'SGD', 'HKD', 'NOK', 'DKK', 'PLN', 'ZAR',
  'PHP', 'THB', 'TWD', 'TRY', 'AED', 'ILS', 'CZK', 'HUF', 'IDR', 'MYR',
] as const

export type FxCode = (typeof FX_CODES)[number]

export type FxCache = {
  base: string
  rates: Record<string, number>
  /** Unix ms of the rate snapshot itself, when the API reports one. */
  asOf: number
  fetchedAt: number
  source: string
}

const PRIMARY = 'https://open.er-api.com/v6/latest/USD'
const FALLBACK = 'https://api.frankfurter.app/latest?from=USD'

export function isFxCache(value: unknown): value is FxCache {
  if (!value || typeof value !== 'object') return false
  const v = value as Record<string, unknown>
  if (typeof v.base !== 'string' || typeof v.asOf !== 'number' || typeof v.fetchedAt !== 'number') return false
  if (typeof v.source !== 'string' || !v.rates || typeof v.rates !== 'object') return false
  const rates = v.rates as Record<string, unknown>
  return Object.values(rates).every((n) => typeof n === 'number' && Number.isFinite(n))
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : null
}

function cleanRates(raw: unknown, base: string): Record<string, number> | null {
  if (!raw || typeof raw !== 'object') return null
  const out: Record<string, number> = {}
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) out[k.toUpperCase()] = v
  }
  if (!out[base]) out[base] = 1
  return Object.keys(out).length >= 2 ? out : null
}

/** Parse a known FX API payload into a cache object, or null if it looks wrong. */
export function parseFxResponse(data: unknown, fetchedAt: number, source: string): FxCache | null {
  const obj = asRecord(data)
  if (!obj) return null

  // open.er-api.com
  if (obj.result === 'success' || obj.base_code || obj.time_last_update_unix) {
    const base = String(obj.base_code ?? FX_BASE).toUpperCase()
    const rates = cleanRates(obj.rates, base)
    if (!rates) return null
    const unix = obj.time_last_update_unix
    const asOf = typeof unix === 'number' && unix > 0 ? unix * 1000 : fetchedAt
    return { base, rates, asOf, fetchedAt, source }
  }

  // frankfurter.app
  if (obj.base || obj.rates) {
    const base = String(obj.base ?? FX_BASE).toUpperCase()
    const rates = cleanRates(obj.rates, base)
    if (!rates) return null
    let asOf = fetchedAt
    if (typeof obj.date === 'string') {
      const t = Date.parse(`${obj.date}T00:00:00Z`)
      if (Number.isFinite(t)) asOf = t
    }
    return { base, rates, asOf, fetchedAt, source }
  }

  return null
}

export function formatRatesAsOf(cache: FxCache, now = Date.now()): string {
  const stamp = new Date(cache.asOf)
  const date = stamp.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
  const age = now - cache.asOf
  const stale = age > FX_STALE_MS
  return stale ? `${date}  ·  STALE` : date
}

export function readFxCache(): FxCache | null {
  try {
    const raw = window.localStorage.getItem(FX_STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    return isFxCache(parsed) ? parsed : null
  } catch {
    return null
  }
}

export function writeFxCache(cache: FxCache): void {
  try {
    window.localStorage.setItem(FX_STORAGE_KEY, JSON.stringify(cache))
  } catch {
    /* quota, private mode, or disabled storage */
  }
}

export type FxLoad = {
  cache: FxCache | null
  error: string | null
  fromCache: boolean
  stale: boolean
}

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

async function fetchFresh(now: number): Promise<FxCache> {
  try {
    const data = await fetchJson(PRIMARY)
    const parsed = parseFxResponse(data, now, 'open.er-api.com')
    if (!parsed) throw new Error('bad primary payload')
    return parsed
  } catch (primaryErr) {
    try {
      const data = await fetchJson(FALLBACK)
      const parsed = parseFxResponse(data, now, 'frankfurter.app')
      if (!parsed) throw new Error('bad fallback payload')
      return parsed
    } catch {
      const reason = primaryErr instanceof Error ? primaryErr.message : 'network error'
      throw new Error(`rates unavailable (${reason})`)
    }
  }
}

/**
 * Return cached rates immediately when fresh. Otherwise try the network,
 * falling back to a stale cache with a note if the request fails.
 */
export async function loadFxRates(options: { force?: boolean; now?: number } = {}): Promise<FxLoad> {
  const now = options.now ?? Date.now()
  const cached = readFxCache()
  const stale = !cached || now - cached.fetchedAt > FX_STALE_MS
  if (cached && !stale && !options.force) {
    return { cache: cached, error: null, fromCache: true, stale: false }
  }
  try {
    const fresh = await fetchFresh(now)
    writeFxCache(fresh)
    return { cache: fresh, error: null, fromCache: false, stale: false }
  } catch (err) {
    const error = err instanceof Error ? err.message : 'rates unavailable'
    if (cached) return { cache: cached, error, fromCache: true, stale: true }
    return { cache: null, error, fromCache: false, stale: true }
  }
}
