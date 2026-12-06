/* Timer and streak tests for src/lib/uplink.ts. Run: npm test */
import assert from 'node:assert/strict'
import {
  abortUplink,
  dailyStreak,
  formatCountdown,
  last7Days,
  localDay,
  pauseUplink,
  restoreUplink,
  resumeUplink,
  shiftDay,
  rollUplinkDrop,
  sessionDots,
  shouldLoseSignal,
  signalRank,
  startUplink,
  tickUplink,
  uplinkStats,
  watchHiddenStart,
  watchHiddenTick,
  watchMarkFrozen,
  type UplinkDurations,
} from '../src/lib/uplink.ts'

const d: UplinkDurations = { focusMin: 25, breakMin: 5, longBreakMin: 15, longEvery: 4 }
const t0 = 1_700_000_000_000
let seq = 0
const ids = () => `id-${++seq}`

// Start: remaining is the full focus window, derived from endsAt.
{
  const s = startUplink(d, t0)
  assert.equal(s.status, 'running')
  assert.equal(s.phase, 'focus')
  assert.equal(s.endsAt, t0 + 25 * 60_000)
  const r = tickUplink(s, t0 + 1000, ids)
  assert.equal(r.session.phase, 'focus')
  assert.equal(r.remainingMs, 25 * 60_000 - 1000)
  assert.equal(r.events.length, 0)
}

// Phase transition at the exact end timestamp: FOCUS → short BREAK, one log entry.
{
  const s = startUplink(d, t0)
  const r = tickUplink(s, t0 + 25 * 60_000, ids)
  assert.equal(r.session.phase, 'break')
  assert.equal(r.session.status, 'running')
  assert.equal(r.remainingMs, 5 * 60_000)
  assert.equal(r.events[0]?.type, 'focus-complete')
  if (r.events[0]?.type === 'focus-complete') {
    assert.equal(r.events[0].entry.durationMs, 25 * 60_000)
    assert.equal(r.events[0].entry.day, localDay(t0 + 25 * 60_000))
    assert.equal(r.events[0].entry.endedAt, t0 + 25 * 60_000)
  }
  assert.deepEqual(
    r.events[1],
    { type: 'phase-start', phase: 'break' },
  )
}

// After a short break, the next phase is focus again.
{
  const afterFocus = tickUplink(startUplink(d, t0), t0 + 25 * 60_000, ids)
  const afterBreak = tickUplink(afterFocus.session, afterFocus.session.endsAt, ids)
  assert.equal(afterBreak.session.phase, 'focus')
  assert.equal(afterBreak.events.some((e) => e.type === 'focus-complete'), false)
  assert.equal(afterBreak.remainingMs, 25 * 60_000)
}

// Long break after every 4 completed focus sessions; cycle then resets.
{
  let session = startUplink(d, t0)
  let now = t0
  for (let i = 0; i < 4; i += 1) {
    const endFocus = tickUplink(session, session.endsAt, ids)
    session = endFocus.session
    if (i < 3) {
      assert.equal(session.phase, 'break', `focus ${i + 1} should be followed by a short break`)
      now = session.endsAt
      session = tickUplink(session, now, ids).session
      assert.equal(session.phase, 'focus')
    } else {
      assert.equal(session.phase, 'longBreak', 'fourth focus should open a long break')
      assert.equal(session.cycleCount, 0)
      assert.equal(session.remainingMs, 15 * 60_000)
    }
  }
  const afterLong = tickUplink(session, session.endsAt, ids)
  assert.equal(afterLong.session.phase, 'focus')
  assert.equal(afterLong.session.cycleCount, 0)
}

// Pause freezes remaining time; wall-clock while paused does not count.
{
  const s = pauseUplink(startUplink(d, t0), t0 + 10_000)
  assert.equal(s.status, 'paused')
  assert.equal(s.remainingMs, 25 * 60_000 - 10_000)
  const held = tickUplink(s, t0 + 60_000, ids)
  assert.equal(held.session.status, 'paused')
  assert.equal(held.remainingMs, 25 * 60_000 - 10_000)
  assert.equal(held.events.length, 0)
  const resumed = resumeUplink(held.session, t0 + 60_000)
  assert.equal(resumed.status, 'running')
  assert.equal(resumed.endsAt, t0 + 60_000 + (25 * 60_000 - 10_000))
  const later = tickUplink(resumed, t0 + 60_000 + 2000, ids)
  assert.equal(later.remainingMs, 25 * 60_000 - 12_000)
}

