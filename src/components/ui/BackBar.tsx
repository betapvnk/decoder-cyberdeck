type Props = {
  label: string
  onBack: () => void
}

export function BackBar({ label, onBack }: Props) {
  return (
    <div className="ui-back">
      <button type="button" className="ui-back-btn" onClick={onBack}>
        <span aria-hidden="true">◀</span> TOOLS
      </button>
      <span className="ui-back-title">{label}</span>
    </div>
  )
}
