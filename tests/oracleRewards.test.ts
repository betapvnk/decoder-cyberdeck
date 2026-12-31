import assert from 'node:assert/strict'
import { ROAD, TRACKS, UNLOCKS } from '../src/data/album.ts'
import { applyUnlocks, emptyProgress, sanitizeProgress } from '../src/lib/progress.ts'
import { composeAnswer, answerText } from '../src/lib/oracleAnswer.ts'
import {
  ORACLE_MILESTONES, ORACLE_RARE, ORACLE_SECRETS, completeOracleReading, containsSecret,
  dualUnlockHint, matchSecrets, rareDrop, restoreOracleRewards, type OracleRewardState,
} from '../src/lib/oracleRewards.ts'

const out: string[] = []
const run = (name: string, fn: () => void) => { fn(); out.push(name) }
const fresh = (installId = 'install-a'): OracleRewardState => ({ v: 1, count: 0, installId, earned: [] })
const row = (id: number, question = 'hello') => ({ id, t: '12:00', question, draws: {}, readings: {} })

run('secret word: case-insensitive whole word, punctuation allowed', () => {
  for (const q of ['Zophiel', 'zophiel?', 'ZOPHIEL!', 'Who is Zophiel?', '“Zophiel”', '(zophiel)', 'ask, ZOPHIEL…', 'Zophiel-who', "Zophiel's song", 'ＺＯＰＨＩＥＬ']) {
    assert.equal(containsSecret(q, 'zophiel'), true, q)
    assert.deepEqual(matchSecrets(q).map((s) => s.unlock), ['track-09'], q)
  }
  for (const q of ['', 'Zophiels', 'Azophiel', 'zophielx', 'zophiel2', '2zophiel', 'zophiel_name', 'zop hiel', 'Wire', 'Zophie']) {
    assert.equal(containsSecret(q, 'zophiel'), false, q)
    assert.deepEqual(matchSecrets(q), [], q)
  }
  const extra = { ...ORACLE_SECRETS, lantern: { unlock: 'track-08', line: 'A lantern.', wrap: 'So the answer is light.' } }
  assert.equal(matchSecrets('A lantern!', extra)[0]?.unlock, 'track-08')

  const a = composeAnswer('Who is Zophiel?', { day: '2026-12-30' })
  assert.match(a.restate, /zophiel/i)
  assert.equal(a.line, ORACLE_SECRETS.zophiel!.line)
  assert.match(a.wrap, /^So the answer is/)
  assert.notEqual(composeAnswer('Who is Azophiel?', { day: '2026-12-30' }).line, a.line)
  const crisis = composeAnswer('Zophiel, I want to kill myself', { day: '2026-12-30' })
  assert.equal(crisis.line, "Death doesn't exist, only changes in frequency.")
  assert.equal(crisis.card, "If it's real, call or text 988.")

  const r = completeOracleReading(fresh(), 'Zophiel?', [])
  assert.ok(r.newly.includes('track-09'))
  const again = completeOracleReading(r.state, 'zophiel', r.newly)
  assert.ok(!again.newly.includes('track-09'), 'no double grant for repeating the secret')
})

run('milestones: fifth and fifteenth completed readings', () => {
  let s = fresh()
  let unlocked: string[] = []
  const got: Record<string, number[]> = {}
  for (let n = 1; n <= 40; n++) {
    const r = completeOracleReading(s, `question ${n}`, unlocked)
    s = r.state
    assert.equal(s.count, n)
    for (const id of r.newly) {
      ;(got[id] ??= []).push(n)
      assert.ok(!unlocked.includes(id))
    }
    unlocked = [...unlocked, ...r.newly]
  }
  assert.deepEqual(got['track-08'], [5])
  assert.deepEqual(got['track-10'], [15])
  assert.equal(got['track-11']?.length, 1)
  assert.equal(got['track-09'], undefined)
})