// Abort drops the in-flight window without completing it, and keeps the cycle.
{
  let session = startUplink(d, t0)
  session = tickUplink(session, session.endsAt, ids).session // 1 focus done, on break
  assert.equal(session.cycleCount, 1)
  const aborted = abortUplink(session)
  assert.equal(aborted.status, 'idle')
  assert.equal(aborted.phase, 'focus')
  assert.equal(aborted.cycleCount, 1)
}

// Restore mid-focus after a simulated reload (JSON round-trip).
{
  const saved = JSON.parse(JSON.stringify(startUplink(d, t0)))
  const mid = restoreUplink(saved, t0 + 3 * 60_000, ids)
  assert.equal(mid.session.phase, 'focus')
  assert.equal(mid.session.status, 'running')
  assert.equal(mid.remainingMs, 22 * 60_000)
  assert.equal(mid.events.length, 0)
}

// Restore after the phase should have ended: one completion, next phase starts at now.
{
  const saved = JSON.parse(JSON.stringify(startUplink(d, t0)))
  const late = restoreUplink(saved, t0 + 26 * 60_000, ids)
  assert.equal(late.session.phase, 'break')
  assert.equal(late.remainingMs, 5 * 60_000)
  assert.equal(late.events.filter((e) => e.type === 'focus-complete').length, 1)
}

// Hours away still only complete the in-flight focus, not a stack of sessions.
{
  const saved = JSON.parse(JSON.stringify(startUplink(d, t0)))
  const late = restoreUplink(saved, t0 + 3 * 60 * 60_000, ids)
  assert.equal(late.events.filter((e) => e.type === 'focus-complete').length, 1)
  assert.equal(late.session.phase, 'break')
  assert.equal(late.remainingMs, 5 * 60_000)
}

// Restore a paused session leaves it paused with the stored remainder.
{
  const paused = pauseUplink(startUplink(d, t0), t0 + 90_000)
  const saved = JSON.parse(JSON.stringify(paused))
  const mid = restoreUplink(saved, t0 + 40 * 60_000, ids)
  assert.equal(mid.session.status, 'paused')
  assert.equal(mid.remainingMs, 25 * 60_000 - 90_000)
  assert.equal(mid.events.length, 0)
}

// Countdown formatting.
assert.equal(formatCountdown(0), '00:00')
assert.equal(formatCountdown(1000), '00:01')
assert.equal(formatCountdown(25 * 60_000), '25:00')
assert.equal(formatCountdown(61 * 60_000), '1:01:00')

// Streak: consecutive days ending today, or yesterday if today is still empty.
assert.equal(dailyStreak([], '2026-12-05'), 0)
assert.equal(dailyStreak(['2026-12-05'], '2026-12-05'), 1)
assert.equal(dailyStreak(['2026-12-03', '2026-12-04', '2026-12-05'], '2026-12-05'), 3)
assert.equal(dailyStreak(['2026-12-03', '2026-12-04'], '2026-12-05'), 2)
assert.equal(dailyStreak(['2026-12-03'], '2026-12-05'), 0)
assert.equal(dailyStreak(['2026-12-01', '2026-12-03', '2026-12-04', '2026-12-05'], '2026-12-05'), 3)
assert.equal(dailyStreak(['2026-12-04'], '2026-12-05'), 1)

// last7Days is today and the six days before, in order.
assert.deepEqual(last7Days('2026-12-05'), [
  '2026-11-29',
  '2026-11-30',
  '2026-12-01',
  '2026-12-02',
  '2026-12-03',
  '2026-12-04',
  '2026-12-05',
])
assert.equal(shiftDay('2026-01-01', -1), '2025-12-31')

// Stats roll up today, all-time minutes, the week, and the streak.
{
  const today = '2026-12-05'
  const log = [
    { id: 'a', day: '2026-12-03', endedAt: 1, durationMs: 25 * 60_000 },
    { id: 'b', day: '2026-12-04', endedAt: 2, durationMs: 25 * 60_000 },
    { id: 'c', day: '2026-12-05', endedAt: 3, durationMs: 25 * 60_000 },
    { id: 'd', day: '2026-12-05', endedAt: 4, durationMs: 25 * 60_000 },
  ]
  const stats = uplinkStats(log, today)
  assert.equal(stats.todayCount, 2)
  assert.equal(stats.todayMinutes, 50)
  assert.equal(stats.totalMinutes, 100)
  assert.equal(stats.streak, 3)
  assert.equal(stats.week.length, 7)
  assert.equal(stats.week[6]?.count, 2)
  assert.equal(stats.week[0]?.count, 0)
}

