import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { phosphorRgba } from '../../lib/skin'
import { SAMPLE_RESIDUE } from '../../data/sample'
import { Button } from '../../components/ui/Button'
import { Segmented } from '../../components/ui/Segmented'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'
import { logEvent } from '../../hooks/useEvents'
import { STORAGE_CAPS, STORAGE_KEYS, capStart, usePersistentState } from '../../hooks/usePersistentState'
import { cameraError, cameraUnavailable, releaseStream, requestBackCamera, watchVideoFrames } from '../../lib/camera'
import {
  CAM_GRID, CAM_SAMPLE, DECAY_HALF_LIFE_MS, INITIAL_GAIN, applyGain, coverCrop, dequantize, downsampleLuma,
  lightStats, quantize, stepGlow, type DecayId, type GainMode, type GainState, type LightStats,
} from '../../lib/lightmap'
import { formatStamp } from '../../lib/session'

type Snapshot = { id: string; at: string; cols: number; rows: number; cells: number[]; hot: { x: number; y: number; v: number } }
type CamMode = 'idle' | 'starting' | 'live'

const SAMPLE_FALLBACK = 'use SCAN for the sample map'
const UI_INTERVAL_MS = 66
const DECAY_OPTIONS = [
  { id: 'short', label: 'SHORT' },
  { id: 'med', label: 'MED' },
  { id: 'long', label: 'LONG' },
] as const
const GAIN_OPTIONS = [
  { id: 'auto', label: 'AUTO' },
  { id: 'abs', label: 'ABS' },
] as const

function isSnapshots(value: unknown): value is Snapshot[] {
  return (
    Array.isArray(value) &&
    value.every(
      (s) =>
        s && typeof s === 'object' && Array.isArray((s as Snapshot).cells) && typeof (s as Snapshot).cols === 'number' &&
        typeof (s as Snapshot).rows === 'number' && (s as Snapshot).cells.length === (s as Snapshot).cols * (s as Snapshot).rows,
    )
  )
}

function makeGrid(seed: number): number[] {
  const { cols, rows } = SAMPLE_RESIDUE
  const cells = cols * rows
  const out = new Array<number>(cells)
  for (let i = 0; i < cells; i += 1) {
    const x = i % cols
    const y = Math.floor(i / cols)
    const cx = 3 + ((seed * 7) % 5)
    const cy = 2 + ((seed * 3) % 4)
    const d = Math.hypot(x - cx, y - cy)
    const blob = Math.exp(-((d / 2.6) ** 2))
    const noise = ((Math.sin(i * 12.9898 + seed) * 43758.5453) % 1 + 1) % 1
    out[i] = Math.min(1, blob * 0.85 + noise * 0.28)
  }
  return out
}

type CamView = { glow: number[]; stats: LightStats }