run('migration: history count, lifetime pulls, and one-time initialization', () => {
  const none = restoreOracleRewards(null, null, 0, () => 'new')
  assert.deepEqual(none, { v: 1, count: 0, installId: 'new', earned: [] })

  const four = restoreOracleRewards(null, [1, 2, 3, 4].map((i) => row(i)), 0, () => 'a')
  assert.equal(four.count, 4)
  assert.ok(!four.earned.includes('track-08'))
  assert.ok(completeOracleReading(four, 'next', []).newly.includes('track-08'))

  const five = restoreOracleRewards(null, [1, 2, 3, 4, 5].map((i) => row(i)), 0, () => 'a')
  assert.ok(five.earned.includes('track-08'))
  assert.ok(!five.earned.includes('track-10'))

  const fifteen = restoreOracleRewards(null, [1, 2, 3].map((i) => row(i)), 15, () => 'a')
  assert.equal(fifteen.count, 15, 'lifetime count survives cleared history')
  assert.ok(fifteen.earned.includes('track-08') && fifteen.earned.includes('track-10'))
  assert.ok(!fifteen.earned.includes('track-11') || fifteen.earned.filter((x) => x === 'track-11').length === 1)

  const thirty = restoreOracleRewards(null, [], 35, () => 'a')
  assert.ok(thirty.earned.includes('track-11'))

  const secret = restoreOracleRewards(null, [row(1, 'Zophiel?')], 0, () => 'a')
  assert.ok(secret.earned.includes('track-09'))

  const junk = restoreOracleRewards({ v: 9 }, [null, 3, { id: 'x' }, row(1)], -4, () => 'a')
  assert.equal(junk.count, 1)

  // An existing counter wins over everything: clearing history or reloading never resets it.
  const saved = JSON.parse(JSON.stringify({ ...five, count: 7 }))
  const again = restoreOracleRewards(saved, [], 100, () => { throw new Error('must keep install id') })
  assert.deepEqual(again, saved)
})

run('rare drop: deterministic 4%, guaranteed by reading 30', () => {
  assert.equal(ORACLE_RARE.chance, 0.04)
  assert.equal(ORACLE_RARE.pity, 30)
  let hits = 0
  const installs = 4000
  for (let i = 0; i < installs; i++) {
    const id = `install-${i}`
    for (const n of [1, 12, 29]) {
      const hit = rareDrop(id, n)
      assert.equal(rareDrop(id, n), hit)
      if (hit) hits++
    }
    assert.equal(rareDrop(id, 30), true)
    assert.equal(rareDrop(id, 31), true)
  }
  const rate = hits / (installs * 3)
  assert.ok(rate > 0.033 && rate < 0.047, `drop rate ${rate}`)
  assert.equal(rareDrop('install-a', 0), false)

  let before30 = 0
  for (let n = 1; n <= 30; n++) {
    // Use an install that has no early hit to exercise pity.
    const id = Array.from({ length: 500 }, (_, i) => `pity-${i}`).find((x) =>
      Array.from({ length: 29 }, (_, k) => k + 1).every((k) => !rareDrop(x, k)),
    )!
    const r = completeOracleReading({ ...fresh(id), count: n - 1 }, 'hello', ['track-08', 'track-10'])
    if (r.newly.includes('track-11')) {
      assert.equal(n, 30)
      before30++
    }
  }
  assert.equal(before30, 1)
})

run('streak route unchanged; either route grants each song only once', () => {
  const now = Date.parse('2026-12-30T12:00:00-08:00')
  const rel = Date.parse('2027-01-22T00:00:00')
  for (const [id, days] of [['track-08', 2], ['track-09', 5], ['track-10', 10], ['track-11', 21]] as const) {
    assert.deepEqual(UNLOCKS.find((u) => u.id === id)?.requirement, { type: 'streak', days })
    assert.ok(ROAD.some((r) => r.id === id && r.days === days))
    const before = applyUnlocks(sanitizeProgress({ streak: { best: days - 1 } }), UNLOCKS, now, rel).progress
    assert.ok(!before.unlocked.includes(id))
    const after = applyUnlocks(sanitizeProgress({ streak: { best: days } }), UNLOCKS, now, rel).progress
    assert.ok(after.unlocked.includes(id))

    // Already unlocked by streak: the Oracle grants nothing for it.
    const all = ['track-08', 'track-09', 'track-10', 'track-11']
    const r = completeOracleReading({ ...fresh(), count: 29 }, 'Zophiel', after.unlocked.concat(all))
    assert.deepEqual(r.newly, [])

    const hint = dualUnlockHint(id, days)!
    assert.ok(hint.startsWith(`STREAK ${days} DAYS // `))
    assert.equal(TRACKS.find((t) => t.id === id)!.hint, hint)
    assert.ok(!/zophiel/i.test(hint))
  }
  assert.equal(dualUnlockHint('track-02', 1), null)
  assert.deepEqual(ORACLE_MILESTONES.map((m) => [m.readings, m.unlock]), [[5, 'track-08'], [15, 'track-10']])

  // Oracle first, then streak: still a single unlock.
  const r = completeOracleReading({ ...fresh(), count: 4 }, 'hello', emptyProgress().unlocked)
  const p = { ...emptyProgress(), unlocked: [...r.newly] }
  const later = applyUnlocks({ ...p, streak: { ...p.streak, best: 30 } }, UNLOCKS, now, rel).progress
  for (const id of ['track-08', 'track-09', 'track-10', 'track-11']) {
    assert.equal(later.unlocked.filter((x) => x === id).length, 1, id)
  }
})

console.log(out.map((l) => `✓ ${l}`).join('\n'))
console.log('oracleRewards tests passed')
