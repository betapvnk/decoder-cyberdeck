import assert from 'node:assert/strict'
import { addBpm, gapFor, clampSyncBpm, difficultyFor, difficultyLevel, ecgY, flapHeight } from '../src/lib/pulseGame.ts'

const hop = flapHeight()
assert.ok(hop > 40 && hop < 60, `flap hop ${hop.toFixed(1)}px`)

const start = difficultyFor(60, 5)
assert.ok(start.gap / hop >= 1.6 && start.gap / hop <= 1.8, `start gap is ${(start.gap / hop).toFixed(2)} hops`)
assert.ok(start.speed <= 90, 'slow start scroll')
assert.ok(start.spacing >= 280, 'wide start spacing')

for (let i = 0; i < 3; i++) {
  const w = gapFor(60, i, 528)
  assert.ok(w >= 528 * 0.6, `early wall ${i} gap ${w.toFixed(0)} covers most of the field`)
}
assert.equal(gapFor(60, 3, 528), difficultyFor(60, 3).gap)

const flappy = difficultyFor(160, 20)
assert.ok(flappy.gap / hop > 1.15 && flappy.gap / hop < 1.3, `160 BPM gap ${(flappy.gap / hop).toFixed(2)} hops`)
assert.ok(flappy.speed > start.speed * 1.5, 'faster at 160')

const brutal = difficultyFor(400, 80)
assert.ok(brutal.gap / hop > 1.05, 'never brutal')
assert.ok(difficultyLevel(200) <= 1.25)

assert.ok(difficultyFor(90, 10).gap < start.gap && difficultyFor(90, 10).gap > flappy.gap, 'gradual ramp')

assert.equal(clampSyncBpm(72), 72)
assert.equal(clampSyncBpm(150), 100)
assert.equal(clampSyncBpm(30), 50)
assert.equal(addBpm(198, 5), 200)

// ECG: tall R spike up, S dip down, flat elsewhere
let min = 0
let max = 0
for (let u = 0; u < 1; u += 0.001) {
  const v = ecgY(u)
  min = Math.min(min, v)
  max = Math.max(max, v)
}
assert.ok(min < -0.9, 'R spike up')
assert.ok(max > 0.3, 'S dip down')
assert.ok(Math.abs(ecgY(0.05)) < 0.01 && Math.abs(ecgY(0.95)) < 0.01, 'flat baseline')

console.log('pulseGame tests passed')
