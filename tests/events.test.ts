/* LOGS activity-feed tests. Run: npm test */
process.env.TZ = 'America/Los_Angeles'
import assert from 'node:assert/strict'
import { emptyProgress } from '../src/lib/progress.ts'
import {
  appendEvents, backfillEvents, dayLabel, diffProgress, groupOf, parseStamp, sanitizeEvents, sortFeed, timeLabel,
  type DeckEvent, type DiffHelpers,
} from '../src/lib/events.ts'

const at = (s: string) => new Date(s).getTime()
const helpers: DiffHelpers = {
  unlockTitle: (id) => `TITLE ${id}`,
  codeItem: (h) => (h === 'abcdef0123456789' ? 'track-03' : undefined),
  silent: (id) => id === 'track-01',
}

// --- diff: solving a signal that also unlocks something, on a new day ---
{
  const prev = emptyProgress()
  const next = { ...prev, solved: ['2026-12-05'], unlocked: ['track-02'], pulls: 1, streak: { current: 1, best: 1, lastDay: '2026-12-05', passDay: null } }
  const ev = diffProgress(prev, next, at('2026-12-05T20:00:00'), helpers)
  assert.deepEqual(ev.map((e) => e.k), ['signal', 'unlock', 'streak'])
  assert.equal(ev[1]!.m, 'UNLOCKED · TITLE track-02')
  assert.ok(ev.every((e) => e.t === at('2026-12-05T20:00:00')))
  // no change, no events
  assert.deepEqual(diffProgress(next, next, 1, helpers), [])
}
// --- diff: code redeemed, streak continues, best flag, skin ---
{
  const prev = { ...emptyProgress(), streak: { current: 2, best: 2, lastDay: '2026-12-04', passDay: null } }
  const next = { ...prev, codes: ['abcdef0123456789'], unlocked: ['track-03'], skin: 'amber' as const, streak: { current: 3, best: 3, lastDay: '2026-12-05', passDay: null } }
  const ev = diffProgress(prev, next, 5, helpers)
  assert.deepEqual(ev.map((e) => e.k), ['code', 'unlock', 'streak', 'skin'])
  assert.equal(ev[0]!.m, 'CODE REDEEMED · TITLE track-03')
  assert.equal(ev[2]!.m, 'DAY COMPLETE · STREAK 03 · BEST')
}
// --- the free first track unlocking at boot is silent ---
{
  const prev = emptyProgress()
  const next = { ...prev, unlocked: ['track-01'] }
  assert.deepEqual(diffProgress(prev, next, 1, helpers), [])
}
// --- free pass shows up in the feed ---
{
  const prev = { ...emptyProgress(), streak: { current: 3, best: 3, lastDay: '2026-12-03', passDay: null } }
  const next = { ...prev, streak: { current: 4, best: 4, lastDay: '2026-12-05', passDay: '2026-12-04' } }
  const ev = diffProgress(prev, next, 1, helpers)
  assert.deepEqual(ev.map((e) => e.m), ['DAY COMPLETE · STREAK 04 · BEST', 'FREE PASS USED · STREAK SAVED'])
  assert.deepEqual(ev.map((e) => e.k), ['streak', 'streak'])
}

// --- same-day second consult does not log another streak line ---
{
  const prev = { ...emptyProgress(), pulls: 1, streak: { current: 1, best: 1, lastDay: '2026-12-05', passDay: null } }
  const next = { ...prev, pulls: 2 }
  assert.deepEqual(diffProgress(prev, next, 5, helpers), [])
}

// --- append: idempotent by id, capped to the newest ---
{
  const a: DeckEvent = { id: 'pulse:1', t: 1, k: 'pulse', m: 'x' }
  const b: DeckEvent = { id: 'pulse:2', t: 2, k: 'pulse', m: 'y' }
  const l1 = appendEvents([], [a, a, b])
  assert.equal(l1.length, 2)
  assert.equal(appendEvents(l1, [a]), l1)
  const capped = appendEvents(l1, [{ id: 'oracle:3', t: 3, k: 'oracle', m: 'z' }], 2)
  assert.deepEqual(capped.map((e) => e.id), ['pulse:2', 'oracle:3'])
}

