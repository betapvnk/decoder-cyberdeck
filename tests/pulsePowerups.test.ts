import assert from 'node:assert/strict'
import {
  absorbHit, applyPickup, freshPower, magnetPull, planWall, POWER_KINDS, powerTuning, scrollScale, tickPower, timerFrac,
} from '../src/lib/pulsePowerups.ts'

// fresh run: one free shield, nothing timed
let p = freshPower()
assert.deepEqual(p, { shield: true, slow: 0, magnet: 0, wide: 0 })
assert.equal(freshPower(false).shield, false)

// shield absorbs exactly one hit
const h1 = absorbHit(p)
assert.ok(h1.absorbed && !h1.power.shield)
const h2 = absorbHit(h1.power)
assert.ok(!h2.absorbed, 'second hit goes through')
assert.equal(absorbHit(applyPickup(h2.power, 'shield')).absorbed, true, 'picking up a shield re-arms it')
assert.equal(applyPickup(p, 'shield').shield, true)

// timers: durations, countdown, floor at 0, refresh
p = applyPickup(freshPower(false), 'slow')
assert.equal(p.slow, powerTuning.duration.slow)
assert.equal(powerTuning.duration.slow, 4)
assert.equal(powerTuning.duration.magnet, 6)
assert.equal(scrollScale(p), powerTuning.slowScale)
assert.ok(powerTuning.slowScale < 1)
p = tickPower(p, 1.5)
assert.ok(Math.abs(p.slow - 2.5) < 1e-9)
assert.ok(Math.abs(timerFrac(p, 'slow') - 2.5 / 4) < 1e-9)
p = tickPower(p, 10)
assert.equal(p.slow, 0, 'timer stops at zero')
assert.equal(scrollScale(p), 1, 'scroll returns to normal')
assert.equal(timerFrac(p, 'slow'), 0)
p = applyPickup(applyPickup(freshPower(false), 'magnet'), 'wide')
p = tickPower(p, 2)
assert.ok(Math.abs(p.magnet - 4) < 1e-9 && Math.abs(p.wide - 3) < 1e-9, 'timers run side by side')
p = applyPickup(p, 'magnet')
assert.equal(p.magnet, 6, 'a second pickup refreshes to full, no stacking')
assert.equal(tickPower(freshPower(), 5).shield, true, 'the shield does not time out')
const idle = freshPower()
assert.equal(tickPower(idle, 1), idle, 'nothing to tick returns the same state')

// magnet pulls shards that are close, ignores far ones
const near = magnetPull(100, 100, 150, 100, 0.016)
assert.ok(near.pulled && near.x > 100 && near.y === 100)
const far = magnetPull(0, 0, 400, 0, 0.016)
assert.ok(!far.pulled && far.x === 0)
let sx = 150 + powerTuning.magnetRadius - 5
for (let i = 0; i < 120; i++) sx = magnetPull(sx, 300, 150, 300, 0.016).x
assert.ok(Math.abs(sx - 150) < 2, 'it arrives')

// placement: seeded rng, never too early, never too often, never a shard + power-up together
const rng = (seed: number) => {
  let a = seed
  return () => {
    a = (a * 1664525 + 1013904223) >>> 0
    return a / 4294967296
  }
}
for (const seed of [1, 7, 42, 999]) {
  const r = rng(seed)
  let last = -Infinity
  let shards = 0
  let powers = 0
  const N = 2000
  const seen = new Set<string>()
  const gaps: number[] = []
  for (let i = 0; i < N; i++) {
    const plan = planWall(i, last, r)
    if (i < powerTuning.firstPowerWall) assert.equal(plan.power, null, 'no power-up on the first walls')
    if (i === 0) assert.equal(plan.shard, false, 'wall 1 has nothing')
    assert.ok(!(plan.shard && plan.power))
    if (plan.power) {
      gaps.push(i - last)
      last = i
      powers += 1
      seen.add(plan.power)
    }
    if (plan.shard) shards += 1
  }
  assert.ok(gaps.slice(1).every((g) => g >= powerTuning.minPowerGap), 'power-ups at least 5 walls apart')
  const powerRate = powers / N
  assert.ok(powerRate > 0.05 && powerRate < 0.15, `power-up rate ${powerRate.toFixed(3)}`)
  const shardRate = shards / N
  assert.ok(shardRate > 0.3 && shardRate < 0.45, `shard rate ${shardRate.toFixed(3)}`)
  for (const k of POWER_KINDS) assert.ok(seen.has(k), `${k} shows up`)
}
console.log('pulse power-ups ok')
