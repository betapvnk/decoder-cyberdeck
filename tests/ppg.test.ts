/* Synthetic-signal tests for src/lib/ppg.ts. Run: npm test */
import assert from 'node:assert/strict'
import { PpgTracker, bandpass, estimateBpm, resample, type PpgSample } from '../src/lib/ppg.ts'

// Deterministic PRNG + Gaussian noise
let seed = 1337
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32)
const gauss = () => Math.sqrt(-2 * Math.log(rand() || 1e-9)) * Math.cos(2 * Math.PI * rand())

function synth(bpm: number, seconds: number, fps = 30) {
  const f = bpm / 60
  const frames: { t: number; r: number; g: number; b: number }[] = []
  for (let i = 0; i < seconds * fps; i += 1) {
    const t = (i * 1000) / fps + (rand() - 0.5) * 6 // ±3 ms frame jitter
    const s = t / 1000
    const pulse = Math.sin(2 * Math.PI * f * s) + 0.3 * Math.sin(4 * Math.PI * f * s + 0.8)
    const drift = 8 * Math.sin(2 * Math.PI * 0.07 * s) + 0.4 * s // breathing / light drift
    const noise = gauss() * 0.8
    frames.push({ t, r: 160 - 2.5 * pulse + drift + noise, g: 22, b: 18 })
  }
  return frames
}

const results: string[] = []
for (const target of [72, 110]) {
  // Batch estimate over a 10 s buffer
  const frames = synth(target, 10)
  const samples: PpgSample[] = frames.map((fr) => ({ t: fr.t, v: fr.r + fr.g }))
  const est = estimateBpm(bandpass(resample(samples)).map((v) => -v))
  assert.ok(est, `no estimate for ${target}`)
  assert.ok(Math.abs(est.bpm - target) <= 3, `batch ${target}: got ${est.bpm}`)

  // Streaming tracker must lock within ~8 s and stay within ±3
  const tracker = new PpgTracker()
  let lockedAt: number | null = null
  let last = tracker.state
  for (const fr of synth(target, 12)) {
    last = tracker.push(fr.t, fr)
    if (last.phase === 'locked' && lockedAt == null) lockedAt = fr.t
  }
  assert.ok(lockedAt != null && lockedAt <= 8500, `tracker ${target} never locked (by 8.5s)`)
  assert.ok(last.bpm != null && Math.abs(last.bpm - target) <= 3, `tracker ${target}: got ${last.bpm}`)
  assert.ok(lockedAt >= 6000, 'should not lock before 6 s')
  results.push(
    `${target} BPM → batch ${est.bpm.toFixed(1)} (peaks ${est.bpmPeaks?.toFixed(1)}, autocorr ${est.bpmAuto?.toFixed(1)}, conf ${est.confidence.toFixed(2)}), ` +
      `tracker locked ${last.bpm} at ${(lockedAt / 1000).toFixed(1)}s`,
  )

  // Finger lift resets
  const after = tracker.push(12_100, { r: 200, g: 190, b: 185 })
  assert.equal(after.phase, 'nofinger')
  assert.equal(after.bpm, null)
}

// Pure noise should not lock
{
  const tracker = new PpgTracker()
  let st = tracker.state
  for (let i = 0; i < 360; i += 1) st = tracker.push((i * 1000) / 30, { r: 160 + gauss() * 1.5, g: 22, b: 18 })
  assert.notEqual(st.phase, 'locked', 'noise locked')
  results.push(`noise only → ${st.phase} (no lock)`)
}

console.log(results.map((r) => `✓ ${r}`).join('\n'))
console.log('ppg tests passed')
