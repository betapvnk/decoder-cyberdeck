import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Segmented } from '../../components/ui/Segmented'
import { Slider } from '../../components/ui/Slider'
import { Toggle } from '../../components/ui/Toggle'
import { logEvent } from '../../hooks/useEvents'
import { STORAGE_CAPS, STORAGE_KEYS, capEnd, usePersistentState } from '../../hooks/usePersistentState'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'
import {
  DEFAULT_SETTINGS,
  abortUplink,
  durationsFromSettings,
  formatCountdown,
  formatMinutes,
  isUplinkLog,
  isUplinkSession,
  isUplinkSettings,
  localDay,
  pauseUplink,
  phaseProgress,
  remainingOf,
  restoreUplink,
  resumeUplink,
  startUplink,
  tickUplink,
  uplinkStats,
  weekdayShort,
  type CompletedFocus,
  type PhaseKind,
  type PresetId,
  type TickEvent,
  type UplinkSession,
  type UplinkSettings,
} from '../../lib/uplink'
import {
  createUplinkHum,
  notificationsAvailable,
  notifyPhase,
  playPhaseChime,
  pulseVibrate,
  requestNotifyPermission,
} from '../../lib/uplinkHum'

const PRESET_OPTIONS: { id: PresetId; label: string }[] = [
  { id: '25/5', label: '25/5' },
  { id: '50/10', label: '50/10' },
  { id: 'custom', label: 'CUSTOM' },
]

const RING_R = 54
const RING_C = 2 * Math.PI * RING_R

const PHASE_LABEL: Record<PhaseKind, string> = {
  focus: 'FOCUS',
  break: 'BREAK',
  longBreak: 'LONG BREAK',
}

function statusTag(session: UplinkSession): string {
  if (session.status === 'idle') return 'STANDBY'
  if (session.status === 'paused') return 'PAUSED'
  return 'RUNNING'
}

