import { useEffect, useRef, useState } from 'react'
import { Meter } from '../components/Meter'
import { SAMPLE_SYS } from '../data/sample'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'

export function Sys() {
  const reduced = usePrefersReducedMotion()
  const origin = useRef(Date.now() - SAMPLE_SYS.bootOffsetMs)
  const [now, setNow] = useState(Date.now())
  const [temp, setTemp] = useState<number>(SAMPLE_SYS.tempBaseC)
  const [volt, setVolt] = useState<number>(SAMPLE_SYS.voltBase)

  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(Date.now())
      if (!reduced) {
        setTemp(SAMPLE_SYS.tempBaseC + Math.sin(Date.now() / 4000) * 0.4)
        setVolt(SAMPLE_SYS.voltBase + Math.sin(Date.now() / 5500) * 0.03)
      }
    }, 1000)
    return () => window.clearInterval(id)
  }, [reduced])

  const uptime = formatUptime(now - origin.current)
  const linkOn = Math.round(SAMPLE_SYS.link * SAMPLE_SYS.linkBars)

  return (
    <section className="screen">
      <h1 className="screen-title">
        SYS <span className="tag">NODE 07</span>
      </h1>
      <div className="sys-stack">
        <Meter
          label="CORE TEMP"
          valueLabel={`${temp.toFixed(1)}°C`}
          ratio={temp / SAMPLE_SYS.tempMaxC}
        />
        <Meter
          label="VOLTAGE"
          valueLabel={`${volt.toFixed(2)} V`}
          ratio={volt / SAMPLE_SYS.voltMax}
        />
        <div className="sys-uptime" aria-live="polite">
          <span className="label">UPTIME</span>
          <span className="value">{uptime}</span>
        </div>
        <Meter
          label="MEMORY"
          valueLabel={`${SAMPLE_SYS.memUsedMb} / ${SAMPLE_SYS.memTotalMb} MB`}
          ratio={SAMPLE_SYS.memUsedMb / SAMPLE_SYS.memTotalMb}
        />
        <div className="meter">
          <div className="row meter-head">
            <span className="meter-label">LINK STRENGTH</span>
            <span className="meter-value">{Math.round(SAMPLE_SYS.link * 100)}%</span>
          </div>
          <div
            className="link-bars"
            role="img"
            aria-label={`Link strength ${Math.round(SAMPLE_SYS.link * 100)} percent`}
          >
            {Array.from({ length: SAMPLE_SYS.linkBars }, (_, i) => (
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
        radio RSSI). Readings and the ticking uptime offset are sample data.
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
