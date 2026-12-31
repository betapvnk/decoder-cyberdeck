/**
 * Album-layer progress: the daily TODAY checklist and its one streak (with a weekly free pass),
 * Signal of the Day, code unlocks, countdown. Pure functions over a plain JSON object (persisted by
 * src/hooks/useProgress.ts under decoder:v1:progress). Unit-tested.
 *
 * Days are LOCAL calendar days ("YYYY-MM-DD" from the device clock).
 */
import { UNLOCKS, type RoadStop, type SkinId, type UnlockItem } from '../data/album.ts'
import { isPulseOnly } from './pulseRewards.ts'
import { applyCipher, type CipherId } from './textCodec.ts'

/** The three daily tasks. A day is COMPLETE when all three are done; only complete days count toward the streak. */
export type TaskId = 'signal' | 'oracle' | 'play'
export const TASKS: readonly TaskId[] = ['signal', 'oracle', 'play']

/** Real playback seconds needed to tick "Play a song". */
export const PLAY_TASK_SEC = 30

/** Old task ids that still count toward the current third task so a mid-day update does not undo today. */
const TASK_ALIASES: Readonly<Record<string, TaskId>> = { uplink: 'play' }

function asTask(id: string): TaskId | null {
  if ((TASKS as readonly string[]).includes(id)) return id as TaskId
  return TASK_ALIASES[id] ?? null
}

/** One free pass per this many days: a single missed day is forgiven instead of resetting the streak. */
export const PASS_EVERY_DAYS = 7

export type Progress = {
  v: 1
  /** `lastDay` = last COMPLETE day. `passDay` = the missed day the free pass covered (null = never used). */
  streak: { current: number; best: number; lastDay: string | null; passDay: string | null }
  /** Tasks done on `day` (local). Resets itself when the day changes. `listenSec` is real playback credited today. */
  daily: { day: string | null; done: TaskId[]; listenSec: number }
  pulls: number
  /** Day keys whose signal was solved. */
  solved: string[]
  unlocked: string[]
  /** Hashes of redeemed codes. */
  codes: string[]
  skin: SkinId
}

export function emptyProgress(): Progress {
  return { v: 1, streak: { current: 0, best: 0, lastDay: null, passDay: null }, daily: { day: null, done: [], listenSec: 0 }, pulls: 0, solved: [], unlocked: [], codes: [], skin: 'phosphor' }
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/
const SKIN_IDS: readonly SkinId[] = ['phosphor', 'amber', 'ice', 'ghost', 'blue', 'white', 'red', 'violet', 'faded']

/** Coerce anything read from storage into a valid Progress. */
export function sanitizeProgress(raw: unknown): Progress {
  const base = emptyProgress()
  if (!raw || typeof raw !== 'object') return base
  const r = raw as Partial<Progress>
  const s = (r.streak ?? {}) as Partial<Progress['streak']>
  const d = (r.daily ?? {}) as Partial<Progress['daily']>
  const strs = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0)
  return {
    v: 1,
    streak: {
      current: num(s.current),
      best: Math.max(num(s.best), num(s.current)),
      lastDay: typeof s.lastDay === 'string' && DAY_RE.test(s.lastDay) ? s.lastDay : null,
      // Migration: the old ISO-week `graceWeek` is dropped, so every existing streak starts with a fresh free pass.
      passDay: typeof s.passDay === 'string' && DAY_RE.test(s.passDay) ? s.passDay : null,
    },
    daily: {
      day: typeof d.day === 'string' && DAY_RE.test(d.day) ? d.day : null,
      done: [...new Set(strs(d.done).map((t) => asTask(t)).filter((t): t is TaskId => t != null))],
      listenSec: num(d.listenSec),
    },
    pulls: num(r.pulls),
    solved: [...new Set(strs(r.solved).filter((d) => DAY_RE.test(d)))],
    unlocked: [...new Set(strs(r.unlocked))],
    codes: [...new Set(strs(r.codes))],
    skin: SKIN_IDS.includes(r.skin as SkinId) ? (r.skin as SkinId) : 'phosphor',
  }
}