console.log('✓ phase transitions, long break, pause/resume, abort')
console.log('✓ restore from timestamps after a simulated reload')
console.log('✓ streak and 7-day stats')
console.log('uplink tests passed')

// Session dots: filled completions, current in-flight focus, all four on a long break.
{
  const idle = startUplink(d, t0)
  const started = idle
  const dots0 = sessionDots(started)
  assert.equal(dots0.total, 4)
  assert.equal(dots0.filled, 0)
  assert.equal(dots0.current, 0)
  const after1 = tickUplink(started, started.endsAt, ids).session
  assert.equal(after1.phase, 'break')
  assert.equal(sessionDots(after1).filled, 1)
  assert.equal(sessionDots(after1).current, null)
  // Fourth focus → long break fills every dot, then resets the cycle.
  let session = started
  for (let i = 0; i < 4; i += 1) {
    session = tickUplink(session, session.endsAt, ids).session
    if (i < 3) session = tickUplink(session, session.endsAt, ids).session
  }
  assert.equal(session.phase, 'longBreak')
  assert.deepEqual(sessionDots(session), { total: 4, filled: 4, current: null })
}

// Signal strength ranks climb with completed sessions, not minutes.
{
  const cases: [number, string, number][] = [
    [0, 'SILENT', 0],
    [1, 'WEAK', 1],
    [2, 'WEAK', 1],
    [3, 'STABLE', 2],
    [7, 'STABLE', 2],
    [8, 'LOCKED', 3],
    [15, 'LOCKED', 3],
    [16, 'BEACON', 4],
    [29, 'BEACON', 4],
    [30, 'GHOST', 5],
    [100, 'GHOST', 5],
  ]
  for (const [n, name, bars] of cases) {
    const rank = signalRank(n)
    assert.equal(rank.name, name, `rank name at ${n}`)
    assert.equal(rank.bars, bars, `rank bars at ${n}`)
    assert.equal(rank.total, 5)
    assert.equal(rank.sessions, n)
  }
  assert.equal(signalRank(-3).name, 'SILENT')
}

// Leave detection: brief switches are fine; ~10s with JS still running loses the signal.
{
  const running = startUplink(d, t0)
  const tHid = t0 + 1_000
  let watch = watchHiddenStart(tHid)
  // 5s of live 1s ticks while hidden — still inside the grace window.
  for (let i = 1; i <= 5; i += 1) watch = watchHiddenTick(watch, tHid + i * 1_000)
  assert.equal(shouldLoseSignal(running, watch, tHid + 5_000), false)
  // Continue ticking to the 10s mark — gone too long.
  for (let i = 6; i <= 10; i += 1) watch = watchHiddenTick(watch, tHid + i * 1_000)
  assert.equal(shouldLoseSignal(running, watch, tHid + 10_000), true)
  assert.equal(watch.frozen, false)
  // Paused, idle, or a break does not degrade.
  assert.equal(shouldLoseSignal({ status: 'paused', phase: 'focus' }, watch, tHid + 10_000), false)
  assert.equal(shouldLoseSignal({ status: 'idle', phase: 'focus' }, watch, tHid + 10_000), false)
  assert.equal(shouldLoseSignal({ status: 'running', phase: 'break' }, watch, tHid + 10_000), false)
  assert.equal(shouldLoseSignal(running, null, tHid + 10_000), false)
}

// A frozen page (typical of a phone screen lock) is not treated as leaving, even after a long wall-clock gap.
{
  const running = startUplink(d, t0)
  let watch = watchHiddenStart(t0)
  watch = watchHiddenTick(watch, t0 + 200) // a couple of live ms, then the OS freezes
  watch = watchHiddenTick(watch, t0 + 20 * 60_000) // 20 minutes later, one huge gap
  assert.equal(watch.frozen, true)
  assert.ok(watch.aliveMs < 1_000)
  assert.equal(shouldLoseSignal(running, watch, t0 + 20 * 60_000), false)
  // An explicit freeze event also forgives, even if alive time later looks long.
  watch = watchMarkFrozen(watchHiddenStart(t0))
  assert.equal(shouldLoseSignal(running, watch, t0 + 30_000), false)
}

// Rare-drop roll: 20% chance, exclusive of the threshold.
assert.equal(rollUplinkDrop(0), true)
assert.equal(rollUplinkDrop(0.19), true)
assert.equal(rollUplinkDrop(0.2), false)
assert.equal(rollUplinkDrop(0.99), false)

console.log('✓ session dots, signal ranks, leave detection, drop chance')
