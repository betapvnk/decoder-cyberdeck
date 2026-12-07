/* Album-layer progress tests. Run: npm test */
process.env.TZ = 'America/Los_Angeles'
import assert from 'node:assert/strict'
import { CODE_UNLOCKS, SIGNALS, SIGNALS_PLACEHOLDER_COUNT, SIGNAL_KEYS, UNLOCKS, TRACKS } from '../src/data/album.ts'
import {
  answerMatches, applyUnlocks, countdown, dailySignal, dayKey, emptyProgress, formatBannerClock, formatCountdown, hashCode,
  nextStreakMilestone,
  normalizeAnswer, parseUnlockPayload, recordPull, redeemCode, sanitizeProgress, solveSignal, streakStatus, weekKey,
} from '../src/lib/progress.ts'
import { applyCipher } from '../src/lib/textCodec.ts'

const out: string[] = []
const at = (s: string) => new Date(s).getTime() // local wall-clock (TZ above)

// --- local-day rollover ---
assert.equal(dayKey(at('2026-12-05T23:59:59')), '2026-12-05')
assert.equal(dayKey(at('2026-12-06T00:00:01')), '2026-12-06')
// 07:30 UTC on Dec 6 is still Dec 5 in Los Angeles
assert.equal(dayKey(Date.parse('2026-12-06T07:30:00Z')), '2026-12-05')
// DST boundary (Mar 8 2026 has 23 hours) still counts as consecutive
{
  let p = emptyProgress()
  p = recordPull(p, at('2026-03-07T22:00:00')).progress
  p = recordPull(p, at('2026-03-08T22:00:00')).progress
  assert.equal(p.streak.current, 2)
}
out.push('local-day rollover at midnight (America/Los_Angeles), UTC-vs-local, DST')

// --- streak: first consult per day counts ---
{
  let p = emptyProgress()
  let r = recordPull(p, at('2026-12-01T09:00:00'))
  assert.ok(r.counted); p = r.progress
  r = recordPull(p, at('2026-12-01T21:00:00'))
  assert.ok(!r.counted, 'second pull same day does not count'); p = r.progress
  assert.equal(p.streak.current, 1)
  assert.equal(p.pulls, 2)
  p = recordPull(p, at('2026-12-02T00:05:00')).progress // just after midnight
  p = recordPull(p, at('2026-12-03T23:55:00')).progress
  assert.equal(p.streak.current, 3)
  assert.equal(streakStatus(p, at('2026-12-04T08:00:00')).atRisk, true)

  // Grace: Thu 3 → (skip Fri 4) → Sat 5 keeps it alive, once per ISO week
  r = recordPull(p, at('2026-12-05T10:00:00'))
  assert.ok(r.graceUsed); p = r.progress
  assert.equal(p.streak.current, 4)
  assert.equal(p.streak.graceWeek, weekKey('2026-12-05'))
  // Second miss in the SAME week resets: Sat 5 → (skip Sun 6) → Mon 7 is a NEW ISO week → grace again allowed
  r = recordPull(p, at('2026-12-07T10:00:00'))
  assert.ok(r.graceUsed, 'new ISO week grants a new grace'); p = r.progress
  assert.equal(p.streak.current, 5)
  // Mon 7 → (skip Tue 8) → Wed 9: grace already used this week → reset
  r = recordPull(p, at('2026-12-09T10:00:00'))
  assert.ok(!r.graceUsed); p = r.progress
  assert.equal(p.streak.current, 1)
  assert.equal(p.streak.best, 5)
  // Two missed days never use grace
  p = recordPull(p, at('2026-12-12T10:00:00')).progress
  assert.equal(p.streak.current, 1)
  assert.equal(streakStatus(p, at('2026-12-20T10:00:00')).current, 0, 'broken streak reads 0')
  out.push('streak: one count per day, consecutive +1, one grace day per ISO week, reset after a 2-day gap')

  // milestones unlock
  const u = applyUnlocks(p, UNLOCKS, at('2026-12-12T10:00:00'), at('2027-01-15T00:00:00'))
  assert.deepEqual(u.newly.sort(), ['message-03', 'track-01'], 'best 5 → free first transmission + the 3-day milestone')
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
  const rel = at('2027-01-15T00:00:00')
  assert.equal(formatCountdown(countdown(rel - (23 * 86400 + 4 * 3600 + 11 * 60 + 9) * 1000, rel)), 'RELEASE IN 23D 04H 11M 09S')
  assert.equal(formatCountdown(countdown(rel + 1, rel)), 'TRANSMISSION LIVE')
  assert.equal(formatBannerClock(countdown(rel - (69 * 86400 + 5 * 3600 + 29 * 60 + 17) * 1000, rel)), '69D 05H 29M 17S')
  assert.equal(formatBannerClock(countdown(rel + 1, rel)), 'TRANSMISSION LIVE')
  const mile0 = nextStreakMilestone(0, UNLOCKS)
  assert.ok(mile0 && mile0.days === 3, 'first streak milestone is 3 days')
  const mile6 = nextStreakMilestone(6, UNLOCKS)
  assert.ok(mile6 && mile6.days === 7, 'next after 6 is 7')
  assert.equal(nextStreakMilestone(30, UNLOCKS), null)
  const u = applyUnlocks(emptyProgress(), UNLOCKS, rel + 1000, rel)
  assert.deepEqual(u.newly.sort(), ['track-01', 'track-title'])
  const s = sanitizeProgress({ streak: { current: 3, lastDay: 'bad' }, skin: 'neon', solved: ['2026-12-01', 5] })
  assert.equal(s.streak.lastDay, null)
  assert.equal(s.streak.best, 3)
  assert.equal(s.skin, 'phosphor')
  assert.deepEqual(s.solved, ['2026-12-01'])
  out.push('countdown format, TRANSMISSION LIVE + release unlock, storage sanitising')
}

console.log(out.map((l) => `✓ ${l}`).join('\n'))
console.log('progress tests passed')
