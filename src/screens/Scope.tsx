import { useEffect, useRef, useState } from 'react'
import { phosphorRgba } from '../lib/skin'
import { GuideButton } from '../components/GuideButton'
import { GuidePanel } from '../components/GuidePanel'
import { useGuide } from '../hooks/useGuide'
import { Segmented } from '../components/ui/Segmented'
import { Slider } from '../components/ui/Slider'
import { Toggle } from '../components/ui/Toggle'
import { Button } from '../components/ui/Button'
import { SAMPLE_SCOPE } from '../data/sample'
import { useMicAnalyser } from '../hooks/useMicAnalyser'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'

const WAVES = [
  { id: 'sine', label: 'SIN' },
  { id: 'square', label: 'SQR' },
  { id: 'saw', label: 'SAW' },
  { id: 'triangle', label: 'TRI' },
  { id: 'noise', label: 'NOIZ' },
] as const

type WaveId = (typeof WAVES)[number]['id']

function waveAt(type: WaveId, t: number, noise: number): number {
  const p = t - Math.floor(t)
  switch (type) {
    case 'sine':
      return Math.sin(t * Math.PI * 2)
    case 'square':
      return p < 0.5 ? 1 : -1
    case 'saw':
      return p * 2 - 1
    case 'triangle':
      return p < 0.5 ? p * 4 - 1 : 3 - p * 4
    case 'noise':
      return noise
  }
}

export function Scope() {
  const guide = useGuide('scope')
  const reduced = usePrefersReducedMotion()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [wave, setWave] = useState<WaveId>('sine')
  const [freq, setFreq] = useState<number>(SAMPLE_SCOPE.freqHz)
  const [amp, setAmp] = useState<number>(SAMPLE_SCOPE.amp)
  const [timebase, setTimebase] = useState<number>(SAMPLE_SCOPE.timebaseMs)
  const [running, setRunning] = useState(true)
  const [micOn, setMicOn] = useState(false)
  const [meas, setMeas] = useState<{ freq: number; vpp: number; rms: number }>({
    freq: SAMPLE_SCOPE.freqHz,
    vpp: 1.44,
    rms: 0.51,
  })
  const mic = useMicAnalyser(micOn)
  const waveRef = useRef(wave)
  const freqRef = useRef(freq)
  const ampRef = useRef(amp)
  const tbRef = useRef(timebase)
  const runRef = useRef(running)
  const micRef = useRef(mic)
  waveRef.current = wave
  freqRef.current = freq
  ampRef.current = amp
  tbRef.current = timebase
  runRef.current = running
  micRef.current = mic

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const td = new Uint8Array(mic.fftSize)
    const noise = new Float32Array(512)
    for (let i = 0; i < noise.length; i += 1) noise[i] = Math.random() * 2 - 1
    let raf = 0
    let runningLoop = true
    let phase = 0
    let lastMeas = 0

    const draw = (now: number) => {
      if (!runningLoop) return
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
      drawGraticule(ctx, w, h)

      const useMic = micRef.current.active
      const samples = Math.max(128, Math.floor(w))
      const ys = new Float32Array(samples)
      if (useMic && micRef.current.getTimeDomain(td)) {
        for (let i = 0; i < samples; i += 1) {
          const src = td[Math.floor((i / samples) * td.length)] ?? 128
          ys[i] = ((src - 128) / 128) * ampRef.current
        }
      } else {
        const f = freqRef.current
        const tbSec = (tbRef.current / 1000) * 10
        if (runRef.current && !reduced) phase = (now / 1000) * f
        for (let i = 0; i < samples; i += 1) {
          const t = phase + (i / samples) * tbSec * f
          const n = noise[i % noise.length]!
          ys[i] = waveAt(waveRef.current, t, n) * ampRef.current
        }
      }

      ctx.beginPath()
      ctx.strokeStyle = phosphorRgba(1)
      ctx.lineWidth = 1.4
      ctx.shadowColor = phosphorRgba(0.35)
      ctx.shadowBlur = 4
      for (let i = 0; i < samples; i += 1) {
        const x = (i / (samples - 1)) * w
        const y = h / 2 - ys[i]! * (h * 0.42)
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.stroke()
      ctx.shadowBlur = 0

      let min = 1
      let max = -1
      let rms = 0
      let crosses = 0
      for (let i = 0; i < samples; i += 1) {
        const y = ys[i]!
        if (y < min) min = y
        if (y > max) max = y
        rms += y * y
        if (i > 0 && ys[i - 1]! < 0 && y >= 0) crosses += 1
      }
      rms = Math.sqrt(rms / samples)
      const windowSec = useMic ? samples / 44100 : (tbRef.current / 1000) * 10
      const estFreq = useMic && windowSec > 0 ? crosses / windowSec : freqRef.current
      if (now - lastMeas > 200) {
        lastMeas = now
        setMeas({
          freq: estFreq,
          vpp: max - min,
          rms,
        })
      }

      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => {
      runningLoop = false
      cancelAnimationFrame(raf)
    }
  }, [reduced, mic.fftSize])

  const micLive = micOn && mic.active

  return (
    <section className="screen screen-scope">
      <header className="screen-title">
        <span>
          SCOPE <span className="tag">{micLive ? 'MIC' : 'SAMPLE'}</span>
        </span>
        <div className="screen-title-actions">
          <GuideButton id="scope" open={guide.open} unseen={guide.unseen} onToggle={guide.toggle} />
        </div>
      </header>
      <GuidePanel id="scope" open={guide.open} onClose={guide.close} />
      <div className="scope-frame">
        <canvas ref={canvasRef} aria-label="Oscilloscope" />
      </div>
      <div className="scope-meas">
        <span>FREQ {meas.freq.toFixed(2)} Hz</span>
        <span>VPP {meas.vpp.toFixed(2)}</span>
        <span>RMS {meas.rms.toFixed(2)}</span>
      </div>
      <div className="ui-row">
        <Button variant={running ? 'primary' : 'ghost'} onClick={() => setRunning((v) => !v)}>
          {running ? 'RUN' : 'STOP'}
        </Button>
        <Toggle
          label="MIC"
          checked={micOn}
          onChange={setMicOn}
        />
      </div>
      {micOn && mic.error ? <p className="ui-hint">{mic.error}</p> : null}
      <Segmented
        label="WAVE"
        value={wave}
        options={WAVES}
        onChange={setWave}
        compact
      />
      <Slider
        label="FREQ"
        min={0.5}
        max={16}
        step={0.1}
        value={freq}
        onChange={setFreq}
        format={(v) => `${v.toFixed(1)} Hz`}
        disabled={micLive}
      />
      <Slider
        label="AMP"
        min={0.1}
        max={1}
        step={0.01}
        value={amp}
        onChange={setAmp}
        format={(v) => v.toFixed(2)}
      />
      <Slider
        label="TIMEBASE"
        min={5}
        max={80}
        step={1}
        value={timebase}
        onChange={setTimebase}
        format={(v) => `${v} ms/div`}
        disabled={micLive}
      />
    </section>
  )
}

function drawGraticule(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.lineWidth = 1
  const cols = 10
  const rows = 8
  for (let i = 0; i <= cols; i += 1) {
    const x = (i / cols) * w
    ctx.strokeStyle = i === cols / 2 ? phosphorRgba(0.28) : phosphorRgba(0.1)
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, h)
    ctx.stroke()
  }
  for (let j = 0; j <= rows; j += 1) {
    const y = (j / rows) * h
    ctx.strokeStyle = j === rows / 2 ? phosphorRgba(0.28) : phosphorRgba(0.1)
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(w, y)
    ctx.stroke()
  }
}
