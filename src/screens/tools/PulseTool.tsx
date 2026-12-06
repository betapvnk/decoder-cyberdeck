import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'
import { STORAGE_CAPS, STORAGE_KEYS, capStart, usePersistentState } from '../../hooks/usePersistentState'
import { PpgTracker, type PpgPhase } from '../../lib/ppg'
import { formatStamp } from '../../lib/session'

type ScanMode = 'idle' | 'starting' | 'scanning'

type PulseReading = { id: string; at: string; bpm: number; q: number }

type ScanView = { phase: PpgPhase; progress: number; bpm: number | null; provisional: number | null; confidence: number }

const IDLE_VIEW: ScanView = { phase: 'nofinger', progress: 0, bpm: null, provisional: null, confidence: 0 }

function isReadings(value: unknown): value is PulseReading[] {
  return (
    Array.isArray(value) &&
    value.every(
      (r) => r && typeof r === 'object' && typeof (r as PulseReading).bpm === 'number' && typeof (r as PulseReading).at === 'string',
    )
  )
}

type TorchCaps = MediaTrackCapabilities & { torch?: boolean }
type TorchConstraint = MediaTrackConstraintSet & { torch?: boolean }

function cameraError(err: unknown): string {
  const name = err && typeof err === 'object' && 'name' in err ? String((err as { name: unknown }).name) : ''
  if (name === 'NotAllowedError' || name === 'SecurityError')
    return 'Camera permission was blocked. Allow camera access for this site in your browser settings and try again, or use TAP TO SYNC.'
  if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'DevicesNotFoundError')
    return 'No camera found on this device. Use TAP TO SYNC instead.'
  if (name === 'NotReadableError' || name === 'AbortError')
    return 'The camera is busy (another app may be using it). Close it and try again, or use TAP TO SYNC.'
  return 'Could not start the camera. Use TAP TO SYNC instead.'
}

