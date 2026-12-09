import { phosphorRgba } from '../../lib/skin'
import type { PowerKind } from '../../lib/pulsePowerups'
import type { HeartStyle } from '../../data/shop'

/** PULSE canvas drawing helpers: hearts, power-up glyphs, SHARD diamonds, the shield ring. All phosphor-coloured. */

/** Unit heart outline, sampled as a polyline. */
export function heartPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number): void {
  ctx.beginPath()
  for (let i = 0; i <= 60; i++) {
    const t = (i / 60) * Math.PI * 2
    const x = 16 * Math.pow(Math.sin(t), 3)
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)
    const px = cx + (x / 16) * s
    const py = cy - (y / 16) * s
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
}

function heartPoint(i: number, n: number, s: number): [number, number] {
  const t = (i / n) * Math.PI * 2
  const x = 16 * Math.pow(Math.sin(t), 3)
  const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)
  return [(x / 16) * s, -(y / 16) * s]
}

const GLYPHS = '01Δ/|-?ΞΛ:+x'

function circuitInside(ctx: CanvasRenderingContext2D, s: number) {
  const g = phosphorRgba
  ctx.lineWidth = 1
  ctx.strokeStyle = g(0.75)
  ctx.beginPath()
  ctx.moveTo(-s * 0.05, -s * 0.55)
  ctx.lineTo(-s * 0.05, -s * 0.15)
  ctx.lineTo(-s * 0.42, -s * 0.15)
  ctx.lineTo(-s * 0.42, s * 0.2)
  ctx.lineTo(-s * 0.12, s * 0.5)
  ctx.moveTo(s * 0.1, -s * 0.45)
  ctx.lineTo(s * 0.38, -s * 0.17)
  ctx.lineTo(s * 0.38, s * 0.05)
  ctx.lineTo(s * 0.05, s * 0.38)
  ctx.lineTo(s * 0.05, s * 0.8)
  ctx.stroke()
  for (const [nx, ny] of [
    [-0.42, -0.15],
    [0.38, 0.05],
    [0.05, 0.38],
  ] as const) {
    ctx.fillStyle = g(0.95)
    ctx.fillRect(nx * s - 1.6, ny * s - 1.6, 3.2, 3.2)
  }
  ctx.strokeStyle = g(1)
  ctx.lineWidth = 1.3
  ctx.beginPath()
  const pts: [number, number][] = [
    [-0.6, 0.05], [-0.3, 0.05], [-0.2, -0.1], [-0.08, 0.25], [0.05, -0.4], [0.18, 0.1], [0.3, 0.05], [0.6, 0.05],
  ]
  pts.forEach(([px, py], i) => (i ? ctx.lineTo(px * s, py * s) : ctx.moveTo(px * s, py * s)))
  ctx.stroke()
}

function chromeInside(ctx: CanvasRenderingContext2D, s: number) {
  const g = phosphorRgba
  const n = 16
  const pts = Array.from({ length: n }, (_, i) => heartPoint(i, n, s))
  const hub: [number, number] = [0, -s * 0.08]
  for (let i = 0; i < n; i++) {
    const a = pts[i]!
    const b = pts[(i + 1) % n]!
    ctx.beginPath()
    ctx.moveTo(hub[0], hub[1])
    ctx.lineTo(a[0], a[1])
    ctx.lineTo(b[0], b[1])
    ctx.closePath()
    // light from the upper left: facets facing it are bright, the far side is dark
    const lit = 0.5 + 0.5 * Math.cos(((i + 0.5) / n) * Math.PI * 2 + 2.2)
    ctx.fillStyle = g(0.05 + lit * 0.5)
    ctx.fill()
    ctx.strokeStyle = g(0.55)
    ctx.lineWidth = 0.8
    ctx.stroke()
  }
  // specular streak
  ctx.strokeStyle = g(1)
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(-s * 0.62, -s * 0.28)
  ctx.lineTo(-s * 0.42, -s * 0.5)
  ctx.lineTo(-s * 0.2, -s * 0.5)
  ctx.stroke()
}

