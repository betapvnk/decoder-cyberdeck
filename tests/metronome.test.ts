/* Scheduler timing + tap tempo tests for src/lib/metronome.ts. Run: npm test */
import assert from 'node:assert/strict'
import {
  SIGNATURES, SIG_IDS, classify, clampBpm, createSchedulerState, groupStarts, scheduleAhead, tapTempo, tickInterval,
  type SchedulerSettings, type Tick,
} from '../src/lib/metronome.ts'

const near = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`)

assert.equal(clampBpm(10), 30)
assert.equal(clampBpm(999), 300)
assert.equal(clampBpm(120.4), 120)
near(tickInterval(120, 'none'), 0.5)
near(tickInterval(120, '8th'), 0.25)
near(tickInterval(90, 'triplet'), 60 / 90 / 3)
near(tickInterval(60, '16th'), 0.25)

// Simulate a JS timer that fires every 25 ms, with jitter, over 60 s of audio time.
let seed = 7
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32)
function simulate(settings: SchedulerSettings, seconds: number, start = 1): Tick[] {
  const state = createSchedulerState(start)
  const all: Tick[] = []
  let now = 0
  while (now < seconds) {
    all.push(...scheduleAhead(state, now, 0.12, settings))
    now += 0.025 + (rand() - 0.5) * 0.03 // 10..40 ms timer jitter
  }
  return all
}

// Exact spacing despite timer jitter: every tick sits on the ideal grid
for (const bpm of [30, 77, 120, 300]) {
  const ticks = simulate({ bpm, sig: '4/4', sub: 'none' }, 60)
  const step = 60 / bpm
  assert.ok(ticks.length >= Math.floor(59 / step) - 1)
  ticks.forEach((t, i) => near(t.time, 1 + i * step, 1e-6))
}
// Subdivisions
for (const [sub, per] of [['8th', 2], ['triplet', 3], ['16th', 4]] as const) {
  const ticks = simulate({ bpm: 100, sig: '3/4', sub }, 20)
  ticks.forEach((t, i) => near(t.time, 1 + (i * 0.6) / per, 1e-6))
  ticks.forEach((t, i) => {
    assert.equal(t.sub, i % per)
    assert.equal(t.beat, Math.floor(i / per) % 3)
  })
}

// No tick is emitted twice or out of order; each lands inside its lookahead window
{
  const state = createSchedulerState(0.05)
  const s: SchedulerSettings = { bpm: 120, sig: '4/4', sub: 'none' }
  const a = scheduleAhead(state, 0, 0.12, s)
  const b = scheduleAhead(state, 0.025, 0.12, s)
  assert.deepEqual(a.map((t) => t.index), [0, 1].slice(0, a.length))
  assert.equal(a.length, 1) // 0.05 only; 0.55 is beyond 0.12
  assert.equal(b.length, 0)
  const c = scheduleAhead(state, 0.5, 0.12, s)
  assert.deepEqual(c.map((t) => t.index), [1])
  near(c[0].time, 0.55)
}

// Accents: downbeat accent, beats plain, subs soft
{
  const t4 = simulate({ bpm: 120, sig: '4/4', sub: '8th' }, 5, 0)
  assert.deepEqual(t4.slice(0, 9).map((t) => t.kind), ['accent', 'sub', 'beat', 'sub', 'beat', 'sub', 'beat', 'sub', 'accent'])
  const t68 = simulate({ bpm: 120, sig: '6/8', sub: 'none' }, 5, 0)
  assert.deepEqual(t68.slice(0, 7).map((t) => t.kind), ['accent', 'beat', 'beat', 'group', 'beat', 'beat', 'accent'])
  const t78 = simulate({ bpm: 120, sig: '7/8', sub: 'none' }, 5, 0)
  assert.deepEqual(t78.slice(0, 8).map((t) => t.kind), ['accent', 'beat', 'group', 'beat', 'group', 'beat', 'beat', 'accent'])
  assert.deepEqual(groupStarts('5/4'), [0, 3])
}
for (const id of SIG_IDS) {
  assert.equal(SIGNATURES[id].groups.reduce((a, b) => a + b, 0), SIGNATURES[id].beats, `${id} groups sum to beats`)
  assert.equal(classify(0, { sig: id, sub: 'none' }).kind, 'accent')
}

// Live tempo change takes effect on the next unscheduled tick, with no gap or double-hit
{
  const state = createSchedulerState(0)
  const s: SchedulerSettings = { bpm: 60, sig: '4/4', sub: 'none' }
  let now = 0
  const out: Tick[] = []
  while (now < 4) {
    if (Math.abs(now - 2) < 0.013) s.bpm = 120
    out.push(...scheduleAhead(state, now, 0.12, s))
    now += 0.025
  }
  const gaps = out.slice(1).map((t, i) => t.time - out[i].time)
  assert.ok(gaps.every((g) => Math.abs(g - 1) < 1e-9 || Math.abs(g - 0.5) < 1e-9), 'gaps are 1 s or 0.5 s only')
  assert.ok(gaps.some((g) => Math.abs(g - 0.5) < 1e-9))
}

// A long stall resyncs rather than burst-firing a backlog
{
  const state = createSchedulerState(0)
  const s: SchedulerSettings = { bpm: 240, sig: '4/4', sub: '16th' }
  scheduleAhead(state, 0, 0.12, s)
  const burst = scheduleAhead(state, 30, 0.12, s)
  assert.ok(burst.length <= 3, `stall produced ${burst.length} ticks`)
  assert.ok(burst[0].time >= 30)
  assert.equal(burst[0].sub, 0, 'resumes on a beat boundary')
}

// Tap tempo
{
  let taps: number[] = []
  let bpm: number | null = null
  ;({ taps, bpm } = tapTempo(taps, 1000))
  assert.equal(bpm, null)
  for (let i = 1; i <= 6; i += 1) ({ taps, bpm } = tapTempo(taps, 1000 + i * 500))
  assert.equal(bpm, 120)
  // jittery taps still average well
  taps = []
  let t = 0
  for (let i = 0; i < 10; i += 1) {
    t += 600 + (rand() - 0.5) * 40
    ;({ taps, bpm } = tapTempo(taps, t))
  }
  assert.ok(bpm != null && Math.abs(bpm - 100) <= 3, `jittery tap ${bpm}`)
  // a long pause starts a fresh count
  ;({ taps, bpm } = tapTempo(taps, t + 5000))
  assert.equal(bpm, null)
  assert.equal(taps.length, 1)
  // clamps
  ;({ taps, bpm } = tapTempo([0], 1000 / 20)) // 1200 BPM
  assert.equal(bpm, 300)
  ;({ taps, bpm } = tapTempo([0], 1900)) // ~31.6
  assert.equal(bpm, 32)
  ;({ taps, bpm } = tapTempo([0], 2000))
  assert.equal(bpm, 30)
  assert.ok(taps.length === 2)
}

console.log('metronome tests ok')
