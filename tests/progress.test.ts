/* Album-layer progress tests. Run: npm test */
process.env.TZ = 'America/Los_Angeles'
import assert from 'node:assert/strict'
import { CODE_UNLOCKS, ROAD, SIGNALS, SIGNALS_PLACEHOLDER_COUNT, SIGNAL_KEYS, UNLOCKS, TRACKS } from '../src/data/album.ts'
import {
  answerMatches, applyUnlocks, countdown, dailySignal, dayKey, emptyProgress, formatBannerClock, formatCountdown, hashCode,
  nextStreakMilestone, dayFromNumber, dayNumber, passBackIn, PLAY_TASK_SEC, recordListen, recordTask, listenDelta, roadStatus, tasksCount, tasksDone,
  normalizeAnswer, parseUnlockPayload, redeemCode, sanitizeProgress, solveSignal, streakStatus, formatStreak,
  type Progress, type TaskId,
} from '../src/lib/progress.ts'
import { applyCipher } from '../src/lib/textCodec.ts'

const out: string[] = []
const at = (s: string) => new Date(s).getTime() // local wall-clock (TZ above)

/** Do all three daily tasks on a day (local noon-ish) and return the final result. */
function finishDay(p: Progress, day: string) {
  let r = { progress: p, checked: false, completed: false, passUsed: false }
  for (const [i, task] of (['oracle', 'play', 'signal'] as TaskId[]).entries()) {
    r = recordTask(r.progress, task, at(`${day}T${String(9 + i).padStart(2, '0')}:00:00`))
  }
  return r
}

// --- local-day rollover ---
assert.equal(dayKey(at('2026-12-05T23:59:59')), '2026-12-05')
assert.equal(dayKey(at('2026-12-06T00:00:01')), '2026-12-06')
// 07:30 UTC on Dec 6 is still Dec 5 in Los Angeles
assert.equal(dayKey(Date.parse('2026-12-06T07:30:00Z')), '2026-12-05')
// DST boundary (Mar 8 2026 has 23 hours) still counts as consecutive
{
  let p = emptyProgress()
  p = finishDay(p, '2026-03-07').progress
  p = finishDay(p, '2026-03-08').progress
  assert.equal(p.streak.current, 2)
}
out.push('local-day rollover at midnight (America/Los_Angeles), UTC-vs-local, DST')

// --- TODAY checklist: a day only counts when all three tasks are done ---
{
  let p = emptyProgress()
  const noon = at('2026-12-01T12:00:00')
  let r = recordTask(p, 'oracle', noon)
  assert.ok(r.checked && !r.completed); p = r.progress
  assert.deepEqual(tasksDone(p, noon), { signal: false, oracle: true, play: false })
  assert.equal(p.streak.current, 0, 'one task is not a day')
  r = recordTask(p, 'oracle', noon + 1000)
  assert.ok(!r.checked, 'same task twice is a no-op'); p = r.progress
  r = recordTask(p, 'play', noon + 2000)
  assert.ok(!r.completed); p = r.progress
  assert.equal(tasksCount(tasksDone(p, noon)), 2)
  // the signal counts straight from `solved` (Terminal `solve` writes only that)
  const solvedOnly = { ...p, solved: ['2026-12-01'] }
  assert.equal(tasksDone(solvedOnly, noon).signal, true)
  r = recordTask(solvedOnly, 'signal', noon + 3000)
  assert.ok(r.completed && !r.passUsed); p = r.progress
  assert.equal(p.streak.current, 1)
  assert.equal(p.streak.lastDay, '2026-12-01')
  // a 4th event the same day never double counts
  r = recordTask(p, 'oracle', noon + 4000)
  assert.ok(!r.completed); assert.equal(r.progress.streak.current, 1)
  // tasks reset on a new local day
  const next = at('2026-12-02T00:05:00')
  assert.deepEqual(tasksDone(p, next), { signal: false, oracle: false, play: false })
  // midnight boundary: 23:59 and 00:01 are different days
  const late = recordTask(emptyProgress(), 'oracle', at('2026-12-01T23:59:00')).progress
  assert.equal(tasksDone(late, at('2026-12-02T00:01:00')).oracle, false)
  out.push('TODAY: 3 tasks, only a full set completes the day, idempotent, resets at local midnight, signal read from solved')
}

