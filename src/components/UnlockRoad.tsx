import { ROAD } from '../data/album'
import { oracleUnlockHint } from '../lib/oracleRewards'
import { useDeckRoute } from '../hooks/useDeckRoute'
import { useProgress } from '../hooks/useProgress'
import { roadStatus, streakStatus } from '../lib/progress'
import { Button } from './ui/Button'

export function LockIcon({ size = 12 }: { size?: number }) {
  return (
    <svg className="lock-icon" width={size} height={size} viewBox="0 0 12 12" aria-hidden="true" focusable="false">
      <path d="M3.2 5.2V3.8a2.8 2.8 0 0 1 5.6 0v1.4" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <rect x="2" y="5.2" width="8" height="5.6" fill="currentColor" />
    </svg>
  )
}

const plural = (n: number) => `${n} ${n === 1 ? 'DAY' : 'DAYS'}`

/** The one unlock road: milestones at days 1, 2, 3, 5, 7, 10, 14, 21 and 30. Compact on TODAY, full in SYS. */
export function UnlockRoad({ compact = false }: { compact?: boolean }) {
  const p = useProgress()
  const { navigate } = useDeckRoute()
  const road = roadStatus(p, ROAD)
  const st = streakStatus(p)
  const nextLine = road.next ? `NEXT: ${road.next.stop.reward} in ${plural(road.next.inDays)}` : 'ROAD COMPLETE · KEEP THE STREAK GOING'

  if (compact) {
    return (
      <div className="road is-compact" aria-label="Unlock road">
        <ol className="road-line">
          {road.stops.map((s) => (
            <li key={s.id} className={`road-dot ${s.reached ? 'is-reached' : ''} ${s.next ? 'is-next' : ''}`}>
              <span className="road-dot-mark" aria-label={s.reached ? `Day ${s.days} reached` : `Day ${s.days} locked`}>
                {s.reached ? '✓' : <LockIcon size={11} />}
              </span>
              <span className="road-dot-day">{s.days}</span>
            </li>
          ))}
        </ol>
        <p className="road-next">{nextLine}</p>
      </div>
    )
  }

  return (
    <section className="road" aria-label="Unlock road">
      <p className="ui-label">UNLOCK ROAD</p>
      <ol className="road-list">
        {road.stops.map((s) => {
          const left = Math.max(1, s.days - st.current)
          return (
            <li key={s.id} className={`road-stop ${s.reached ? 'is-reached' : ''} ${s.next ? 'is-next' : ''}`}>
              <span className="road-stop-mark" aria-hidden="true">
                {s.reached ? '✓' : <LockIcon size={13} />}
              </span>
              <span className="road-stop-body">
                <span className="road-stop-day">DAY {s.days}</span>
                <span className="road-stop-title">
                  {s.reward} · {s.title}
                </span>
                {!s.reached && oracleUnlockHint(s.id) ? (
                  <span className="road-stop-alt">◇ OR ASK THE ORACLE</span>
                ) : null}
                <span className="road-stop-state">
                  {s.reached ? 'UNLOCKED' : s.next ? `NEXT · ${plural(left)} TO GO` : `LOCKED · ${plural(left)} TO GO`}
                </span>
              </span>
            </li>
          )
        })}
      </ol>
      <p className="road-next">{nextLine}</p>
      <p className="road-bonus">
        BONUS DROPS: scan any QR code (3 a day). Secret DECODER: codes still open their own rewards.
      </p>
      <div className="ui-row">
        <Button compact variant="ghost" onClick={() => navigate('tools', 'archive')}>
          OPEN REWARDS
        </Button>
      </div>
    </section>
  )
}