// ---------- days ----------

export function dayKey(ms = Date.now()): string {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Whole days since 1970-01-01 for a day key (calendar math, DST-proof). */
export function dayNumber(key: string): number {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number]
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000)
}

/** ISO week id ("2026-W49") of a day key. */
export function weekKey(key: string): string {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number]
  const date = new Date(Date.UTC(y, m - 1, d))
  const dow = date.getUTCDay() || 7
  date.setUTCDate(date.getUTCDate() + 4 - dow)
  const yearStart = Date.UTC(date.getUTCFullYear(), 0, 1)
  const week = Math.ceil(((date.getTime() - yearStart) / 86_400_000 + 1) / 7)
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, '0')}`
}

/** Inverse of dayNumber. */
export function dayFromNumber(n: number): string {
  const d = new Date(n * 86_400_000)
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
}

// ---------- streak ----------

/** Days until the free pass is back (0 = ready). */
export function passBackIn(passDay: string | null, today: string): number {
  if (!passDay) return 0
  return Math.max(0, PASS_EVERY_DAYS - (dayNumber(today) - dayNumber(passDay)))
}

/** The checklist for a local day. Signal also counts when it was solved any other way (Terminal `solve`). */
export function tasksDone(p: Progress, ms = Date.now()): Record<TaskId, boolean> {
  const today = dayKey(ms)
  const marked = p.daily.day === today ? p.daily.done : []
  return {
    signal: p.solved.includes(today) || marked.includes('signal'),
    oracle: marked.includes('oracle'),
    play: marked.includes('play'),
  }
}

export function tasksCount(done: Record<TaskId, boolean>): number {
  return TASKS.filter((t) => done[t]).length
}

export type ListenResult = { progress: Progress; added: number; earned: boolean }

/**
 * Credit real playback seconds toward today's "Play a song" task. Crossing PLAY_TASK_SEC
 * sets `earned`; the caller should then `recordTask(..., 'play')`. Seeks must be filtered
 * by the caller (see listenDelta).
 */
export function recordListen(p: Progress, seconds: number, ms = Date.now()): ListenResult {
  if (!(seconds > 0) || !Number.isFinite(seconds)) return { progress: p, added: 0, earned: false }
  const today = dayKey(ms)
  const sameDay = p.daily.day === today
  const base: Progress = sameDay ? p : { ...p, daily: { day: today, done: [], listenSec: 0 } }
  const before = base.daily.listenSec
  const listenSec = before + seconds
  const earned = before < PLAY_TASK_SEC && listenSec >= PLAY_TASK_SEC
  return { progress: { ...base, daily: { ...base.daily, listenSec } }, added: seconds, earned }
}

/**
 * How much of a currentTime jump is real playback, not a seek.
 * Credit the overlap of the audio movement and the wall clock (plus a short slack
 * for timer jitter). A seek jumps currentTime while almost no wall time passes;
 * background or lock-screen playback advances both, so it still counts.
 */
export function listenDelta(opts: {
  prevTime: number | null
  nextTime: number
  wallSec: number
  playing: boolean
  seeking: boolean
}): number {
  if (!opts.playing || opts.seeking || opts.prevTime == null) return 0
  const audioD = opts.nextTime - opts.prevTime
  if (!(audioD > 0) || !Number.isFinite(audioD)) return 0
  const wall = Number.isFinite(opts.wallSec) ? Math.max(0, opts.wallSec) : 0
  return Math.round(Math.min(audioD, wall + 0.35) * 1000) / 1000
}

export type TaskResult = {
  progress: Progress
  /** The task was newly checked off. */
  checked: boolean
  /** This action finished the day and moved the streak. */
  completed: boolean
  passUsed: boolean
}

/**
 * Check off a task for the local day of `ms`. When the third task lands, the day is COMPLETE:
 * consecutive day → +1; one missed day → the free pass covers it (once per 7 days) and the streak
 * still grows; anything else restarts at 1. A day only ever counts once.
 */
export function recordTask(p: Progress, task: TaskId, ms = Date.now()): TaskResult {
  const today = dayKey(ms)
  const sameDay = p.daily.day === today
  const before = tasksDone(p, ms)
  const base: Progress = sameDay ? p : { ...p, daily: { day: today, done: [], listenSec: 0 } }
  const checked = !before[task]
  const withTask: Progress = base.daily.done.includes(task) ? base : { ...base, daily: { ...base.daily, day: today, done: [...base.daily.done, task] } }
  const done = tasksDone(withTask, ms)
  if (tasksCount(done) < TASKS.length || withTask.streak.lastDay === today) {
    return { progress: withTask, checked, completed: false, passUsed: false }
  }
  const { streak } = withTask
  let current = 1
  let passDay = streak.passDay
  let passUsed = false
  if (streak.lastDay) {
    const gap = dayNumber(today) - dayNumber(streak.lastDay)
    if (gap === 1) current = streak.current + 1
    else if (gap === 2 && passBackIn(streak.passDay, today) === 0) {
      current = streak.current + 1
      passDay = dayFromNumber(dayNumber(today) - 1)
      passUsed = true
    }
  }
  return {
    progress: { ...withTask, streak: { current, best: Math.max(streak.best, current), lastDay: today, passDay } },
    checked,
    completed: true,
    passUsed,
  }
}

export type StreakStatus = {
  current: number
  best: number
  /** Today's three tasks are all done. */
  doneToday: boolean
  /** The streak is alive but today's tasks are still open. */
  atRisk: boolean
  passAvailable: boolean
  /** Days until the free pass is back (0 when ready). */
  passBackIn: number
  /** The pass saved the streak on the last missed day (shown as FREE PASS USED). */
  passUsedRecently: boolean
  /** Yesterday was missed; finishing today lets the free pass cover it. */
  passWillCover: boolean
}

/** The streak as it stands right now (a missed run shows as 0 until the next complete day). */
export function streakStatus(p: Progress, ms = Date.now()): StreakStatus {
  const today = dayKey(ms)
  const { lastDay, current, best, passDay } = p.streak
  const back = passBackIn(passDay, today)
  const common = { best, passAvailable: back === 0, passBackIn: back, passUsedRecently: !!passDay && dayNumber(today) - dayNumber(passDay) <= 2, passWillCover: false }
  if (!lastDay) return { ...common, current: 0, doneToday: false, atRisk: false }
  const gap = dayNumber(today) - dayNumber(lastDay)
  if (gap <= 0) return { ...common, current, doneToday: true, atRisk: false }
  if (gap === 1) return { ...common, current, doneToday: false, atRisk: true }
  if (gap === 2 && back === 0) return { ...common, current, doneToday: false, atRisk: true, passWillCover: true }
  return { ...common, current: 0, doneToday: false, atRisk: false }
}

export function formatStreak(n: number): string {
  return `${n > 0 ? '▲' : '·'} ${n} DAY STREAK`
}

/** Unlock road: the days you are walking toward, mapped onto ARCHIVE items. */
export type RoadStatus = {
  stops: (RoadStop & { reached: boolean; unlocked: boolean; next: boolean })[]
  next: { stop: RoadStop; inDays: number } | null
}

export function roadStatus(p: Progress, road: readonly RoadStop[], ms = Date.now()): RoadStatus {
  const st = streakStatus(p, ms)
  const firstOpen = road.findIndex((r) => !(p.unlocked.includes(r.id) || p.streak.best >= r.days))
  const stops = road.map((r, i) => ({
    ...r,
    unlocked: p.unlocked.includes(r.id),
    reached: p.unlocked.includes(r.id) || p.streak.best >= r.days,
    next: i === firstOpen,
  }))
  const open = road[firstOpen]
  return { stops, next: open ? { stop: open, inDays: Math.max(1, open.days - st.current) } : null }
}

// ---------- unlocks ----------

export function requirementMet(item: UnlockItem, p: Progress, ms: number, releaseMs: number): boolean {
  const r = item.requirement
  switch (r.type) {
    case 'streak':
      return p.streak.best >= r.days
    case 'signals':
      return p.solved.length >= r.count
    case 'release':
      return ms >= releaseMs
    case 'free':
      return true
    case 'code':
      return false // only via redeemCode
    case 'drops':
      return false // only via the QR drop module
    case 'game':
      return false // only via grantUnlocks() from the game that awards it
    case 'pulse-bpm':
      return false // only via PULSE or migration of a saved PULSE best
  }
}

/** Add any newly earned unlocks. Unlocks are permanent once earned. */
export function applyUnlocks(
  p: Progress,
  items: readonly UnlockItem[],
  ms: number,
  releaseMs: number,
): { progress: Progress; newly: string[] } {
  const newly = items.filter((it) => !p.unlocked.includes(it.id) && requirementMet(it, p, ms, releaseMs)).map((it) => it.id)
  return newly.length ? { progress: { ...p, unlocked: [...p.unlocked, ...newly] }, newly } : { progress: p, newly }
}

export function requirementLabel(item: UnlockItem): string {
  const r = item.requirement
  switch (r.type) {
    case 'streak':
      return `${r.days}-DAY STREAK`
    case 'signals':
      return `DECODE ${r.count} DAILY SIGNALS`
    case 'code':
      return 'SCAN A SECRET CODE FOUND IN THE WILD'
    case 'release':
      return 'RELEASE DAY'
    case 'free':
      return 'FREE'
    case 'drops':
      return 'KEEP SCANNING QR CODES FOR BONUS DROPS'
    case 'game':
      return r.label
    case 'pulse-bpm':
      return `REACH ${r.bpm} BPM // PULSE`
  }
}