// --- streak: +1 per complete day, one free pass per 7 days ---
{
  let p = emptyProgress()
  p = finishDay(p, '2026-12-01').progress
  p = finishDay(p, '2026-12-02').progress
  p = finishDay(p, '2026-12-03').progress
  assert.equal(p.streak.current, 3)
  assert.equal(streakStatus(p, at('2026-12-03T22:00:00')).doneToday, true)
  assert.equal(streakStatus(p, at('2026-12-04T08:00:00')).atRisk, true)
  assert.equal(formatStreak(3), '▲ 3 DAY STREAK')
  // miss Dec 4 → Dec 5 completes: free pass covers it, streak still grows
  assert.equal(streakStatus(p, at('2026-12-05T08:00:00')).passWillCover, true)
  assert.equal(streakStatus(p, at('2026-12-05T08:00:00')).current, 3, 'still alive with a pass ready')
  let r = finishDay(p, '2026-12-05')
  assert.ok(r.completed && r.passUsed); p = r.progress
  assert.equal(p.streak.current, 4)
  assert.equal(p.streak.passDay, '2026-12-04', 'pass covers the missed day')
  assert.equal(streakStatus(p, at('2026-12-05T22:00:00')).passUsedRecently, true)
  assert.equal(streakStatus(p, at('2026-12-05T22:00:00')).passBackIn, 6)
  // another single miss within 7 days: no pass → reset to 1
  r = finishDay(p, '2026-12-07')
  assert.ok(!r.passUsed); p = r.progress
  assert.equal(p.streak.current, 1)
  assert.equal(p.streak.best, 4)
  // pass is back exactly 7 days after the covered day (Dec 4 → Dec 11)
  assert.equal(passBackIn('2026-12-04', '2026-12-10'), 1)
  assert.equal(passBackIn('2026-12-04', '2026-12-11'), 0)
  assert.equal(passBackIn(null, '2026-12-11'), 0)
  p = finishDay(p, '2026-12-08').progress
  p = finishDay(p, '2026-12-09').progress
  p = finishDay(p, '2026-12-10').progress
  assert.equal(p.streak.current, 4)
  r = finishDay(p, '2026-12-12') // missed Dec 11, pass back since Dec 11 → covers
  assert.ok(r.passUsed); p = r.progress
  assert.equal(p.streak.current, 5)
  // two missed days in a row never use the pass
  p = finishDay(emptyProgress(), '2026-12-01').progress
  r = finishDay(p, '2026-12-04')
  assert.ok(!r.passUsed); assert.equal(r.progress.streak.current, 1)
  assert.equal(streakStatus(r.progress, at('2026-12-20T10:00:00')).current, 0, 'broken streak reads 0')
  assert.equal(streakStatus(p, at('2026-12-04T10:00:00')).current, 0, 'two missed days read 0 right away')
  assert.equal(dayFromNumber(dayNumber('2026-03-08') + 1), '2026-03-09')
  out.push('streak: +1 per complete day, 1 free pass per 7 days covers one missed day, 2 missed days reset, pass returns after 7 days')
}

// --- migration: existing users keep their streak ---
{
  const old = { v: 1, streak: { current: 12, best: 20, lastDay: '2026-12-05', graceWeek: '2026-W49' }, pulls: 40, solved: ['2026-12-05'], unlocked: ['track-01', 'skin-amber'], codes: [], skin: 'amber' }
  const m = sanitizeProgress(old)
  assert.equal(m.streak.current, 12); assert.equal(m.streak.best, 20); assert.equal(m.streak.lastDay, '2026-12-05')
  assert.equal(m.streak.passDay, null, 'old ISO-week grace becomes a fresh free pass')
  assert.deepEqual(m.daily, { day: null, done: [], listenSec: 0 })
  assert.deepEqual(m.unlocked, ['track-01', 'skin-amber']); assert.equal(m.skin, 'amber'); assert.equal(m.pulls, 40)
  // the day the old rule already counted is never counted twice
  const today = at('2026-12-05T20:00:00')
  assert.equal(streakStatus(m, today).doneToday, true)
  let r = recordTask(m, 'oracle', today)
  r = recordTask(r.progress, 'play', today)
  r = recordTask(r.progress, 'signal', today)
  assert.equal(r.progress.streak.current, 12, 'no double count for a day the old rule already credited')
  // old streak alive since yesterday: finishing today continues it
  const y = { ...old, streak: { ...old.streak, lastDay: '2026-12-04' } }
  const r2 = finishDay(sanitizeProgress(y), '2026-12-05')
  assert.equal(r2.progress.streak.current, 13)
  // old best stays, junk daily/pass is coerced
  const j = sanitizeProgress({ streak: { current: 2, passDay: 'nope' }, daily: { day: 5, done: ['oracle', 'bogus', 'oracle'] } })
  assert.equal(j.streak.passDay, null); assert.deepEqual(j.daily.done, ['oracle']); assert.equal(j.daily.day, null); assert.equal(j.daily.listenSec, 0)
  const aliased = sanitizeProgress({ daily: { day: '2026-12-05', done: ['signal', 'uplink', 'oracle', 'uplink'] } })
  assert.deepEqual(aliased.daily.done, ['signal', 'play', 'oracle'], 'old uplink task becomes play, no dups')
  out.push('migration: old streak/best/lastDay/unlocks kept, graceWeek → fresh pass, no double count, junk coerced, uplink task aliases to play')
}

