import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Segmented } from '../../components/ui/Segmented'
import { Slider } from '../../components/ui/Slider'
import { Toggle } from '../../components/ui/Toggle'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'
import { STORAGE_KEYS, usePersistentState } from '../../hooks/usePersistentState'
import {
  BPM_DEFAULT, BPM_MAX, BPM_MIN, SIGNATURES, SIG_IDS, SUBDIVISIONS, clampBpm, createSchedulerState, groupStarts,
  scheduleAhead, tapTempo, type ClickKind, type SchedulerSettings, type SchedulerState, type SigId, type SubId, type Tick,
} from '../../lib/metronome'
import '../../styles/tuner.css'

type Settings = { bpm: number; sig: SigId; sub: SubId; visual: boolean }
const DEFAULT_SETTINGS: Settings = { bpm: BPM_DEFAULT, sig: '4/4', sub: 'none', visual: false }

function isSettings(v: unknown): v is Settings {
  if (!v || typeof v !== 'object') return false
  const s = v as Settings
  return (
    typeof s.bpm === 'number' &&
    typeof s.sig === 'string' && s.sig in SIGNATURES &&
    typeof s.sub === 'string' && s.sub in SUBDIVISIONS &&
    typeof s.visual === 'boolean'
  )
}

const SIG_OPTIONS = SIG_IDS.map((id) => ({ id, label: id }))
const SUB_OPTIONS = (Object.keys(SUBDIVISIONS) as SubId[]).map((id) => ({ id, label: SUBDIVISIONS[id].label }))

const TIMER_MS = 25
const LOOKAHEAD = 0.15
const LOOKAHEAD_HIDDEN = 1.2
const LIT_SECONDS = 0.09

const CLICK: Record<ClickKind, { freq: number; gain: number }> = {
  accent: { freq: 1760, gain: 0.9 },
  group: { freq: 1320, gain: 0.7 },
  beat: { freq: 1000, gain: 0.6 },
  sub: { freq: 700, gain: 0.28 },
}

function tempoName(bpm: number): string {
  if (bpm < 40) return 'GRAVE'
  if (bpm < 60) return 'LARGO'
  if (bpm < 76) return 'ADAGIO'
  if (bpm < 108) return 'ANDANTE'
  if (bpm < 120) return 'MODERATO'
  if (bpm < 156) return 'ALLEGRO'
  if (bpm < 176) return 'VIVACE'
  return 'PRESTO'
}

function playClick(ctx: AudioContext, tick: Tick): void {
  const { freq, gain } = CLICK[tick.kind]
  const osc = ctx.createOscillator()
  const amp = ctx.createGain()
  osc.type = 'square'
  osc.frequency.value = freq
  const t = Math.max(tick.time, ctx.currentTime)
  amp.gain.setValueAtTime(0.0001, t)
  amp.gain.linearRampToValueAtTime(gain * 0.5, t + 0.002)
  amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.045)
  osc.connect(amp).connect(ctx.destination)
  osc.start(t)
  osc.stop(t + 0.06)
}

type Lit = { beat: number; sub: number; flash: boolean } | null

