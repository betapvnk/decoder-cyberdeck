/**
 * Everyday QR drops: any code that is not a DECODER: key can award a random
 * piece of loot, once per unique payload, up to DROP_CAP times per local day.
 *
 * Pure functions over a plain JSON object (persisted by src/hooks/useQrDrops.ts
 * under decoder:v1:qr-drops). Unit-tested. The raw QR text is hashed and then
 * discarded — only the SHA-256 lives in state.
 *
 * Pool (weights sum to 100):
 *   fragment  30  a line from SIGNALS (collected uniquely)
 *   whisper   25  a line from ORACLE_ECHOES (all 6 unique also unlocks oracle-echo)
 *   shard     40  +1 toward the nearest shard-eligible ARCHIVE item
 *   relic      5  a line from QR_RELICS
 *
 * Code-gated tracks (A Greater Simulation, track-04) and the other DECODER:
 * exclusive items (message-02, skin-ghost) cannot be earned this way. Album
 * tracks in general stay on their existing paths — a single QR will not open
 * Ghost Meets Machine. Shards are a slower alternate path only for streak and
 * signal *non-track* unlocks (messages, amber/ice skins, oracle-echo).
 */
import { ORACLE_ECHOES, QR_RELICS, SIGNALS, UNLOCKS, type UnlockItem } from '../data/album.ts'
import { dayKey, type Progress } from './progress.ts'

export const DROP_CAP = 3

/** Weights out of 100, used to roll a drop kind. */
export const DROP_WEIGHTS = { fragment: 30, whisper: 25, shard: 40, relic: 5 } as const

export type DropKind = keyof typeof DROP_WEIGHTS

/** ARCHIVE id granted after this many lifetime field drops. */
export const FIELD_NOTE_ID = 'message-field'
export const FIELD_NOTE_AT = 9

/** Unlocks that only a DECODER: code (or the release clock) may open. */
export const CODE_EXCLUSIVE = new Set(
  UNLOCKS.filter((u) => u.requirement.type === 'code').map((u) => u.id),
)

export type QrDropState = {
  v: 1
  /** SHA-256 hex of trimmed QR payloads that have already awarded a drop. */
  seen: string[]
  /** Lifetime successful drops. */
  total: number
  /** Local day key the `used` counter belongs to. */
  day: string | null
  /** Drops awarded on `day`. */
  used: number
  /** Shard counts toward ARCHIVE ids. */
  shards: Record<string, number>
  fragments: string[]
  whispers: string[]
  relics: string[]
}

export function emptyQrState(): QrDropState {
  return { v: 1, seen: [], total: 0, day: null, used: 0, shards: {}, fragments: [], whispers: [], relics: [] }
}

const HEX64 = /^[0-9a-f]{64}$/

export function sanitizeQrState(raw: unknown): QrDropState {
  const base = emptyQrState()
  if (!raw || typeof raw !== 'object') return base
  const r = raw as Partial<QrDropState>
  const strs = (v: unknown, pred: (s: string) => boolean = () => true) =>
    Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && pred(x)))] : []
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0)
  const shards: Record<string, number> = {}
  if (r.shards && typeof r.shards === 'object') {
    for (const [k, v] of Object.entries(r.shards)) {
      const n = num(v)
      if (k && n > 0) shards[k] = n
    }
  }
  const day = typeof r.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.day) ? r.day : null
  const used = Math.min(DROP_CAP, num(r.used))
  return {
    v: 1,
    seen: strs(r.seen, (s) => HEX64.test(s)),
    total: num(r.total),
    day,
    used: day ? used : 0,
    shards,
    fragments: strs(r.fragments),
    whispers: strs(r.whispers),
    relics: strs(r.relics),
  }
}

