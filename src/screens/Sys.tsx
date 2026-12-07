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
import { countdown, formatCountdown, formatStreak, streakStatus, tasksDone } from '../lib/progress'
import { UnlockRoad } from '../components/UnlockRoad'
import { Button } from '../components/ui/Button'
import { openIntro } from '../hooks/useIntro'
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
  const done = tasksDone(progress, now)
  const have = UNLOCKS.filter((u) => progress.unlocked.includes(u.id)).length
  const tracksOpen = unlockedIndexes(TRACKS, progress.unlocked).length
  const { pulse, focusMin } = localCounts()
  const plays = events.filter((e) => e.k === 'track').length

  const stats: Stat[] = [
    { label: 'STREAK', value: `${n2(streak.current)} DAYS` },
    { label: 'BEST STREAK', value: `${n2(streak.best)} DAYS` },
    { label: 'SIGNALS DECODED', value: n2(progress.solved.length) },
    { label: 'ORACLE ASKS', value: n2(progress.pulls) },
    { label: 'SECRET CODES', value: n2(progress.codes.length) },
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
        <p className={`sys-streak ${streak.current > 0 ? 'is-on' : ''}`}>
          <span>{formatStreak(streak.current)}</span>
          <span className="sys-streak-pass">
            {streak.passAvailable ? 'FREE PASS READY' : streak.passUsedRecently ? `FREE PASS USED · BACK IN ${streak.passBackIn}D` : `FREE PASS BACK IN ${streak.passBackIn}D`}
          </span>
        </p>
        <UnlockRoad />
        <Meter label="REWARDS UNLOCKED" value={`${have}/${UNLOCKS.length}`} ratio={have / Math.max(1, UNLOCKS.length)} />
        <Meter label="SONGS UNLOCKED" value={`${tracksOpen}/${TRACKS.length}`} ratio={tracksOpen / Math.max(1, TRACKS.length)} />
        <div className="sys-today" aria-label="Today">
          <span className="label">TODAY</span>
          <span className={done.signal ? 'is-done' : ''}>SIGNAL {done.signal ? '✓' : '·'}</span>
          <span className={done.oracle ? 'is-done' : ''}>ORACLE {done.oracle ? '✓' : '·'}</span>
          <span className={done.uplink ? 'is-done' : ''}>UPLINK {done.uplink ? '✓' : '·'}</span>
          <span className={remainingToday(qr, now) < DROP_CAP ? 'is-done' : ''}>
            BONUS DROPS {DROP_CAP - remainingToday(qr, now)}/{DROP_CAP}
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
        <div className="ui-row">
          <Button compact variant="ghost" onClick={openIntro}>
            REPLAY INTRO
          </Button>
        </div>
        <p className="ui-hint">read from this device · nothing leaves your phone</p>
      </div>
    </section>
  )
}
