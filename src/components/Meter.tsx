import type { MeterTone } from '../lib/telemetry'

type Props = {
  label: string
  value: string
  ratio: number
  ticks?: number
  tone?: MeterTone
}

export function Meter({ label, value, ratio, ticks = 20, tone = 'ok' }: Props) {
  const filled = Math.round(Math.min(1, Math.max(0, ratio)) * ticks)
  return (
    <div className={`meter is-${tone}`}>
      <div className="meter-head">
        <span className="meter-label">{label}</span>
        <span className="meter-value">{value}</span>
      </div>
      <div className="meter-track" aria-hidden="true">
        {Array.from({ length: ticks }, (_, i) => (
          <span key={i} className={i < filled ? 'meter-tick is-on' : 'meter-tick'} />
        ))}
      </div>
    </div>
  )
}
