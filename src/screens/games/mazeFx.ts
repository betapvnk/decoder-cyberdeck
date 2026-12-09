/**
 * UNDERGRID effects layer: a transparent canvas over the maze view. Short-lived effects
 * (muzzle flashes, beams, sparks, damage numbers, dissolves) animate with
 * requestAnimationFrame only while something is alive, so an idle maze costs nothing.
 */
type Pt = [number, number]

export type FxSpec =
  | { kind: 'tracer'; a: Pt; b: Pt }
  | { kind: 'laser'; a: Pt; b: Pt }
  | { kind: 'beam'; a: Pt; b: Pt; width: number }
  | { kind: 'orb'; a: Pt; b: Pt }
  | { kind: 'sparks'; a: Pt }
  | { kind: 'vortex'; a: Pt; r: number }
  | { kind: 'ring'; a: Pt; r: number }
  | { kind: 'num'; a: Pt; text: string }
  | { kind: 'dissolve'; a: Pt; r: number }
  | { kind: 'clear'; a: Pt; r: number }
  | { kind: 'hurt' }
  | { kind: 'sweep' }

type Live = { spec: FxSpec; t0: number; dur: number; seed: number }

const DUR: Record<FxSpec['kind'], number> = {
  tracer: 240,
  laser: 260,
  beam: 520,
  orb: 260,
  sparks: 380,
  vortex: 1100,
  ring: 280,
  num: 800,
  dissolve: 950,
  clear: 700,
  hurt: 340,
  sweep: 800,
}

function rng(seed: number) {
  let s = seed >>> 0 || 1
  return () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    return (s >>> 0) / 4294967296
  }
}

export class MazeFx {
  private live: Live[] = []
  private raf = 0
  private w = 0
  private h = 0
  private dpr = 1
  private canvas: HTMLCanvasElement
  private rgba: (a: number) => string

  constructor(canvas: HTMLCanvasElement, rgba: (a: number) => string) {
    this.canvas = canvas
    this.rgba = rgba
  }

  resize(w: number, h: number, dpr: number) {
    this.w = w
    this.h = h
    this.dpr = dpr
    this.canvas.width = Math.round(w * dpr)
    this.canvas.height = Math.round(h * dpr)
  }

  add(spec: FxSpec, delay = 0) {
    // ?mazedbg screenshots can slow effects down via window.__mazeFxSlow
    const slow = Number((globalThis as { __mazeFxSlow?: number }).__mazeFxSlow) || 1
    this.live.push({ spec, t0: performance.now() + delay * slow, dur: DUR[spec.kind] * slow, seed: (Math.random() * 1e9) | 0 })
    if (this.live.length > 40) this.live.shift()
    if (!this.raf) this.raf = requestAnimationFrame(this.tick)
  }

  clear() {
    this.live = []
  }

  get busy() {
    return this.live.length > 0
  }

  dispose() {
    if (this.raf) cancelAnimationFrame(this.raf)
    this.raf = 0
    this.live = []
  }

  private tick = (now: number) => {
    const ctx = this.canvas.getContext('2d')
    if (!ctx) return
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    ctx.clearRect(0, 0, this.w, this.h)
    this.live = this.live.filter((l) => now - l.t0 < l.dur)
    for (const l of this.live) {
      const p = (now - l.t0) / l.dur
      if (p < 0) continue
      this.draw(ctx, l, p)
    }
    this.raf = this.live.length ? requestAnimationFrame(this.tick) : 0
    if (!this.raf) ctx.clearRect(0, 0, this.w, this.h)
  }

