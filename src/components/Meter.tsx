type MeterProps = {
  label: string
  valueLabel: string
  ratio: number
  ticks?: number
}

export function Meter({ label, valueLabel, ratio, ticks = 10 }: MeterProps) {
  const clamped = Math.max(0, Math.min(1, ratio))
  const filled = Math.round(clamped * ticks)

  return (
    <div className="meter">
      <div className="row meter-head">
        <span className="meter-label">{label}</span>
        <span className="meter-value">{valueLabel}</span>
      </div>
      <div
        className="meter-track"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(clamped * 100)}
      >
        {Array.from({ length: ticks }, (_, i) => (
          <span
            key={i}
            className={i < filled ? 'meter-tick is-on' : 'meter-tick'}
          />
        ))}
      </div>
    </div>
  )
}