// --- sanitize drops junk and duplicates ---
{
  const raw = [{ id: 'a', t: 1, k: 'pulse', m: 'ok' }, { id: 'a', t: 2, k: 'pulse', m: 'dup' }, { id: 'b', t: -1, k: 'pulse', m: 'bad t' }, { id: 'c', t: 1, k: 'nope', m: 'bad k' }, 7, null]
  assert.deepEqual(sanitizeEvents(raw).map((e) => e.id), ['a'])
  assert.deepEqual(sanitizeEvents('nope'), [])
}

// --- sort: newest first, unknown times last, ties favour the later entry ---
{
  const list: DeckEvent[] = [
    { id: '1', t: 0, k: 'unlock', m: 'earlier' },
    { id: '2', t: 100, k: 'oracle', m: 'old' },
    { id: '3', t: 300, k: 'oracle', m: 'new' },
    { id: '4', t: 300, k: 'streak', m: 'new, appended later' },
  ]
  assert.deepEqual(sortFeed(list).map((e) => e.id), ['4', '3', '2', '1'])
}

// --- backfill from existing data ---
{
  const p = {
    ...emptyProgress(),
    solved: ['2026-12-03', '2026-12-04'],
    unlocked: ['track-01', 'track-02', 'track-03'],
    codes: ['abcdef0123456789'],
    streak: { current: 2, best: 2, lastDay: '2026-12-04', passDay: null },
  }
  const ev = backfillEvents({
    progress: p,
    pulse: [{ id: 'p1', at: '2026-12-04 09:30:00', bpm: 71.4, q: 80 }],
    residue: [{ id: 'r1', at: 'garbage' }],
    uplink: [{ id: 'u1', endedAt: at('2026-12-04T10:00:00'), durationMs: 25 * 60_000 }],
    helpers,
  })
  const ids = ev.map((e) => e.id)
  assert.ok(ids.includes('code:abcdef012345'))
  assert.ok(!ids.includes('unlock:track-03'), 'a code-backed unlock is reported once, as the code')
  assert.ok(!ids.includes('unlock:track-01'), 'the free first track is not an achievement')
  assert.ok(ids.includes('unlock:track-02'))
  assert.ok(!ids.some((i) => i.startsWith('residue:')), 'unparseable stamps are skipped')
  assert.equal(ev.find((e) => e.k === 'pulse')!.m, 'VITALS · 71 BPM · Q 80%')
  assert.equal(ev.find((e) => e.k === 'uplink')!.m, 'FOCUS COMPLETE · 25 MIN')
  assert.ok(ev.filter((e) => e.t === 0).every((e) => e.k === 'unlock' || e.k === 'code'))
  assert.ok(ev.every((e, i) => i === 0 || e.t >= ev[i - 1]!.t), 'oldest first')
  assert.deepEqual(backfillEvents({ progress: emptyProgress(), pulse: [], residue: [], uplink: [], helpers }), [])
}

// --- display helpers ---
{
  assert.equal(parseStamp('2026-12-05 19:41:07'), at('2026-12-05T19:41:07'))
  assert.equal(parseStamp('nope'), null)
  const now = at('2026-12-05T20:00:00')
  assert.equal(dayLabel(at('2026-12-05T01:00:00'), now), 'TODAY')
  assert.equal(dayLabel(at('2026-12-04T23:00:00'), now), 'YESTERDAY')
  assert.equal(dayLabel(at('2026-11-30T12:00:00'), now), 'NOV 30')
  assert.equal(dayLabel(0, now), 'EARLIER')
  assert.equal(timeLabel({ id: 'x', t: at('2026-12-05T19:41:00'), k: 'oracle', m: '' }), '19:41')
  assert.equal(timeLabel({ id: 'x', t: at('2026-12-05T12:00:00'), day: true, k: 'signal', m: '' }), '--:--')
  assert.equal(timeLabel({ id: 'x', t: 0, k: 'unlock', m: '' }), '--:--')
  assert.equal(groupOf('track'), 'ALBUM')
  assert.equal(groupOf('streak'), 'DAILY')
  assert.equal(groupOf('uplink'), 'TOOLS')
  assert.equal(groupOf('drop'), 'ALBUM')
}

console.log('events: ok')
