/**
 * Activity feed for LOGS: a small local event log plus pure helpers that turn changes in the
 * user's own data (progress, readings, tracks) into feed lines. No browser APIs in here, so it
 * is unit-tested (tests/events.test.ts). Persisted by src/hooks/useEvents.ts.
 */
import type { Progress } from './progress.ts'

export type EventKind =
  | 'unlock'
  | 'code'
  | 'skin'
  | 'streak'
  | 'signal'
  | 'oracle'
  | 'track'
  | 'pulse'
  | 'residue'
  | 'uplink'
  | 'drop'

export type EventGroup = 'ALBUM' | 'DAILY' | 'TOOLS'

export type DeckEvent = {
  id: string
  /** Epoch ms. 0 means "earlier": it happened before the log existed and the time is unknown. */
  t: number
  /** True when only the day is known (backfilled), so the clock time is not shown. */
  day?: boolean
  k: EventKind
  m: string
}

export const EVENT_CAP = 400

export const EVENT_LABEL: Record<EventKind, string> = {
  unlock: 'UNLOCK',
  code: 'SECRET',
  skin: 'SKIN',
  streak: 'STREAK',
  signal: 'SIGNAL',
  oracle: 'ORACLE',
  track: 'TRACK',
  pulse: 'VITALS',
  residue: 'RESIDUE',
  uplink: 'UPLINK',
  drop: 'BONUS',
}

const GROUPS: Record<EventKind, EventGroup> = {
  unlock: 'ALBUM',
  code: 'ALBUM',
  skin: 'ALBUM',
  track: 'ALBUM',
  streak: 'DAILY',
  signal: 'DAILY',
  oracle: 'DAILY',
  pulse: 'TOOLS',
  residue: 'TOOLS',
  uplink: 'TOOLS',
  drop: 'ALBUM',
}

export function groupOf(kind: EventKind): EventGroup {
  return GROUPS[kind]
}

/** Highlighted lines: things the user earned. */
export function isMilestone(kind: EventKind): boolean {
  return kind === 'unlock' || kind === 'code' || kind === 'drop'
}

const KINDS = new Set<string>(Object.keys(GROUPS))

export function isEvent(v: unknown): v is DeckEvent {
  if (!v || typeof v !== 'object') return false
  const e = v as DeckEvent
  return typeof e.id === 'string' && typeof e.t === 'number' && Number.isFinite(e.t) && e.t >= 0 && typeof e.m === 'string' && KINDS.has(e.k)
}

export function sanitizeEvents(raw: unknown): DeckEvent[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const out: DeckEvent[] = []
  for (const v of raw) {
    if (!isEvent(v) || seen.has(v.id)) continue
    seen.add(v.id)
    out.push(v)
  }
  return out.slice(-EVENT_CAP)
}

/** Append events (oldest to newest), skipping ids already present, and keep the newest `cap`. */
export function appendEvents(list: readonly DeckEvent[], add: readonly DeckEvent[], cap = EVENT_CAP): DeckEvent[] {
  const have = new Set(list.map((e) => e.id))
  const fresh = add.filter((e) => !have.has(e.id) && (have.add(e.id), true))
  if (fresh.length === 0) return list as DeckEvent[]
  const next = [...list, ...fresh]
  return next.length > cap ? next.slice(-cap) : next
}

/** Newest first. Unknown-time ("earlier") events sink to the bottom. */
export function sortFeed(list: readonly DeckEvent[]): DeckEvent[] {
  return list
    .map((e, i) => ({ e, i }))
    .sort((a, b) => {
      if ((a.e.t === 0) !== (b.e.t === 0)) return a.e.t === 0 ? 1 : -1
      return b.e.t - a.e.t || b.i - a.i
    })
    .map((x) => x.e)
}

// ---------- progress diff ----------

export type DiffHelpers = {
  unlockTitle: (id: string) => string
  /** UNLOCKS id behind a code hash, if any. */
  codeItem: (hash: string) => string | undefined
  /** Unlocks that are not an achievement (the free first track), so they never show in the feed. */
  silent?: (id: string) => boolean
}

const pad = (n: number, w = 2) => String(n).padStart(w, '0')

