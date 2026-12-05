import { useMemo, useState } from 'react'
import { CopyButton } from '../../components/ui/CopyButton'
import { Segmented } from '../../components/ui/Segmented'
import { Field, TextArea } from '../../components/ui/Field'
import { Slider } from '../../components/ui/Slider'
import { applyCipher, CIPHERS, type CipherId } from '../../lib/textCodec'

const MODES = [
  { id: 'encode' as const, label: 'ENCODE' },
  { id: 'decode' as const, label: 'DECODE' },
]

export function CipherTool() {
  const [cipher, setCipher] = useState<CipherId>('caesar')
  const [mode, setMode] = useState<'encode' | 'decode'>('encode')
  const [shift, setShift] = useState(3)
  const [key, setKey] = useState('DECODER')
  const [input, setInput] = useState('the quick phosphor fox')
  const meta = CIPHERS.find((c) => c.id === cipher)!

  const { output, error } = useMemo(() => {
    try {
      return { output: applyCipher(cipher, input, mode, { shift, key }), error: null as string | null }
    } catch {
      return { output: '', error: 'could not decode this input with the selected cipher' }
    }
  }, [cipher, input, mode, shift, key])

  return (
    <div className="tool-body">
      <Segmented
        label="CIPHER"
        value={cipher}
        options={CIPHERS.map((c) => ({ id: c.id, label: c.name }))}
        onChange={setCipher}
      />
      <Segmented label="MODE" value={mode} options={MODES} onChange={setMode} compact />
      {meta.needsShift ? (
        <Slider label="SHIFT" min={0} max={25} step={1} value={shift} onChange={setShift} />
      ) : null}
      {meta.needsKey ? (
        <Field
          label="KEY"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
        />
      ) : null}
      <TextArea
        label="INPUT"
        rows={3}
        value={input}
        onChange={(e) => setInput(e.target.value)}
        spellCheck={false}
        autoCapitalize="none"
        autoCorrect="off"
      />
      <div className="ui-field">
        <div className="ui-output-head">
          <span className="ui-label">OUTPUT</span>
          <CopyButton compact text={error ? '' : output} disabled={!!error || !output} />
        </div>
        <pre className="tool-output">{error ?? (output || ' ')}</pre>
      </div>
    </div>
  )
}
