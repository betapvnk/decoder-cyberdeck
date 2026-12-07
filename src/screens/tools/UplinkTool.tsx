import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { DropReveal } from '../../components/DropReveal'
import { Button } from '../../components/ui/Button'
import { Chip } from '../../components/ui/Chip'
import { Toggle } from '../../components/ui/Toggle'
import { logEvent } from '../../hooks/useEvents'
import { completeTask, useProgress } from '../../hooks/useProgress'
import { tasksDone } from '../../lib/progress'
import { STORAGE_CAPS, STORAGE_KEYS, capEnd, usePersistentState } from '../../hooks/usePersistentState'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'
import { applyPoolDrop } from '../../hooks/useQrDrops'
import {
  DEFAULT_SETTINGS,
  PRESET_DURATIONS,
  abortUplink,
  durationsFromSettings,
  formatCountdown,
  isUplinkLog,
  isUplinkSession,
  isUplinkSettings,
  localDay,
  pauseUplink,
  phaseProgress,
  remainingOf,
  restoreUplink,
  resumeUplink,
  rollUplinkDrop,
  sessionDots,
  shouldLoseSignal,
  signalRank,
  startUplink,
  tickUplink,
  uplinkStats,
  watchHiddenStart,
  watchHiddenTick,
  watchMarkFrozen,
  type CompletedFocus,
  type FocusPresetId,
  type HiddenWatch,
  type TickEvent,
  type UplinkSession,
  type UplinkSettings,
} from '../../lib/uplink'
import type { AwardedDrop } from '../../lib/qrDrops'
import {
  createUplinkHum,
  notifyPhase,
  playPhaseChime,
  pulseVibrate,
} from '../../lib/uplinkHum'

const PRESET_CHIPS: { id: FocusPresetId; label: string }[] = [
  { id: '15/5', label: '15 MIN' },
  { id: '25/5', label: '25 MIN' },
  { id: '50/10', label: '50 MIN' },
]

const RING_R = 54
const RING_C = 2 * Math.PI * RING_R
const FLASH_MS = 1300

function phaseLabel(session: UplinkSession, flash: 'payoff' | 'lost' | null): string {
  if (flash === 'lost') return 'SIGNAL LOST'
  if (flash === 'payoff') return 'SIGNAL LOCKED'
  if (session.status === 'idle') return 'READY'
  if (session.phase === 'focus') return 'UPLINK HELD'
  if (session.phase === 'longBreak') return 'LONG BREAK'
  return 'BREAK'
}

function applySettingsPreset(prev: UplinkSettings, preset: FocusPresetId): UplinkSettings {
  return { ...prev, preset, ...PRESET_DURATIONS[preset] }
}

function activePreset(settings: UplinkSettings): FocusPresetId | null {
  if (settings.preset !== 'custom' && settings.preset in PRESET_DURATIONS) return settings.preset
  let best: FocusPresetId = '25/5'
  let dist = Infinity
  for (const id of Object.keys(PRESET_DURATIONS) as FocusPresetId[]) {
    const d = Math.abs(PRESET_DURATIONS[id].focusMin - settings.focusMin)
    if (d < dist) {
      best = id
      dist = d
    }
  }
  return dist === 0 ? best : null
}

function restoreIdle(): UplinkSession {
  return {
    status: 'idle',
    phase: 'focus',
    endsAt: 0,
    remainingMs: 0,
    cycleCount: 0,
    durations: durationsFromSettings(DEFAULT_SETTINGS),
  }
}

