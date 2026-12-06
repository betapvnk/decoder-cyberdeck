import { useEffect, useState } from 'react'
import { GuideButton } from '../components/GuideButton'
import { GuidePanel } from '../components/GuidePanel'
import { useGuide } from '../hooks/useGuide'
import { Meter } from '../components/Meter'
import { Sparkline } from '../components/ui/Sparkline'
import { SAMPLE_SYS } from '../data/sample'
import { formatUptime } from '../lib/session'
import { ALBUM_TITLE } from '../data/album'
import { RELEASE_MS, syncUnlocks } from '../hooks/useProgress'
import { countdown, formatCountdown } from '../lib/progress'
import { getTelemetry, toneFor, type MeterTone, type Telemetry } from '../lib/telemetry'

type History = Record<keyof Omit<Telemetry, 'uptimeMs'>, number[]>

const KEYS = ['tempC', 'volt', 'memPct', 'linkPct', 'cpuPct', 'fanRpm', 'snrDb'] as const

function emptyHist(): History {
  const h = {} as History
  for (const k of KEYS) h[k] = []
  return h
}

function seedHist(): History {
  const h = emptyHist()
  const now = Date.now()
  for (let i = SAMPLE_SYS.sparkPoints; i >= 0; i -= 1) {
    const snap = getTelemetry(now - i * 500)
    for (const k of KEYS) h[k].push(snap[k])
  }
  return h
}

function push(hist: History, snap: Telemetry, cap: number): History {
  const next = { ...hist }
  for (const k of KEYS) {
    next[k] = [...hist[k], snap[k]].slice(-cap)
  }
  return next
}

export function Sys() {
  const guide = useGuide('sys')
  const [snap, setSnap] = useState<Telemetry>(() => getTelemetry())
  const [hist, setHist] = useState<History>(seedHist)

  const [now, setNow] = useState(() => Date.now())
  const release = countdown(now, RELEASE_MS)
  useEffect(() => {
    if (release.live) syncUnlocks()
  }, [release.live])

  useEffect(() => {
    const tick = () => {
      const next = getTelemetry()
      setNow(Date.now())
      setSnap(next)
      setHist((prev) => push(prev, next, SAMPLE_SYS.sparkPoints))
    }
    tick()
    const id = window.setInterval(tick, 500)
    return () => window.clearInterval(id)
  }, [])

  const rows: {
    key: (typeof KEYS)[number]
    label: string
    value: string
    ratio: number
    tone: MeterTone
    min: number
    max: number
  }[] = [
    {
      key: 'tempC',
      label: 'CORE TEMP',
      value: `${snap.tempC.toFixed(1)} C`,
      ratio: snap.tempC / 100,
      tone: toneFor(snap.tempC, SAMPLE_SYS.tempWarn, SAMPLE_SYS.tempAlert),
      min: 30,
      max: 90,
    },
    {
      key: 'volt',
      label: 'VOLTAGE',
      value: `${snap.volt.toFixed(2)} V`,
      ratio: (snap.volt - 4.5) / 0.8,
      tone: toneFor(snap.volt, SAMPLE_SYS.voltWarnLow, SAMPLE_SYS.voltAlertLow, true),
      min: 4.7,
      max: 5.3,
    },
    {
      key: 'memPct',
      label: 'MEMORY',
      value: `${snap.memPct.toFixed(0)}%`,
      ratio: snap.memPct / 100,
      tone: toneFor(snap.memPct, SAMPLE_SYS.memWarn, SAMPLE_SYS.memAlert),
      min: 0,
      max: 100,
    },
    {
      key: 'linkPct',
      label: 'LINK',
      value: `${snap.linkPct.toFixed(0)}%`,
      ratio: snap.linkPct / 100,
      tone: toneFor(snap.linkPct, SAMPLE_SYS.linkWarn, SAMPLE_SYS.linkAlert, true),
      min: 0,
      max: 100,
    },
    {
      key: 'cpuPct',
      label: 'CPU LOAD',
      value: `${snap.cpuPct.toFixed(0)}%`,
      ratio: snap.cpuPct / 100,
      tone: toneFor(snap.cpuPct, SAMPLE_SYS.cpuWarn, SAMPLE_SYS.cpuAlert),
      min: 0,
      max: 100,
    },
    {
      key: 'fanRpm',
      label: 'FAN',
      value: `${Math.round(snap.fanRpm)} RPM`,
      ratio: snap.fanRpm / 4200,
      tone: toneFor(snap.fanRpm, SAMPLE_SYS.fanWarn, SAMPLE_SYS.fanAlert),
      min: 800,
      max: 4200,
    },
    {
      key: 'snrDb',
      label: 'SNR',
      value: `${snap.snrDb.toFixed(1)} dB`,
      ratio: snap.snrDb / 40,
      tone: toneFor(snap.snrDb, SAMPLE_SYS.snrWarn, SAMPLE_SYS.snrAlert, true),
      min: 4,
      max: 40,
    },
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
        <span className="value">{formatUptime(snap.uptimeMs)}</span>
      </div>
      <div className="sys-stack">
        {rows.map((row) => (
          <div key={row.key} className={`sys-row is-${row.tone}`}>
            <Meter label={row.label} value={row.value} ratio={row.ratio} tone={row.tone} />
            <Sparkline
              values={hist[row.key]}
              min={row.min}
              max={row.max}
              tone={row.tone}
              label={`${row.label} history`}
            />
          </div>
        ))}
      </div>
    </section>
  )
}