export function MetronomeTool() {
  const reduced = usePrefersReducedMotion()
  const [stored, setStored] = usePersistentState<Settings>(STORAGE_KEYS.metronomeSettings, DEFAULT_SETTINGS, { validate: isSettings })
  const settings: Settings = { ...stored, bpm: clampBpm(stored.bpm) }
  const settingsRef = useRef(settings)
  settingsRef.current = settings
  const update = useCallback(
    (patch: Partial<Settings>) => setStored({ ...settingsRef.current, ...patch }),
    [setStored],
  )

  const [running, setRunning] = useState(false)
  const [lit, setLit] = useState<Lit>(null)
  const [error, setError] = useState<string | null>(null)
  const [tapped, setTapped] = useState(false)

  const ctxRef = useRef<AudioContext | null>(null)
  const stateRef = useRef<SchedulerState | null>(null)
  const timerRef = useRef<number | null>(null)
  const rafRef = useRef<number | null>(null)
  const queueRef = useRef<Tick[]>([])
  const litRef = useRef<{ tick: Tick | null }>({ tick: null })
  const soundRef = useRef(false)
  const runningRef = useRef(false)
  const tapsRef = useRef<number[]>([])
  const tapTimeoutRef = useRef<number | null>(null)

  const clock = useCallback(() => (ctxRef.current ? ctxRef.current.currentTime : performance.now() / 1000), [])

  const halt = useCallback(() => {
    runningRef.current = false
    if (timerRef.current != null) window.clearInterval(timerRef.current)
    if (rafRef.current != null) cancelAnimationFrame(rafRef.current)
    timerRef.current = null
    rafRef.current = null
    queueRef.current = []
    litRef.current.tick = null
    stateRef.current = null
    const ctx = ctxRef.current
    ctxRef.current = null
    if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => {})
    setRunning(false)
    setLit(null)
  }, [])

  const begin = useCallback(async (visual: boolean) => {
    setError(null)
    soundRef.current = !visual
    if (!visual) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) {
        setError('This browser has no Web Audio, so there is no click. Turn on VISUAL ONLY to use the flashing beats.')
        return
      }
      try {
        const ctx = new Ctor()
        // Must happen inside the tap that started us (iOS autoplay rules).
        await ctx.resume()
        ctxRef.current = ctx
      } catch {
        setError('Could not start audio on this device. Try VISUAL ONLY.')
        return
      }
    }
    runningRef.current = true
    setRunning(true)
    stateRef.current = createSchedulerState(clock() + 0.08)

    const pump = () => {
      const state = stateRef.current
      if (!state) return
      const ctx = ctxRef.current
      const ahead = document.hidden ? LOOKAHEAD_HIDDEN : LOOKAHEAD
      // Settings are read live, so BPM / meter changes apply from the next click.
      const s: SchedulerSettings = { bpm: settingsRef.current.bpm, sig: settingsRef.current.sig, sub: settingsRef.current.sub }
      const ticks = scheduleAhead(state, clock(), ahead, s)
      for (const t of ticks) {
        if (ctx && soundRef.current) playClick(ctx, t)
        queueRef.current.push(t)
      }
    }
    pump()
    timerRef.current = window.setInterval(pump, TIMER_MS)

    const draw = () => {
      if (!runningRef.current) return
      const ctx = ctxRef.current
      // Line the flash up with what the speaker is doing, not what was scheduled.
      const latency = ctx ? (ctx.outputLatency || ctx.baseLatency || 0) : 0
      const now = clock() - latency
      const q = queueRef.current
      let fired: Tick | null = null
      while (q.length && q[0].time <= now) fired = q.shift() ?? null
      if (fired) {
        litRef.current.tick = fired
        setLit({ beat: fired.beat, sub: fired.sub, flash: true })
      } else if (litRef.current.tick && now - litRef.current.tick.time > LIT_SECONDS) {
        litRef.current.tick = null
        setLit((cur) => (cur && cur.flash ? { ...cur, flash: false } : cur))
      }
      rafRef.current = requestAnimationFrame(draw)
    }
    rafRef.current = requestAnimationFrame(draw)
  }, [clock])

  const toggle = () => {
    if (runningRef.current) halt()
    else void begin(settingsRef.current.visual)
  }

  const setVisual = (visual: boolean) => {
    update({ visual })
    if (runningRef.current) {
      halt()
      void begin(visual)
    }
  }

  // Stop everything on unmount. Screen updates never touch the engine: it lives in refs.
  useEffect(() => () => {
    halt()
    if (tapTimeoutRef.current != null) window.clearTimeout(tapTimeoutRef.current)
  }, [halt])

  // Hold-to-repeat for the +/- buttons.
  const holdRef = useRef<{ start: number | null; rep: number | null }>({ start: null, rep: null })
  const stopHold = useCallback(() => {
    if (holdRef.current.start != null) window.clearTimeout(holdRef.current.start)
    if (holdRef.current.rep != null) window.clearInterval(holdRef.current.rep)
    holdRef.current = { start: null, rep: null }
  }, [])
  useEffect(() => stopHold, [stopHold])
  const nudge = useCallback((delta: number) => update({ bpm: clampBpm(settingsRef.current.bpm + delta) }), [update])
  const holdProps = (delta: number) => ({
    onPointerDown: () => {
      stopHold()
      nudge(delta)
      holdRef.current.start = window.setTimeout(() => {
        holdRef.current.rep = window.setInterval(() => nudge(delta * 2), 90)
      }, 450)
    },
    onPointerUp: stopHold,
    onPointerLeave: stopHold,
    onPointerCancel: stopHold,
    // Keyboard activation (no pointer): detail is 0.
    onClick: (e: React.MouseEvent) => {
      if (e.detail === 0) nudge(delta)
    },
  })

  const onTap = () => {
    const { taps, bpm } = tapTempo(tapsRef.current, performance.now())
    tapsRef.current = taps
    if (bpm != null) update({ bpm })
    setTapped(true)
    if (tapTimeoutRef.current != null) window.clearTimeout(tapTimeoutRef.current)
    tapTimeoutRef.current = window.setTimeout(() => setTapped(false), 120)
  }

  const sig = SIGNATURES[settings.sig]
  const starts = groupStarts(settings.sig)
  const hasGroups = sig.groups.some((g) => g > 1)

  return (
    <div className="tool-body metro-tool">
      <div className={`metro-beats ${reduced ? 'no-motion' : ''}`} role="img" aria-label={`${settings.sig}, ${sig.beats} beats per bar`}>
        {Array.from({ length: sig.beats }, (_, i) => {
          const on = !!lit && lit.beat === i
          const cls = [
            'metro-beat',
            i === 0 ? 'is-accent' : hasGroups && starts.includes(i) ? 'is-group' : '',
            on ? (lit.flash ? (lit.sub === 0 ? 'is-on' : 'is-sub-on') : 'is-current') : '',
          ].filter(Boolean).join(' ')
          return (
            <span key={i} className={cls}>
              {i + 1}
            </span>
          )
        })}
      </div>

      <div className="metro-bpm">
        <button type="button" className="ui-btn is-ghost" aria-label="Slower" disabled={settings.bpm <= BPM_MIN} {...holdProps(-1)}>
          −
        </button>
        <div className="metro-bpm-num" role="status" aria-live="off">
          {settings.bpm}
          <span className="metro-bpm-unit">BPM · {settings.sig}</span>
        </div>
        <button type="button" className="ui-btn is-ghost" aria-label="Faster" disabled={settings.bpm >= BPM_MAX} {...holdProps(1)}>
          +
        </button>
      </div>
      <p className="ui-hint metro-tempo-name">{tempoName(settings.bpm)}</p>

      <Slider label="TEMPO" value={settings.bpm} min={BPM_MIN} max={BPM_MAX} unit=" BPM" onChange={(v) => update({ bpm: clampBpm(v) })} />

      {error ? (
        <p className="pulse-error" role="alert">
          {error}
        </p>
      ) : null}

      <div className="ui-row">
        <Button variant={running ? 'danger' : 'primary'} onClick={toggle} aria-pressed={running}>
          {running ? 'STOP' : 'START'}
        </Button>
        <Button variant="ghost" onClick={onTap} className={tapped ? 'is-tapped' : ''}>
          TAP TEMPO
        </Button>
      </div>

      <Segmented label="TIME SIGNATURE" value={settings.sig} options={SIG_OPTIONS} compact onChange={(id) => update({ sig: id })} />
      <Segmented label="SUBDIVISION" value={settings.sub} options={SUB_OPTIONS} compact onChange={(id) => update({ sub: id })} />
      <Toggle label="VISUAL ONLY (NO SOUND)" checked={settings.visual} onChange={setVisual} />
      <p className="ui-hint">
        {settings.sig.endsWith('/8') ? 'In x/8 each beat is an eighth note. ' : ''}
        No click on iPhone? Flip the silent switch off (or use VISUAL ONLY).
      </p>
    </div>
  )
}
