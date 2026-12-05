import { useEffect, useState } from 'react'
import { CopyButton } from '../../components/ui/CopyButton'
import { Segmented } from '../../components/ui/Segmented'
import { TextArea } from '../../components/ui/Field'
import { HASH_ALGOS, hashText, type HashAlgo } from '../../lib/hashText'

export function HashTool() {
  const [algo, setAlgo] = useState<HashAlgo>('SHA-256')
  const [input, setInput] = useState('decoder cyberdeck')
  const [digest, setDigest] = useState('')

  useEffect(() => {
    let cancelled = false
    void hashText(input, algo).then((hex) => {
      if (!cancelled) setDigest(hex)
    })
    return () => {
      cancelled = true
    }
  }, [input, algo])

  return (
    <div className="tool-body">
      <Segmented
        label="ALGO"
        value={algo}
        options={HASH_ALGOS.map((id) => ({ id, label: id.replace('SHA-', 'SHA') }))}
        onChange={setAlgo}
      />
      <TextArea
        label="INPUT"
        rows={4}
        value={input}
        onChange={(e) => setInput(e.target.value)}
        spellCheck={false}
        autoCapitalize="none"
        autoCorrect="off"
      />
      <div className="ui-field">
        <div className="ui-output-head">
          <span className="ui-label">DIGEST</span>
          <CopyButton compact text={digest} disabled={!digest} />
        </div>
        <pre className="tool-output">{digest || ' '}</pre>
      </div>
      <p className="ui-hint">Web Crypto  ·  {digest ? `${digest.length / 2} bytes` : 'idle'}</p>
    </div>
  )
}
