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
  startUplink,
  tickUplink,
  uplinkStats,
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
