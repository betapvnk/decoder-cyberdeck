type Props = {
  values: number[]
  min?: number
  max?: number
  tone?: 'ok' | 'warn' | 'alert'
  label?: string
}

export function Sparkline({ values, min, max, tone = 'ok', label }: Props) {
  const w = 96
  const h = 28
  if (values.length === 0) {
    return (
      <svg
        className={`ui-spark is-${tone}`}
        viewBox={`0 0 ${w} ${h}`}
        width={w}
        height={h}
        aria-hidden={label ? undefined : true}
        role={label ? 'img' : undefined}
        aria-label={label}
      />
    )
  }
  const dataMin = Math.min(...values)
  const dataMax = Math.max(...values)
  const nominal = (max ?? dataMax) - (min ?? dataMin) || 1
  const span = Math.max(dataMax - dataMin, nominal * 0.15, 1e-6)
  const mid = (dataMin + dataMax) / 2
  const lo = mid - span / 2
  const hi = mid + span / 2
  const pts = values
    .map((v, i) => {
      const x = values.length <= 1 ? w / 2 : (i / (values.length - 1)) * (w - 2) + 1
      const y = h - 1 - ((v - lo) / (hi - lo)) * (h - 2)
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')
  return (
    <svg
      className={`ui-spark is-${tone}`}
      viewBox={`0 0 ${w} ${h}`}
      width={w}
      height={h}
      aria-hidden={label ? undefined : true}
      role={label ? 'img' : undefined}
      aria-label={label}
    >
      <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  )
}