/** SHA-256 of the trimmed payload. Never called with a DECODER: key in the SCAN path. */
export async function hashQrPayload(text: string): Promise<string> {
  const data = new TextEncoder().encode(text.trim())
  const buf = await globalThis.crypto.subtle.digest('SHA-256', data)
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export function usedToday(state: QrDropState, ms = Date.now()): number {
  return state.day === dayKey(ms) ? state.used : 0
}

export function remainingToday(state: QrDropState, ms = Date.now()): number {
  return Math.max(0, DROP_CAP - usedToday(state, ms))
}

export type ShardTarget = { id: string; title: string; cost: number; have: number; left: number }

/**
 * Items shards can fill. Tracks are excluded (the album loop stays intact).
 * Code-gated items are excluded (DECODER: exclusives).
 */
export function shardCost(item: UnlockItem): number | null {
  if (item.kind === 'track') return null
  if (CODE_EXCLUSIVE.has(item.id)) return null
  const r = item.requirement
  if (r.type === 'streak') return r.days
  if (r.type === 'signals') return r.count
  return null
}

export function nextShardTarget(progress: Progress, state: QrDropState, items: readonly UnlockItem[] = UNLOCKS): ShardTarget | null {
  const found: ShardTarget[] = []
  for (const item of items) {
    const cost = shardCost(item)
    if (cost == null || progress.unlocked.includes(item.id)) continue
    const have = Math.min(cost, state.shards[item.id] ?? 0)
    found.push({ id: item.id, title: item.title, cost, have, left: cost - have })
  }
  found.sort((a, b) => a.left - b.left || a.cost - b.cost)
  return found[0] ?? null
}

export type AwardedDrop = {
  kind: DropKind
  title: string
  body: string
  /** e.g. "03/07" for a shard bar. */
  progress?: { have: number; cost: number; label: string }
  /** ARCHIVE ids granted by this drop. */
  unlocked: string[]
}

export type QrScanResult =
  | { status: 'drop'; state: QrDropState; drop: AwardedDrop }
  | { status: 'duplicate'; state: QrDropState }
  | { status: 'capped'; state: QrDropState; remaining: 0 }
  | { status: 'empty'; state: QrDropState }

export type QrScanOptions = {
  hash?: (text: string) => Promise<string>
  /** 0..1 roll for the weighted kind table. */
  roll?: number
  /** 0..1 roll for which line in a list to pick. */
  pick?: number
  /** Force a kind (tests). Falls back if that kind has nothing to award. */
  kind?: DropKind
}

function clamp01(n: number | undefined, fallback: number): number {
  return typeof n === 'number' && Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : fallback
}

function pickFrom<T>(unused: readonly T[], all: readonly T[], pick: number): T {
  const pool = unused.length ? unused : all
  return pool[Math.min(pool.length - 1, Math.floor(clamp01(pick, 0) * pool.length))]!
}

function rollKind(roll: number, allow: Record<DropKind, boolean>): DropKind {
  const entries = (Object.keys(DROP_WEIGHTS) as DropKind[]).filter((k) => allow[k])
  const total = entries.reduce((s, k) => s + DROP_WEIGHTS[k], 0)
  let n = clamp01(roll, 0) * total
  for (const k of entries) {
    n -= DROP_WEIGHTS[k]
    if (n <= 0) return k
  }
  return entries[entries.length - 1] ?? 'fragment'
}

function withDay(state: QrDropState, today: string): QrDropState {
  if (state.day === today) return state
  return { ...state, day: today, used: 0 }
}

/**
 * Roll a drop from the shared loot pool and record the collected line or shard.
 * Does not touch seen hashes, the daily cap, or the lifetime field-drop total —
 * those belong only to everyday QR scans.
 */
export function awardPoolDrop(
  state: QrDropState,
  progress: Progress,
  opts: QrScanOptions = {},
): { state: QrDropState; drop: AwardedDrop } | null {
  const target = nextShardTarget(progress, state)
  const unusedFragments = SIGNALS.filter((s) => !state.fragments.includes(s))
  const unusedWhispers = ORACLE_ECHOES.filter((s) => !state.whispers.includes(s))
  const unusedRelics = QR_RELICS.filter((s) => !state.relics.includes(s))
  const allow: Record<DropKind, boolean> = {
    fragment: SIGNALS.length > 0,
    whisper: ORACLE_ECHOES.length > 0,
    shard: target != null,
    relic: QR_RELICS.length > 0,
  }
  if (!(allow.fragment || allow.whisper || allow.shard || allow.relic)) return null
  let kind = opts.kind && allow[opts.kind] ? opts.kind : rollKind(opts.roll ?? Math.random(), allow)
  if (!allow[kind]) kind = rollKind(0, allow)

  const unlocked: string[] = []
  const next: QrDropState = {
    ...state,
    shards: { ...state.shards },
    fragments: [...state.fragments],
    whispers: [...state.whispers],
    relics: [...state.relics],
  }
  let drop: AwardedDrop

  if (kind === 'fragment') {
    const line = pickFrom(unusedFragments, SIGNALS, opts.pick ?? Math.random())
    if (!next.fragments.includes(line)) next.fragments.push(line)
    drop = { kind, title: 'SIGNAL FRAGMENT', body: line, unlocked }
  } else if (kind === 'whisper') {
    const line = pickFrom(unusedWhispers, ORACLE_ECHOES, opts.pick ?? Math.random())
    if (!next.whispers.includes(line)) next.whispers.push(line)
    if (ORACLE_ECHOES.every((w) => next.whispers.includes(w)) && !progress.unlocked.includes('oracle-echo')) {
      unlocked.push('oracle-echo')
    }
    drop = { kind, title: 'ORACLE WHISPER', body: line, unlocked }
  } else if (kind === 'shard' && target) {
    const have = Math.min(target.cost, (next.shards[target.id] ?? 0) + 1)
    next.shards[target.id] = have
    if (have >= target.cost && !progress.unlocked.includes(target.id)) unlocked.push(target.id)
    drop = {
      kind,
      title: have >= target.cost ? 'SHARD COMPLETE' : 'SHARD ALIGNED',
      body: target.title,
      progress: { have, cost: target.cost, label: target.title },
      unlocked,
    }
  } else {
    const line = pickFrom(unusedRelics, QR_RELICS, opts.pick ?? Math.random())
    if (!next.relics.includes(line)) next.relics.push(line)
    drop = { kind: 'relic', title: 'RELIC', body: line, unlocked }
  }

  return { state: next, drop: { ...drop, unlocked } }
}

/**
 * Consider a non-DECODER QR payload. Caps and dedupe happen before any drop is
 * rolled. A capped scan does not record the hash, so the same code can still
 * earn a drop after local midnight.
 */
export async function considerQrDrop(
  state: QrDropState,
  rawText: string,
  progress: Progress,
  ms = Date.now(),
  opts: QrScanOptions = {},
): Promise<QrScanResult> {
  const text = rawText.trim()
  if (!text) return { status: 'empty', state }
  const today = dayKey(ms)
  const cur = withDay(state, today)
  const hash = await (opts.hash ?? hashQrPayload)(text)
  if (cur.seen.includes(hash)) return { status: 'duplicate', state: cur }
  if (cur.used >= DROP_CAP) return { status: 'capped', state: cur, remaining: 0 }

  const awarded = awardPoolDrop(cur, progress, opts)
  if (!awarded) return { status: 'empty', state: cur }

  const unlocked = [...awarded.drop.unlocked]
  const next: QrDropState = {
    ...awarded.state,
    seen: [...cur.seen, hash],
    total: cur.total + 1,
    used: cur.used + 1,
    day: today,
  }
  if (next.total >= FIELD_NOTE_AT && !progress.unlocked.includes(FIELD_NOTE_ID) && !unlocked.includes(FIELD_NOTE_ID)) {
    unlocked.push(FIELD_NOTE_ID)
  }
  return { status: 'drop', state: next, drop: { ...awarded.drop, unlocked } }
}

export type DropSource = 'QR' | 'UPLINK'

export function dropLogLine(drop: AwardedDrop, source: DropSource = 'QR'): string {
  if (drop.kind === 'shard' && drop.progress) {
    const p = drop.progress
    const n = (v: number) => String(v).padStart(2, '0')
    return `${source} DROP · SHARD ${n(p.have)}/${n(p.cost)} · ${p.label}`
  }
  const tag = drop.kind === 'fragment' ? 'FRAGMENT' : drop.kind === 'whisper' ? 'WHISPER' : 'RELIC'
  return `${source} DROP · ${tag} · ${drop.body}`
}
