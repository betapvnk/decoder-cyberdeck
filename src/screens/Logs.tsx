import { useEffect, useMemo, useRef, useState } from 'react'
import { GuideButton } from '../components/GuideButton'
import { GuidePanel } from '../components/GuidePanel'
import { useGuide } from '../hooks/useGuide'
import { useDeckRoute } from '../hooks/useDeckRoute'
import { Chip } from '../components/ui/Chip'
import { Button } from '../components/ui/Button'
import { clearEvents, useEvents } from '../hooks/useEvents'
import { dayLabel, EVENT_LABEL, groupOf, isMilestone, sortFeed, timeLabel, type EventGroup } from '../lib/events'

type Filter = 'ALL' | EventGroup
const FILTERS: readonly Filter[] = ['ALL', 'DAILY', 'ALBUM', 'TOOLS']
/** Plain names on the chips; the internal group ids stay put. */
const FILTER_LABEL: Record<Filter, string> = { ALL: 'ALL', DAILY: 'DAILY', ALBUM: 'REWARDS', TOOLS: 'TOOLS' }

/** LOGS: a real activity feed built from what the user actually did on this device. */
export function Logs() {
  const guide = useGuide('logs')
  const { navigate } = useDeckRoute()
  const events = useEvents()
  const [filter, setFilter] = useState<Filter>('ALL')
  const [armed, setArmed] = useState(false)
  const armTimer = useRef<number | null>(null)

  useEffect(
    () => () => {
      if (armTimer.current != null) window.clearTimeout(armTimer.current)
    },
    [],
  )

  const feed = useMemo(() => sortFeed(events), [events])
  const visible = useMemo(() => (filter === 'ALL' ? feed : feed.filter((e) => groupOf(e.k) === filter)), [feed, filter])

  const rows = useMemo(() => {
    const now = Date.now()
    const out: ({ type: 'day'; label: string } | { type: 'event'; e: (typeof visible)[number] })[] = []
    let last = ''
    for (const e of visible) {
      const label = dayLabel(e.t, now)
      if (label !== last) {
        out.push({ type: 'day', label })
        last = label
      }
      out.push({ type: 'event', e })
    }
    return out
  }, [visible])

  const onClear = () => {
    if (!armed) {
      setArmed(true)
      armTimer.current = window.setTimeout(() => setArmed(false), 3000)
      return
    }
    if (armTimer.current != null) window.clearTimeout(armTimer.current)
    setArmed(false)
    clearEvents()
  }

  return (
    <section className="screen screen-logs">
      <header className="screen-title">
        <span>
          LOGS <span className="tag">{visible.length}/{events.length}</span>
        </span>
        <div className="screen-title-actions">
          <GuideButton id="logs" open={guide.open} unseen={guide.unseen} onToggle={guide.toggle} />
        </div>
      </header>
      <GuidePanel id="logs" open={guide.open} onClose={guide.close} />
      {events.length === 0 ? (
        <div className="feed-empty" role="status">
          <p className="feed-empty-line">
            <span aria-hidden="true">&gt; </span>NO ACTIVITY YET<span className="feed-cursor" aria-hidden="true" />
          </p>
          <p className="feed-empty-hint">
            This feed fills with what you do on the deck: finished days, Oracle questions, signals you decode, rewards you unlock, bonus drops, songs you play and focus sessions.
          </p>
          <div className="ui-row">
            <Button compact onClick={() => navigate('oracle')}>
              ASK THE ORACLE
            </Button>
            <Button compact variant="ghost" onClick={() => navigate('tools')}>
              OPEN TOOLS
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div className="log-filters">
            <div className="ui-chip-row" role="group" aria-label="Filter">
              {FILTERS.map((f) => (
                <Chip key={f} label={FILTER_LABEL[f]} active={filter === f} onClick={() => setFilter(f)} />
              ))}
              <Button variant="ghost" compact onClick={onClear}>
                {armed ? 'TAP AGAIN' : 'CLEAR'}
              </Button>
            </div>
          </div>
          {visible.length === 0 ? (
            <p className="ui-hint">nothing in {FILTER_LABEL[filter]} yet</p>
          ) : (
            <ul className="log-list feed-list">
              {rows.map((row) =>
                row.type === 'day' ? (
                  <li key={`day-${row.label}`} className="feed-day" aria-label={row.label}>
                    <span>{row.label}</span>
                  </li>
                ) : (
                  <li key={row.e.id} className={`log-item feed-item ${isMilestone(row.e.k) ? 'is-milestone' : ''}`}>
                    <span className="log-time">{timeLabel(row.e)}</span>
                    <span className={`log-ch ${isMilestone(row.e.k) ? 'is-warn' : 'is-info'}`}>{EVENT_LABEL[row.e.k]}</span>
                    <span className="log-msg">{row.e.m}</span>
                  </li>
                ),
              )}
            </ul>
          )}
        </>
      )}
    </section>
  )
}