// --- unlock road ---
{
  assert.deepEqual(ROAD.map((r) => r.days), [1, 2, 3, 5, 7, 10, 14, 21, 30])
  for (const stop of ROAD) {
    const item = UNLOCKS.find((u) => u.id === stop.id)
    assert.ok(item && item.requirement.type === 'streak' && item.requirement.days === stop.days, `${stop.id} is a ${stop.days}-day streak unlock`)
  }
  let p = emptyProgress()
  let road = roadStatus(p, ROAD, at('2026-12-01T12:00:00'))
  assert.equal(road.next?.stop.days, 1); assert.equal(road.next?.inDays, 1)
  assert.ok(road.stops.every((s) => !s.reached))
  p = finishDay(p, '2026-12-01').progress
  p = applyUnlocks(p, UNLOCKS, at('2026-12-01T12:00:00'), at('2027-01-22T00:00:00')).progress
  assert.ok(p.unlocked.includes('track-02'), 'day 1 opens the second demo')
  road = roadStatus(p, ROAD, at('2026-12-01T12:00:00'))
  assert.equal(road.stops[0]!.reached, true); assert.equal(road.next?.stop.days, 2); assert.equal(road.next?.inDays, 1)
  const all = roadStatus({ ...p, streak: { ...p.streak, best: 30, current: 30 } }, ROAD)
  assert.equal(all.next, null)
  out.push('road: 1/2/3/5/7/10/14/21/30 map to real streak unlocks, NEXT line counts days, day 1 opens the 2nd demo')
}

// --- deterministic daily signal ---
{
  const a = dailySignal('2026-12-05', SIGNALS, SIGNAL_KEYS)
  const b = dailySignal('2026-12-05', SIGNALS, SIGNAL_KEYS)
  assert.deepEqual(a, b)
  const seen = new Set<number>()
  const ciphers = new Set<string>()
  for (let i = 0; i < SIGNALS.length; i += 1) {
    const day = dayKey(at('2026-12-05T12:00:00') + i * 86_400_000)
    const s = dailySignal(day, SIGNALS, SIGNAL_KEYS)
    seen.add(s.index)
    ciphers.add(s.cipher)
    // round-trips through Cipher's decoder
    const decoded = applyCipher(s.cipher, s.encoded, 'decode', { shift: s.shift, key: s.key })
    assert.equal(decoded, s.plain, `${day} ${s.cipher}`)
  }
  assert.equal(seen.size, SIGNALS.length, 'no repeats within one full cycle')
  assert.equal(ciphers.size, 6, 'all six ciphers rotate')
  out.push(`daily signal: deterministic, ${SIGNALS.length} unique days per cycle, 6 ciphers, all decode in CIPHER (today: ${a.hint} → "${a.plain}")`)

  assert.equal(SIGNALS.length, 30)
  assert.ok(SIGNALS.every((line) => line.length <= 30), 'signals stay ≤ 30 chars')
  const linesOf = (slug: string) => new Set(TRACKS.find((t) => t.slug === slug)!.lyrics.map((l) => l.text))
  const ags = linesOf('a-greater-simulation')
  const bolt = linesOf('bolt-in-the-dark')
  const ghost = linesOf('ghost-meets-machine')
  const fromSong = SIGNALS.filter((line) => ags.has(line) || bolt.has(line) || ghost.has(line))
  assert.equal(fromSong.length, SIGNALS.length)
  assert.equal(SIGNALS_PLACEHOLDER_COUNT, 0)
  assert.equal(SIGNALS.filter((line) => ags.has(line)).length, 18)
  assert.equal(SIGNALS.filter((line) => bolt.has(line)).length, 6)
  assert.equal(SIGNALS.filter((line) => ghost.has(line)).length, 6)
  assert.equal(new Set(SIGNALS).size, SIGNALS.length, 'no duplicate signals')
  assert.ok(fromSong.includes('Hollow be thy name'))
  assert.ok(SIGNALS.includes("I'm stuck inside this machine"))
  assert.ok(SIGNALS.includes('As ghosts in the machine'))

  // --- solve matching ---
  assert.equal(normalizeAnswer('the gate, is OPEN!'), 'THEGATEISOPEN')
  assert.ok(answerMatches(a.plain.toLowerCase().replace(/ /g, '  ') + '!!', a.plain))
  assert.ok(!answerMatches('', a.plain))
  assert.ok(!answerMatches('nope', a.plain))
  let p = emptyProgress()
  let r = solveSignal(p, a, 'wrong')
  assert.ok(!r.correct)
  r = solveSignal(p, a, ` ${a.plain.toLowerCase()}. `)
  assert.ok(r.correct && !r.already); p = r.progress
  assert.deepEqual(p.solved, ['2026-12-05'])
  r = solveSignal(p, a, a.plain)
  assert.ok(r.already && r.progress.solved.length === 1)
  out.push('solve: case-insensitive, punctuation/space-insensitive, one solve per day')
}

