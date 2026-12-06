/* Synthetic-frame tests for src/lib/lightmap.ts. Run: npm test */
import assert from 'node:assert/strict'
import {
  CAM_GRID, DECAY_HALF_LIFE_MS, INITIAL_GAIN, applyGain, coverCrop, decayFactor, downsampleLuma, lightStats,
  lumaRec709, stepGlow,
} from '../src/lib/lightmap.ts'

const { cols, rows } = CAM_GRID
const out: string[] = []

// Rec. 709 weights
assert.ok(Math.abs(lumaRec709(255, 255, 255) - 1) < 1e-9)
assert.ok(lumaRec709(0, 255, 0) > lumaRec709(255, 0, 0) && lumaRec709(255, 0, 0) > lumaRec709(0, 0, 255))

// Downsample: a bright 4×4 block lands in exactly one cell
{
  const w = 64, h = 48
  const px = new Uint8ClampedArray(w * h * 4)
  for (let y = 16; y < 20; y += 1) for (let x = 24; x < 28; x += 1) { const i = (y * w + x) * 4; px[i] = px[i + 1] = px[i + 2] = 255 }
  const cells = downsampleLuma(px, w, h, cols, rows)
  const idx = cells.findIndex((v) => v > 0.5)
  assert.equal(idx, 4 * cols + 6)
  assert.equal(cells.filter((v) => v > 0).length, 1)
  assert.ok(Math.abs(cells[idx]! - 1) < 1e-9)
}

// Cover-crop keeps the target aspect in portrait and landscape
for (const [vw, vh] of [[120, 160], [160, 120], [640, 480]] as const) {
  const c = coverCrop(vw, vh, 64, 48)
  assert.ok(Math.abs(c.sw / c.sh - 64 / 48) < 1e-9, `aspect ${vw}x${vh}`)
  assert.ok(c.sx >= 0 && c.sy >= 0 && c.sx + c.sw <= vw + 1e-9 && c.sy + c.sh <= vh + 1e-9)
}

// Half-life timing: one lit cell, then darkness at 30 fps. Glow must be 0.5 after one half-life.
for (const [name, half] of Object.entries(DECAY_HALF_LIFE_MS)) {
  assert.ok(Math.abs(decayFactor(half, half) - 0.5) < 1e-12)
  const dt = 1000 / 30
  const dark = new Array(cols * rows).fill(0)
  const lit = dark.map((_, i) => (i === 0 ? 1 : 0))
  let glow = stepGlow(null, lit, dt, half)
  let t = 0
  let halfAt: number | null = null
  while (t < half * 3) {
    glow = stepGlow(glow, dark, dt, half)
    t += dt
    if (halfAt == null && glow[0]! <= 0.5) halfAt = t
  }
  assert.ok(halfAt != null && Math.abs(halfAt - half) <= dt * 1.5, `${name}: half at ${halfAt}ms vs ${half}`)
  out.push(`${name} half-life ${half}ms → measured ${halfAt!.toFixed(0)}ms`)
}

// Moving bright dot leaves a decaying trail behind it (MED decay, 15 fps)
{
  const half = DECAY_HALF_LIFE_MS.med
  const dt = 1000 / 15
  let glow: number[] | null = null
  let live: number[] = []
  let gain = INITIAL_GAIN
  const xs: number[] = []
  for (let f = 0; f < 12; f += 1) {
    const x = f // dot moves one cell per frame along row 5
    const raw = new Array(cols * rows).fill(0.05)
    raw[5 * cols + x] = 1
    const g = applyGain(raw, 'abs', gain)
    gain = g.state
    live = g.norm
    glow = stepGlow(glow, live, dt, half)
    xs.push(x)
  }
  const row = (x: number) => glow![5 * cols + x]!
  assert.ok(Math.abs(row(11) - 1) < 1e-9, 'head is full brightness')
  for (let x = 1; x < 11; x += 1) assert.ok(row(x) < row(x + 1), `trail monotonic at ${x}`)
  assert.ok(row(0) > 0.3 && row(0) < 0.9, `tail still glowing: ${row(0)}`)
  const k = decayFactor(dt, half)
  assert.ok(Math.abs(row(10) - k) < 1e-9, 'one frame back = one decay step')
  const st = lightStats(live, glow!, cols)
  assert.deepEqual([st.hot.x, st.hot.y, st.hot.v], [11, 5, 100])
  assert.ok(st.residuePct >= 5 && st.residuePct < 15, `residue% ${st.residuePct}`)
  out.push(`dot trail: tail ${row(0).toFixed(2)} → head ${row(11).toFixed(2)}, hotspot 11,5, residue ${st.residuePct}%`)
}

// Auto gain stretches a dim scene; abs does not
{
  const dim = Array.from({ length: cols * rows }, (_, i) => (i === 7 ? 0.3 : 0.1))
  let s = INITIAL_GAIN
  let norm: number[] = []
  for (let i = 0; i < 40; i += 1) { const r = applyGain(dim, 'auto', s); s = r.state; norm = r.norm }
  assert.ok(norm[7]! > 0.9 && norm[0]! < 0.1, `auto stretched: ${norm[7]} / ${norm[0]}`)
  assert.equal(applyGain(dim, 'abs', INITIAL_GAIN).norm[7], 0.3)
}

console.log(out.map((r) => `✓ ${r}`).join('\n'))
console.log('lightmap tests passed')
