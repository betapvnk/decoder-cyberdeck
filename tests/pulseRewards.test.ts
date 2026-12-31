import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { CODE_UNLOCKS, RELEASE_DATE, ROAD, TRACKS, UNLOCKS } from '../src/data/album.ts'
import { applyUnlocks, emptyProgress, hashCode, redeemCode, requirementLabel, sanitizeProgress } from '../src/lib/progress.ts'
import { addBpm, pulseTuning } from '../src/lib/pulseGame.ts'
import { isPulseOnly, PULSE_BEST_KEY, pulseUnlocks } from '../src/lib/pulseRewards.ts'
import { isUnlocked, trackLabel, unlockedIndexes } from '../src/lib/playlist.ts'
import { completeOracleReading, oracleUnlockHint, type OracleRewardState } from '../src/lib/oracleRewards.ts'
import { shardCost } from '../src/lib/qrDrops.ts'

const id = 'track-where-happiness-hides'
const rel = Date.parse(RELEASE_DATE)
const index = TRACKS.findIndex((t) => t.id === id)
const track = TRACKS[index]!
const item = UNLOCKS.find((u) => u.id === id)!

assert.equal(trackLabel(TRACKS, index), '13')
assert.equal(item.title, 'TRANSMISSION 13 // WHERE HAPPINESS HIDES')
assert.equal(track.artist, 'mXm')
assert.equal(track.src, 'audio/where-happiness-hides.m4a')
assert.equal(track.durationSec, 230)
assert.ok(existsSync(new URL('../public/audio/where-happiness-hides.m4a', import.meta.url)))
assert.equal(track.lyrics.length, 32)
assert.deepEqual(item.requirement, { type: 'pulse-bpm', bpm: pulseTuning.bpmCap })
assert.equal(track.hint, 'REACH 200 BPM // PULSE')
assert.equal(requirementLabel(item), track.hint)
assert.ok(readFileSync(new URL('../vite.config.ts', import.meta.url), 'utf8').includes("globIgnores: ['audio/**', 'video/**']"))

// Locked until the run itself reaches 200; granted only once.
assert.equal(isUnlocked(track, applyUnlocks(emptyProgress(), UNLOCKS, rel - 1, rel).progress.unlocked), false)
for (const bpm of [0, 60, 192, 195, 199, 199.9]) assert.deepEqual(pulseUnlocks(bpm, UNLOCKS, []), [])
assert.deepEqual(pulseUnlocks(200, UNLOCKS, []), [id])
assert.deepEqual(pulseUnlocks(205, UNLOCKS, []), [id])
assert.deepEqual(pulseUnlocks(200, UNLOCKS, [id]), [])

// A standard run reaches the reward on wall 28.
{
  let bpm = pulseTuning.baseBpm
  let walls = 0
  while (pulseUnlocks(bpm, UNLOCKS, []).length === 0) {
    bpm = addBpm(bpm, pulseTuning.bpmPerWall)
    walls += 1
  }
  assert.equal(walls, 28)
  // ADRENALINE can carry the wall from 192 to 200.
  assert.deepEqual(pulseUnlocks(addBpm(addBpm(192, pulseTuning.bpmPerWall), pulseTuning.adrenalineBonus), UNLOCKS, []), [id])
  assert.deepEqual(pulseUnlocks(addBpm(192, pulseTuning.bpmPerWall), UNLOCKS, []), [])
}

// Streaks, signals, release day, shards, Oracle and codes never grant it.
{
  const rich = emptyProgress()
  rich.streak = { ...rich.streak, current: 999, best: 999 }
  rich.solved = Array.from({ length: 100 }, (_, i) => `signal-${i}`)
  rich.pulls = 100
  for (const ms of [rel - 1, rel, rel + 1e12]) {
    assert.equal(applyUnlocks(rich, UNLOCKS, ms, rel).progress.unlocked.includes(id), false)
  }
  assert.equal(ROAD.some((r) => r.id === id), false)
  assert.equal(shardCost(item), null)
  assert.equal(oracleUnlockHint(id), null)
  assert.equal(isPulseOnly(id, UNLOCKS), true)
  assert.equal(isPulseOnly('track-sl8', UNLOCKS), false)

  for (const [hash, mapped] of Object.entries(CODE_UNLOCKS)) {
    assert.notEqual(mapped, id, `code ${hash} must not open the PULSE reward`)
  }
  const forged = { [await hashCode('PULSE200')]: id }
  for (const progress of [emptyProgress(), { ...emptyProgress(), unlocked: [id] }]) {
    const r = await redeemCode(progress, 'PULSE200', forged)
    assert.equal(r.status, 'unknown')
    assert.equal(r.progress, progress)
  }

  for (let install = 0; install < 10; install++) {
    let state: OracleRewardState = { v: 1, count: 0, installId: `pulse-${install}`, earned: [] }
    for (let n = 0; n < 60; n++) {
      const r = completeOracleReading(state, n % 2 ? 'zophiel' : 'where is happiness', [])
      state = r.state
      assert.equal(r.newly.includes(id), false)
    }
  }
}

// Migration reads the same saved best BPM that PULSE has always written.
{
  assert.equal(PULSE_BEST_KEY, 'decoder:v1:pulse-best-bpm')
  const old = sanitizeProgress({ unlocked: ['track-01', 'track-sl8'] })
  const migrate = (saved: unknown, unlocked: readonly string[]) => [...unlocked, ...pulseUnlocks(saved, UNLOCKS, unlocked)]
  for (const saved of [null, undefined, 60, 120, 199, '200', NaN, Infinity, -Infinity, {}, [200], true]) {
    assert.deepEqual(migrate(saved, old.unlocked), old.unlocked, `invalid or low saved best: ${String(saved)}`)
  }
  for (const saved of [200, 210]) {
    const migrated = migrate(saved, old.unlocked)
    assert.deepEqual(migrated, ['track-01', 'track-sl8', id])
    assert.deepEqual(migrate(saved, migrated), migrated, 'migration is idempotent')
    const restored = sanitizeProgress(JSON.parse(JSON.stringify({ ...old, unlocked: migrated })))
    assert.ok(unlockedIndexes(TRACKS, applyUnlocks(restored, UNLOCKS, rel - 1, rel).progress.unlocked).includes(index))
  }
}

// The generic grant path (Oracle, codes, drops, UNDERGRID) excludes PULSE rewards; boot runs the migration.
{
  const hook = readFileSync(new URL('../src/hooks/useProgress.ts', import.meta.url), 'utf8')
  const generic = hook.slice(hook.indexOf('export function grantUnlocks'), hook.indexOf('/** Grant PULSE rewards'))
  assert.ok(generic.includes('!isPulseOnly(id, UNLOCKS)'))
  const boot = hook.slice(hook.indexOf('function migrateGameUnlocks'), hook.indexOf('/** Call once at boot'))
  assert.ok(boot.includes('grantPulseUnlocks(readStored<unknown>(PULSE_BEST_KEY, null))'))
}

console.log('pulse rewards tests passed')
