import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Variant = 'primary' | 'ghost' | 'danger'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant
  compact?: boolean
  children: ReactNode
}

export function Button({
  variant = 'primary',
  compact = false,
  className = '',
  type = 'button',
  children,
  ...rest
}: Props) {
  const cls = ['ui-btn', `is-${variant}`, compact ? 'is-compact' : '', className].filter(Boolean).join(' ')
  return (
    <button type={type} className={cls} {...rest}>
      {children}
    </button>
  )
}
