/* Everyday QR drop tests: cap, dedupe, daily reset. Run: npm test */
process.env.TZ = 'America/Los_Angeles'
import assert from 'node:assert/strict'
import { CODE_UNLOCKS, ORACLE_ECHOES, QR_RELICS, SIGNALS, UNLOCKS } from '../src/data/album.ts'
import { emptyProgress, type Progress } from '../src/lib/progress.ts'
import {
  CODE_EXCLUSIVE, DROP_CAP, DROP_WEIGHTS, FIELD_NOTE_AT, FIELD_NOTE_ID, awardPoolDrop, considerQrDrop, dropLogLine,
  emptyQrState, hashQrPayload, nextShardTarget, remainingToday, sanitizeQrState, shardCost, usedToday,
  type QrDropState,
} from '../src/lib/qrDrops.ts'

const at = (s: string) => new Date(s).getTime()
const hash = async (text: string) => {
  const data = new TextEncoder().encode('test:' + text.trim())
  const buf = await globalThis.crypto.subtle.digest('SHA-256', data)
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

async function drop(state: QrDropState, text: string, ms: number, extra: Parameters<typeof considerQrDrop>[4] = {}) {
  return considerQrDrop(state, text, emptyProgress(), ms, { hash, kind: 'fragment', ...extra })
}

const day1 = at('2026-12-05T20:00:00')
const day1late = at('2026-12-05T23:59:59')
const day2 = at('2026-12-06T00:00:01')

// --- weights and exclusives ---
{
  const sum = Object.values(DROP_WEIGHTS).reduce((a, b) => a + b, 0)
  assert.equal(sum, 100)
  assert.ok(CODE_EXCLUSIVE.has('track-03') && CODE_EXCLUSIVE.has('track-04'))
  assert.ok(!UNLOCKS.some((u) => u.id === 'track-04' && u.kind === 'track'), 'the TRACK 04 placeholder track is gone (the id is now a message)')
  assert.equal(CODE_UNLOCKS['0b77d485d14038c8b430879c219d7a879c691901035329ef82752281e0535c4f'], 'track-04', 'the old track-04 key opens a message, not a song')
  assert.ok(CODE_EXCLUSIVE.has('message-02') && CODE_EXCLUSIVE.has('skin-ghost'))
  assert.equal(UNLOCKS.filter((u) => u.id === 'track-03' || u.id === 'track-04').every((u) => shardCost(u) == null), true)
  assert.equal(shardCost(UNLOCKS.find((u) => u.id === 'track-02')!), null, 'tracks are not shard targets')
  assert.equal(shardCost(UNLOCKS.find((u) => u.id === 'skin-amber')!), 7)
  assert.equal(Object.values(CODE_UNLOCKS).every((id) => CODE_EXCLUSIVE.has(id)), true)
}

// --- cap: 3 succeed, 4th is capped and not recorded ---
{
  let s = emptyQrState()
  const texts = ['https://cafe.example/menu', 'WIFI:T:WPA;S:x;P:y;;', 'hello world', 'https://poster.example/show']
  const hashes = await Promise.all(texts.map((t) => hash(t)))
  for (let i = 0; i < 3; i += 1) {
    const r = await drop(s, texts[i]!, day1)
    assert.equal(r.status, 'drop')
    if (r.status === 'drop') s = r.state
  }
  assert.equal(usedToday(s, day1), 3)
  assert.equal(remainingToday(s, day1), 0)
  assert.deepEqual(s.seen, hashes.slice(0, 3))
  const capped = await drop(s, texts[3]!, day1late)
  assert.equal(capped.status, 'capped')
  if (capped.status === 'capped') {
    assert.equal(capped.remaining, 0)
    s = capped.state
  }
  assert.equal(s.seen.includes(hashes[3]!), false, 'capped scans must not consume the hash')
  assert.equal(s.used, 3)
  assert.equal(s.total, 3)
  // same fourth code after midnight: now awards
  const next = await drop(s, texts[3]!, day2)
  assert.equal(next.status, 'drop')
  if (next.status === 'drop') s = next.state
  assert.ok(s.seen.includes(hashes[3]!))
  assert.equal(usedToday(s, day2), 1)
  assert.equal(remainingToday(s, day2), 2)
  assert.equal(s.total, 4)
  assert.equal(usedToday(s, day1), 0, 'yesterday is a different local day')
}

// --- dedupe: same payload (including trim) awards once; does not eat another cap slot ---
{
  let s = emptyQrState()
  const r1 = await drop(s, '  https://x.example/a  ', day1)
  assert.equal(r1.status, 'drop')
  if (r1.status === 'drop') s = r1.state
  const r2 = await drop(s, 'https://x.example/a', day1)
  assert.equal(r2.status, 'duplicate')
  if (r2.status === 'duplicate') s = r2.state
  assert.equal(s.used, 1)
  assert.equal(s.seen.length, 1)
  const r3 = await drop(s, 'https://x.example/b', day1)
  assert.equal(r3.status, 'drop')
}

// --- raw payload is never stored ---
{
  const secret = 'https://private.example/secret-token-9f3a'
  const r = await considerQrDrop(emptyQrState(), secret, emptyProgress(), day1, { kind: 'fragment' })
  assert.equal(r.status, 'drop')
  const dumped = JSON.stringify(r.status === 'drop' ? r.state : {})
  assert.equal(dumped.includes('secret-token-9f3a'), false)
  assert.equal(dumped.includes('private.example'), false)
  assert.match(r.status === 'drop' ? r.state.seen[0]! : '', /^[0-9a-f]{64}$/)
  // real hasher is stable and trims
  assert.equal(await hashQrPayload('  abc  '), await hashQrPayload('abc'))
  assert.notEqual(await hashQrPayload('abc'), await hashQrPayload('ABC'))
}

// --- empty / whitespace is not a drop ---
{
  const r = await drop(emptyQrState(), '   ', day1)
  assert.equal(r.status, 'empty')
}

// --- shards fill the nearest eligible item and then unlock it; exclusives never appear ---
{
  let s = emptyQrState()
  const p: Progress = emptyProgress()
  const target = nextShardTarget(p, s)!
  assert.equal(target.id, 'message-03')
  assert.equal(target.cost, 3)
  for (let i = 0; i < 3; i += 1) {
    const r = await considerQrDrop(s, `shard-${i}`, p, day1, { hash, kind: 'shard' })
    assert.equal(r.status, 'drop')
    if (r.status !== 'drop') throw new Error('expected drop')
    s = r.state
    if (i < 2) {
      assert.deepEqual(r.drop.unlocked, [])
      assert.equal(r.drop.progress?.have, i + 1)
    } else {
      assert.deepEqual(r.drop.unlocked, ['message-03'])
      assert.equal(r.drop.title, 'SHARD COMPLETE')
    }
  }
  const p2 = { ...p, unlocked: ['message-03'] }
  const next = nextShardTarget(p2, s)!
  assert.equal(next.id, 'skin-amber')
  const ice = UNLOCKS.find((u) => u.id === 'skin-ice')!
  const ghost = UNLOCKS.find((u) => u.id === 'skin-ghost')!
  assert.equal(shardCost(ice), 7)
  assert.equal(shardCost(ghost), null)
}

// --- all unique whispers also grant oracle-echo; field notes grant at 9 lifetime drops ---
{
  let s = emptyQrState()
  const p = emptyProgress()
  const start = at('2026-12-08T10:00:00')
  for (let i = 0; i < ORACLE_ECHOES.length; i += 1) {
    const when = start + Math.floor(i / DROP_CAP) * 86_400_000
    const r = await considerQrDrop(s, `w-${i}`, p, when, { hash, kind: 'whisper', pick: 0 })
    assert.equal(r.status, 'drop')
    if (r.status !== 'drop') throw new Error('expected drop')
    s = r.state
    if (i === ORACLE_ECHOES.length - 1) assert.ok(r.drop.unlocked.includes('oracle-echo'))
    else assert.equal(r.drop.unlocked.includes('oracle-echo'), false)
  }
  assert.equal(s.whispers.length, ORACLE_ECHOES.length)
}

{
  let s = emptyQrState()
  const start = at('2026-12-07T10:00:00')
  for (let i = 0; i < FIELD_NOTE_AT; i += 1) {
    const day = start + Math.floor(i / DROP_CAP) * 86_400_000
    const r = await considerQrDrop(s, `field-${i}`, emptyProgress(), day, { hash, kind: 'relic', pick: 0 })
    assert.equal(r.status, 'drop')
    if (r.status !== 'drop') throw new Error('expected drop')
    s = r.state
    if (i === FIELD_NOTE_AT - 1) assert.ok(r.drop.unlocked.includes(FIELD_NOTE_ID))
    else assert.equal(r.drop.unlocked.includes(FIELD_NOTE_ID), false)
  }
  assert.ok(s.relics.length >= 1 && s.relics.length <= QR_RELICS.length)
  assert.match(dropLogLine({ kind: 'relic', title: 'RELIC', body: s.relics[0]!, unlocked: [] }), /BONUS DROP · SCAN · RARE FIND/)
  assert.match(dropLogLine({ kind: 'shard', title: 'S', body: 'X', unlocked: [], progress: { have: 1, cost: 3, label: 'SKIN // AMBER' } }, 'UPLINK'), /^BONUS DROP · UPLINK · CLOSER TO SKIN \/\/ AMBER$/)
  assert.doesNotMatch(dropLogLine({ kind: 'shard', title: 'S', body: 'X', unlocked: [], progress: { have: 1, cost: 3, label: 'SKIN // AMBER' } }), /SHARD|\d\/\d/, 'no shard counters in the feed')
}

// --- sanitize drops junk, keeps hex hashes, resets used when day is missing ---
{
  const raw = {
    v: 1,
    seen: ['aa'.repeat(32), 'not-a-hash', 'aa'.repeat(32)],
    total: 9.7,
    day: '2026-12-05',
    used: 99,
    shards: { 'skin-amber': 3, bad: -1 },
    fragments: [SIGNALS[0], 1, SIGNALS[0]],
    whispers: [],
    relics: [],
  }
  const s = sanitizeQrState(raw)
  assert.deepEqual(s.seen, ['aa'.repeat(32)])
  assert.equal(s.total, 9)
  assert.equal(s.used, DROP_CAP)
  assert.deepEqual(s.shards, { 'skin-amber': 3 })
  assert.deepEqual(s.fragments, [SIGNALS[0]])
  assert.deepEqual(sanitizeQrState(null), emptyQrState())
}

console.log('qrDrops: ok')

// Shared pool awards (e.g. a finished UPLINK) do not spend the daily QR cap or a seen hash.
{
  const progress = emptyProgress()
  const awarded = awardPoolDrop(emptyQrState(), progress, { kind: 'whisper', pick: 0 })
  assert.ok(awarded)
  assert.equal(awarded.drop.kind, 'whisper')
  assert.equal(awarded.state.used, 0)
  assert.equal(awarded.state.total, 0)
  assert.equal(awarded.state.seen.length, 0)
  assert.ok(awarded.state.whispers.length >= 1)
  assert.match(dropLogLine(awarded.drop, 'UPLINK'), /BONUS DROP · UPLINK · ORACLE WHISPER/)
}

