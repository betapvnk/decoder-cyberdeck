import { useEffect, useRef } from 'react'
import { GUIDES, type GuideId } from '../data/guides'

type Props = {
  id: GuideId
  open: boolean
  onClose: () => void
}

export function GuidePanel({ id, open, onClose }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const guide = GUIDES[id]

  useEffect(() => {
    if (open) closeRef.current?.focus()
  }, [open])

  if (!open) return null

  return (
    <div className="guide-layer" role="dialog" aria-modal="true" aria-labelledby={`guide-panel-${id}`}>
      <div className="guide-panel">
        <header className="guide-panel-head">
          <h2 id={`guide-panel-${id}`} className="guide-panel-title">
            GUIDE <span className="tag">{guide.title}</span>
          </h2>
          <button
            ref={closeRef}
            type="button"
            className="ui-btn is-ghost is-compact guide-close"
            onClick={onClose}
          >
            CLOSE
          </button>
        </header>
        <div className="guide-panel-body">
          <section>
            <h3 className="ui-label">WHAT IT IS</h3>
            <p>{guide.what}</p>
          </section>
          <section>
            <h3 className="ui-label">HOW TO USE</h3>
            <ol>
              {guide.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </section>
          <section>
            <h3 className="ui-label">WHAT YOU&apos;LL SEE</h3>
            <dl>
              {guide.see.map((row) => (
                <div key={row.label} className="guide-see-row">
                  <dt>{row.label}</dt>
                  <dd>{row.text}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section>
            <h3 className="ui-label">TIP</h3>
            <p>{guide.tip}</p>
          </section>
        </div>
      </div>
    </div>
  )
}
