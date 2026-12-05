import { useState } from 'react'
import { copyText } from '../../lib/clipboard'
import { Button } from './Button'

type Props = {
  text: string
  label?: string
  disabled?: boolean
  compact?: boolean
}

export function CopyButton({ text, label = 'COPY', disabled, compact = false }: Props) {
  const [state, setState] = useState<'idle' | 'ok' | 'fail'>('idle')

  const onCopy = async () => {
    const ok = await copyText(text)
    setState(ok ? 'ok' : 'fail')
    window.setTimeout(() => setState('idle'), 1100)
  }

  return (
    <Button
      variant="ghost"
      compact={compact}
      className="ui-copy"
      onClick={() => void onCopy()}
      disabled={disabled || !text}
    >
      {state === 'ok' ? 'COPIED' : state === 'fail' ? 'FAILED' : label}
    </Button>
  )
}