function glyphInside(ctx: CanvasRenderingContext2D, s: number, now: number) {
  const g = phosphorRgba
  const step = s * 0.34
  ctx.font = `${Math.round(step * 1.05)}px "Share Tech Mono", ui-monospace, monospace`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const tick = Math.floor(now / 160)
  let k = 0
  for (let yy = -s; yy <= s; yy += step) {
    for (let xx = -s; xx <= s; xx += step) {
      k += 1
      const ch = GLYPHS[(k * 7 + ((k + tick) % 5 === 0 ? tick : 0)) % GLYPHS.length]!
      ctx.fillStyle = g(0.55 + ((k * 13) % 5) * 0.11)
      ctx.fillText(ch, xx, yy)
    }
  }
}

export function drawHeart(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  angle: number,
  beat: number,
  blink: boolean,
  now: number,
  style: HeartStyle = 'default',
): void {
  const g = phosphorRgba
  ctx.save()
  if (blink && Math.floor(now / 110) % 2 === 0) ctx.globalAlpha = 0.3
  ctx.translate(x, y)
  ctx.rotate(angle)
  const k = 1 + beat * 0.16
  ctx.scale(k, k)
  ctx.shadowColor = g(0.9)
  ctx.shadowBlur = 8 + beat * 16
  ctx.lineWidth = style === 'chrome' ? 2.2 : 1.8
  ctx.strokeStyle = g(1)
  heartPath(ctx, 0, 0, s)
  ctx.fillStyle = g(style === 'glyph' ? 0.04 : 0.08 + beat * 0.18)
  ctx.fill()
  ctx.save()
  ctx.clip()
  if (style === 'chrome') chromeInside(ctx, s)
  else if (style === 'glyph') glyphInside(ctx, s, now)
  else circuitInside(ctx, s)
  ctx.restore()
  if (style !== 'default') ctx.stroke() // default heart keeps its original look (no outer stroke)
  ctx.lineWidth = 0.8
  ctx.strokeStyle = g(0.5)
  heartPath(ctx, 0, 0, s * 0.86)
  if (style !== 'glyph') ctx.stroke()
  ctx.restore()
}

/** Wireframe diamond for a SHARD pickup. */
export function drawShard(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, a: number, spin = 0): void {
  const g = phosphorRgba
  const w = r * (0.55 + 0.45 * Math.abs(Math.cos(spin)))
  ctx.save()
  ctx.translate(x, y)
  ctx.shadowColor = g(0.9)
  ctx.shadowBlur = 10
  ctx.strokeStyle = g(a)
  ctx.fillStyle = g(0.2 * a)
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(0, -r)
  ctx.lineTo(w, -r * 0.2)
  ctx.lineTo(0, r)
  ctx.lineTo(-w, -r * 0.2)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(-w, -r * 0.2)
  ctx.lineTo(w, -r * 0.2)
  ctx.moveTo(0, -r)
  ctx.lineTo(w * 0.3, -r * 0.2)
  ctx.lineTo(0, r)
  ctx.stroke()
  ctx.restore()
}