// --- unlock hashing (test-only codes; real codes never live in the repo) ---
{
  assert.equal(parseUnlockPayload('DECODER:test-0001'), 'TEST-0001')
  assert.equal(parseUnlockPayload('  decoder : TEST-0002 '), 'TEST-0002')
  assert.equal(parseUnlockPayload('https://example.com'), null)
  const h = await hashCode('test-0001')
  const { createHash } = await import('node:crypto')
  assert.equal(h, createHash('sha256').update('decoder:TEST-0001').digest('hex'), 'sha256("decoder:" + CODE)')
  // shipped table: only hashes, all pointing at code-type unlocks
  for (const [hash, id] of Object.entries(CODE_UNLOCKS)) {
    assert.match(hash, /^[0-9a-f]{64}$/)
    assert.ok(UNLOCKS.some((u) => u.id === id && u.requirement.type === 'code'), id)
  }
  const table = { [h]: 'track-03' }
  let p = emptyProgress()
  let r = await redeemCode(p, 'TEST-0001', table)
  assert.equal(r.status, 'unlocked'); p = r.progress
  assert.ok(p.unlocked.includes('track-03'))
  r = await redeemCode(p, ' test-0001 ', table)
  assert.equal(r.status, 'already')
  r = await redeemCode(p, 'NOT-A-CODE', table)
  assert.equal(r.status, 'unknown')
  out.push('codes: DECODER:<code> parsing, SHA-256 match, redeem once, unknown rejected, shipped table is hash-only')
}

// --- countdown + release unlock + sanitize ---
{
  const rel = at('2027-01-22T00:00:00')
  assert.equal(formatCountdown(countdown(rel - (23 * 86400 + 4 * 3600 + 11 * 60 + 9) * 1000, rel)), 'RELEASE IN 23D 04H 11M 09S')
  assert.equal(formatCountdown(countdown(rel + 1, rel)), 'TRANSMISSION LIVE')
  assert.equal(formatBannerClock(countdown(rel - (69 * 86400 + 5 * 3600 + 29 * 60 + 17) * 1000, rel)), '69D 05H 29M 17S')
  assert.equal(formatBannerClock(countdown(rel + 1, rel)), 'TRANSMISSION LIVE')
  const mile0 = nextStreakMilestone(0, UNLOCKS)
  assert.ok(mile0 && mile0.days === 1, 'first streak milestone is day 1')
  assert.equal(nextStreakMilestone(1, UNLOCKS)?.days, 2)
  const mile6 = nextStreakMilestone(6, UNLOCKS)
  assert.ok(mile6 && mile6.days === 7, 'next after 6 is 7')
  assert.equal(nextStreakMilestone(30, UNLOCKS), null)
  const u = applyUnlocks(emptyProgress(), UNLOCKS, rel + 1000, rel)
  assert.deepEqual(u.newly.sort(), ['track-01', 'track-06', 'track-07', 'track-empty-saint', 'track-title'])
  const s = sanitizeProgress({ streak: { current: 3, lastDay: 'bad' }, skin: 'neon', solved: ['2026-12-01', 5] })
  assert.equal(s.streak.lastDay, null)
  assert.equal(s.streak.best, 3)
  assert.equal(s.skin, 'phosphor')
  assert.equal(sanitizeProgress({ skin: 'violet' }).skin, 'violet', 'shop skins survive a reload')
  assert.equal(sanitizeProgress({ skin: 'faded' }).skin, 'faded')
  assert.deepEqual(s.solved, ['2026-12-01'])
  out.push('countdown format, TRANSMISSION LIVE + release unlock, storage sanitising')
}


