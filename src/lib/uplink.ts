/** Uplink focus-timer state machine. Remaining time is derived from timestamps. */

export type PresetId = '15/5' | '25/5' | '50/10' | 'custom'
export type FocusPresetId = Exclude<PresetId, 'custom'>
export type PhaseKind = 'focus' | 'break' | 'longBreak'
export type RunStatus = 'idle' | 'running' | 'paused'

export type UplinkDurations = {
  focusMin: number
  breakMin: number
  longBreakMin: number
  longEvery: number
}

export const DEFAULT_DURATIONS: UplinkDurations = {
  focusMin: 25,
  breakMin: 5,
  longBreakMin: 15,
  longEvery: 4,
}

export const PRESET_DURATIONS: Record<FocusPresetId, Pick<UplinkDurations, 'focusMin' | 'breakMin' | 'longBreakMin'>> = {
  '15/5': { focusMin: 15, breakMin: 5, longBreakMin: 15 },
  '25/5': { focusMin: 25, breakMin: 5, longBreakMin: 15 },
  '50/10': { focusMin: 50, breakMin: 10, longBreakMin: 20 },
}

export type UplinkSession = {
  status: RunStatus
  phase: PhaseKind
  /** Absolute end time while running. Ignored when paused or idle. */
  endsAt: number
  /** Remaining ms when paused. Also the last known remaining while running. */
  remainingMs: number
  /** Completed focus sessions in the current set (0 until a long break is earned). */
  cycleCount: number
  durations: UplinkDurations
}

export const IDLE_SESSION: UplinkSession = {
  status: 'idle',
  phase: 'focus',
  endsAt: 0,
  remainingMs: 0,
  cycleCount: 0,
  durations: DEFAULT_DURATIONS,
}

export type CompletedFocus = {
  id: string
  day: string
  endedAt: number
  durationMs: number
}

export type TickEvent =
  | { type: 'focus-complete'; entry: CompletedFocus }
  | { type: 'phase-start'; phase: PhaseKind }

export type TickResult = {
  session: UplinkSession
  remainingMs: number
  events: TickEvent[]
}

export type UplinkSettings = {
  preset: PresetId
  focusMin: number
  breakMin: number
  longBreakMin: number
  longEvery: number
  humOn: boolean
  humVolume: number
  notifyOn: boolean
}

export const DEFAULT_SETTINGS: UplinkSettings = {
  preset: '25/5',
  focusMin: 25,
  breakMin: 5,
  longBreakMin: 15,
  longEvery: 4,
  humOn: false,
  humVolume: 0.35,
  notifyOn: false,
}

export type DayBucket = { day: string; count: number; minutes: number }

export function clampMinutes(n: number, min = 1, max = 180): number {
  if (!Number.isFinite(n)) return min
  return Math.max(min, Math.min(max, Math.round(n)))
}

export function normalizeDurations(d: Partial<UplinkDurations>): UplinkDurations {
  return {
    focusMin: clampMinutes(d.focusMin ?? DEFAULT_DURATIONS.focusMin, 1, 180),
    breakMin: clampMinutes(d.breakMin ?? DEFAULT_DURATIONS.breakMin, 1, 60),
    longBreakMin: clampMinutes(d.longBreakMin ?? DEFAULT_DURATIONS.longBreakMin, 1, 90),
    longEvery: Math.max(1, Math.min(12, Math.round(d.longEvery ?? DEFAULT_DURATIONS.longEvery))),
  }
}

export function durationsFromSettings(settings: UplinkSettings): UplinkDurations {
  if (settings.preset !== 'custom' && PRESET_DURATIONS[settings.preset]) {
    const preset = PRESET_DURATIONS[settings.preset]
    return normalizeDurations({
      ...preset,
      longEvery: settings.longEvery,
    })
  }
  return normalizeDurations(settings)
}

export function localDay(ms: number): string {
  const d = new Date(ms)
  const y = d.getFullYear()
  const mo = String(d.getMonth() + 1).padStart(2, '0')
  const da = String(d.getDate()).padStart(2, '0')
  return `${y}-${mo}-${da}`
}

