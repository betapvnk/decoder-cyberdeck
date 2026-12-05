import { useEffect, useRef } from 'react'
import { SAMPLE_SCOPE } from '../data/sample'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'

export function Scope() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const reduced = usePrefersReducedMotion()

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let raf = 0
    const started = performance.now()

    const paint = (time: number) => {
      const dpr = window.devicePixelRatio || 1
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      const w = Math.max(1, Math.floor(width * dpr))
      const h = Math.max(1, Math.floor(height * dpr))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.fillStyle = '#000000'
      ctx.fillRect(0, 0, width, height)

      drawGrid(ctx, width, height)

      const t = (time - started) / 1000
      ctx.beginPath()
      ctx.lineWidth = 1.5
      ctx.strokeStyle = '#39ff14'
      ctx.shadowColor = 'rgba(57, 255, 20, 0.7)'
      ctx.shadowBlur = 8
      for (let x = 0; x <= width; x += 1) {
        const u = x / width
        const y =
          height * 0.5 +
          Math.sin(u * Math.PI * 6 + t * 2.4) * height * 0.18 +
          Math.sin(u * Math.PI * 17 + t * 4.1) * height * 0.07 +
          Math.sin(u * Math.PI * 3.2 - t * 1.3) * height * 0.05
        if (x === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.stroke()
      ctx.shadowBlur = 0

      // sweep cursor
      if (!reduced) {
        const sweepX = ((t * 80) % width)
        const grad = ctx.createLinearGradient(sweepX - 40, 0, sweepX, 0)
        grad.addColorStop(0, 'rgba(57,255,20,0)')
        grad.addColorStop(1, 'rgba(57,255,20,0.18)')
        ctx.fillStyle = grad
        ctx.fillRect(sweepX - 40, 0, 40, height)
        ctx.fillStyle = 'rgba(57,255,20,0.8)'
        ctx.fillRect(sweepX, 0, 1.5, height)
      }

      if (!reduced) raf = requestAnimationFrame(paint)
    }

    paint(performance.now())
    return () => cancelAnimationFrame(raf)
  }, [reduced])

  return (
    <section className="screen">
      <h1 className="screen-title">
        SCOPE <span className="tag">{SAMPLE_SCOPE.channel}  /  {SAMPLE_SCOPE.window}</span>
      </h1>
      <div className="scope-frame">
        <canvas ref={canvasRef} aria-label="Oscilloscope waveform" />
      </div>
      <p className="todo-note">
        TODO: feed the trace from a real sample buffer (audio, radio, or probe
        ADC). The waveform and sweep are synthetic sample data.
      </p>
    </section>
  )
}

function drawGrid(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
) {
  ctx.save()
  ctx.shadowBlur = 0
  ctx.lineWidth = 1
  ctx.strokeStyle = 'rgba(57, 255, 20, 0.14)'
  const cols = 8
  const rows = 6
  ctx.beginPath()
  for (let i = 0; i <= cols; i += 1) {
    const x = (width / cols) * i
    ctx.moveTo(x, 0)
    ctx.lineTo(x, height)
  }
  for (let j = 0; j <= rows; j += 1) {
    const y = (height / rows) * j
    ctx.moveTo(0, y)
    ctx.lineTo(width, y)
  }
  ctx.stroke()
  ctx.strokeStyle = 'rgba(57, 255, 20, 0.35)'
  ctx.beginPath()
  ctx.moveTo(0, height / 2)
  ctx.lineTo(width, height / 2)
  ctx.stroke()
  ctx.restore()
}
