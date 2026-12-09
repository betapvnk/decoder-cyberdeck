import { useEffect } from 'react'
import { dismissCelebration, unlockTitle, useCelebration } from '../hooks/useProgress'
import { formatStreak } from '../lib/progress'

const SHOW_MS = 4200

/** The DAY COMPLETE moment: a short CRT flash, the streak, anything just unlocked. Tap to dismiss. */
export function DayComplete() {
  const c = useCelebration()

  useEffect(() => {
    if (!c) return
    const id = window.setTimeout(dismissCelebration, SHOW_MS)
    return () => window.clearTimeout(id)
  }, [c])

  if (!c) return null
  return (
    <div key={c.id} className="day-complete" role="status" aria-live="polite" onClick={dismissCelebration}>
      <span className="day-flash" aria-hidden="true" />
      <div className="day-card">
        <p className="day-kicker">3/3 TASKS</p>
        <p className="day-title">DAY COMPLETE</p>
        <p className="day-streak">{formatStreak(c.streak)}</p>
        {c.shards > 0 ? <p className="day-shards">+{c.shards} SHARDS</p> : null}
        {c.passUsed ? <p className="day-note">FREE PASS USED · STREAK SAVED</p> : null}
        {c.newly.map((id) => (
          <p key={id} className="day-unlock">
            UNLOCKED → {unlockTitle(id)}
          </p>
        ))}
        <p className="day-hint">tap to continue</p>
      </div>
    </div>
  )
}
