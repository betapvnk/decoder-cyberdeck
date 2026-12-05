import { useEffect, useRef, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'

export function PulseTool() {
  const reduced = usePrefersReducedMotion()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [bpm, setBpm] = useState(72)
  const bpmRef = useRef(72)
  const taps = useRef<number[]>([])
  bpmRef.current = bpm

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    let raf = 0
    let running = true
    const loop = (now: number) => {
      if (!running) return
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr)
        canvas.height = Math.round(h * dpr)
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      ctx.strokeStyle = 'rgba(57,255,20,0.18)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(0, h / 2)
      ctx.lineTo(w, h / 2)
      ctx.stroke()
      ctx.strokeStyle = '#39ff14'
      ctx.lineWidth = 1.6
      ctx.beginPath()
      const period = 60000 / Math.max(30, bpmRef.current)
      for (let x = 0; x <= w; x += 1) {
        const t = (reduced ? 0 : now) / period + x / w
        const beat = pulseWave(t % 1)
        const y = h / 2 - beat * (h * 0.38)
        if (x === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.stroke()
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      running = false
      cancelAnimationFrame(raf)
    }
  }, [reduced])

  const onTap = () => {
    const now = performance.now()
    const recent = taps.current.filter((t) => now - t < 4000)
    recent.push(now)
    taps.current = recent
    if (recent.length >= 2) {
      const spans = recent.slice(1).map((t, i) => t - recent[i]!)
      const avg = spans.reduce((a, b) => a + b, 0) / spans.length
      setBpm(Math.round(clampBpm(60000 / avg)))
    }
  }

  return (
    <div className="tool-body">
      <canvas className="tool-canvas" ref={canvasRef} aria-label="Pulse trace" />
      <p className="tool-readout">
        <span className="tool-readout-num">{bpm}</span> BPM
      </p>
      <div className="ui-row">
        <Button onClick={onTap}>TAP TO SYNC</Button>
        <Button variant="ghost" onClick={() => { taps.current = []; setBpm(72) }}>
          RESET
        </Button>
      </div>
    </div>
  )
}

function pulseWave(p: number): number {
  if (p < 0.08) return p / 0.08
  if (p < 0.16) return 1 - (p - 0.08) / 0.08
  if (p < 0.22) return ((p - 0.16) / 0.06) * 0.35
  if (p < 0.3) return 0.35 - ((p - 0.22) / 0.08) * 0.35
  return 0
}

function clampBpm(n: number): number {
  return Math.min(180, Math.max(40, n))
}