export function ResidueTool() {
  const reduced = usePrefersReducedMotion()

  // ---- sample (old SCAN) ----
  const [seed, setSeed] = useState(1)
  const sampleGrid = useMemo(() => makeGrid(seed), [seed])
  const [revealed, setRevealed] = useState(SAMPLE_RESIDUE.cols * SAMPLE_RESIDUE.rows)
  const [scanning, setScanning] = useState(false)
  const scanRef = useRef(false)

  const startSample = () => {
    setSeed(seed + 1)
    if (reduced) {
      setRevealed(SAMPLE_RESIDUE.cols * SAMPLE_RESIDUE.rows)
      setScanning(false)
      return
    }
    setRevealed(0)
    setScanning(true)
  }

  useEffect(() => {
    if (!scanning) return
    scanRef.current = true
    let raf = 0
    let shown = 0
    let last = performance.now()
    const step = (now: number) => {
      if (!scanRef.current) return
      if (now - last >= 28) {
        last = now
        shown += SAMPLE_RESIDUE.cols
        if (shown >= sampleGrid.length) {
          setRevealed(sampleGrid.length)
          setScanning(false)
          return
        }
        setRevealed(shown)
      }
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => {
      scanRef.current = false
      cancelAnimationFrame(raf)
    }
  }, [scanning, sampleGrid.length])

  // ---- camera ----
  const [mode, setMode] = useState<CamMode>('idle')
  const modeRef = useRef<CamMode>('idle')
  modeRef.current = mode
  const [error, setError] = useState<string | null>(null)
  const [decay, setDecay] = useState<DecayId>('med')
  const decayRef = useRef<DecayId>('med')
  decayRef.current = decay
  const [gain, setGain] = useState<GainMode>('auto')
  const gainRef = useRef<GainMode>('auto')
  gainRef.current = gain
  const [frozen, setFrozen] = useState(false)
  const frozenRef = useRef(false)
  frozenRef.current = frozen
  const [camView, setCamView] = useState<CamView | null>(null)
  const camViewRef = useRef<CamView | null>(null)
  const [viewing, setViewing] = useState<Snapshot | null>(null)
  const [snaps, setSnaps] = usePersistentState<Snapshot[]>(STORAGE_KEYS.residueSnapshots, [], {
    validate: isSnapshots,
    cap: capStart<Snapshot>(STORAGE_CAPS.residueSnapshots),
  })

  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const cancelFramesRef = useRef<(() => void) | null>(null)
  const sessionRef = useRef(0)

  const stopCamera = useCallback(() => {
    sessionRef.current += 1
    cancelFramesRef.current?.()
    cancelFramesRef.current = null
    releaseStream(streamRef.current)
    streamRef.current = null
    const video = videoRef.current
    if (video) video.srcObject = null
    camViewRef.current = null
    setCamView(null)
    setFrozen(false)
    setMode('idle')
  }, [])

  const startCamera = useCallback(async () => {
    setError(null)
    setViewing(null)
    const unavailable = cameraUnavailable(SAMPLE_FALLBACK)
    if (unavailable) {
      setError(unavailable)
      return
    }
    setMode('starting')
    const session = ++sessionRef.current
    const live = () => sessionRef.current === session
    let stream: MediaStream
    try {
      stream = await requestBackCamera()
    } catch (err) {
      if (!live()) return
      setError(cameraError(err, SAMPLE_FALLBACK))
      setMode('idle')
      return
    }
    if (!live()) {
      releaseStream(stream)
      return
    }
    // Torch stays off: this measures the scene, it does not light it.
    streamRef.current = stream
    const video = videoRef.current
    if (!video) return
    video.srcObject = stream
    try {
      await video.play()
    } catch {
      /* muted + playsInline should autoplay; frames are still read below */
    }
    if (!live()) return

    const off = document.createElement('canvas')
    off.width = CAM_SAMPLE.w
    off.height = CAM_SAMPLE.h
    const octx = off.getContext('2d', { willReadFrequently: true })
    let glow: number[] | null = null
    let gainState: GainState = INITIAL_GAIN
    let lastT = 0
    let lastUi = 0
    setFrozen(false)
    setMode('live')

    cancelFramesRef.current = watchVideoFrames(video, (now) => {
      if (!octx || video.readyState < 2 || !video.videoWidth) return
      const dt = lastT ? Math.min(250, now - lastT) : 33
      if (lastT && dt < 30) return // ~30fps ceiling
      lastT = now
      if (frozenRef.current) return
      // Cover-crop to the grid aspect: right way up in portrait and landscape, no mirroring.
      const c = coverCrop(video.videoWidth, video.videoHeight, CAM_SAMPLE.w, CAM_SAMPLE.h)
      octx.drawImage(video, c.sx, c.sy, c.sw, c.sh, 0, 0, CAM_SAMPLE.w, CAM_SAMPLE.h)
      const px = octx.getImageData(0, 0, CAM_SAMPLE.w, CAM_SAMPLE.h).data
      const raw = downsampleLuma(px, CAM_SAMPLE.w, CAM_SAMPLE.h, CAM_GRID.cols, CAM_GRID.rows)
      const g = applyGain(raw, gainRef.current, gainState)
      gainState = g.state
      glow = stepGlow(glow, g.norm, dt, DECAY_HALF_LIFE_MS[decayRef.current])
      const stats = lightStats(g.norm, glow, CAM_GRID.cols)
      // Brightness average is always on the absolute scale, whatever the gain mode.
      stats.avg = Math.round((raw.reduce((a, b) => a + b, 0) / raw.length) * 100)
      const view = { glow, stats }
      camViewRef.current = view
      if (now - lastUi >= UI_INTERVAL_MS) {
        lastUi = now
        setCamView(view)
      }
    })
  }, [])

  const stopRef = useRef(stopCamera)
  stopRef.current = stopCamera
  useEffect(() => {
    const onHide = () => {
      if (document.hidden && modeRef.current !== 'idle') stopRef.current()
    }
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', onHide)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', onHide)
      stopRef.current()
    }
  }, [])

  const freeze = () => {
    const v = camViewRef.current
    if (!v) return
    setCamView(v)
    setFrozen(true)
    const snap: Snapshot = {
      id: `res-${Date.now().toString(36)}`,
      at: formatStamp(),
      cols: CAM_GRID.cols,
      rows: CAM_GRID.rows,
      cells: quantize(v.glow),
      hot: v.stats.hot,
    }
    setSnaps((prev) => [snap, ...prev])
    logEvent('residue', 'RESIDUE · SNAPSHOT SAVED', { id: snap.id })
  }

  // ---- what the grid shows ----
  const camActive = mode === 'live' && camView != null
  const showingSnap = viewing != null
  const cols = showingSnap ? viewing.cols : camActive ? CAM_GRID.cols : SAMPLE_RESIDUE.cols
  const rows = showingSnap ? viewing.rows : camActive ? CAM_GRID.rows : SAMPLE_RESIDUE.rows
  const cells = showingSnap ? dequantize(viewing.cells) : camActive ? camView.glow : sampleGrid
  const shown = camActive || showingSnap ? cells.length : revealed
  const stats: LightStats | null = showingSnap
    ? { hot: viewing.hot, avg: 0, residuePct: 0 }
    : camActive
      ? camView.stats
      : null
  const peak = camActive || showingSnap
    ? stats!.hot.y * cols + stats!.hot.x
    : sampleGrid.reduce((a, b, i) => (b > (sampleGrid[a] ?? 0) ? i : a), 0)
  const peakVal = cells[peak] ?? 0
  const source = showingSnap ? 'SNAPSHOT' : mode === 'idle' ? 'SAMPLE' : 'CAMERA'
  const busy = mode !== 'idle'

  return (
    <div className="tool-body residue-tool">
      <video ref={videoRef} className="residue-video" muted playsInline aria-hidden="true" />
      <div className="residue-meta">
        <span>SOURCE: <strong>{source}</strong></span>
        {camActive && !showingSnap ? <span>{frozen ? 'FROZEN' : 'LIVE'} · {CAM_GRID.cols}×{CAM_GRID.rows}</span> : null}
      </div>
      <div
        className={`residue-grid ${camActive || showingSnap ? 'is-camera' : ''}`}
        style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}
        role="img"
        aria-label={camActive ? 'Live light map with afterglow' : 'Residual energy heatmap'}
      >
        {cells.map((v, i) => (
          <span
            key={`${source === 'SAMPLE' ? seed : 'c'}-${i}`}
            className={i === peak && shown > i ? 'residue-cell is-peak' : 'residue-cell'}
            style={{
              opacity: i < shown ? 0.2 + v * 0.8 : 0.06,
              background: i < shown ? phosphorRgba(0.08 + v * 0.75) : 'transparent',
            }}
          />
        ))}
      </div>

      {camActive && !showingSnap ? (
        <div className="residue-read" aria-live="off">
          <div><span className="residue-k">HOTSPOT</span><span className="residue-v">{stats!.hot.x},{stats!.hot.y} · {stats!.hot.v}</span></div>
          <div><span className="residue-k">AVG LIGHT</span><span className="residue-v">{stats!.avg}<small>/100</small></span></div>
          <div><span className="residue-k">RESIDUE</span><span className="residue-v">{stats!.residuePct}%</span></div>
        </div>
      ) : showingSnap ? (
        <p className="tool-status">
          snapshot {viewing.at.slice(5, 16)} · hotspot {viewing.hot.x},{viewing.hot.y} · {viewing.hot.v}
        </p>
      ) : mode === 'starting' ? (
        <p className="tool-status">WAKING CAMERA…</p>
      ) : (
        <p className="tool-status">
          {scanning
            ? 'scanning residual field...'
            : `peak ${peakVal.toFixed(2)} at ${peak % cols},${Math.floor(peak / cols)}  ·  ${cols}×${rows}`}
        </p>
      )}

      {busy && !showingSnap ? (
        <div className="residue-controls">
          <Segmented label="DECAY" compact value={decay} options={DECAY_OPTIONS} onChange={setDecay} />
          <Segmented label="GAIN" compact value={gain} options={GAIN_OPTIONS} onChange={setGain} />
        </div>
      ) : null}
      {camActive && !showingSnap ? (
        <p className="ui-hint">Relative brightness of what the camera sees, with fading afterglow. Not real heat.</p>
      ) : null}
      {error ? <p className="pulse-error" role="alert">{error}</p> : null}

      <div className="ui-row">
        {busy ? (
          <Button variant="danger" onClick={stopCamera}>STOP</Button>
        ) : (
          <Button onClick={() => void startCamera()}>START CAMERA</Button>
        )}
        {showingSnap ? (
          <Button variant="ghost" onClick={() => setViewing(null)}>BACK TO {busy ? 'LIVE' : 'SAMPLE'}</Button>
        ) : camActive ? (
          frozen ? <Button onClick={() => setFrozen(false)}>RESUME</Button> : <Button onClick={freeze}>FREEZE</Button>
        ) : (
          <Button variant="ghost" onClick={startSample} disabled={scanning || busy}>SCAN</Button>
        )}
      </div>

      <div className="residue-snaps">
        <p className="pulse-readings-title">SNAPSHOTS</p>
        {snaps.length === 0 ? (
          <p className="ui-hint">FREEZE saves the map, trails included. The last 5 stay on this device.</p>
        ) : (
          <div className="residue-snap-row">
            {snaps.slice(0, STORAGE_CAPS.residueSnapshots).map((s) => (
              <button
                key={s.id}
                type="button"
                className={viewing?.id === s.id ? 'residue-snap is-on' : 'residue-snap'}
                onClick={() => setViewing(viewing?.id === s.id ? null : s)}
                aria-label={`View snapshot from ${s.at}`}
                aria-pressed={viewing?.id === s.id}
              >
                <span className="residue-snap-grid" style={{ gridTemplateColumns: `repeat(${s.cols}, 1fr)` }}>
                  {s.cells.map((v, i) => (
                    <i key={i} style={{ background: phosphorRgba(0.06 + (v / 99) * 0.85) }} />
                  ))}
                </span>
                <span className="residue-snap-t">{s.at.slice(11, 16)}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
