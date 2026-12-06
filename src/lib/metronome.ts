/**
 * Pure metronome math: time signatures, the lookahead scheduler, and tap tempo.
 * The scheduler is driven by an audio-clock time (seconds), never by timer ticks,
 * so click spacing is exact even when the UI or the JS timer stutters.
 */

export const BPM_MIN = 30
export const BPM_MAX = 300
export const BPM_DEFAULT = 100

export function clampBpm(bpm: number): number {
  if (!Number.isFinite(bpm)) return BPM_DEFAULT
  return Math.min(BPM_MAX, Math.max(BPM_MIN, Math.round(bpm)))
}

export type SigId = '2/4' | '3/4' | '4/4' | '5/4' | '6/8' | '7/8'

/** `beats` per bar (one beat = one quarter in x/4, one eighth in x/8). `groups` marks the felt sub-accents. */
export const SIGNATURES: Record<SigId, { beats: number; groups: number[] }> = {
  '2/4': { beats: 2, groups: [1, 1] },
  '3/4': { beats: 3, groups: [1, 1, 1] },
  '4/4': { beats: 4, groups: [1, 1, 1, 1] },
  '5/4': { beats: 5, groups: [3, 2] },
  '6/8': { beats: 6, groups: [3, 3] },
  '7/8': { beats: 7, groups: [2, 2, 3] },
}

export const SIG_IDS = Object.keys(SIGNATURES) as SigId[]

export type SubId = 'none' | '8th' | 'triplet' | '16th'

export const SUBDIVISIONS: Record<SubId, { label: string; per: number }> = {
  none: { label: 'NONE', per: 1 },
  '8th': { label: '8THS', per: 2 },
  triplet: { label: 'TRIPLET', per: 3 },
  '16th': { label: '16THS', per: 4 },
}

export type ClickKind = 'accent' | 'group' | 'beat' | 'sub'

/** Which beats (0-based) start a group, e.g. 7/8 → [0, 2, 4]. */
export function groupStarts(sig: SigId): number[] {
  const out: number[] = []
  let at = 0
  for (const g of SIGNATURES[sig].groups) {
    out.push(at)
    at += g
  }
  return out
}

export type Tick = {
  /** Clock time in seconds the click should sound. */
  time: number
  /** 0-based beat in the bar. */
  beat: number
  /** 0-based subdivision within the beat. */
  sub: number
  kind: ClickKind
  index: number
}

export type SchedulerSettings = { bpm: number; sig: SigId; sub: SubId }

export type SchedulerState = {
  /** Time of the next tick to emit. */
  nextTime: number
  /** Running tick counter. */
  index: number
}

export function tickInterval(bpm: number, sub: SubId): number {
  return 60 / clampBpm(bpm) / SUBDIVISIONS[sub].per
}

export function createSchedulerState(startTime: number): SchedulerState {
  return { nextTime: startTime, index: 0 }
}

export function classify(index: number, s: Pick<SchedulerSettings, 'sig' | 'sub'>): { beat: number; sub: number; kind: ClickKind } {
  const per = SUBDIVISIONS[s.sub].per
  const beats = SIGNATURES[s.sig].beats
  const beat = Math.floor(index / per) % beats
  const sub = index % per
  let kind: ClickKind = 'sub'
  if (sub === 0) kind = beat === 0 ? 'accent' : groupStarts(s.sig).includes(beat) && SIGNATURES[s.sig].groups.some((g) => g > 1) ? 'group' : 'beat'
  return { beat, sub, kind }
}

/** If the page was throttled and we fell this far behind, resync instead of bursting clicks. */
export const MAX_LATE_SECONDS = 0.1

/**
 * Collect every tick that falls before `now + lookahead`, advancing `state`.
 * Settings are read fresh each call, so BPM / meter / subdivision changes apply
 * from the next unscheduled tick without a restart.
 */
export function scheduleAhead(state: SchedulerState, now: number, lookahead: number, settings: SchedulerSettings): Tick[] {
  const out: Tick[] = []
  if (state.nextTime < now - MAX_LATE_SECONDS) {
    // Resync on the next beat boundary so the bar position stays sensible.
    state.nextTime = now + 0.02
    const per = SUBDIVISIONS[settings.sub].per
    state.index = Math.ceil(state.index / per) * per
  }
  const horizon = now + lookahead
  while (state.nextTime < horizon) {
    out.push({ time: state.nextTime, index: state.index, ...classify(state.index, settings) })
    state.nextTime += tickInterval(settings.bpm, settings.sub)
    state.index += 1
  }
  return out
}

/* ---------- Tap tempo ---------- */

export const TAP_RESET_MS = 2000
export const TAP_WINDOW = 8

/** Add a tap (ms timestamp) to the list; returns the new list and the tempo, if there are enough taps. */
export function tapTempo(taps: number[], nowMs: number): { taps: number[]; bpm: number | null } {
  const last = taps[taps.length - 1]
  const base = last != null && nowMs - last <= TAP_RESET_MS ? taps : []
  const next = [...base, nowMs].slice(-TAP_WINDOW)
  if (next.length < 2) return { taps: next, bpm: null }
  const avg = (next[next.length - 1] - next[0]) / (next.length - 1)
  if (!(avg > 0)) return { taps: next, bpm: null }
  return { taps: next, bpm: clampBpm(60000 / avg) }
}
