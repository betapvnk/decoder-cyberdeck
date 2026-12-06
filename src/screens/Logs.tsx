import { useEffect, useRef, useState } from 'react'
import { GuideButton } from '../components/GuideButton'
import { GuidePanel } from '../components/GuidePanel'
import { useGuide } from '../hooks/useGuide'
import { Chip } from '../components/ui/Chip'
import { Toggle } from '../components/ui/Toggle'
import { Button } from '../components/ui/Button'
import {
  SAMPLE_LOGS,
  SAMPLE_LOG_CHANNELS,
  SAMPLE_LOG_LEVELS,
  SAMPLE_LOG_TEMPLATES,
  type SampleLogChannel,
  type SampleLogLevel,
} from '../data/sample'
import { formatUptime, getUptimeMs } from '../lib/session'

type LogEntry = {
  id: number
  t: string
  ch: SampleLogChannel
  level: SampleLogLevel
  msg: string
}

let logSeq = 1

function seedLogs(): LogEntry[] {
  return SAMPLE_LOGS.map((row) => ({
    id: logSeq++,
    t: row.t,
    ch: row.ch as SampleLogChannel,
    level: ('level' in row ? row.level : 'INFO') as SampleLogLevel,
    msg: row.msg,
  }))
}

export function Logs() {
  const guide = useGuide('logs')
  const [entries, setEntries] = useState<LogEntry[]>(seedLogs)
  const [paused, setPaused] = useState(false)
  const [autoscroll, setAutoscroll] = useState(true)
  const [channels, setChannels] = useState<Set<SampleLogChannel>>(() => new Set(SAMPLE_LOG_CHANNELS))
  const [levels, setLevels] = useState<Set<SampleLogLevel>>(() => new Set(SAMPLE_LOG_LEVELS))
  const listRef = useRef<HTMLUListElement>(null)
  const pausedRef = useRef(paused)
  pausedRef.current = paused

  useEffect(() => {
    const id = window.setInterval(() => {
      if (pausedRef.current) return
      const tmpl = SAMPLE_LOG_TEMPLATES[Math.floor(Math.random() * SAMPLE_LOG_TEMPLATES.length)]!
      setEntries((prev) => [
        ...prev,
        { id: logSeq++, t: formatUptime(getUptimeMs()), ch: tmpl.ch, level: tmpl.level, msg: tmpl.msg },
      ])
    }, 2600)
    return () => window.clearInterval(id)
  }, [])

  const visible = entries.filter((e) => channels.has(e.ch) && levels.has(e.level))

  useEffect(() => {
    if (!autoscroll) return
    const el = listRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [visible, autoscroll])

  const toggleCh = (ch: SampleLogChannel) => {
    setChannels((prev) => {
      const next = new Set(prev)
      if (next.has(ch)) next.delete(ch)
      else next.add(ch)
      return next
    })
  }
  const toggleLv = (lv: SampleLogLevel) => {
    setLevels((prev) => {
      const next = new Set(prev)
      if (next.has(lv)) next.delete(lv)
      else next.add(lv)
      return next
    })
  }

  return (
    <section className="screen screen-logs">
      <header className="screen-title">
        <span>
          LOGS <span className="tag">{visible.length}/{entries.length}</span>
        </span>
        <div className="screen-title-actions">
          <GuideButton id="logs" open={guide.open} unseen={guide.unseen} onToggle={guide.toggle} />
        </div>
      </header>
      <GuidePanel id="logs" open={guide.open} onClose={guide.close} />
      <div className="log-filters">
        <div className="ui-chip-row" role="group" aria-label="Channels">
          {SAMPLE_LOG_CHANNELS.map((ch) => (
            <Chip key={ch} label={ch} active={channels.has(ch)} onClick={() => toggleCh(ch)} />
          ))}
        </div>
        <div className="ui-chip-row" role="group" aria-label="Levels">
          {SAMPLE_LOG_LEVELS.map((lv) => (
            <Chip key={lv} label={lv} active={levels.has(lv)} onClick={() => toggleLv(lv)} />
          ))}
        </div>
        <div className="ui-row log-controls">
          <Toggle label={paused ? 'PAUSED' : 'LIVE'} checked={!paused} onChange={(on) => setPaused(!on)} />
          <Toggle label="AUTOSCROLL" checked={autoscroll} onChange={setAutoscroll} />
          <Button variant="ghost" onClick={() => setEntries([])}>
            CLEAR
          </Button>
        </div>
      </div>
      <ul className="log-list" ref={listRef}>
        {visible.length === 0 ? <li className="ui-hint">no entries in this filter</li> : null}
        {visible.map((e) => (
          <li key={e.id} className="log-item">
            <span className="log-time">{e.t}</span>
            <span className={`log-ch is-${e.level.toLowerCase()}`}>{e.ch}</span>
            <span className="log-msg">{e.msg}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
