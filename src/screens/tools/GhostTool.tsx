import { useEffect, useRef, useState } from 'react'
import { SAMPLE_GHOST_EVENTS } from '../../data/sample'
import { Slider } from '../../components/ui/Slider'
import { Meter } from '../../components/Meter'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'
import { clamp, toneFor } from '../../lib/telemetry'
import { formatClock } from '../../lib/session'

type Event = { id: number; t: string; msg: string; level: number }

let evSeq = 1

export function GhostTool() {
  const reduced = usePrefersReducedMotion()
  const [sens, setSens] = useState(62)
  const [emf, setEmf] = useState(18)
  const [events, setEvents] = useState<Event[]>([])
  const sensRef = useRef(sens)
  const emfRef = useRef(18)
  sensRef.current = sens

  useEffect(() => {
    let raf = 0
    let running = true
    let last = performance.now()
    const tick = (now: number) => {
      if (!running) return
      if (now - last >= (reduced ? 1000 : 140)) {
        last = now
        const wander = emfRef.current + (Math.random() - 0.48) * 8
        const spike = Math.random() > 0.92 ? 40 + Math.random() * 50 : 0
        const next = clamp(wander * 0.86 + spike, 0, 100)
        emfRef.current = next
        setEmf(next)
        if (spike > 0 && next >= 100 - sensRef.current * 0.7) {
          const msg = SAMPLE_GHOST_EVENTS[Math.floor(Math.random() * SAMPLE_GHOST_EVENTS.length)]!
          setEvents((prev) => [{ id: evSeq++, t: formatClock(), msg, level: next }, ...prev].slice(0, 12))
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      running = false
      cancelAnimationFrame(raf)
    }
  }, [reduced])

  const tone = toneFor(emf, 55, 80)

  return (
    <div className="tool-body">
      <Slider label="SENSITIVITY" min={10} max={100} value={sens} onChange={setSens} unit="%" />
      <Meter label="EMF" value={`${Math.round(emf)} µT`} ratio={emf / 100} tone={tone} />
      <ul className="tool-event-list">
        {events.length === 0 ? <li className="ui-hint">no anomalies yet</li> : null}
        {events.map((ev) => (
          <li key={ev.id}>
            <span className="log-time">{ev.t}</span>
            <span>{ev.msg}</span>
            <span className="tool-event-lvl">{Math.round(ev.level)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
