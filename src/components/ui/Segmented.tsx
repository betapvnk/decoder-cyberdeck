type Option<T extends string> = { id: T; label: string }

type Props<T extends string> = {
  label: string
  value: T
  options: readonly Option<T>[]
  onChange: (value: T) => void
  compact?: boolean
}

export function Segmented<T extends string>({ label, value, options, onChange, compact }: Props<T>) {
  return (
    <div className={compact ? 'ui-seg is-compact' : 'ui-seg'} role="radiogroup" aria-label={label}>
      <span className="ui-label">{label}</span>
      <div className="ui-seg-row">
        {options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={opt.id === value}
            className={opt.id === value ? 'ui-seg-btn is-on' : 'ui-seg-btn'}
            onClick={() => onChange(opt.id)}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  )
}
