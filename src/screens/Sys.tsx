import { useEffect, useRef, useState } from 'react'
import { Meter } from '../components/Meter'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'

const BOOT_OFFSET_MS = 13 * 3600_000 + 7 * 60_000 + 42_000
const TEMP_BASE = 41.8
const VOLT_BASE = 12.04
const MEM_USED = 348
const MEM_TOTAL = 512
const LINK = 0.84

export function Sys() {
  const reduced = usePrefersReducedMotion()
  const origin = useRef(Date.now() - BOOT_OFFSET_MS)
  const [now, setNow] = useState(Date.now())
  const [temp, setTemp] = useState(TEMP_BASE)
  const [volt, setVolt] = useState(VOLT_BASE)

  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(Date.now())
      if (!reduced) {
        setTemp(TEMP_BASE + Math.sin(Date.now() / 4000) * 0.4)
        setVolt(VOLT_BASE + Math.sin(Date.now() / 5500) * 0.03)
      }
    }, 1000)
    return () => window.clearInterval(id)
  }, [reduced])

  const uptime = formatUptime(now - origin.current)
  const linkBars = 5
  const linkOn = Math.round(LINK * linkBars)

  return (
    <section className="screen">
      <h1 className="screen-title">
        SYS <span className="tag">NODE 07</span>
      </h1>
      <div className="sys-stack">
        <Meter
          label="CORE TEMP"
          valueLabel={`${temp.toFixed(1)}°C`}
          ratio={temp / 85}
        />
        <Meter
          label="VOLTAGE"
          valueLabel={`${volt.toFixed(2)} V`}
          ratio={volt / 13.2}
        />
        <div className="sys-uptime" aria-live="polite">
          <span className="label">UPTIME</span>
          <span className="value">{uptime}</span>
        </div>
        <Meter
          label="MEMORY"
          valueLabel={`${MEM_USED} / ${MEM_TOTAL} MB`}
          ratio={MEM_USED / MEM_TOTAL}
        />
        <div className="meter">
          <div className="row meter-head">
            <span className="meter-label">LINK STRENGTH</span>
            <span className="meter-value">{Math.round(LINK * 100)}%</span>
          </div>
          <div
            className="link-bars"
            role="img"
            aria-label={`Link strength ${Math.round(LINK * 100)} percent`}
          >
            {Array.from({ length: linkBars }, (_, i) => (
              <span
                key={i}
                className={i < linkOn ? 'link-bar is-on' : 'link-bar'}
                style={{ height: `${40 + (i + 1) * 12}%` }}
              />
            ))}
          </div>
        </div>
      </div>
      <p className="todo-note">
        TODO: bind meters to real telemetry (core temp, rail voltage, memory,
        radio RSSI). Uptime currently ticks from a mock boot offset.
      </p>
    </section>
  )
}

function formatUptime(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return [h, m, s].map((n) => String(n).padStart(2, '0')).join(':')
}