// --- play a song: 30s of real playback, seeks ignored, uplink alias already covered ---
{
  let p = emptyProgress()
  const noon = at('2026-12-01T12:00:00')
  let r = recordListen(p, 10, noon)
  assert.ok(!r.earned); p = r.progress
  assert.equal(p.daily.listenSec, 10)
  assert.equal(tasksDone(p, noon).play, false)
  r = recordListen(p, 19.5, noon)
  assert.ok(!r.earned, '29.5s is not enough'); p = r.progress
  r = recordListen(p, 0.6, noon)
  assert.ok(r.earned); p = r.progress
  assert.ok(p.daily.listenSec >= PLAY_TASK_SEC)
  const t = recordTask(p, 'play', noon)
  assert.ok(t.checked && !t.completed)
  assert.equal(t.progress.daily.listenSec, p.daily.listenSec, 'recording the task keeps listenSec')
  // next day resets listen
  const next = recordListen(t.progress, 5, at('2026-12-02T00:01:00'))
  assert.equal(next.progress.daily.listenSec, 5)
  assert.deepEqual(next.progress.daily.done, [])
  // junk and zero are no-ops
  assert.equal(recordListen(p, 0, noon).added, 0)
  assert.equal(recordListen(p, -3, noon).added, 0)
  // listenDelta: normal tick, seek, background catch-up
  assert.equal(listenDelta({ prevTime: 10, nextTime: 10.4, wallSec: 0.4, playing: true, seeking: false }), 0.4)
  assert.equal(listenDelta({ prevTime: 10, nextTime: 70, wallSec: 0.05, playing: true, seeking: true }), 0, 'seeking does not count')
  const caught = listenDelta({ prevTime: 10, nextTime: 40, wallSec: 30, playing: true, seeking: false })
  assert.equal(caught, 30, 'lock-screen: audio and wall both advanced')
  const seekish = listenDelta({ prevTime: 10, nextTime: 70, wallSec: 0.05, playing: true, seeking: false })
  assert.ok(seekish <= 0.4, 'a bare seek without the flag still credits almost nothing')
  assert.equal(listenDelta({ prevTime: null, nextTime: 5, wallSec: 5, playing: true, seeking: false }), 0)
  assert.equal(listenDelta({ prevTime: 10, nextTime: 10.4, wallSec: 0.4, playing: false, seeking: false }), 0)
  out.push('play task: 30s real playback earns it, listenSec persists across recordTask, day rolls over, seek vs lock-screen deltas')
}

// --- Empty Saint is free on fresh installs and existing saves ---
{
  const now = at('2026-12-30T12:00:00')
  const release = at('2027-01-22T00:00:00')
  const fresh = applyUnlocks(emptyProgress(), UNLOCKS, now, release).progress
  assert.ok(fresh.unlocked.includes('track-empty-saint'))
  const old = sanitizeProgress({ v: 1, unlocked: ['track-01', 'track-03', 'track-sl8', 'skin-amber'], streak: { current: 0, best: 0 } })
  const loaded = applyUnlocks(old, UNLOCKS, now, release).progress
  assert.ok(loaded.unlocked.includes('track-empty-saint'))
  assert.ok(old.unlocked.every((id) => loaded.unlocked.includes(id)))
  assert.ok(!loaded.unlocked.includes('track-02') && !loaded.unlocked.includes('signal-sl8'), 'earned tracks stay locked')
  const again = applyUnlocks(loaded, UNLOCKS, now, release)
  assert.equal(again.newly.length, 0, 'free track is granted once')
  assert.equal(again.progress.unlocked.filter((id) => id === 'track-empty-saint').length, 1)
  out.push('Empty Saint: free for new installs and existing saves')
}

console.log(out.map((l) => `✓ ${l}`).join('\n'))
console.log('progress tests passed')
