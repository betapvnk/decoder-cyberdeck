import { useEffect, useRef, useState } from 'react'
import { phosphorRgba } from '../../lib/skin'
import { readStored, writeStored } from '../../hooks/usePersistentState'

/**
 * ASCENT: Flappy-style climb. A residual wing glyph flies UP a vertical shaft.
 * Gravity pulls it down; tap the left or right half to flap up and that way.
 * Fracture barriers cross the shaft with one gap each.
 */

const BEST_KEY = 'decoder:v1:ascent-best'
const GRAVITY = 980
const FLAP_VY = 400
const FLAP_VX = 150
const SPACING = 190
const WALL = 14
const R = 9
const THICK = 12

type Barrier = { y: number; gap: number; width: number; passed: boolean }
type Phase = 'ready' | 'play' | 'dead'

function rng(seed: number) {
  let a = seed
  return () => {
    a = (a * 1664525 + 1013904223) >>> 0
    return a / 4294967296
  }
}

export function Ascent() {
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [score, setScore] = useState(0)
  const [best, setBest] = useState(() => readStored<number>(BEST_KEY, 0, (v): v is number => typeof v === 'number'))
  const [phase, setPhase] = useState<Phase>('ready')
  const flapRef = useRef<(dir: -1 | 0 | 1) => void>(() => {})

  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    let W = 0
    let H = 0
    let dpr = 1
    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1)
      W = wrap.clientWidth
      H = Math.round(Math.min(460, Math.max(320, W * 1.18)))
      canvas.width = Math.round(W * dpr)
      canvas.height = Math.round(H * dpr)
      canvas.style.height = `${H}px`
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(wrap)

    let st: Phase = 'ready'
    let x = 0
    let y = 0
    let vx = 0
    let vy = 0
    let cam = 0
    let flapT = 0
    let deadAt = 0
    let pts = 0
    let barriers: Barrier[] = []
    let rand = rng(1)

    const reset = () => {
      rand = rng((Date.now() & 0xffff) + 7)
      x = W / 2
      y = 120
      vx = 0
      vy = 0
      cam = 0
      pts = 0
      barriers = []
      for (let i = 1; i <= 6; i++) addBarrier(120 + i * SPACING + 80)
      setScore(0)
    }
    const addBarrier = (by: number) => {
      const width = Math.max(78, 118 - pts * 2)
      const margin = WALL + width / 2 + 8
      barriers.push({ y: by, gap: margin + rand() * Math.max(1, W - 2 * margin), width, passed: false })
    }
    reset()

    flapRef.current = (dir) => {
      if (st === 'dead') {
        if (performance.now() - deadAt < 450) return
        reset()
        st = 'ready'
        setPhase('ready')
      }
      if (st === 'ready') {
        st = 'play'
        setPhase('play')
      }
      vy = FLAP_VY
      vx = dir * FLAP_VX
      flapT = performance.now()
    }

    const die = () => {
      st = 'dead'
      deadAt = performance.now()
      setPhase('dead')
      setBest((b) => {
        const nb = Math.max(b, pts)
        if (nb !== b) writeStored(BEST_KEY, nb)
        return nb
      })
    }

    let raf = 0
    let last = performance.now()
    const loop = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000)
      last = now
      if (st === 'play') {
        vy -= GRAVITY * dt
        vx *= Math.pow(0.12, dt)
        x += vx * dt
        y += vy * dt
        if (x < WALL + R) {
          x = WALL + R
          vx = Math.abs(vx) * 0.5
        }
        if (x > W - WALL - R) {
          x = W - WALL - R
          vx = -Math.abs(vx) * 0.5
        }
        cam = Math.max(cam, y - H * 0.42)
        for (const b of barriers) {
          if (Math.abs(y - b.y) < THICK / 2 + R && Math.abs(x - b.gap) > b.width / 2 - R) die()
          if (!b.passed && y - R > b.y + THICK / 2) {
            b.passed = true
            pts += 1
            setScore(pts)
          }
        }
        if (y - cam < -R * 2) die()
        while (barriers.length && barriers[0]!.y < cam - 40) barriers.shift()
        while (barriers.length < 7) addBarrier((barriers[barriers.length - 1]?.y ?? cam) + SPACING)
      } else if (st === 'ready') {
        y = 120 + Math.sin(now / 300) * 6
      }
      draw(now)
      raf = requestAnimationFrame(loop)
    }

    const sy = (wy: number) => H - (wy - cam)

    const draw = (now: number) => {
      const g = (a: number) => phosphorRgba(a)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.fillStyle = '#000'
      ctx.fillRect(0, 0, W, H)
      ctx.shadowColor = g(0.9)
      ctx.shadowBlur = 4
      ctx.lineWidth = 1
      // shaft grid scrolling with the camera
      ctx.strokeStyle = g(0.12)
      const step = 32
      const off = cam % step
      for (let yy = H + off; yy > -step; yy -= step) {
        ctx.beginPath()
        ctx.moveTo(WALL, yy)
        ctx.lineTo(W - WALL, yy)
        ctx.stroke()
      }
      for (let xx = WALL + step; xx < W - WALL; xx += step) {
        ctx.beginPath()
        ctx.moveTo(xx, 0)
        ctx.lineTo(xx, H)
        ctx.stroke()
      }
      // fracture walls on both sides
      for (const side of [0, 1]) {
        ctx.strokeStyle = g(0.85)
        ctx.lineWidth = 1.4
        ctx.beginPath()
        const base = side ? W - WALL : WALL
        for (let yy = -20; yy <= H + 20; yy += 10) {
          const wy = cam + (H - yy)
          const jag = ((Math.floor(wy / 10) * 2654435761) >>> 0) % 7
          const xx = base + (side ? 1 : -1) * (jag - 3) * 0.9
          if (yy === -20) ctx.moveTo(xx, yy)
          else ctx.lineTo(xx, yy)
        }
        ctx.stroke()
        ctx.fillStyle = g(0.05)
        ctx.fillRect(side ? W - WALL : 0, 0, WALL, H)
      }
      // barriers
      ctx.lineWidth = 1.3
      for (const b of barriers) {
        const yy = sy(b.y)
        if (yy < -20 || yy > H + 20) continue
        const gl = b.gap - b.width / 2
        const gr = b.gap + b.width / 2
        for (const [x0, x1] of [
          [WALL, gl],
          [gr, W - WALL],
        ] as const) {
          ctx.fillStyle = '#000'
          ctx.fillRect(x0, yy - THICK / 2, x1 - x0, THICK)
          ctx.strokeStyle = g(0.95)
          ctx.strokeRect(x0, yy - THICK / 2, x1 - x0, THICK)
          // crack marks
          ctx.strokeStyle = g(0.5)
          ctx.beginPath()
          for (let xx = x0 + 9; xx < x1 - 6; xx += 17) {
            ctx.moveTo(xx, yy - THICK / 2)
            ctx.lineTo(xx + 4, yy)
            ctx.lineTo(xx + 1, yy + THICK / 2)
          }
          ctx.stroke()
        }
        // gap edge glyphs
        ctx.fillStyle = g(0.8)
        ctx.font = '9px "Share Tech Mono", monospace'
        ctx.textAlign = 'center'
        ctx.fillText('▼', gl - 6, yy + 3)
        ctx.fillText('▼', gr + 6, yy + 3)
      }
      // the wing glyph
      const px = x
      const py = sy(y)
      const flap = Math.max(0, 1 - (now - flapT) / 220)
      const spread = 0.35 + flap * 0.9 + (st === 'ready' ? Math.sin(now / 160) * 0.3 : 0)
      ctx.strokeStyle = g(1)
      ctx.lineWidth = 1.8
      ctx.shadowBlur = 10
      ctx.beginPath()
      for (const s of [-1, 1]) {
        ctx.moveTo(px, py)
        ctx.lineTo(px + s * 13, py + 4 - spread * 9)
        ctx.lineTo(px + s * 7, py + 2)
        ctx.lineTo(px + s * 15, py + 7 - spread * 4)
      }
      ctx.moveTo(px, py - 8)
      ctx.lineTo(px, py + 8)
      ctx.stroke()
      ctx.fillStyle = g(1)
      ctx.fillRect(px - 2, py - 10, 4, 4)
      ctx.shadowBlur = 0
      // residue trail
      if (st === 'play') {
        ctx.fillStyle = g(0.35)
        for (let i = 1; i < 5; i++) ctx.fillRect(px - 1 - vx * 0.01 * i, py + 10 + i * 6, 2, 2)
      }
    }
    raf = requestAnimationFrame(loop)

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') flapRef.current(-1)
      else if (e.key === 'ArrowRight') flapRef.current(1)
      else if (e.key === ' ' || e.key === 'ArrowUp') flapRef.current(0)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  return (
    <div className="ascent">
      <div className="ascent-hud">
        <span>ALT {String(score).padStart(3, '0')}</span>
        <span>BEST {String(best).padStart(3, '0')}</span>
      </div>
      <div
        ref={wrapRef}
        className="ascent-shaft"
        role="button"
        tabIndex={0}
        aria-label="ASCENT. Tap the left or right side to flap."
        onPointerDown={(e) => {
          e.preventDefault()
          const r = e.currentTarget.getBoundingClientRect()
          const rel = (e.clientX - r.left) / r.width
          flapRef.current(rel < 0.4 ? -1 : rel > 0.6 ? 1 : 0)
        }}
      >
        <canvas ref={canvasRef} className="ascent-canvas" />
        {phase !== 'play' ? (
          <div className="ascent-overlay">
            {phase === 'ready' ? (
              <>
                <p className="ascent-title">ASCENT</p>
                <p>TAP LEFT / RIGHT TO FLAP THAT WAY</p>
                <p>TAP CENTRE TO FLAP STRAIGHT UP</p>
                <p className="ascent-blink">TAP TO LAUNCH</p>
              </>
            ) : (
              <>
                <p className="ascent-title">SIGNAL LOST</p>
                <p>
                  ALT {score} · BEST {best}
                </p>
                <p className="ascent-blink">TAP TO RETRY</p>
              </>
            )}
          </div>
        ) : null}
      </div>
    </div>
  )
}
