import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Segmented } from '../../components/ui/Segmented'
import { Slider } from '../../components/ui/Slider'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'
import { STORAGE_KEYS, usePersistentState } from '../../hooks/usePersistentState'
import {
  A4_DEFAULT, A4_MAX, A4_MIN, INSTRUMENTS, IN_TUNE_CENTS, PitchSmoother, centsBetween, clampA4, detectPitch,
  midiToFreq, nearestNote, nearestString, type InstrumentId,
} from '../../lib/pitch'
import '../../styles/tuner.css'

type Settings = { a4: number; instrument: InstrumentId }
const DEFAULT_SETTINGS: Settings = { a4: A4_DEFAULT, instrument: 'chromatic' }

function isSettings(v: unknown): v is Settings {
  if (!v || typeof v !== 'object') return false
  const s = v as Settings
  return typeof s.a4 === 'number' && typeof s.instrument === 'string' && s.instrument in INSTRUMENTS
}

type Mode = 'idle' | 'starting' | 'listening'

type Reading = {
  freq: number
  held: boolean
  name: string
  octave: number
  /** Cents from the target (nearest note, or the nearest string in an instrument preset). */
  cents: number
  /** Index of the nearest string in a preset, or -1. */
  string: number
  /** Label of the target note. */
  target: string
  targetFreq: number
}

const FFT = 8192
const FRAME_MS = 50
const QUIET_MS = 3000

const INSTRUMENT_OPTIONS = (Object.keys(INSTRUMENTS) as InstrumentId[]).map((id) => ({ id, label: INSTRUMENTS[id].label }))

function micError(err: unknown): string {
  const name = err && typeof err === 'object' && 'name' in err ? String((err as { name: unknown }).name) : ''
  if (name === 'NotAllowedError' || name === 'SecurityError')
    return 'Microphone permission was blocked. Allow mic access for this site in your browser settings, then tap START again.'
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError')
    return 'No microphone found on this device.'
  if (name === 'NotReadableError' || name === 'AbortError')
    return 'The microphone is busy (another app may be using it). Close it and try again.'
  return 'Could not start the microphone.'
}