function applySettingsPreset(prev: UplinkSettings, preset: PresetId): UplinkSettings {
  if (preset === '25/5') return { ...prev, preset, focusMin: 25, breakMin: 5, longBreakMin: 15 }
  if (preset === '50/10') return { ...prev, preset, focusMin: 50, breakMin: 10, longBreakMin: 20 }
  return { ...prev, preset }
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
  const [notifyHint, setNotifyHint] = useState<string | null>(null)

  const sessionRef = useRef(session)
  sessionRef.current = session
  const settingsRef = useRef(settings)
  settingsRef.current = settings
  const humRef = useRef<ReturnType<typeof createUplinkHum> | null>(null)
  const restoredRef = useRef(false)

  const remaining = remainingOf(session, now)
  const progress = phaseProgress(session, now)
  const today = localDay(now)
  const stats = useMemo(() => uplinkStats(log, today), [log, today])
  const busy = session.status !== 'idle'
  const notifyOk = notificationsAvailable()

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
      if (additions.length) setLog((prev) => [...prev, ...additions])
      for (const e of additions) {
        logEvent('uplink', `FOCUS COMPLETE · ${Math.max(1, Math.round(e.durationMs / 60_000))} MIN`, { id: e.id, t: e.endedAt })
      }
      announce(events)
    },
    [announce, setLog],
  )

  const syncHum = useCallback((next: UplinkSession, humOn: boolean, volume: number) => {
    const should = humOn && next.status === 'running' && next.phase === 'focus'
    const hum = humRef.current
    if (!hum) return
    hum.setVolume(volume)
    if (should && !hum.playing) void hum.start()
    if (!should && hum.playing) hum.stop()
  }, [])

  useEffect(() => {
    const hum = createUplinkHum(settingsRef.current.humVolume)
    humRef.current = hum
    return () => {
      hum.stop()
      humRef.current = null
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
      if (document.visibilityState === 'visible') pulse()
    }
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('focus', pulse)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('focus', pulse)
    }
  }, [applyEvents, setSession, syncHum])

  useEffect(() => {
    syncHum(session, settings.humOn, settings.humVolume)
  }, [session, settings.humOn, settings.humVolume, syncHum])

  const establish = () => {
    const t = Date.now()
    const next = startUplink(durationsFromSettings(settings), t, session.cycleCount)
    sessionRef.current = next
    setSession(next)
    setNow(t)
    void (async () => {
      syncHum(next, settings.humOn, settings.humVolume)
    })()
  }

  const pause = () => {
    const t = Date.now()
    const next = pauseUplink(sessionRef.current, t)
    sessionRef.current = next
    setSession(next)
    setNow(t)
    syncHum(next, settings.humOn, settings.humVolume)
  }

  const resume = () => {
    const t = Date.now()
    const next = resumeUplink(sessionRef.current, t)
    sessionRef.current = next
    setSession(next)
    setNow(t)
    syncHum(next, settings.humOn, settings.humVolume)
  }

  const abort = () => {
    const next = abortUplink(sessionRef.current)
    sessionRef.current = next
    setSession(next)
    setNow(Date.now())
    syncHum(next, settings.humOn, settings.humVolume)
  }

  const onNotify = async (on: boolean) => {
    if (!on) {
      setSettings((s) => ({ ...s, notifyOn: false }))
      setNotifyHint(null)
      return
    }
    if (!notifyOk) {
      setSettings((s) => ({ ...s, notifyOn: false }))
      setNotifyHint('Notifications are not available in this browser.')
      return
    }
    const granted = await requestNotifyPermission()
    setSettings((s) => ({ ...s, notifyOn: granted }))
    setNotifyHint(granted ? null : 'Permission was not granted. The in-app chime will still play.')
  }

  const phaseName = session.status === 'idle' ? 'READY' : PHASE_LABEL[session.phase]
  const maxWeek = Math.max(1, ...stats.week.map((d) => d.count))
  const nextLongIn =
    session.durations.longEvery - (session.cycleCount % session.durations.longEvery) || session.durations.longEvery

  return (
    <div className={`tool-body uplink-tool${reduced ? ' is-reduced' : ''}`}>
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
          <span className="uplink-phase">{phaseName}</span>
          <span className="uplink-time" aria-live="polite">
            {formatCountdown(remaining)}
          </span>
          <span className="tag">{statusTag(session)}</span>
        </div>
      </div>

      <p className="uplink-meta">
        {session.status === 'idle'
          ? `NEXT  ${settings.focusMin}/${settings.breakMin}  ·  LONG BREAK EVERY ${settings.longEvery}`
          : session.phase === 'focus'
            ? `SESSION ${session.cycleCount + 1} OF ${session.durations.longEvery}  ·  THEN ${nextLongIn === 1 ? 'LONG BREAK' : 'BREAK'}`
            : `HOLDING  ·  NEXT FOCUS ${formatCountdown(remaining)}`}
      </p>

      <Segmented
        label="PRESET"
        value={settings.preset}
        options={PRESET_OPTIONS}
        onChange={(id) => {
          if (busy) return
          setSettings((s) => applySettingsPreset(s, id))
        }}
        compact
      />

      {settings.preset === 'custom' ? (
        <div className="uplink-custom">
          <Slider
            label="FOCUS"
            value={settings.focusMin}
            min={1}
            max={90}
            unit=" MIN"
            disabled={busy}
            onChange={(focusMin) => setSettings((s) => ({ ...s, focusMin, preset: 'custom' }))}
          />
          <Slider
            label="BREAK"
            value={settings.breakMin}
            min={1}
            max={30}
            unit=" MIN"
            disabled={busy}
            onChange={(breakMin) => setSettings((s) => ({ ...s, breakMin, preset: 'custom' }))}
          />
          <Slider
            label="LONG BREAK"
            value={settings.longBreakMin}
            min={5}
            max={45}
            unit=" MIN"
            disabled={busy}
            onChange={(longBreakMin) => setSettings((s) => ({ ...s, longBreakMin, preset: 'custom' }))}
          />
        </div>
      ) : null}

      <div className="ui-row uplink-actions">
        {session.status === 'idle' ? (
          <Button onClick={establish}>ESTABLISH UPLINK</Button>
        ) : (
          <>
            {session.status === 'paused' ? (
              <Button onClick={resume}>RESUME</Button>
            ) : (
              <Button variant="ghost" onClick={pause}>
                PAUSE
              </Button>
            )}
            <Button variant="danger" onClick={abort}>
              ABORT
            </Button>
          </>
        )}
      </div>

      <div className="uplink-hum">
        <Toggle
          label="HUM"
          checked={settings.humOn}
          onChange={(humOn) => setSettings((s) => ({ ...s, humOn }))}
        />
        {settings.humOn ? (
          <Slider
            label="VOLUME"
            value={Math.round(settings.humVolume * 100)}
            min={0}
            max={100}
            unit="%"
            onChange={(n) => setSettings((s) => ({ ...s, humVolume: n / 100 }))}
          />
        ) : null}
      </div>

      <div className="uplink-notify">
        <Toggle label="NOTIFY" checked={settings.notifyOn} onChange={(on) => void onNotify(on)} disabled={!notifyOk && !settings.notifyOn} />
        {notifyHint ? <p className="ui-hint">{notifyHint}</p> : null}
        {!notifyOk ? <p className="ui-hint">Notifications need a supported browser (often a home-screen install on iPhone).</p> : null}
      </div>

      <div className="uplink-log">
        <p className="pulse-readings-title">LOG</p>
        <div className="uplink-stats">
          <div>
            <span className="uplink-k">TODAY</span>
            <span className="uplink-v">
              {stats.todayCount} {stats.todayCount === 1 ? 'SESSION' : 'SESSIONS'}
            </span>
          </div>
          <div>
            <span className="uplink-k">FOCUS</span>
            <span className="uplink-v">{formatMinutes(stats.todayMinutes)} TODAY</span>
          </div>
          <div>
            <span className="uplink-k">TOTAL</span>
            <span className="uplink-v">{formatMinutes(stats.totalMinutes)}</span>
          </div>
          <div>
            <span className="uplink-k">STREAK</span>
            <span className="uplink-v">{stats.streak ? `${stats.streak} DAY${stats.streak === 1 ? '' : 'S'}` : '—'}</span>
          </div>
        </div>
        <div className="uplink-week" role="img" aria-label="Completed focus sessions over the last seven days">
          {stats.week.map((day) => {
            const pct = day.count === 0 ? 0 : Math.max(12, Math.round((day.count / maxWeek) * 100))
            return (
              <div key={day.day} className={day.day === today ? 'uplink-week-col is-today' : 'uplink-week-col'}>
                <div className="uplink-week-track" aria-hidden="true">
                  <span className="uplink-week-bar" style={{ height: `${pct}%` }} />
                </div>
                <span className="uplink-week-lab">{weekdayShort(day.day)}</span>
                <span className="uplink-week-n">{day.count || ''}</span>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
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
