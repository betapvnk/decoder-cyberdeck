type Props = {
  label: string
  value: number
  min: number
  max: number
  step?: number
  unit?: string
  format?: (value: number) => string
  onChange: (value: number) => void
  disabled?: boolean
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  format,
  onChange,
  disabled,
}: Props) {
  const display = format ? format(value) : unit ? `${value}${unit}` : String(value)
  return (
    <label className="ui-slider-wrap">
      <span className="ui-slider-head">
        <span className="ui-label">{label}</span>
        <span className="ui-slider-value">{display}</span>
      </span>
      <input
        className="ui-slider"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-label={label}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  )
}