  private draw(ctx: CanvasRenderingContext2D, l: Live, p: number) {
    const { spec } = l
    const c = this.rgba
    const r = rng(l.seed)
    ctx.save()
    ctx.lineCap = 'round'
    switch (spec.kind) {
      case 'tracer': {
        const [ax, ay] = spec.a
        const [bx, by] = spec.b
        // muzzle star
        if (p < 0.5) {
          ctx.fillStyle = c(1 - p * 2)
          ctx.beginPath()
          for (let i = 0; i < 10; i++) {
            const ang = (i / 10) * Math.PI * 2
            const rr = i % 2 ? 5 : 18 * (1 - p)
            ctx.lineTo(ax + Math.cos(ang) * rr, ay + Math.sin(ang) * rr)
          }
          ctx.fill()
        }
        // faint trail plus a short streak travelling down the line
        ctx.strokeStyle = c(0.4 * (1 - p))
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.moveTo(ax, ay)
        ctx.lineTo(bx, by)
        ctx.stroke()
        const t0 = Math.min(1, p * 1.6)
        const t1 = Math.max(0, t0 - 0.35)
        ctx.strokeStyle = c(0.95)
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.moveTo(ax + (bx - ax) * t1, ay + (by - ay) * t1)
        ctx.lineTo(ax + (bx - ax) * t0, ay + (by - ay) * t0)
        ctx.stroke()
        break
      }
      case 'laser': {
        const [ax, ay] = spec.a
        const [bx, by] = spec.b
        const k = 1 - p
        ctx.strokeStyle = c(0.35 * k)
        ctx.lineWidth = 14 * k + 3
        ctx.beginPath()
        ctx.moveTo(ax, ay)
        ctx.lineTo(bx, by)
        ctx.stroke()
        ctx.strokeStyle = c(k)
        ctx.lineWidth = 4
        ctx.stroke()
        ctx.strokeStyle = `rgba(255,255,255,${(0.85 * k).toFixed(2)})`
        ctx.lineWidth = 1
        ctx.stroke()
        // scorch flare at the far end
        ctx.fillStyle = c(0.8 * k)
        ctx.beginPath()
        ctx.arc(bx, by, 5 + 6 * p, 0, Math.PI * 2)
        ctx.fill()
        break
      }
      case 'beam': {
        const [ax, ay] = spec.a
        const [bx, by] = spec.b
        const k = p < 0.15 ? p / 0.15 : 1 - (p - 0.15) / 0.85
        const len = Math.hypot(bx - ax, by - ay)
        const nx = -(by - ay) / len
        const ny = (bx - ax) / len
        const steps = 28
        for (const [wv, alpha, lw] of [
          [1, 0.3, spec.width * 1.6],
          [1, 0.85, spec.width * 0.55],
          [-0.6, 0.6, 1.5],
        ] as const) {
          ctx.strokeStyle = c(alpha * k)
          ctx.lineWidth = lw * (0.5 + 0.5 * k)
          ctx.beginPath()
          for (let i = 0; i <= steps; i++) {
            const t = i / steps
            const amp = spec.width * 0.6 * Math.sin(t * Math.PI) * wv
            const off = Math.sin(t * 14 - p * 40) * amp
            const x = ax + (bx - ax) * t + nx * off
            const y = ay + (by - ay) * t + ny * off
            if (i) ctx.lineTo(x, y)
            else ctx.moveTo(x, y)
          }
          ctx.stroke()
        }
        break
      }
      case 'orb': {
        const [ax, ay] = spec.a
        const [bx, by] = spec.b
        const x = ax + (bx - ax) * p
        const y = ay + (by - ay) * p
        ctx.strokeStyle = c(1)
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.arc(x, y, 8 * (1 - p * 0.6), 0, Math.PI * 2)
        ctx.stroke()
        ctx.fillStyle = '#000'
        ctx.fill()
        break
      }
      case 'sparks': {
        const [ax, ay] = spec.a
        for (let i = 0; i < 22; i++) {
          const ang = -Math.PI * (0.05 + r() * 0.9)
          const sp = 40 + r() * 110
          const x = ax + Math.cos(ang) * sp * p
          const y = ay + Math.sin(ang) * sp * p + 120 * p * p
          ctx.strokeStyle = c(1 - p)
          ctx.lineWidth = 1.5
          ctx.beginPath()
          ctx.moveTo(x, y)
          ctx.lineTo(x - Math.cos(ang) * 6, y - Math.sin(ang) * 6)
          ctx.stroke()
        }
        // tooth flicker
        ctx.fillStyle = c(0.25 * (1 - p))
        ctx.fillRect(ax - 30, ay - 8, 60, 16)
        break
      }
      case 'vortex': {
        const [ax, ay] = spec.a
        // grows, spins, then collapses to a point with a flash
        const grow = p < 0.7 ? Math.min(1, p / 0.25) : 1 - (p - 0.7) / 0.3
        const R = spec.r * grow
        ctx.fillStyle = `rgba(0,0,0,${(0.85 * grow).toFixed(2)})`
        ctx.beginPath()
        ctx.arc(ax, ay, R * 0.45, 0, Math.PI * 2)
        ctx.fill()
        for (let arm = 0; arm < 5; arm++) {
          ctx.strokeStyle = c(0.85 * grow)
          ctx.lineWidth = 1.6
          ctx.beginPath()
          for (let i = 0; i <= 24; i++) {
            const t = i / 24
            const ang = arm * ((Math.PI * 2) / 5) + t * 4.2 + p * 14
            const rr = R * (1 - t * 0.8)
            const x = ax + Math.cos(ang) * rr
            const y = ay + Math.sin(ang) * rr * 0.6
            if (i) ctx.lineTo(x, y)
            else ctx.moveTo(x, y)
          }
          ctx.stroke()
        }
        ctx.strokeStyle = c(grow)
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.ellipse(ax, ay, R * 0.45, R * 0.27, 0, 0, Math.PI * 2)
        ctx.stroke()
        // debris pulled in
        for (let i = 0; i < 16; i++) {
          const ang = r() * Math.PI * 2 + p * 6
          const d = spec.r * 1.4 * (1 - ((p * 2 + r()) % 1))
          ctx.fillStyle = c(0.8)
          ctx.fillRect(ax + Math.cos(ang) * d, ay + Math.sin(ang) * d * 0.6, 2, 2)
        }
        if (p > 0.9) {
          ctx.fillStyle = c((1 - p) * 10)
          ctx.beginPath()
          ctx.arc(ax, ay, 4 + (p - 0.9) * 300, 0, Math.PI * 2)
          ctx.fill()
        }
        break
      }
      case 'ring': {
        const [ax, ay] = spec.a
        ctx.strokeStyle = c(1 - p)
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.arc(ax, ay, spec.r * (0.4 + p), 0, Math.PI * 2)
        ctx.stroke()
        ctx.fillStyle = c(0.35 * (1 - p))
        ctx.fill()
        break
      }
      case 'num': {
        const [ax, ay] = spec.a
        ctx.font = 'bold 15px "Share Tech Mono", ui-monospace, monospace'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        const y = ay - 26 * p
        ctx.lineWidth = 3
        ctx.strokeStyle = `rgba(0,0,0,${(1 - p).toFixed(2)})`
        ctx.strokeText(spec.text, ax, y)
        ctx.fillStyle = c(1 - p * p)
        ctx.fillText(spec.text, ax, y)
        break
      }
      case 'dissolve':
      case 'clear': {
        const [ax, ay] = spec.a
        const n = spec.kind === 'dissolve' ? 34 : 26
        for (let i = 0; i < n; i++) {
          const ox = (r() - 0.5) * spec.r * 1.2
          const oy = -r() * spec.r * (spec.kind === 'dissolve' ? 1.4 : 1)
          const vx = (r() - 0.5) * 40
          const vy = spec.kind === 'dissolve' ? -20 - r() * 40 : 30 + r() * 40
          const sz = 1.5 + r() * 3
          const x = ax + ox + vx * p
          const y = ay + oy + vy * p
          ctx.fillStyle = c((1 - p) * (0.5 + r() * 0.5))
          // glitch blocks: some cells smear horizontally
          ctx.fillRect(x, y, r() < 0.25 ? sz * 4 : sz, sz)
        }
        if (spec.kind === 'dissolve' && p < 0.3) {
          ctx.strokeStyle = c(1 - p / 0.3)
          ctx.lineWidth = 1
          for (let i = 0; i < 4; i++) {
            const y = ay - r() * spec.r
            ctx.beginPath()
            ctx.moveTo(ax - spec.r * 0.6, y)
            ctx.lineTo(ax + spec.r * 0.6, y)
            ctx.stroke()
          }
        }
        break
      }
      case 'hurt': {
        const k = 1 - p
        ctx.strokeStyle = c(0.7 * k)
        ctx.lineWidth = 10
        ctx.strokeRect(0, 0, this.w, this.h)
        ctx.fillStyle = c(0.12 * k)
        ctx.fillRect(0, 0, this.w, this.h)
        for (let i = 0; i < 5; i++) {
          const y = r() * this.h
          ctx.fillStyle = c(0.25 * k)
          ctx.fillRect(0, y, this.w, 2 + r() * 3)
        }
        break
      }
      case 'sweep': {
        const y = this.h * p
        ctx.fillStyle = c(0.12 * (1 - p))
        ctx.fillRect(0, 0, this.w, y)
        ctx.strokeStyle = c(1 - p * 0.5)
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(this.w, y)
        ctx.stroke()
        break
      }
    }
    ctx.restore()
  }
}