/** Events implied by going from `prev` to `next` progress, in a natural reading order. */
export function diffProgress(prev: Progress, next: Progress, ms: number, h: DiffHelpers): DeckEvent[] {
  const out: DeckEvent[] = []
  const add = (id: string, k: EventKind, m: string) => out.push({ id: `${k}:${id}`, t: ms, k, m })

  for (const day of next.solved) {
    if (!prev.solved.includes(day)) add(day, 'signal', `SIGNAL DECODED · ${pad(next.solved.length)} SOLVED`)
  }
  for (const hash of next.codes) {
    if (!prev.codes.includes(hash)) {
      const item = h.codeItem(hash)
      add(hash.slice(0, 12), 'code', item ? `CODE REDEEMED · ${h.unlockTitle(item)}` : 'CODE REDEEMED')
    }
  }
  for (const id of next.unlocked) {
    if (!prev.unlocked.includes(id) && !h.silent?.(id)) add(id, 'unlock', `UNLOCKED · ${h.unlockTitle(id)}`)
  }
  if (next.streak.lastDay && next.streak.lastDay !== prev.streak.lastDay && next.streak.current > 0) {
    const n = next.streak.current
    add(next.streak.lastDay, 'streak', `DAY COMPLETE · STREAK ${pad(n)}${n === next.streak.best && n > 1 ? ' · BEST' : ''}`)
  }
  if (next.streak.passDay && next.streak.passDay !== prev.streak.passDay) {
    add(`pass:${next.streak.passDay}`, 'streak', 'FREE PASS USED · STREAK SAVED')
  }
  if (next.skin !== prev.skin) add(`${next.skin}:${ms}`, 'skin', `SKIN SET · ${next.skin.toUpperCase()}`)
  return out
}

// ---------- backfill ----------

export type BackfillInput = {
  progress: Progress
  pulse: readonly { id: string; at: string; bpm: number; q: number }[]
  residue: readonly { id: string; at: string }[]
  uplink: readonly { id: string; endedAt: number; durationMs: number }[]
  helpers: DiffHelpers
}

/** "YYYY-MM-DD HH:MM:SS" (device local time) to epoch ms, or null. */
export function parseStamp(s: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(s)
  if (!m) return null
  const t = new Date(+m[1]!, +m[2]! - 1, +m[3]!, +m[4]!, +m[5]!, +m[6]!).getTime()
  return Number.isFinite(t) ? t : null
}

function dayNoon(key: string): number {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number]
  return new Date(y, m - 1, d, 12).getTime()
}

/** One-time seed from data that already exists on this device, so LOGS is not blank on day one. */
export function backfillEvents(input: BackfillInput): DeckEvent[] {
  const { progress: p, helpers: h } = input
  const out: DeckEvent[] = []
  const codeItems = new Set<string>()
  for (const hash of p.codes) {
    const item = h.codeItem(hash)
    if (item) codeItems.add(item)
    out.push({ id: `code:${hash.slice(0, 12)}`, t: 0, k: 'code', m: item ? `CODE REDEEMED · ${h.unlockTitle(item)}` : 'CODE REDEEMED' })
  }
  for (const id of p.unlocked) {
    if (!codeItems.has(id) && !h.silent?.(id)) out.push({ id: `unlock:${id}`, t: 0, k: 'unlock', m: `UNLOCKED · ${h.unlockTitle(id)}` })
  }
  p.solved.forEach((day, i) => out.push({ id: `signal:${day}`, t: dayNoon(day), day: true, k: 'signal', m: `SIGNAL DECODED · ${pad(i + 1)} SOLVED` }))
  if (p.streak.lastDay && p.streak.current > 0) {
    out.push({ id: `streak:${p.streak.lastDay}`, t: dayNoon(p.streak.lastDay), day: true, k: 'streak', m: `DAY COMPLETE · STREAK ${pad(p.streak.current)}` })
  }
  for (const r of input.pulse) {
    const t = parseStamp(r.at)
    if (t != null) out.push({ id: `pulse:${r.id}`, t, k: 'pulse', m: `VITALS · ${Math.round(r.bpm)} BPM · Q ${r.q}%` })
  }
  for (const r of input.residue) {
    const t = parseStamp(r.at)
    if (t != null) out.push({ id: `residue:${r.id}`, t, k: 'residue', m: 'RESIDUE · SNAPSHOT SAVED' })
  }
  for (const r of input.uplink) {
    out.push({ id: `uplink:${r.id}`, t: r.endedAt, k: 'uplink', m: `FOCUS COMPLETE · ${Math.max(1, Math.round(r.durationMs / 60_000))} MIN` })
  }
  // Oldest first, "earlier" first of all, so the newest-first feed reads correctly.
  return out
    .map((e, i) => ({ e, i }))
    .sort((a, b) => a.e.t - b.e.t || a.i - b.i)
    .map((x) => x.e)
    .slice(-EVENT_CAP)
}

// ---------- display ----------

export function dayLabel(t: number, now = Date.now()): string {
  if (t === 0) return 'EARLIER'
  const d = new Date(t)
  const n = new Date(now)
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const diff = Math.round((start(n) - start(d)) / 86_400_000)
  if (diff === 0) return 'TODAY'
  if (diff === 1) return 'YESTERDAY'
  const mon = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'][d.getMonth()]!
  return `${mon} ${pad(d.getDate())}`
}

export function timeLabel(e: DeckEvent): string {
  if (e.t === 0 || e.day) return '--:--'
  const d = new Date(e.t)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