export function PulseTool() {
  const reduced = usePrefersReducedMotion()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const [bpm, setBpm] = useState(72)
  const bpmRef = useRef(72)
  const taps = useRef<number[]>([])
  bpmRef.current = bpm

  const [mode, setMode] = useState<ScanMode>('idle')
  const modeRef = useRef<ScanMode>('idle')
  modeRef.current = mode
  const [view, setView] = useState<ScanView>(IDLE_VIEW)
  const [error, setError] = useState<string | null>(null)
  const [torch, setTorch] = useState<'on' | 'none' | null>(null)
  const [readings, setReadings] = usePersistentState<PulseReading[]>(STORAGE_KEYS.pulseReadings, [], {
    validate: isReadings,
    cap: capStart<PulseReading>(STORAGE_CAPS.pulseReadings),
  })

  const streamRef = useRef<MediaStream | null>(null)
  const trackerRef = useRef(new PpgTracker())
  const waveRef = useRef<number[]>([])
  const frameLoopRef = useRef<{ cancel: () => void } | null>(null)
  const scanIdRef = useRef<string | null>(null)
  const savedRef = useRef<{ id: string; at: number } | null>(null)
  const sessionRef = useRef(0)

  const stopScan = useCallback(() => {
    sessionRef.current += 1
    frameLoopRef.current?.cancel()
    frameLoopRef.current = null
    const stream = streamRef.current
    streamRef.current = null
    if (stream) {
      for (const track of stream.getVideoTracks()) {
        const caps = (track.getCapabilities?.() ?? {}) as TorchCaps
        if (caps.torch) track.applyConstraints({ advanced: [{ torch: false } as TorchConstraint] }).catch(() => {})
      }
      for (const track of stream.getTracks()) track.stop()
    }
    const video = videoRef.current
    if (video) video.srcObject = null
    trackerRef.current.reset()
    waveRef.current = []
    scanIdRef.current = null
    savedRef.current = null
    setTorch(null)
    setView(IDLE_VIEW)
    setMode('idle')
  }, [])

  const startScan = useCallback(async () => {
    setError(null)
    if (!window.isSecureContext) {
      setError('The camera only works on a secure (https) page. Open the deck from its https link, or use TAP TO SYNC.')
      return
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('This browser does not give web apps camera access. Use TAP TO SYNC instead.')
      return
    }
    setMode('starting')
    const session = ++sessionRef.current
    const live = () => sessionRef.current === session
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 160 },
          height: { ideal: 120 },
          frameRate: { ideal: 30 },
        },
      })
    } catch (err) {
      if (!live()) return
      setError(cameraError(err))
      setMode('idle')
      return
    }
    if (!live()) {
      stream.getTracks().forEach((t) => t.stop())
      return
    }
    streamRef.current = stream
    const track = stream.getVideoTracks()[0]
    let torchOn = false
    if (track) {
      const caps = (track.getCapabilities?.() ?? {}) as TorchCaps
      if (caps.torch) {
        try {
          await track.applyConstraints({ advanced: [{ torch: true } as TorchConstraint] })
          torchOn = true
        } catch {
          /* torch refused; fall back to ambient light */
        }
      }
    }
    if (!live()) {
      stream.getTracks().forEach((t) => t.stop())
      return
    }
    setTorch(torchOn ? 'on' : 'none')

    const video = videoRef.current
    if (!video || !live()) return
    video.srcObject = stream
    try {
      await video.play()
    } catch {
      /* autoplay with muted+playsInline should succeed; frames are still read below */
    }
    if (!live()) return

    trackerRef.current.reset()
    scanIdRef.current = `pulse-${Date.now().toString(36)}`
    savedRef.current = null
    setMode('scanning')

    const off = document.createElement('canvas')
    const SIZE = 24
    off.width = SIZE
    off.height = SIZE
    const octx = off.getContext('2d', { willReadFrequently: true })
    let cancelled = false
    let raf = 0
    let vfc = 0
    let lastMediaTime = -1
    let lastUi = 0

    const sample = (now: number) => {
      if (!octx || video.readyState < 2 || !video.videoWidth) return
      const vw = video.videoWidth
      const vh = video.videoHeight
      // Centre half of the frame, where the fingertip sits.
      octx.drawImage(video, vw * 0.25, vh * 0.25, vw * 0.5, vh * 0.5, 0, 0, SIZE, SIZE)
      const px = octx.getImageData(0, 0, SIZE, SIZE).data
      let r = 0
      let g = 0
      let b = 0
      for (let i = 0; i < px.length; i += 4) {
        r += px[i]!
        g += px[i + 1]!
        b += px[i + 2]!
      }
      const n = px.length / 4
      const st = trackerRef.current.push(now, { r: r / n, g: g / n, b: b / n })
      waveRef.current = st.wave
      if (now - lastUi > 160) {
        lastUi = now
        setView({ phase: st.phase, progress: st.progress, bpm: st.bpm, provisional: st.provisional, confidence: st.confidence })
      }
    }

    const hasVfc = 'requestVideoFrameCallback' in HTMLVideoElement.prototype
    if (hasVfc) {
      const onFrame = (now: number) => {
        if (cancelled) return
        sample(now)
        vfc = video.requestVideoFrameCallback(onFrame)
      }
      vfc = video.requestVideoFrameCallback(onFrame)
    } else {
      const onRaf = (now: number) => {
        if (cancelled) return
        if (video.currentTime !== lastMediaTime) {
          lastMediaTime = video.currentTime
          sample(now)
        }
        raf = requestAnimationFrame(onRaf)
      }
      raf = requestAnimationFrame(onRaf)
    }
    frameLoopRef.current = {
      cancel: () => {
        cancelled = true
        cancelAnimationFrame(raf)
        if (hasVfc && vfc) video.cancelVideoFrameCallback(vfc)
      },
    }
  }, [])

  // Release the camera and torch on unmount (route change) and when the page is hidden.
  const stopRef = useRef(stopScan)
  stopRef.current = stopScan
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && modeRef.current !== 'idle') stopRef.current()
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', onVisibility)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', onVisibility)
      stopRef.current()
    }
  }, [])

  // Save the locked reading for this scan; keep it fresh while it stays locked.
  useEffect(() => {
    if (mode !== 'scanning' || view.phase !== 'locked' || view.bpm == null || !scanIdRef.current) return
    const now = Date.now()
    const q = Math.round(view.confidence * 100)
    const saved = savedRef.current
    if (saved && saved.id === scanIdRef.current) {
      if (now - saved.at < 1500) return
      savedRef.current = { id: saved.id, at: now }
      setReadings((prev) => prev.map((r) => (r.id === saved.id ? { ...r, bpm: view.bpm!, q, at: formatStamp(now) } : r)))
      return
    }
    const id = scanIdRef.current
    savedRef.current = { id, at: now }
    setReadings((prev) => [{ id, at: formatStamp(now), bpm: view.bpm!, q }, ...prev.filter((r) => r.id !== id)])
  }, [mode, view.phase, view.bpm, view.confidence, setReadings])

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
      if (modeRef.current !== 'idle') {
        // Live camera PPG, newest sample at the right edge.
        const wave = waveRef.current
        if (wave.length > 1) {
          for (let i = 0; i < wave.length; i += 1) {
            const x = (i / (wave.length - 1)) * w
            const y = h / 2 - wave[i]! * (h * 0.38)
            if (i === 0) ctx.moveTo(x, y)
            else ctx.lineTo(x, y)
          }
        } else {
          ctx.moveTo(0, h / 2)
          ctx.lineTo(w, h / 2)
        }
      } else {
        const period = 60000 / Math.max(30, bpmRef.current)
        for (let x = 0; x <= w; x += 1) {
          const t = (reduced ? 0 : now) / period + x / w
          const beat = pulseWave(t % 1)
          const y = h / 2 - beat * (h * 0.38)
          if (x === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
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

  const scanning = mode !== 'idle'
  const status = !scanning
    ? null
    : mode === 'starting'
      ? 'WAKING CAMERA…'
      : view.phase === 'nofinger'
        ? 'PLACE FINGERTIP OVER CAMERA'
        : view.phase === 'acquiring'
          ? `ACQUIRING… ${Math.round(view.progress * 100)}%`
          : `LOCKED ${view.bpm} BPM`
  const shownBpm = scanning ? (view.bpm != null ? String(view.bpm) : '--') : String(bpm)

  return (
    <div className="tool-body pulse-tool">
      <video ref={videoRef} className="pulse-video" muted playsInline aria-hidden="true" />
      <canvas className="tool-canvas" ref={canvasRef} aria-label={scanning ? 'Live camera pulse trace' : 'Pulse trace'} />
      <div className="pulse-meta">
        <span>SOURCE: <strong>{scanning ? 'CAMERA' : 'TAP'}</strong></span>
        {scanning && view.phase !== 'nofinger' ? <span>QUALITY {Math.round(view.confidence * 100)}%</span> : null}
        {scanning && torch ? <span>FLASH: {torch === 'on' ? 'ON' : 'N/A'}</span> : null}
      </div>
      {status ? (
        <p className={`tool-status ${view.phase === 'locked' ? 'is-lock' : ''}`} role="status" aria-live="polite">
          {status}
        </p>
      ) : null}
      {scanning && view.phase === 'acquiring' ? (
        <div className="pulse-progress" aria-hidden="true">
          <span style={{ width: `${Math.round(view.progress * 100)}%` }} />
        </div>
      ) : null}
      <p className="tool-readout">
        <span className={`tool-readout-num ${scanning && view.bpm == null ? 'is-pending' : ''}`}>{shownBpm}</span> BPM
        {scanning && view.phase === 'acquiring' && view.provisional ? (
          <span className="pulse-provisional"> ~{view.provisional}</span>
        ) : null}
      </p>
      {scanning && torch === 'none' ? (
        <p className="ui-hint pulse-hint">
          No flashlight control here (iPhone Safari can&rsquo;t switch it on). Hold the phone near a bright lamp or window and cover the camera with your fingertip.
        </p>
      ) : null}
      {scanning && view.phase !== 'locked' && mode === 'scanning' ? (
        <p className="ui-hint pulse-hint">Cover the lens and flash fully, press lightly, stay still ~10s.</p>
      ) : null}
      {error ? (
        <p className="pulse-error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="ui-row">
        {scanning ? (
          <Button variant="danger" onClick={stopScan}>
            STOP
          </Button>
        ) : (
          <Button onClick={() => void startScan()}>START SCAN</Button>
        )}
        <Button variant="ghost" onClick={onTap} disabled={scanning}>
          TAP TO SYNC
        </Button>
        <Button
          variant="ghost"
          disabled={scanning}
          onClick={() => {
            taps.current = []
            setBpm(72)
            setError(null)
          }}
        >
          RESET
        </Button>
      </div>
      <div className="pulse-readings">
        <p className="pulse-readings-title">LAST READINGS</p>
        {readings.length === 0 ? (
          <p className="ui-hint">No camera readings yet.</p>
        ) : (
          <ul className="tool-event-list">
            {readings.slice(0, 3).map((r) => (
              <li key={r.id}>
                <span className="log-time">{r.at.slice(5, 16)}</span>
                <span>{r.bpm} BPM</span>
                <span className="pulse-q">Q {r.q}%</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="ui-hint pulse-disclaimer">For fun &amp; curiosity, not a medical device.</p>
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
