import { useEffect, useRef, useState } from 'react'
import { phosphorRgba } from '../lib/skin'
import { GuideButton } from '../components/GuideButton'
import { GuidePanel } from '../components/GuidePanel'
import { useGuide } from '../hooks/useGuide'
import { Slider } from '../components/ui/Slider'
import { Toggle } from '../components/ui/Toggle'
import { SAMPLE_SPECTRUM } from '../data/sample'
import { useMicAnalyser } from '../hooks/useMicAnalyser'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { clamp } from '../lib/telemetry'

export function Spectrum() {
  const guide = useGuide('spectrum')
  const reduced = usePrefersReducedMotion()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [bands, setBands] = useState<number>(SAMPLE_SPECTRUM.bands)
  const [decay, setDecay] = useState<number>(SAMPLE_SPECTRUM.decay)
  const [micOn, setMicOn] = useState(false)
  const mic = useMicAnalyser(micOn)
  const bandsRef = useRef(bands)
  const decayRef = useRef(decay)
  const micRef = useRef(mic)
  bandsRef.current = bands
  decayRef.current = decay
  micRef.current = mic

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const freqBuf = new Uint8Array(Math.max(1, mic.fftSize / 2))
    const peaks: number[] = []
    const levels: number[] = []
    let raf = 0
    let running = true

    const draw = (now: number) => {
      if (!running) return
      const t = reduced ? 0 : now
      const n = bandsRef.current
      while (levels.length < n) {
        levels.push(0)
        peaks.push(0)
      }
      if (levels.length > n) {
        levels.length = n
        peaks.length = n
      }

      const useMic = micRef.current.active
      if (useMic && freqBuf.length === micRef.current.fftSize / 2 && micRef.current.getFrequency(freqBuf)) {
        for (let i = 0; i < n; i += 1) {
          const start = Math.floor((i / n) * freqBuf.length * 0.6)
          const end = Math.max(start + 1, Math.floor(((i + 1) / n) * freqBuf.length * 0.6))
          let sum = 0
          for (let k = start; k < end; k += 1) sum += freqBuf[k] ?? 0
          levels[i] = (sum / (end - start)) / 255
        }
      } else {
        for (let i = 0; i < n; i += 1) {
          const base = Math.exp(-i / (n * 0.55)) * 0.7
          const wobble = 0.35 + 0.25 * Math.sin(t / 420 + i * 0.55) + 0.15 * Math.sin(t / 180 + i * 1.7)
          const burst = Math.sin(t / 900 + i * 0.2) > 0.85 ? 0.25 : 0
          levels[i] = clamp(base * wobble + burst, 0, 1)
        }
      }

      const dcy = decayRef.current
      for (let i = 0; i < n; i += 1) {
        const level = levels[i]!
        const hold = (peaks[i] ?? 0) * dcy
        peaks[i] = Math.max(level, hold)
      }

      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr)
        canvas.height = Math.round(h * dpr)
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.fillStyle = '#000'
      ctx.fillRect(0, 0, w, h)

      const labelH = 16
      const plotH = h - labelH
      const gap = 2
      const barW = (w - gap * (n + 1)) / n
      for (let i = 0; i < n; i += 1) {
        const x = gap + i * (barW + gap)
        const bh = levels[i]! * (plotH - 4)
        ctx.fillStyle = phosphorRgba(0.85)
        ctx.fillRect(x, plotH - bh, Math.max(1, barW), bh)
        const py = plotH - peaks[i]! * (plotH - 4)
        ctx.fillStyle = phosphorRgba(1)
        ctx.fillRect(x, py - 2, Math.max(1, barW), 2)
      }

      ctx.fillStyle = phosphorRgba(0.65)
      ctx.font = '9px "Share Tech Mono", ui-monospace, monospace'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'top'
      const labels = ['0', '500', '1k', '2k', '4k', '8k']
      labels.forEach((lab, i) => {
        const x = 8 + (i / (labels.length - 1)) * (w - 16)
        ctx.textAlign = i === 0 ? 'left' : i === labels.length - 1 ? 'right' : 'center'
        ctx.fillText(lab, x, plotH + 3)
      })

      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => {
      running = false
      cancelAnimationFrame(raf)
    }
  }, [reduced, mic.fftSize])

  return (
    <section className="screen screen-spectrum">
      <header className="screen-title">
        <span>
          SPECTRUM <span className="tag">{micOn && mic.active ? 'MIC' : 'SAMPLE'}</span>
        </span>
        <div className="screen-title-actions">
          <GuideButton id="spectrum" open={guide.open} unseen={guide.unseen} onToggle={guide.toggle} />
        </div>
      </header>
      <GuidePanel id="spectrum" open={guide.open} onClose={guide.close} />
      <div className="spec-frame">
        <canvas ref={canvasRef} aria-label="Spectrum analyzer" />
      </div>
      <div className="ui-row">
        <Toggle label="MIC" checked={micOn} onChange={setMicOn} />
      </div>
      {micOn && mic.error ? <p className="ui-hint">{mic.error}</p> : null}
      <Slider
        label="BANDS"
        min={SAMPLE_SPECTRUM.minBands}
        max={SAMPLE_SPECTRUM.maxBands}
        step={1}
        value={bands}
        onChange={setBands}
      />
      <Slider
        label="DECAY"
        min={0.5}
        max={0.96}
        step={0.01}
        value={decay}
        onChange={setDecay}
        format={(v) => v.toFixed(2)}
      />
    </section>
  )
}
