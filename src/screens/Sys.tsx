import { useEffect, useState } from 'react'
import { GuideButton } from '../components/GuideButton'
import { GuidePanel } from '../components/GuidePanel'
import { useGuide } from '../hooks/useGuide'
import { Meter } from '../components/Meter'
import { ALBUM_TITLE, TRACKS, UNLOCKS } from '../data/album'
import { RELEASE_MS, syncUnlocks, useProgress } from '../hooks/useProgress'
import { useEvents } from '../hooks/useEvents'
import { STORAGE_KEYS, readStored } from '../hooks/usePersistentState'
import { formatUptime, getUptimeMs } from '../lib/session'
import { countdown, dayKey, formatCountdown, streakStatus } from '../lib/progress'
import { unlockedIndexes } from '../lib/playlist'
import { isCompletedFocus } from '../lib/uplink'
import { remainingToday, useQrDrops } from '../hooks/useQrDrops'
import { DROP_CAP } from '../lib/qrDrops'

type Stat = { label: string; value: string }

function localCounts(): { pulse: number; focusMin: number } {
  const pulse = readStored<unknown>(STORAGE_KEYS.pulseReadings, [])
  const log = readStored<unknown>(STORAGE_KEYS.uplinkLog, [])
  const done = Array.isArray(log) ? log.filter(isCompletedFocus) : []
  return {
    pulse: Array.isArray(pulse) ? pulse.length : 0,
    focusMin: Math.round(done.reduce((sum, e) => sum + e.durationMs, 0) / 60_000),
  }
}

const n2 = (n: number) => String(n).padStart(2, '0')

export function Sys() {
  const guide = useGuide('sys')
  const progress = useProgress()
  const events = useEvents()
  const qr = useQrDrops()
  const [now, setNow] = useState(() => Date.now())
  const release = countdown(now, RELEASE_MS)

  useEffect(() => {
    if (release.live) syncUnlocks()
  }, [release.live])

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const streak = streakStatus(progress, now)
  const today = dayKey(now)
  const solvedToday = progress.solved.includes(today)
  const have = UNLOCKS.filter((u) => progress.unlocked.includes(u.id)).length
  const tracksOpen = unlockedIndexes(TRACKS, progress.unlocked).length
  const { pulse, focusMin } = localCounts()
  const plays = events.filter((e) => e.k === 'track').length

  const stats: Stat[] = [
    { label: 'STREAK', value: `${n2(streak.current)} DAYS` },
    { label: 'BEST', value: `${n2(streak.best)} DAYS` },
    { label: 'SIGNALS SOLVED', value: n2(progress.solved.length) },
    { label: 'ORACLE CONSULTS', value: n2(progress.pulls) },
    { label: 'CODES REDEEMED', value: n2(progress.codes.length) },
    { label: 'TRACK PLAYS', value: n2(plays) },
    { label: 'PULSE READINGS', value: n2(pulse) },
    { label: 'FOCUS MINUTES', value: String(focusMin) },
  ]

  return (
    <section className="screen screen-sys">
      <header className="screen-title">
        <span>
          SYS <span className="tag">NODE 07</span>
        </span>
        <div className="screen-title-actions">
          <GuideButton id="sys" open={guide.open} unseen={guide.unseen} onToggle={guide.toggle} />
        </div>
      </header>
      <GuidePanel id="sys" open={guide.open} onClose={guide.close} />
      <div className={`sys-album ${release.live ? 'is-live' : ''}`} role="timer" aria-label="Album release countdown">
        <span className="sys-album-prompt" aria-hidden="true">&gt;</span>
        <span className="sys-album-text">
          <span>ALBUM: {ALBUM_TITLE} //</span> <span className="sys-album-time">{formatCountdown(release)}</span>
        </span>
        <span className="sys-album-cursor" aria-hidden="true" />
      </div>
      <div className="sys-uptime">
        <span className="label">UPTIME</span>
        <span className="value">{formatUptime(getUptimeMs(now))}</span>
      </div>
      <div className="sys-stack">
        <Meter label="ARCHIVE UNLOCKED" value={`${have}/${UNLOCKS.length}`} ratio={have / Math.max(1, UNLOCKS.length)} />
        <Meter label="TRANSMISSIONS OPEN" value={`${tracksOpen}/${TRACKS.length}`} ratio={tracksOpen / Math.max(1, TRACKS.length)} />
        <div className="sys-today" aria-label="Today">
          <span className="label">TODAY</span>
          <span className={streak.pulledToday ? 'is-done' : ''}>ORACLE {streak.pulledToday ? '✓' : '·'}</span>
          <span className={solvedToday ? 'is-done' : ''}>SIGNAL {solvedToday ? '✓' : '·'}</span>
          <span className={remainingToday(qr, now) < DROP_CAP ? 'is-done' : ''}>
            QR {remainingToday(qr, now)}/{DROP_CAP}
          </span>
          {streak.atRisk ? <span className="is-risk">STREAK AT RISK</span> : null}
        </div>
        <dl className="sys-stats">
          {stats.map((s) => (
            <div key={s.label} className="sys-stat">
              <dt>{s.label}</dt>
              <dd>{s.value}</dd>
            </div>
          ))}
        </dl>
        <p className="ui-hint">read from this device · nothing leaves your phone</p>
      </div>
    </section>
  )
}