// ---------- signal of the day ----------

const SIGNAL_CIPHERS: readonly CipherId[] = ['caesar', 'atbash', 'vigenere', 'base64', 'hex', 'binary']

export type DailySignal = {
  day: string
  index: number
  plain: string
  cipher: CipherId
  shift?: number
  key?: string
  hint: string
  encoded: string
}

function gcd(a: number, b: number): number {
  return b ? gcd(b, a % b) : a
}

/** Deterministic per local day; walks the whole list before repeating. */
export function dailySignal(day: string, signals: readonly string[], keys: readonly string[]): DailySignal {
  const n = Math.max(1, signals.length)
  const dn = dayNumber(day)
  const step = [11, 7, 13, 17, 19, 23, 1].find((s) => gcd(s, n) === 1) ?? 1
  const index = (((dn * step + 5) % n) + n) % n
  const plain = signals[index] ?? ''
  const cipher = SIGNAL_CIPHERS[((dn % SIGNAL_CIPHERS.length) + SIGNAL_CIPHERS.length) % SIGNAL_CIPHERS.length]!
  const shift = 3 + (((dn % 11) + 11) % 11)
  const key = keys.length ? keys[((dn % keys.length) + keys.length) % keys.length]! : 'DECODER'
  const opts = { shift, key }
  const encoded = applyCipher(cipher, plain, 'encode', opts)
  const hint =
    cipher === 'caesar' ? `CAESAR · SHIFT ${shift}`
    : cipher === 'vigenere' ? `VIGENERE · KEY ${key}`
    : cipher === 'atbash' ? 'ATBASH · MIRROR ALPHABET'
    : cipher === 'base64' ? 'BASE64'
    : cipher === 'hex' ? 'HEX BYTES'
    : 'BINARY BYTES'
  return {
    day, index, plain, cipher, hint, encoded,
    ...(cipher === 'caesar' ? { shift } : {}),
    ...(cipher === 'vigenere' ? { key } : {}),
  }
}

