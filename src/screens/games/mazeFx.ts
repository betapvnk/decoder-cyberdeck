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
  | { kind: 'hack'; hack: 'overload' | 'firewall' | 'scan' | 'leech' | 'emp'; a: Pt; from: Pt; name: string }

type Live = { spec: FxSpec; t0: number; dur: number; seed: number }

const DUR: Record<FxSpec['kind'], number> = {
  tracer: 360,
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
  hack: 760,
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
        const dx = bx - ax
        const dy = by - ay
        const len = Math.hypot(dx, dy) || 1
        const nx = -dy / len
        const ny = dx / len
        // muzzle star plus a short flash cone
        if (p < 0.45) {
          const k = 1 - p / 0.45
          ctx.fillStyle = c(k)
          ctx.beginPath()
          for (let i = 0; i < 12; i++) {
            const ang = (i / 12) * Math.PI * 2
            const rr = i % 2 ? 5 : 22 * k
            ctx.lineTo(ax + Math.cos(ang) * rr, ay + Math.sin(ang) * rr)
          }
          ctx.fill()
          ctx.beginPath()
          ctx.moveTo(ax + nx * 6, ay + ny * 6)
          ctx.lineTo(ax + dx * 0.12, ay + dy * 0.12)
          ctx.lineTo(ax - nx * 6, ay - ny * 6)
          ctx.fillStyle = c(0.35 * k)
          ctx.fill()
        }
        // the trail: a soft glow under a thin core, fading from the muzzle out
        const t0 = Math.min(1, p * 2.2)
        const t1 = Math.max(0, t0 - 0.6)
        const tail = 1 - p
        ctx.lineCap = 'round'
        ctx.shadowColor = c(1)
        ctx.shadowBlur = 10
        ctx.strokeStyle = c(0.4 * tail)
        ctx.lineWidth = 8
        ctx.beginPath()
        ctx.moveTo(ax + dx * t1, ay + dy * t1)
        ctx.lineTo(ax + dx * t0, ay + dy * t0)
        ctx.stroke()
        ctx.shadowBlur = 0
        ctx.strokeStyle = c(0.45 * tail)
        ctx.lineWidth = 1.2
        ctx.beginPath()
        ctx.moveTo(ax, ay)
        ctx.lineTo(ax + dx * t0, ay + dy * t0)
        ctx.stroke()
        ctx.strokeStyle = c(1)
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.moveTo(ax + dx * Math.max(t1, t0 - 0.3), ay + dy * Math.max(t1, t0 - 0.3))
        ctx.lineTo(ax + dx * t0, ay + dy * t0)
        ctx.stroke()
        // bright slug at the head
        if (t0 < 1) {
          const hx = ax + dx * t0
          const hy = ay + dy * t0
          ctx.fillStyle = c(1)
          ctx.beginPath()
          ctx.moveTo(hx + (dx / len) * 6, hy + (dy / len) * 6)
          ctx.lineTo(hx + nx * 2.5, hy + ny * 2.5)
          ctx.lineTo(hx - (dx / len) * 10, hy - (dy / len) * 10)
          ctx.lineTo(hx - nx * 2.5, hy - ny * 2.5)
          ctx.fill()
        } else {
          // impact: a spark burst and a ring where it lands
          const q = Math.min(1, (p - 1 / 2.2) / (1 - 1 / 2.2))
          ctx.strokeStyle = c(1 - q)
          ctx.lineWidth = 1.5
          for (let i = 0; i < 8; i++) {
            const ang = (i / 8) * Math.PI * 2 + 0.3
            const r0 = 3 + q * 6
            const r1 = 6 + q * 16
            ctx.beginPath()
            ctx.moveTo(bx + Math.cos(ang) * r0, by + Math.sin(ang) * r0)
            ctx.lineTo(bx + Math.cos(ang) * r1, by + Math.sin(ang) * r1)
            ctx.stroke()
          }
          ctx.beginPath()
          ctx.arc(bx, by, 4 + q * 12, 0, Math.PI * 2)
          ctx.stroke()
        }
        ctx.lineCap = 'butt'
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
      case 'hack': {
        this.drawHack(ctx, spec, p, l.seed)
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

  /** Hacks: a glitch burst across the view, the hack's name, and its own signature. */
  private drawHack(ctx: CanvasRenderingContext2D, spec: Extract<FxSpec, { kind: 'hack' }>, p: number, seed: number) {
    const c = this.rgba
    const { w, h } = this
    const k = 1 - p
    // the glitch re-rolls a few times per cast, so it stutters like a bad signal
    const g = rng(seed + Math.floor(p * 14) * 977)
    if (p < 0.55) {
      for (let i = 0; i < 9; i++) {
        const y = g() * h
        const bh = 2 + g() * 9
        ctx.fillStyle = c((0.1 + g() * 0.3) * k)
        ctx.fillRect((g() - 0.3) * w * 0.5, y, w * (0.3 + g() * 0.8), bh)
      }
      ctx.font = '10px "Share Tech Mono", ui-monospace, monospace'
      ctx.fillStyle = c(0.55 * k)
      for (let i = 0; i < 10; i++) ctx.fillText((g() * 0xffff).toString(16).toUpperCase().padStart(4, '0'), g() * w, g() * h)
    }
    // the name, with a split-channel ghost
    ctx.font = 'bold 22px "Share Tech Mono", ui-monospace, monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const jx = (g() - 0.5) * 6 * k
    ctx.fillStyle = c(0.35 * k)
    ctx.fillText(`> ${spec.name}`, w / 2 + 3 + jx, h * 0.24 + 1)
    ctx.fillStyle = c(Math.min(1, 1.4 * k))
    ctx.fillText(`> ${spec.name}`, w / 2 + jx, h * 0.24)
    const [ax, ay] = spec.a
    const [fx, fy] = spec.from
    const bolt = (alpha: number, width: number, segs = 9) => {
      ctx.strokeStyle = c(alpha)
      ctx.lineWidth = width
      ctx.beginPath()
      ctx.moveTo(fx, fy)
      for (let i = 1; i < segs; i++) {
        const t = i / segs
        ctx.lineTo(fx + (ax - fx) * t + (g() - 0.5) * 26, fy + (ay - fy) * t + (g() - 0.5) * 14)
      }
      ctx.lineTo(ax, ay)
      ctx.stroke()
    }
    switch (spec.hack) {
      case 'overload': {
        if (p < 0.6) {
          bolt(0.9 * k, 2.5)
          bolt(0.4 * k, 1)
        }
        ctx.strokeStyle = c(k)
        ctx.lineWidth = 2
        for (let i = 0; i < 3; i++) {
          ctx.beginPath()
          ctx.arc(ax, ay, 8 + i * 9 + p * 24, 0, Math.PI * 2)
          ctx.stroke()
        }
        break
      }
      case 'leech': {
        if (p < 0.5) bolt(0.6 * k, 1.5, 6)
        // motes flow from the target back to you
        for (let i = 0; i < 18; i++) {
          const t = (p * 1.6 + i / 18) % 1
          const wob = Math.sin(i * 2.3 + p * 9) * 18 * (1 - t)
          const x = ax + (fx - ax) * t + wob
          const y = ay + (fy - ay) * t
          ctx.fillStyle = c(k * (0.5 + 0.5 * t))
          ctx.fillRect(x - 2, y - 2, 4, 4)
        }
        break
      }
      case 'emp': {
        for (let i = 0; i < 3; i++) {
          const q = Math.max(0, p - i * 0.12)
          ctx.strokeStyle = c((1 - q) * 0.9)
          ctx.lineWidth = 3 - i
          ctx.beginPath()
          ctx.ellipse(ax, ay, q * w * 0.9, q * h * 0.6, 0, 0, Math.PI * 2)
          ctx.stroke()
        }
        if (p < 0.15) {
          ctx.fillStyle = c(0.5 * (1 - p / 0.15))
          ctx.fillRect(0, 0, w, h)
        }
        break
      }
      case 'firewall': {
        // a hex lattice snaps up in front of you
        const r = 16
        ctx.strokeStyle = c(0.6 * k)
        ctx.lineWidth = 1.2
        for (let row = 0; row * r * 1.5 < h + r; row++) {
          for (let col = 0; col * r * 1.75 < w + r; col++) {
            const cx = col * r * 1.75 + (row % 2 ? r * 0.87 : 0)
            const cy = row * r * 1.5
            if (g() < 0.25) continue
            ctx.beginPath()
            for (let i = 0; i < 6; i++) {
              const ang = Math.PI / 6 + (i * Math.PI) / 3
              const x = cx + Math.cos(ang) * r * 0.9
              const y = cy + Math.sin(ang) * r * 0.9
              if (i) ctx.lineTo(x, y)
              else ctx.moveTo(x, y)
            }
            ctx.closePath()
            ctx.stroke()
          }
        }
        break
      }
      case 'scan': {
        const x = w * p
        ctx.strokeStyle = c(k)
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(x, 0)
        ctx.lineTo(x, h)
        ctx.stroke()
        ctx.fillStyle = c(0.1 * k)
        ctx.fillRect(0, 0, x, h)
        ctx.strokeStyle = c(0.25 * k)
        ctx.lineWidth = 1
        for (let gx = 0; gx < x; gx += 22) {
          ctx.beginPath()
          ctx.moveTo(gx, 0)
          ctx.lineTo(gx, h)
          ctx.stroke()
        }
        break
      }
    }
  }
}
