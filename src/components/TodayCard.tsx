import { useEffect, useState } from 'react'
import { useDeckRoute } from '../hooks/useDeckRoute'
import { useProgress } from '../hooks/useProgress'
import { formatStreak, streakStatus, tasksCount, tasksDone, type TaskId } from '../lib/progress'
import { UnlockRoad } from './UnlockRoad'

const ITEMS: { id: TaskId; label: string }[] = [
  { id: 'signal', label: "Decode today's signal" },
  { id: 'oracle', label: 'Ask the Oracle' },
  { id: 'uplink', label: 'Run one Uplink' },
]

const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']

/** TODAY: the three daily tasks, the one streak, and the road ahead. Boxes tick themselves when you really do the thing. */
export function TodayCard() {
  const p = useProgress()
  const { navigate } = useDeckRoute()
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const tick = () => setNow(Date.now())
    const id = window.setInterval(tick, 20_000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])

  const done = tasksDone(p, now)
  const n = tasksCount(done)
  const st = streakStatus(p, now)
  const d = new Date(now)
  const complete = n === ITEMS.length

  const go = (id: TaskId) => {
    if (id === 'signal') navigate('tools')
    else if (id === 'oracle') navigate('oracle')
    else navigate('tools', 'uplink')
  }

  const pass = st.passAvailable
    ? 'FREE PASS READY'
    : st.passUsedRecently
      ? `FREE PASS USED · BACK IN ${st.passBackIn}D`
      : `FREE PASS BACK IN ${st.passBackIn}D`
  const status = complete
    ? 'DAY COMPLETE · SEE YOU TOMORROW'
    : st.passWillCover
      ? `${n}/3 DONE · YOU MISSED YESTERDAY, FINISH TODAY AND YOUR FREE PASS COVERS IT`
      : st.atRisk
        ? `${n}/3 DONE · FINISH ALL 3 TODAY TO KEEP YOUR STREAK`
        : `${n}/3 DONE · FINISH ALL 3 TO COUNT TODAY`

  return (
    <section className={`today-card ${complete ? 'is-complete' : ''}`} aria-label="Today">
      <header className="today-head">
        <span className="today-title">
          TODAY <span className="today-date">{MON[d.getMonth()]} {String(d.getDate()).padStart(2, '0')}</span>
        </span>
        <span className={`today-streak ${st.current > 0 ? 'is-on' : ''}`}>{formatStreak(st.current)}</span>
      </header>
      <ul className="today-items">
        {ITEMS.map((it) => (
          <li key={it.id}>
            <button
              type="button"
              className={`today-item ${done[it.id] ? 'is-done' : ''}`}
              onClick={() => go(it.id)}
              aria-label={`${it.label}: ${done[it.id] ? 'done' : 'not done yet'}. Open`}
            >
              <span className="today-box" aria-hidden="true">{done[it.id] ? '✓' : ''}</span>
              <span className="today-label">{it.label}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className={`today-status ${st.atRisk && !complete ? 'is-risk' : ''}`} role="status">
        {status}
      </p>
      <p className="today-pass">{pass}</p>
      <UnlockRoad compact />
    </section>
  )
}
