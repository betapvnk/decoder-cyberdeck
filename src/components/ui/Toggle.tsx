type Props = {
  label: string
  checked: boolean
  onChange: (next: boolean) => void
  disabled?: boolean
}

export function Toggle({ label, checked, onChange, disabled }: Props) {
  return (
    <button
      type="button"
      className={checked ? 'ui-toggle is-on' : 'ui-toggle'}
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
    >
      <span className="ui-toggle-track" aria-hidden="true">
        <span className="ui-toggle-knob" />
      </span>
      <span className="ui-toggle-label">{label}</span>
    </button>
  )
}
