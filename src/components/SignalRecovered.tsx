import type { ReactNode } from 'react'

/** SIGNAL RECOVERED moment, shared by UNDERGRID and the ORACLE. */
export function SignalRecovered({
  title, label, text, actions, className = '',
}: {
  title: string
  label?: string | null
  text: string
  actions: ReactNode
  className?: string
}) {
  return (
    <div className={`maze-levelup maze-signalrec${className ? ` ${className}` : ''}`} role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
      <span className="maze-signalrec-wave" aria-hidden="true">
        {Array.from({ length: 24 }, (_, i) => (
          <i key={i} style={{ animationDelay: `${-((i * 37) % 11) * 0.09}s` }} />
        ))}
      </span>
      <span className="maze-levelup-title" data-text={title}>{title}</span>
      {label ? <span className="maze-levelup-lv">{label}</span> : null}
      <span className="maze-levelup-sub">{text}</span>
      <span className="maze-signalrec-actions">{actions}</span>
    </div>
  )
}