export function shiftDay(day: string, delta: number): string {
  const [y, m, d] = day.split('-').map(Number)
  const dt = new Date(y!, (m ?? 1) - 1, (d ?? 1) + delta)
  return localDay(dt.getTime())
}

export function durationMsFor(phase: PhaseKind, d: UplinkDurations): number {
  if (phase === 'focus') return d.focusMin * 60_000
  if (phase === 'longBreak') return d.longBreakMin * 60_000
  return d.breakMin * 60_000
}

export function remainingOf(session: UplinkSession, now: number): number {
  if (session.status === 'idle') return durationMsFor('focus', session.durations)
  if (session.status === 'paused') return Math.max(0, session.remainingMs)
  return Math.max(0, session.endsAt - now)
}

export function phaseProgress(session: UplinkSession, now: number): number {
  const total = durationMsFor(session.status === 'idle' ? 'focus' : session.phase, session.durations)
  if (total <= 0) return 0
  if (session.status === 'idle') return 0
  const left = remainingOf(session, now)
  return Math.min(1, Math.max(0, 1 - left / total))
}

export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function formatMinutes(mins: number): string {
  const n = Math.max(0, Math.round(mins))
  if (n < 60) return `${n} MIN`
  const h = Math.floor(n / 60)
  const m = n % 60
  return m ? `${h} H ${m} MIN` : `${h} H`
}

