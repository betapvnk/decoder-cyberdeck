/** Pure playlist rules for TRANSMISSIONS: unlock gating, skipping locked tracks, lyric timing. */

export type RepeatMode = 'all' | 'one' | 'off'
export const REPEAT_MODES: readonly RepeatMode[] = ['all', 'one', 'off']

type Item = { id: string }

export function isUnlocked(track: Item, unlocked: readonly string[]): boolean {
  return unlocked.includes(track.id)
}

/** Indexes of tracks the player may play, in playlist order. */
export function unlockedIndexes(tracks: readonly Item[], unlocked: readonly string[]): number[] {
  const out: number[] = []
  tracks.forEach((t, i) => {
    if (isUnlocked(t, unlocked)) out.push(i)
  })
  return out
}

/**
 * Where to go from `current`. Locked tracks are always skipped.
 * - `ended`: REPEAT ONE replays the track, ALL wraps around, OFF stops after the last unlocked track.
 * - manual next/prev: wraps in ALL and ONE, and stays put (null) at the ends in OFF.
 * Returns null when there is nowhere to go.
 */
export function nextIndex(
  tracks: readonly Item[],
  unlocked: readonly string[],
  current: number,
  dir: 1 | -1,
  repeat: RepeatMode,
  ended = false,
): number | null {
  const open = unlockedIndexes(tracks, unlocked)
  if (open.length === 0) return null
  if (ended && repeat === 'one' && open.includes(current)) return current
  const candidates = dir === 1 ? open.filter((i) => i > current) : open.filter((i) => i < current).reverse()
  if (candidates.length > 0) return candidates[0]!
  if (repeat === 'off') return null
  return dir === 1 ? open[0]! : open[open.length - 1]!
}

/** A saved track id is only restored if it is still unlocked; otherwise the first unlocked track. */
export function restoreIndex(tracks: readonly Item[], unlocked: readonly string[], savedId: string | null): number | null {
  const open = unlockedIndexes(tracks, unlocked)
  if (open.length === 0) return null
  const at = tracks.findIndex((t) => t.id === savedId)
  return at >= 0 && open.includes(at) ? at : open[0]!
}

/** Index of the lyric line being sung at `time` (last line with t <= time), or -1 before the first. */
export function activeLine(lines: readonly { t: number }[], time: number): number {
  let lo = 0
  let hi = lines.length - 1
  let ans = -1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (lines[mid]!.t <= time) {
      ans = mid
      lo = mid + 1
    } else hi = mid - 1
  }
  return ans
}

export function formatClock(sec: number, empty = '0:00'): string {
  if (!Number.isFinite(sec)) return empty
  const s = Math.max(0, Math.floor(sec))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Map a pointer's clientX to a time in [0, duration] along a horizontal bar. */
export function timeAtClientX(clientX: number, left: number, width: number, duration: number): number {
  if (!Number.isFinite(duration) || duration <= 0 || !Number.isFinite(width) || width <= 0) return 0
  const ratio = Math.min(1, Math.max(0, (clientX - left) / width))
  return ratio * duration
}

/** Procedural visualizer bars (0–1). Not audio analysis, so it never touches the output path. */
export function vizBars(count: number, timeSec: number, pulse: number, energy: number): number[] {
  const out: number[] = []
  for (let i = 0; i < count; i += 1) {
    const x = i / Math.max(1, count - 1)
    const tilt = 1 - 0.55 * x
    const a = Math.sin(timeSec * (1.7 + i * 0.37) + i * 1.3)
    const b = Math.sin(timeSec * (3.1 + i * 0.21) + i * 0.7)
    const wobble = 0.5 + 0.5 * (0.6 * a + 0.4 * b)
    const v = (0.12 + 0.62 * wobble * tilt) * energy + 0.35 * pulse * tilt * (0.6 + 0.4 * b)
    out.push(Math.min(1, Math.max(0, v)))
  }
  return out
}

/**
 * TRANSMISSIONS rows number only the official album transmissions. An app-exclusive track earned
 * in the UNDERGRID (the SUBLEVEL 8 boss song) is listed after them and labelled SIGNAL.
 */
export function trackLabel(tracks: readonly { id: string }[], index: number): string {
  if (tracks[index]?.id === 'track-sl8') return 'SIGNAL'
  let n = 0
  for (let i = 0; i <= index && i < tracks.length; i++) if (tracks[i]!.id !== 'track-sl8') n++
  return String(n).padStart(2, '0')
}

/** sessionStorage key: an ARCHIVE item id to scroll to and highlight on the next ARCHIVE open. */
export const ARCHIVE_FOCUS_KEY = 'decoder:v1:archive-focus'

/** "TRANSMISSION 02", or "SIGNAL" for the app-exclusive UNDERGRID track. */
export function transmissionName(tracks: readonly { id: string }[], index: number): string {
  const label = trackLabel(tracks, index)
  return label === 'SIGNAL' ? 'SIGNAL' : `TRANSMISSION ${label}`
}
