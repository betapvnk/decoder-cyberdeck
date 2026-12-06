/* Synthetic-tone tests for src/lib/pitch.ts. Run: npm test */
import assert from 'node:assert/strict'
import {
  INSTRUMENTS, PitchSmoother, centsBetween, clampA4, detectPitch, midiToFreq, nearestNote, nearestString,
} from '../src/lib/pitch.ts'

let seed = 4242
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32)
const gauss = () => Math.sqrt(-2 * Math.log(rand() || 1e-9)) * Math.cos(2 * Math.PI * rand())

function tone(freq: number, opts: { sr?: number; n?: number; harmonics?: number[]; noise?: number; amp?: number } = {}) {
  const { sr = 48000, n = 8192, harmonics = [1], noise = 0, amp = 0.5 } = opts
  const out = new Float32Array(n)
  const phase = rand() * 2 * Math.PI
  for (let i = 0; i < n; i += 1) {
    let v = 0
    harmonics.forEach((h, k) => (v += h * Math.sin(2 * Math.PI * freq * (k + 1) * (i / sr) + phase * (k + 1))))
    out[i] = amp * v + noise * gauss()
  }
  return out
}

function check(label: string, freq: number, buf: Float32Array, sr = 48000, tol = 3) {
  const r = detectPitch(buf, sr)
  assert.ok(r, `${label}: no pitch`)
  const cents = centsBetween(r.freq, freq)
  assert.ok(Math.abs(cents) <= tol, `${label}: ${r.freq.toFixed(3)} Hz is ${cents.toFixed(2)} cents off`)
  return cents
}

const log: string[] = []
const run = (label: string, freq: number, buf: Float32Array, sr?: number) => log.push(`${label} ${check(label, freq, buf, sr).toFixed(2)}c`)

// Pure tones
run('A4 440 pure', 440, tone(440))
run('A4 440 @44.1k', 440, tone(440, { sr: 44100 }), 44100)
run('E2 82.41 pure', 82.41, tone(82.41))
run('E1 41.2 pure', 41.2, tone(41.2))
run('C6 1046.5 pure', 1046.5, tone(1046.5))
// Detuned notes land at the right offset
run('A4 +20c', 440 * 2 ** (20 / 1200), tone(440 * 2 ** (20 / 1200)))
run('E2 -35c', 82.41 * 2 ** (-35 / 1200), tone(82.41 * 2 ** (-35 / 1200)))
// Harmonics, including a weak fundamental (the classic octave-error trap)
run('A4 harmonics', 440, tone(440, { harmonics: [1, 0.6, 0.4, 0.25] }))
run('E2 harmonics', 82.41, tone(82.41, { harmonics: [1, 0.8, 0.6, 0.5, 0.3] }))
run('E2 weak fundamental', 82.41, tone(82.41, { harmonics: [0.5, 1, 0.8, 0.4] }))
// Noise
run('A4 noisy', 440, tone(440, { noise: 0.08 }))
run('E2 harmonics + noise', 82.41, tone(82.41, { harmonics: [1, 0.7, 0.5], noise: 0.08 }))

// Guitar open strings, each within 3 cents
for (const s of INSTRUMENTS.guitar.strings) {
  const f = midiToFreq(s.midi)
  run(`guitar ${s.label}`, f, tone(f, { harmonics: [1, 0.7, 0.4], noise: 0.03 }))
}

// Silence, quiet hiss, and unpitched noise must not report a note
assert.equal(detectPitch(new Float32Array(8192), 48000), null, 'silence')
assert.equal(detectPitch(tone(440, { amp: 0.002 }), 48000), null, 'below the noise gate')
const hiss = new Float32Array(8192).map(() => gauss() * 0.2)
assert.equal(detectPitch(hiss, 48000), null, 'white noise')
assert.equal(detectPitch(new Float32Array(100), 48000), null, 'tiny buffer')

// Note math
const a = nearestNote(440)
assert.deepEqual([a.name, a.octave], ['A', 4])
assert.ok(Math.abs(a.cents) < 1e-9)
const e2 = nearestNote(82.41)
assert.deepEqual([e2.name, e2.octave], ['E', 2])
assert.ok(Math.abs(e2.cents) < 1)
assert.equal(nearestNote(261.63).name, 'C')
assert.equal(nearestNote(261.63).octave, 4)
// A4 reference shifts the grid
const shifted = nearestNote(432, 432)
assert.deepEqual([shifted.name, shifted.octave], ['A', 4])
assert.ok(Math.abs(shifted.cents) < 1e-9)
assert.ok(Math.abs(nearestNote(440, 432).cents - 31.77) < 0.1)
assert.equal(clampA4(500), 450)
assert.equal(clampA4(400), 430)
assert.equal(clampA4(NaN), 440)

// Presets pick the nearest string
assert.equal(nearestString(82, 'guitar'), 0)
assert.equal(nearestString(112, 'guitar'), 1)
assert.equal(nearestString(330, 'guitar'), 5)
assert.equal(nearestString(41, 'bass'), 0)
assert.equal(nearestString(440, 'ukulele'), 3)
assert.equal(nearestString(440, 'chromatic'), -1)

// Smoother: median kills a single outlier, holds briefly, then clears
const sm = new PitchSmoother(5, 600)
for (let i = 0; i < 4; i += 1) sm.push(440, i * 50)
assert.ok(Math.abs((sm.push(450, 200).freq ?? 0) - 440) < 1e-9, 'outlier rejected')
assert.equal(sm.push(null, 300).held, true)
assert.equal(sm.push(null, 1200).freq, null)
const jump = new PitchSmoother()
for (let i = 0; i < 5; i += 1) jump.push(440, i)
assert.ok(Math.abs((jump.push(880, 10).freq ?? 0) - 880) < 1e-9, 'big jump follows immediately')

console.log('pitch tests ok:', log.join(', '))
