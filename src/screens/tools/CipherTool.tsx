import { useMemo, useState } from 'react'
import { CopyButton } from '../../components/ui/CopyButton'
import { Segmented } from '../../components/ui/Segmented'
import { Field, TextArea } from '../../components/ui/Field'
import { Slider } from '../../components/ui/Slider'
import { applyCipher, CIPHERS, type CipherId } from '../../lib/textCodec'
import { HashTool } from './HashTool'
import { KeyTool } from './KeyTool'

const MODES = [
  { id: 'encode' as const, label: 'ENCODE' },
  { id: 'decode' as const, label: 'DECODE' },
]

type Prefill = { cipher: CipherId; mode: 'encode' | 'decode'; shift?: number; key?: string; input: string }

/** One-shot hand-off (e.g. from the INCOMING SIGNAL tile). */
export const CIPHER_PREFILL_KEY = 'decoder:cipher-prefill'

function takePrefill(): Prefill | null {
  try {
    const raw = sessionStorage.getItem(CIPHER_PREFILL_KEY)
    if (!raw) return null
    sessionStorage.removeItem(CIPHER_PREFILL_KEY)
    const p = JSON.parse(raw) as Prefill
    return CIPHERS.some((c) => c.id === p.cipher) && typeof p.input === 'string' ? p : null
  } catch {
    return null
  }
}

function CipherPanel() {
  const [prefill] = useState(takePrefill)
  const [cipher, setCipher] = useState<CipherId>(prefill?.cipher ?? 'caesar')
  const [mode, setMode] = useState<'encode' | 'decode'>(prefill?.mode ?? 'encode')
  const [shift, setShift] = useState(prefill?.shift ?? 3)
  const [key, setKey] = useState(prefill?.key ?? 'DECODER')
  const [input, setInput] = useState(prefill?.input ?? 'the quick phosphor fox')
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

const TABS = [
  { id: 'cipher' as const, label: 'CIPHER' },
  { id: 'key' as const, label: 'KEY' },
  { id: 'hash' as const, label: 'HASH' },
]
type Tab = (typeof TABS)[number]['id']

/** CIPHER hub: text ciphers, plus the random key generator and SHA hashing as extra tabs. */
export function CipherTool({ sub }: { sub?: string | null }) {
  const [tab, setTab] = useState<Tab>(TABS.some((t) => t.id === sub) ? (sub as Tab) : 'cipher')
  return (
    <>
      <div className="tool-body tool-tabs">
        <Segmented label="TOOL" value={tab} options={TABS} onChange={setTab} />
      </div>
      {tab === 'cipher' ? <CipherPanel /> : tab === 'key' ? <KeyTool /> : <HashTool />}
    </>
  )
}
