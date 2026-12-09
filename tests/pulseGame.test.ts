import assert from 'node:assert/strict'
import { addBpm, clampSyncBpm, difficultyFor, ecgY, flapHeight } from '../src/lib/pulseGame.ts'

const H = 528
const hop = flapHeight()
assert.ok(hop > 40 && hop < 60, `flap hop ${hop.toFixed(1)}px`)

const rows: string[] = []
let prev = difficultyFor(0, H)
assert.ok(prev.gap >= H * 0.6, 'wall 1 gap is huge')
for (let i = 1; i < 60; i++) {
  const d = difficultyFor(i, H)
  const shrink = 1 - d.gap / prev.gap
  assert.ok(shrink <= 0.08 + 1e-9, `wall ${i + 1} gap shrinks ${(shrink * 100).toFixed(1)}%`)
  assert.ok(d.speed / prev.speed - 1 <= 0.05, 'speed ramps gently')
  assert.ok(d.gap <= prev.gap + 1e-9, 'gap never grows')
  prev = d
}
for (const w of [1, 5, 10, 20, 30, 60]) {
  const d = difficultyFor(w - 1, H)
  rows.push(`wall ${w}: gap ${d.gap.toFixed(0)}px (${(d.gap / hop).toFixed(2)} hops)  speed ${d.speed.toFixed(0)}px/s  spacing ${d.spacing.toFixed(0)}px`)
}
const cap = difficultyFor(200, H)
assert.ok(cap.gap / hop >= 1.4, `cap gap ${(cap.gap / hop).toFixed(2)} hops`)

assert.equal(clampSyncBpm(72), 72)
assert.equal(clampSyncBpm(150), 100)
assert.equal(clampSyncBpm(30), 50)
assert.equal(addBpm(198, 5), 200)

let min = 0
let max = 0
for (let u = 0; u < 1; u += 0.001) {
  const v = ecgY(u)
  min = Math.min(min, v)
  max = Math.max(max, v)
}
assert.ok(min < -0.9 && max > 0.3)
assert.ok(Math.abs(ecgY(0.05)) < 0.01 && Math.abs(ecgY(0.95)) < 0.01)

console.log(rows.join('\n'))
console.log('pulseGame tests passed')