/** Uppercase, letters and digits only: "the gate, is OPEN!" → "THEGATEISOPEN". */
export function normalizeAnswer(text: string): string {
  return text.toUpperCase().replace(/[^A-Z0-9]/g, '')
}

export function answerMatches(answer: string, plain: string): boolean {
  const a = normalizeAnswer(answer)
  return a.length > 0 && a === normalizeAnswer(plain)
}

export type SolveResult = { progress: Progress; correct: boolean; already: boolean }

export function solveSignal(p: Progress, signal: DailySignal, answer: string): SolveResult {
  if (p.solved.includes(signal.day)) return { progress: p, correct: answerMatches(answer, signal.plain), already: true }
  if (!answerMatches(answer, signal.plain)) return { progress: p, correct: false, already: false }
  return { progress: { ...p, solved: [...p.solved, signal.day] }, correct: true, already: false }
}

// ---------- codes ----------

/** "DECODER:abcd-1234" → "ABCD-1234"; anything else → null. */
export function parseUnlockPayload(text: string): string | null {
  const m = /^\s*DECODER\s*:\s*([A-Za-z0-9-]{3,40})\s*$/i.exec(text)
  return m ? normalizeCode(m[1]!) : null
}

export function normalizeCode(code: string): string {
  return code.trim().toUpperCase().replace(/\s+/g, '')
}

