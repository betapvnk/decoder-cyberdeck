type Props = {
  label: string
  active: boolean
  onClick: () => void
}

export function Chip({ label, active, onClick }: Props) {
  return (
    <button
      type="button"
      className={active ? 'ui-chip is-on' : 'ui-chip'}
      aria-pressed={active}
      onClick={onClick}
    >
      {label}
    </button>
  )
}