export function TunerTool() {
  const reduced = usePrefersReducedMotion()
  const [settings, setSettings] = usePersistentState<Settings>(STORAGE_KEYS.tunerSettings, DEFAULT_SETTINGS, { validate: isSettings })
  const a4 = clampA4(settings.a4)
  const instrument = settings.instrument
  const settingsRef = useRef({ a4, instrument })
  settingsRef.current = { a4, instrument }

  const [mode, setMode] = useState<Mode>('idle')
  const [error, setError] = useState<string | null>(null)
  const [reading, setReading] = useState<Reading | null>(null)
  const [quiet, setQuiet] = useState(false)

  const sessionRef = useRef(0)
  const streamRef = useRef<MediaStream | null>(null)
  const ctxRef = useRef<AudioContext | null>(null)
  const timerRef = useRef<number | null>(null)

  const stop = useCallback(() => {
    sessionRef.current += 1
    if (timerRef.current != null) window.clearInterval(timerRef.current)
    timerRef.current = null
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    const ctx = ctxRef.current
    ctxRef.current = null
    if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => {})
    setMode('idle')
    setReading(null)
    setQuiet(false)
  }, [])

  const start = useCallback(async () => {
    setError(null)
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setError('This browser does not give web apps microphone access here. Open the deck from its https link in a current browser.')
      return
    }
    const session = ++sessionRef.current
    const live = () => sessionRef.current === session
    setMode('starting')
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        video: false,
      })
    } catch (err) {
      if (!live()) return
      setError(micError(err))
      setMode('idle')
      return
    }
    if (!live()) {
      stream.getTracks().forEach((t) => t.stop())
      return
    }
    let ctx: AudioContext
    try {
      ctx = new AudioContext()
      if (ctx.state === 'suspended') await ctx.resume()
    } catch {
      stream.getTracks().forEach((t) => t.stop())
      if (live()) {
        setError('Could not start audio on this device.')
        setMode('idle')
      }
      return
    }
    if (!live()) {
      stream.getTracks().forEach((t) => t.stop())
      void ctx.close().catch(() => {})
      return
    }
    streamRef.current = stream
    ctxRef.current = ctx
    // If the OS takes the mic away (call, another app), stop cleanly.
    stream.getAudioTracks()[0]?.addEventListener('ended', () => {
      if (live()) {
        setError('The microphone was disconnected.')
        stop()
      }
    })
    const analyser = ctx.createAnalyser()
    analyser.fftSize = FFT
    analyser.smoothingTimeConstant = 0
    ctx.createMediaStreamSource(stream).connect(analyser)
    const buf = new Float32Array(analyser.fftSize)
    const smoother = new PitchSmoother(5, 600)
    let lastPitchAt = performance.now()
    setMode('listening')

    timerRef.current = window.setInterval(() => {
      if (!live()) return
      analyser.getFloatTimeDomainData(buf)
      const now = performance.now()
      const hit = detectPitch(buf, ctx.sampleRate)
      if (hit) lastPitchAt = now
      const { freq, held } = smoother.push(hit ? hit.freq : null, now)
      setQuiet(now - lastPitchAt > QUIET_MS)
      if (freq == null) {
        setReading(null)
        return
      }
      const { a4: ref, instrument: inst } = settingsRef.current
      const note = nearestNote(freq, ref)
      const idx = nearestString(freq, inst, ref)
      if (idx >= 0) {
        const str = INSTRUMENTS[inst].strings[idx]
        const targetFreq = midiToFreq(str.midi, ref)
        setReading({
          freq, held, name: note.name, octave: note.octave, cents: centsBetween(freq, targetFreq),
          string: idx, target: str.label, targetFreq,
        })
      } else {
        setReading({
          freq, held, name: note.name, octave: note.octave, cents: note.cents,
          string: -1, target: `${note.name}${note.octave}`, targetFreq: note.target,
        })
      }
    }, FRAME_MS)
  }, [stop])

  // Release the mic on unmount and whenever the page is hidden.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') stop()
    }
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', stop)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', stop)
      stop()
    }
  }, [stop])

  const listening = mode === 'listening'
  const strings = INSTRUMENTS[instrument].strings
  const cents = reading ? reading.cents : 0
  const inTune = !!reading && !reading.held && Math.abs(cents) <= IN_TUNE_CENTS
  const clamped = Math.max(-50, Math.min(50, cents))
  const needle = reading ? 50 + clamped : 50

  let status: string
  if (mode === 'starting') status = 'WAKING MIC…'
  else if (!listening) status = 'TUNER OFFLINE'
  else if (!reading) status = quiet ? 'NO SIGNAL — PLAY A NOTE' : 'LISTENING…'
  else if (inTune) status = 'IN TUNE'
  else status = cents < 0 ? `FLAT ${Math.abs(Math.round(cents))}¢ — TUNE UP` : `SHARP ${Math.round(cents)}¢ — TUNE DOWN`

  return (
    <div className="tool-body tuner-tool">
      <div className={`tuner-display ${inTune ? 'is-lock' : ''} ${reading?.held ? 'is-held' : ''}`}>
        <div className="tuner-note" aria-live="off">
          {reading ? (
            <>
              <span className="tuner-note-name">{reading.name}</span>
              <span className="tuner-note-oct">{reading.octave}</span>
            </>
          ) : (
            <span className="tuner-note-name is-idle">--</span>
          )}
        </div>
        <div className="tuner-hz">
          {reading ? `${reading.freq.toFixed(2)} Hz` : '--.-- Hz'}
          <span className="tuner-cents">
            {reading ? `${cents > 0 ? '+' : ''}${cents.toFixed(1)}¢` : '±0.0¢'}
          </span>
        </div>
        <div className={`tuner-meter ${reduced ? 'no-motion' : ''}`} role="img" aria-label={reading ? `${cents.toFixed(0)} cents ${cents < 0 ? 'flat' : 'sharp'}` : 'No pitch'}>
          <div className="tuner-zone" />
          {[-50, -40, -30, -20, -10, 0, 10, 20, 30, 40, 50].map((c) => (
            <span key={c} className={`tuner-tick ${c === 0 ? 'is-center' : c % 50 === 0 ? 'is-edge' : ''}`} style={{ left: `${50 + c}%` }} />
          ))}
          <span className="tuner-needle" style={{ left: `${needle}%`, opacity: reading ? (reading.held ? 0.5 : 1) : 0.25 }} />
        </div>
        <div className="tuner-scale" aria-hidden="true">
          <span>FLAT −50</span>
          <span>0</span>
          <span>+50 SHARP</span>
        </div>
      </div>

      <p className={`tool-status ${inTune ? 'is-lock' : ''}`} role="status" aria-live="polite">
        {status}
      </p>
      {reading && instrument !== 'chromatic' ? (
        <p className="ui-hint tuner-target">TARGET {reading.target} · {reading.targetFreq.toFixed(2)} Hz</p>
      ) : null}

      {strings.length > 0 ? (
        <div className="tuner-strings" role="list" aria-label={`${INSTRUMENTS[instrument].label} strings`}>
          {strings.map((s, i) => {
            const near = !!reading && reading.string === i
            return (
              <span
                key={s.label}
                role="listitem"
                className={`tuner-string ${near ? 'is-near' : ''} ${near && inTune ? 'is-lock' : ''}`}
              >
                <span className="tuner-string-name">{s.label}</span>
                <span className="tuner-string-hz">{midiToFreq(s.midi, a4).toFixed(1)}</span>
              </span>
            )
          })}
        </div>
      ) : null}

      {error ? (
        <p className="pulse-error" role="alert">
          {error}
        </p>
      ) : null}

      <div className="ui-row">
        {mode === 'idle' ? (
          <Button onClick={() => void start()}>START TUNER</Button>
        ) : (
          <Button variant="danger" onClick={stop}>
            STOP
          </Button>
        )}
      </div>

      <Segmented
        label="INSTRUMENT"
        value={instrument}
        options={INSTRUMENT_OPTIONS}
        compact
        onChange={(id) => setSettings({ ...settings, a4, instrument: id })}
      />
      <Slider
        label="A4 REFERENCE"
        value={a4}
        min={A4_MIN}
        max={A4_MAX}
        unit=" Hz"
        onChange={(v) => setSettings({ ...settings, a4: clampA4(v), instrument })}
      />
      {a4 !== A4_DEFAULT ? (
        <div className="ui-row">
          <Button variant="ghost" compact onClick={() => setSettings({ ...settings, a4: A4_DEFAULT, instrument })}>
            RESET TO 440
          </Button>
        </div>
      ) : null}
      <p className="ui-hint">Uses the microphone only while the tuner is on. Audio never leaves your phone.</p>
    </div>
  )
}