export function makeId(now = Date.now()): string {
  return `upl-${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export function startUplink(durations: UplinkDurations, now: number, cycleCount = 0): UplinkSession {
  const dur = normalizeDurations(durations)
  const remaining = durationMsFor('focus', dur)
  return {
    status: 'running',
    phase: 'focus',
    endsAt: now + remaining,
    remainingMs: remaining,
    cycleCount: Math.max(0, cycleCount),
    durations: dur,
  }
}

export function pauseUplink(session: UplinkSession, now: number): UplinkSession {
  if (session.status !== 'running') return session
  return { ...session, status: 'paused', remainingMs: remainingOf(session, now) }
}

export function resumeUplink(session: UplinkSession, now: number): UplinkSession {
  if (session.status !== 'paused') return session
  const remaining = Math.max(0, session.remainingMs)
  return { ...session, status: 'running', endsAt: now + remaining, remainingMs: remaining }
}

export function abortUplink(session: UplinkSession): UplinkSession {
  return {
    ...IDLE_SESSION,
    durations: session.durations,
    cycleCount: session.cycleCount,
  }
}

/** Next phase after the current one ends. */
export function nextPhaseAfter(session: UplinkSession): PhaseKind {
  if (session.phase !== 'focus') return 'focus'
  const completed = session.cycleCount + 1
  if (completed > 0 && completed % session.durations.longEvery === 0) return 'longBreak'
  return 'break'
}

function beginPhase(session: UplinkSession, phase: PhaseKind, now: number, cycleCount: number): UplinkSession {
  const remaining = durationMsFor(phase, session.durations)
  return {
    ...session,
    status: 'running',
    phase,
    endsAt: now + remaining,
    remainingMs: remaining,
    cycleCount,
  }
}

/**
 * Advance the machine to `now`. Completes at most the in-flight phase, then
 * starts the next one from `now`. Extra elapsed cycles are not auto-logged.
 */
export function tickUplink(session: UplinkSession, now: number, idFactory: () => string = makeId): TickResult {
  if (session.status !== 'running') {
    return { session, remainingMs: remainingOf(session, now), events: [] }
  }
  if (now < session.endsAt) {
    return { session, remainingMs: session.endsAt - now, events: [] }
  }

  const events: TickEvent[] = []
  const endedAt = session.endsAt
  const next = nextPhaseAfter(session)
  let cycleCount = session.cycleCount

  if (session.phase === 'focus') {
    cycleCount += 1
    if (next === 'longBreak') cycleCount = 0
    events.push({
      type: 'focus-complete',
      entry: {
        id: idFactory(),
        day: localDay(endedAt),
        endedAt,
        durationMs: durationMsFor('focus', session.durations),
      },
    })
  }

  const nextSession = beginPhase(session, next, now, cycleCount)
  events.push({ type: 'phase-start', phase: next })
  return { session: nextSession, remainingMs: remainingOf(nextSession, now), events }
}

/** Rehydrate a persisted session after a reload, applying any due transition. */
export function restoreUplink(session: UplinkSession, now: number, idFactory?: () => string): TickResult {
  if (!isUplinkSession(session)) {
    return { session: { ...IDLE_SESSION }, remainingMs: remainingOf(IDLE_SESSION, now), events: [] }
  }
  return tickUplink(session, now, idFactory)
}


/** Dots for the current set of focus sessions (filled, plus the in-flight one). */
export function sessionDots(session: UplinkSession): { total: number; filled: number; current: number | null } {
  const total = Math.max(1, session.durations.longEvery)
  if (session.phase === 'longBreak' && session.status !== 'idle') {
    return { total, filled: total, current: null }
  }
  const filled = Math.max(0, Math.min(total, session.cycleCount))
  const current = session.status !== 'idle' && session.phase === 'focus' && filled < total ? filled : null
  return { total, filled, current }
}

/** Lifetime completed-focus ranks. Bars fill 1–5 as the rank climbs. */
export const SIGNAL_RANKS = [
  { name: 'WEAK', bars: 1, minSessions: 1 },
  { name: 'STABLE', bars: 2, minSessions: 3 },
  { name: 'LOCKED', bars: 3, minSessions: 8 },
  { name: 'BEACON', bars: 4, minSessions: 16 },
  { name: 'GHOST', bars: 5, minSessions: 30 },
] as const

export type SignalRank = {
  name: string
  bars: number
  total: 5
  sessions: number
}

export function signalRank(completedSessions: number): SignalRank {
  const sessions = Math.max(0, Math.floor(Number.isFinite(completedSessions) ? completedSessions : 0))
  let name = 'SILENT'
  let bars = 0
  for (const rank of SIGNAL_RANKS) {
    if (sessions >= rank.minSessions) {
      name = rank.name
      bars = rank.bars
    }
  }
  return { name, bars, total: 5, sessions }
}

export const LEAVE_GRACE_MS = 10_000
/** Gaps larger than this between ticks mean JS was frozen (typical of a screen lock). */
export const LEAVE_FREEZE_GAP_MS = 3_000

export type HiddenWatch = {
  hiddenAt: number
  aliveMs: number
  lastAliveAt: number
  frozen: boolean
}

export function watchHiddenStart(now: number): HiddenWatch {
  return { hiddenAt: now, aliveMs: 0, lastAliveAt: now, frozen: false }
}

export function watchMarkFrozen(watch: HiddenWatch): HiddenWatch {
  return { ...watch, frozen: true }
}

/** Accumulate time that actually ran while hidden. A large tick gap marks a freeze and is not counted as "away". */
export function watchHiddenTick(watch: HiddenWatch, now: number, freezeGapMs = LEAVE_FREEZE_GAP_MS): HiddenWatch {
  const step = now - watch.lastAliveAt
  if (step > freezeGapMs) {
    return { ...watch, lastAliveAt: now, frozen: true }
  }
  return { ...watch, aliveMs: watch.aliveMs + Math.max(0, step), lastAliveAt: now }
}

function aliveAt(watch: HiddenWatch, now: number, freezeGapMs = LEAVE_FREEZE_GAP_MS): number {
  const step = now - watch.lastAliveAt
  if (step > freezeGapMs) return watch.aliveMs
  return watch.aliveMs + Math.max(0, step)
}

/**
 * Mid-focus leave detection. Brief switches under the grace window are fine.
 * A screen lock often freezes the page: that is not treated as leaving, even if
 * the wall clock jumped, so a locked-phone focus session can still complete.
 */
export function shouldLoseSignal(
  session: Pick<UplinkSession, 'status' | 'phase'>,
  watch: HiddenWatch | null,
  now: number,
  graceMs = LEAVE_GRACE_MS,
): boolean {
  if (!watch) return false
  if (session.status !== 'running' || session.phase !== 'focus') return false
  if (watch.frozen) return false
  return aliveAt(watch, now) >= graceMs
}

export const UPLINK_DROP_CHANCE = 0.2

export function rollUplinkDrop(rand: number = Math.random(), chance = UPLINK_DROP_CHANCE): boolean {
  if (!Number.isFinite(rand)) return false
  return rand < chance
}

export function weekdayShort(day: string): string {
  const [y, m, d] = day.split('-').map(Number)
  const dt = new Date(y!, (m ?? 1) - 1, d ?? 1)
  return ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][dt.getDay()] ?? ''
}

export function last7Days(today: string): string[] {
  return Array.from({ length: 7 }, (_, i) => shiftDay(today, i - 6))
}

export function dailyStreak(daysWithSessions: Iterable<string>, today: string): number {
  const set = daysWithSessions instanceof Set ? daysWithSessions : new Set(daysWithSessions)
  let cursor = set.has(today) ? today : shiftDay(today, -1)
  if (!set.has(cursor)) return 0
  let n = 0
  while (set.has(cursor)) {
    n += 1
    cursor = shiftDay(cursor, -1)
  }
  return n
}

export function uplinkStats(log: readonly CompletedFocus[], today: string): {
  todayCount: number
  todayMinutes: number
  totalMinutes: number
  week: DayBucket[]
  streak: number
} {
  const byDay = new Map<string, DayBucket>()
  let totalMs = 0
  for (const entry of log) {
    totalMs += entry.durationMs
    const cur = byDay.get(entry.day) ?? { day: entry.day, count: 0, minutes: 0 }
    cur.count += 1
    cur.minutes += entry.durationMs / 60_000
    byDay.set(entry.day, cur)
  }
  const todayBucket = byDay.get(today)
  return {
    todayCount: todayBucket?.count ?? 0,
    todayMinutes: Math.round(todayBucket?.minutes ?? 0),
    totalMinutes: Math.round(totalMs / 60_000),
    week: last7Days(today).map((day) => byDay.get(day) ?? { day, count: 0, minutes: 0 }),
    streak: dailyStreak(byDay.keys(), today),
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isPhase(value: unknown): value is PhaseKind {
  return value === 'focus' || value === 'break' || value === 'longBreak'
}

function isStatus(value: unknown): value is RunStatus {
  return value === 'idle' || value === 'running' || value === 'paused'
}

function isPreset(value: unknown): value is PresetId {
  return value === '15/5' || value === '25/5' || value === '50/10' || value === 'custom'
}

export function isUplinkSession(value: unknown): value is UplinkSession {
  if (!isRecord(value)) return false
  if (!isStatus(value.status) || !isPhase(value.phase)) return false
  if (typeof value.endsAt !== 'number' || !Number.isFinite(value.endsAt)) return false
  if (typeof value.remainingMs !== 'number' || !Number.isFinite(value.remainingMs)) return false
  if (typeof value.cycleCount !== 'number' || !Number.isFinite(value.cycleCount)) return false
  if (!isRecord(value.durations)) return false
  const d = value.durations
  return (
    typeof d.focusMin === 'number' &&
    typeof d.breakMin === 'number' &&
    typeof d.longBreakMin === 'number' &&
    typeof d.longEvery === 'number'
  )
}

export function isCompletedFocus(value: unknown): value is CompletedFocus {
  if (!isRecord(value)) return false
  return (
    typeof value.id === 'string' &&
    typeof value.day === 'string' &&
    typeof value.endedAt === 'number' &&
    typeof value.durationMs === 'number'
  )
}

export function isUplinkLog(value: unknown): value is CompletedFocus[] {
  return Array.isArray(value) && value.every(isCompletedFocus)
}

export function isUplinkSettings(value: unknown): value is UplinkSettings {
  if (!isRecord(value)) return false
  if (!isPreset(value.preset)) return false
  return (
    typeof value.focusMin === 'number' &&
    typeof value.breakMin === 'number' &&
    typeof value.longBreakMin === 'number' &&
    typeof value.longEvery === 'number' &&
    typeof value.humOn === 'boolean' &&
    typeof value.humVolume === 'number' &&
    typeof value.notifyOn === 'boolean'
  )
}
