import { useState } from 'react'
import { CopyButton } from '../../components/ui/CopyButton'
import { Button } from '../../components/ui/Button'
import { Segmented } from '../../components/ui/Segmented'
import { Slider } from '../../components/ui/Slider'
import { generateKey, type KeyFormat } from '../../lib/keys'

const FORMATS: { id: KeyFormat; label: string }[] = [
  { id: 'hex', label: 'HEX' },
  { id: 'base32', label: 'BASE32' },
  { id: 'passphrase', label: 'PHRASE' },
]

export function KeyTool() {
  const [format, setFormat] = useState<KeyFormat>('hex')
  const [length, setLength] = useState(16)
  const [key, setKey] = useState(() => generateKey('hex', 16))

  const min = format === 'passphrase' ? 4 : 8
  const max = format === 'passphrase' ? 10 : 32
  const len = Math.min(max, Math.max(min, length))

  return (
    <div className="tool-body">
      <Segmented label="FORMAT" value={format} options={FORMATS} onChange={(id) => {
        setFormat(id)
        const nextLen = id === 'passphrase' ? 6 : 16
        setLength(nextLen)
        setKey(generateKey(id, nextLen))
      }} />
      <Slider
        label={format === 'passphrase' ? 'WORDS' : 'BYTES'}
        min={min}
        max={max}
        step={1}
        value={len}
        onChange={(v) => {
          setLength(v)
          setKey(generateKey(format, v))
        }}
      />
      <pre className="tool-output" tabIndex={0}>
        {key}
      </pre>
      <div className="ui-row">
        <Button onClick={() => setKey(generateKey(format, len))}>GENERATE</Button>
        <CopyButton text={key} />
      </div>
      <p className="ui-hint">entropy from crypto.getRandomValues</p>
    </div>
  )
}
