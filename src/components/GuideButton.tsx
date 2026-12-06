import type { GuideId } from '../data/guides'

type Props = {
  id: GuideId
  open: boolean
  unseen: boolean
  onToggle: () => void
}

export function GuideButton({ id, open, unseen, onToggle }: Props) {
  return (
    <span className="guide-controls">
      {unseen && !open ? <span className="guide-hint">NEW HERE? TAP ?</span> : null}
      <button
        type="button"
        className={unseen && !open ? 'guide-btn is-new' : 'guide-btn'}
        aria-label={open ? `Close ${id} guide` : `Open ${id} guide`}
        aria-expanded={open}
        aria-controls={`guide-panel-${id}`}
        onClick={onToggle}
      >
        ?
      </button>
    </span>
  )
}