export function UplinkTool() {
  const reduced = usePrefersReducedMotion()
  const [settings, setSettings] = usePersistentState<UplinkSettings>(STORAGE_KEYS.uplinkSettings, DEFAULT_SETTINGS, {
    validate: isUplinkSettings,
  })
  const [session, setSession] = usePersistentState<UplinkSession>(STORAGE_KEYS.uplinkSession, { ...restoreIdle() }, {
    validate: isUplinkSession,
  })
  const [log, setLog] = usePersistentState<CompletedFocus[]>(STORAGE_KEYS.uplinkLog, [], {
    validate: isUplinkLog,
    cap: capEnd(STORAGE_CAPS.uplinkLog),
  })
  const [now, setNow] = useState(() => Date.now())
  const [flash, setFlash] = useState<'payoff' | 'lost' | null>(null)
  const [drop, setDrop] = useState<AwardedDrop | null>(null)

  const sessionRef = useRef(session)
  sessionRef.current = session
  const settingsRef = useRef(settings)
  settingsRef.current = settings
  const humRef = useRef<ReturnType<typeof createUplinkHum> | null>(null)
  const restoredRef = useRef(false)
  const watchRef = useRef<HiddenWatch | null>(null)
  const flashTimerRef = useRef<number>(0)

  const remaining = remainingOf(session, now)
  const progress = phaseProgress(session, now)
  const today = localDay(now)
  const stats = useMemo(() => uplinkStats(log, today), [log, today])
  const album = useProgress()
  const rank = useMemo(() => signalRank(log.length), [log.length])
  const dots = sessionDots(session)
  const busy = session.status !== 'idle'
  const selected = activePreset(settings)

  const triggerFlash = useCallback((kind: 'payoff' | 'lost') => {
    window.clearTimeout(flashTimerRef.current)
    setFlash(kind)
    flashTimerRef.current = window.setTimeout(() => setFlash(null), FLASH_MS)
  }, [])

  const announce = useCallback((events: TickEvent[]) => {
    if (events.length === 0) return
    playPhaseChime()
    pulseVibrate()
    if (!settingsRef.current.notifyOn) return
    const start = events.find((e) => e.type === 'phase-start')
    if (start && start.type === 'phase-start') notifyPhase(start.phase)
  }, [])

  const applyEvents = useCallback(
    (events: TickEvent[]) => {
      const additions = events.filter((e) => e.type === 'focus-complete').map((e) => e.entry)
      if (additions.length) {
        setLog((prev) => [...prev, ...additions])
        triggerFlash('payoff')
        if (rollUplinkDrop()) {
          const awarded = applyPoolDrop(additions[additions.length - 1]?.endedAt ?? Date.now())
          if (awarded) setDrop(awarded)
        }
      }
      for (const e of additions) {
        logEvent('uplink', `FOCUS COMPLETE · ${Math.max(1, Math.round(e.durationMs / 60_000))} MIN`, { id: e.id, t: e.endedAt })
        completeTask('uplink', e.endedAt)
      }
      announce(events)
    },
    [announce, setLog, triggerFlash],
  )

  const syncHum = useCallback((next: UplinkSession, humOn: boolean, volume: number) => {
    const should = humOn && next.status === 'running' && next.phase === 'focus'
    const hum = humRef.current
    if (!hum) return
    hum.setVolume(volume)
    if (should && !hum.playing) void hum.start()
    if (!should && hum.playing) hum.stop()
  }, [])

  const loseSignal = useCallback(() => {
    watchRef.current = null
    const next = abortUplink(sessionRef.current)
    sessionRef.current = next
    setSession(next)
    setNow(Date.now())
    setDrop(null)
    triggerFlash('lost')
    syncHum(next, settingsRef.current.humOn, settingsRef.current.humVolume)
  }, [setSession, syncHum, triggerFlash])

  useEffect(() => {
    const hum = createUplinkHum(settingsRef.current.humVolume)
    humRef.current = hum
    return () => {
      hum.stop()
      humRef.current = null
      window.clearTimeout(flashTimerRef.current)
    }
  }, [])

  // Rehydrate once on mount so a mid-session reload catches up from timestamps.
  useEffect(() => {
    if (restoredRef.current) return
    restoredRef.current = true
    const t = Date.now()
    const result = restoreUplink(sessionRef.current, t)
    sessionRef.current = result.session
    setSession(result.session)
    setNow(t)
    if (result.events.length) applyEvents(result.events)
    syncHum(result.session, settingsRef.current.humOn, settingsRef.current.humVolume)
    // mount-only restore
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const pulse = () => {
      const t = Date.now()
      if (document.visibilityState === 'hidden' && watchRef.current) {
        watchRef.current = watchHiddenTick(watchRef.current, t)
        const result = tickUplink(sessionRef.current, t)
        if (result.session !== sessionRef.current || result.events.length) {
          sessionRef.current = result.session
          setSession(result.session)
          if (result.events.length) {
            applyEvents(result.events)
            syncHum(result.session, settingsRef.current.humOn, settingsRef.current.humVolume)
          }
        }
        if (shouldLoseSignal(sessionRef.current, watchRef.current, t)) {
          loseSignal()
          return
        }
        setNow(t)
        return
      }
      const result = tickUplink(sessionRef.current, t)
      if (result.session !== sessionRef.current || result.events.length) {
        sessionRef.current = result.session
        setSession(result.session)
        if (result.events.length) {
          applyEvents(result.events)
          syncHum(result.session, settingsRef.current.humOn, settingsRef.current.humVolume)
        }
      }
      setNow(t)
    }
    const id = window.setInterval(pulse, 200)
    const onVis = () => {
      const t = Date.now()
      const runningFocus = sessionRef.current.status === 'running' && sessionRef.current.phase === 'focus'
      if (document.visibilityState === 'hidden') {
        if (runningFocus && !watchRef.current) watchRef.current = watchHiddenStart(t)
        return
      }
      const watch = watchRef.current
      if (watch) {
        watchRef.current = watchHiddenTick(watch, t)
        if (shouldLoseSignal(sessionRef.current, watchRef.current, t)) {
          loseSignal()
          return
        }
        watchRef.current = null
      }
      pulse()
    }
    const onFreeze = () => {
      if (watchRef.current) watchRef.current = watchMarkFrozen(watchRef.current)
    }
    document.addEventListener('visibilitychange', onVis)
    document.addEventListener('freeze', onFreeze)
    window.addEventListener('focus', pulse)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVis)
      document.removeEventListener('freeze', onFreeze)
      window.removeEventListener('focus', pulse)
    }
  }, [applyEvents, loseSignal, setSession, syncHum])

  useEffect(() => {
    syncHum(session, settings.humOn, settings.humVolume)
  }, [session, settings.humOn, settings.humVolume, syncHum])

  const start = () => {
    const t = Date.now()
    watchRef.current = null
    const next =
      session.status === 'paused' ? resumeUplink(sessionRef.current, t) : startUplink(durationsFromSettings(settings), t, session.cycleCount)
    sessionRef.current = next
    setSession(next)
    setNow(t)
    setDrop(null)
    setFlash(null)
    syncHum(next, settings.humOn, settings.humVolume)
  }

  const pause = () => {
    const t = Date.now()
    watchRef.current = null
    const next = pauseUplink(sessionRef.current, t)
    sessionRef.current = next
    setSession(next)
    setNow(t)
    syncHum(next, settings.humOn, settings.humVolume)
  }

  const reset = () => {
    watchRef.current = null
    const next = {
      ...abortUplink(sessionRef.current),
      cycleCount: 0,
      durations: durationsFromSettings(settings),
    }
    sessionRef.current = next
    setSession(next)
    setNow(Date.now())
    setDrop(null)
    setFlash(null)
    syncHum(next, settings.humOn, settings.humVolume)
  }

  const label = phaseLabel(session, flash)

  return (
    <div
      className={`tool-body uplink-tool${reduced ? ' is-reduced' : ''}`}
      data-phase={session.status === 'idle' ? 'idle' : session.phase}
      data-status={session.status}
      data-flash={flash ?? undefined}
    >
      <div className="uplink-clock" data-phase={session.status === 'idle' ? 'idle' : session.phase} data-status={session.status}>
        <svg className="uplink-ring" viewBox="0 0 120 120" aria-hidden="true">
          <circle className="uplink-ring-track" cx="60" cy="60" r={RING_R} />
          <circle
            className="uplink-ring-arc"
            cx="60"
            cy="60"
            r={RING_R}
            strokeDasharray={RING_C}
            strokeDashoffset={RING_C * (1 - progress)}
          />
        </svg>
        <div className="uplink-clock-face">
          <span className="uplink-phase">{label}</span>
          <span className="uplink-time" aria-live="polite">
            {formatCountdown(remaining)}
          </span>
          {session.status === 'paused' && flash !== 'lost' ? <span className="tag">PAUSED</span> : null}
        </div>
      </div>

      <ol className="uplink-pips" aria-label={`Focus sessions ${dots.filled} of ${dots.total}`}>
        {Array.from({ length: dots.total }, (_, i) => {
          const on = i < dots.filled
          const current = dots.current === i
          return (
            <li
              key={i}
              className={`uplink-pip${on ? ' is-on' : ''}${current ? ' is-current' : ''}`}
            />
          )
        })}
      </ol>

      <div className="uplink-fun">
        <p className="uplink-strength" aria-label={`Signal strength ${rank.name}, ${rank.bars} of ${rank.total} bars`}>
          <span className="uplink-fun-k">STRENGTH</span>
          <span className="uplink-bars" aria-hidden="true">
            {Array.from({ length: rank.total }, (_, i) => (
              <span key={i} className={i < rank.bars ? 'uplink-bar is-on' : 'uplink-bar'} />
            ))}
          </span>
          <span className="uplink-rank">{rank.name}</span>
        </p>
        <p className={`uplink-streak${stats.streak ? ' is-hot' : ''}`} aria-label={`Focus days in a row: ${stats.streak}`}>
          <span className="uplink-fun-k">FOCUS DAYS</span>
          <span className="uplink-streak-n">{stats.streak}</span>
        </p>
      </div>

      <p className="ui-hint uplink-today-hint">
        {tasksDone(album).uplink ? 'TODAY: RUN ONE UPLINK ✓ DONE' : 'TODAY: FINISH ONE FOCUS SESSION TO TICK OFF "RUN ONE UPLINK"'}
      </p>

      <div className={`ui-chip-row uplink-presets${busy ? " is-locked" : ""}`} role="group" aria-label="Focus length">
        {PRESET_CHIPS.map((chip) => (
          <Chip
            key={chip.id}
            label={chip.label}
            active={selected === chip.id}
            onClick={() => {
              if (busy) return
              setSettings((s) => applySettingsPreset(s, chip.id))
            }}
          />
        ))}
      </div>

      <div className="uplink-actions">
        {session.status === 'running' ? (
          <Button className="uplink-start" onClick={pause}>
            PAUSE
          </Button>
        ) : (
          <Button className="uplink-start" onClick={start}>
            START
          </Button>
        )}
        {busy || session.cycleCount > 0 ? (
          <Button variant="ghost" compact className="uplink-reset" onClick={reset}>
            RESET
          </Button>
        ) : null}
      </div>

      <div className="uplink-hum">
        <Toggle label="HUM" checked={settings.humOn} onChange={(humOn) => setSettings((s) => ({ ...s, humOn }))} />
      </div>

      {drop ? <DropReveal drop={drop} reduced={reduced} source="uplink" /> : null}
    </div>
  )
}
