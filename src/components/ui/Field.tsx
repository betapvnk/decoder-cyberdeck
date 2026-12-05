import type { InputHTMLAttributes, TextareaHTMLAttributes } from 'react'

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string
  hint?: string
}

export function Field({ label, hint, className = '', id, ...rest }: InputProps) {
  const inputId = id ?? `field-${label.replace(/\s+/g, '-').toLowerCase()}`
  return (
    <label className={`ui-field ${className}`.trim()} htmlFor={inputId}>
      <span className="ui-label">{label}</span>
      <input id={inputId} className="ui-input" {...rest} />
      {hint ? <span className="ui-hint">{hint}</span> : null}
    </label>
  )
}

type AreaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string
}

export function TextArea({ label, className = '', id, ...rest }: AreaProps) {
  const inputId = id ?? `area-${label.replace(/\s+/g, '-').toLowerCase()}`
  return (
    <label className={`ui-field ${className}`.trim()} htmlFor={inputId}>
      <span className="ui-label">{label}</span>
      <textarea id={inputId} className="ui-textarea" {...rest} />
    </label>
  )
}