/** The wireframe glyph for each power-up, centred on x,y, ~r tall. Stroke only. */
export function drawPowerGlyph(ctx: CanvasRenderingContext2D, kind: PowerKind, x: number, y: number, r: number, a: number): void {
  const g = phosphorRgba
  ctx.save()
  ctx.translate(x, y)
  ctx.strokeStyle = g(a)
  ctx.fillStyle = g(0.2 * a)
  ctx.lineWidth = Math.max(1.2, r * 0.14)
  ctx.lineJoin = 'miter'
  ctx.beginPath()
  if (kind === 'shield') {
    ctx.moveTo(0, -r)
    ctx.lineTo(r * 0.85, -r * 0.6)
    ctx.lineTo(r * 0.85, r * 0.1)
    ctx.lineTo(0, r)
    ctx.lineTo(-r * 0.85, r * 0.1)
    ctx.lineTo(-r * 0.85, -r * 0.6)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(0, -r * 0.7)
    ctx.lineTo(0, r * 0.7)
    ctx.moveTo(-r * 0.55, -r * 0.1)
    ctx.lineTo(r * 0.55, -r * 0.1)
  } else if (kind === 'slow') {
    // hourglass: two bars and a bow-tie of sand
    ctx.moveTo(-r * 0.7, -r)
    ctx.lineTo(r * 0.7, -r)
    ctx.moveTo(-r * 0.7, r)
    ctx.lineTo(r * 0.7, r)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(-r * 0.55, -r)
    ctx.lineTo(r * 0.55, -r)
    ctx.lineTo(-r * 0.55, r)
    ctx.lineTo(r * 0.55, r)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(-r * 0.22, r * 0.78)
    ctx.lineTo(r * 0.22, r * 0.78)
  } else if (kind === 'magnet') {
    // horseshoe with two pole caps
    ctx.arc(0, r * 0.05, r * 0.62, 0, Math.PI)
    ctx.moveTo(r * 0.62, r * 0.05)
    ctx.lineTo(r * 0.62, -r * 0.8)
    ctx.moveTo(-r * 0.62, r * 0.05)
    ctx.lineTo(-r * 0.62, -r * 0.8)
    ctx.stroke()
    ctx.beginPath()
    ctx.rect(r * 0.38, -r, r * 0.48, r * 0.38)
    ctx.rect(-r * 0.86, -r, r * 0.48, r * 0.38)
    ctx.fill()
  } else {
    // wide gap: two wall edges with arrows pushing apart
    ctx.moveTo(-r, -r * 0.9)
    ctx.lineTo(r, -r * 0.9)
    ctx.moveTo(-r, r * 0.9)
    ctx.lineTo(r, r * 0.9)
    ctx.moveTo(0, -r * 0.1)
    ctx.lineTo(0, -r * 0.62)
    ctx.moveTo(-r * 0.28, -r * 0.34)
    ctx.lineTo(0, -r * 0.62)
    ctx.lineTo(r * 0.28, -r * 0.34)
    ctx.moveTo(0, r * 0.1)
    ctx.lineTo(0, r * 0.62)
    ctx.moveTo(-r * 0.28, r * 0.34)
    ctx.lineTo(0, r * 0.62)
    ctx.lineTo(r * 0.28, r * 0.34)
  }
  ctx.stroke()
  ctx.restore()
}

/** A floating power-up: glyph in a slowly turning hex frame. */
export function drawPowerPickup(ctx: CanvasRenderingContext2D, kind: PowerKind, x: number, y: number, now: number): void {
  const g = phosphorRgba
  const r = 17
  ctx.save()
  ctx.translate(x, y + Math.sin(now / 260) * 3)
  ctx.shadowColor = g(0.95)
  ctx.shadowBlur = 14
  ctx.strokeStyle = g(0.95)
  ctx.fillStyle = 'rgba(0,0,0,0.85)'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  for (let i = 0; i < 6; i++) {
    const t = now / 1400 + (i / 6) * Math.PI * 2
    ctx.lineTo(Math.cos(t) * (r + 6), Math.sin(t) * (r + 6))
  }
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.restore()
  drawPowerGlyph(ctx, kind, x, y + Math.sin(now / 260) * 3, r * 0.72, 1)
}

/** Wireframe ring round the heart while the shield is up. `breakT` 0..1 draws the break burst instead. */
export function drawShieldRing(ctx: CanvasRenderingContext2D, x: number, y: number, R: number, now: number, breakT = -1): void {
  const g = phosphorRgba
  ctx.save()
  ctx.translate(x, y)
  ctx.shadowColor = g(0.9)
  ctx.shadowBlur = 12
  const sides = 10
  const rad = breakT >= 0 ? R + 6 + breakT * 34 : R + 7 + Math.sin(now / 240) * 1.2
  const alpha = breakT >= 0 ? 1 - breakT : 0.95
  ctx.strokeStyle = g(alpha)
  ctx.lineWidth = 1.8
  ctx.rotate(now / (breakT >= 0 ? 150 : 900))
  ctx.beginPath()
  for (let i = 0; i <= sides; i++) {
    const t = (i / sides) * Math.PI * 2
    ctx.lineTo(Math.cos(t) * rad, Math.sin(t) * rad)
  }
  ctx.stroke()
  ctx.lineWidth = 1
  ctx.strokeStyle = g(alpha * 0.55)
  ctx.beginPath()
  for (let i = 0; i < sides; i++) {
    const t = (i / sides) * Math.PI * 2
    ctx.moveTo(Math.cos(t) * rad, Math.sin(t) * rad)
    ctx.lineTo(Math.cos(t) * (rad - 4), Math.sin(t) * (rad - 4))
  }
  ctx.stroke()
  ctx.restore()
}
