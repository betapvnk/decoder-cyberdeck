import type { ReactNode } from 'react'

type Props = {
  label: string
  onBack: () => void
  actions?: ReactNode
}

export function BackBar({ label, onBack, actions }: Props) {
  return (
    <div className="ui-back">
      <button type="button" className="ui-back-btn" onClick={onBack}>
        <span aria-hidden="true">◀</span> TOOLS
      </button>
      <span className="ui-back-title">{label}</span>
      {actions ? <div className="ui-back-actions">{actions}</div> : null}
    </div>
  )
}
