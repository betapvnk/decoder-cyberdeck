import type { ReactNode } from 'react'

type Props = {
  title?: string
  tag?: string
  children: ReactNode
  className?: string
}

export function Panel({ title, tag, children, className = '' }: Props) {
  return (
    <section className={`panel ui-panel ${className}`.trim()}>
      {title ? (
        <header className="ui-panel-head">
          <h2 className="ui-panel-title">{title}</h2>
          {tag ? <span className="tag">{tag}</span> : null}
        </header>
      ) : null}
      {children}
    </section>
  )
}