export async function hashCode(code: string): Promise<string> {
  const data = new TextEncoder().encode(`decoder:${normalizeCode(code)}`)
  const buf = await globalThis.crypto.subtle.digest('SHA-256', data)
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export type RedeemResult =
  | { status: 'unlocked'; itemId: string; progress: Progress }
  | { status: 'already'; itemId: string; progress: Progress }
  | { status: 'unknown'; progress: Progress }

export async function redeemCode(p: Progress, code: string, table: Readonly<Record<string, string>>): Promise<RedeemResult> {
  const h = await hashCode(code)
  const itemId = table[h]
  if (!itemId || isPulseOnly(itemId, UNLOCKS)) return { status: 'unknown', progress: p }
  if (p.codes.includes(h) || p.unlocked.includes(itemId)) {
    return { status: 'already', itemId, progress: p.codes.includes(h) ? p : { ...p, codes: [...p.codes, h] } }
  }
  return { status: 'unlocked', itemId, progress: { ...p, codes: [...p.codes, h], unlocked: [...p.unlocked, itemId] } }
}

// ---------- countdown ----------

export type Countdown = { live: boolean; d: number; h: number; m: number; s: number }

export function countdown(ms: number, releaseMs: number): Countdown {
  const left = Math.max(0, releaseMs - ms)
  const total = Math.floor(left / 1000)
  return {
    live: ms >= releaseMs,
    d: Math.floor(total / 86_400),
    h: Math.floor((total % 86_400) / 3600),
    m: Math.floor((total % 3600) / 60),
    s: total % 60,
  }
}

export function formatCountdown(c: Countdown): string {
  if (c.live) return 'TRANSMISSION LIVE'
  const p2 = (n: number) => String(n).padStart(2, '0')
  return `RELEASE IN ${p2(c.d)}D ${p2(c.h)}H ${p2(c.m)}M ${p2(c.s)}S`
}

/** Compact clock for the Terminal album banner: `69D 05H 29M 17S`. */
export function formatBannerClock(c: Countdown): string {
  if (c.live) return 'TRANSMISSION LIVE'
  const p2 = (n: number) => String(n).padStart(2, '0')
  return `${p2(c.d)}D ${p2(c.h)}H ${p2(c.m)}M ${p2(c.s)}S`
}

/** The next unearned streak unlock, based on the best streak (unlocks are permanent). */
export function nextStreakMilestone(
  best: number,
  items: readonly UnlockItem[],
): { days: number; title: string } | null {
  let found: { days: number; title: string } | null = null
  for (const it of items) {
    const r = it.requirement
    if (r.type !== 'streak' || r.days <= best) continue
    if (!found || r.days < found.days) found = { days: r.days, title: it.title }
  }
  return found
}
