import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'

const BOOT_LINES = [
  'DECODER BIOS 2.7.1  —  NODE 07',
  'phosphor matrix ............. OK',
  'uplink handshake ............. OK',
  'oracle lattice ............... STANDBY',
  'ready.',
  '',
]

export function Terminal() {
  const [lines, setLines] = useState<string[]>(BOOT_LINES)
  const [input, setInput] = useState('')
  const scroller = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLInputElement>(null)

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight })
  }, [lines])

  function submit(event?: FormEvent) {
    event?.preventDefault()
    const cmd = input.trim()
    if (cmd.toLowerCase() === 'clear') {
      setLines([])
      setInput('')
      return
    }
    const next = [...lines, `> ${cmd || ''}`]
    if (cmd) next.push(respond(cmd), '')
    setLines(next)
    setInput('')
  }

  function onKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'c' && event.ctrlKey) {
      event.preventDefault()
      setLines((prev) => [...prev, `> ${input}^C`, ''])
      setInput('')
    }
  }

  return (
    <section
      className="screen screen-terminal"
      onClick={() => field.current?.focus()}
    >
      <h1 className="screen-title">
        TERMINAL <span className="tag">TTY-01</span>
      </h1>
      <div className="term-scroll" ref={scroller}>
        {lines.map((line, i) => (
          <pre key={i} className="term-line">
            {line || ' '}
          </pre>
        ))}
        <form className="term-prompt" onSubmit={submit}>
          <span className="term-gt" aria-hidden="true">
            &gt;
          </span>
          <input
            ref={field}
            className="term-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKey}
            aria-label="Command line"
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
          />
          {input.length === 0 && (
            <span className="term-cursor blink" aria-hidden="true" />
          )}
        </form>
      </div>
      <p className="todo-note">
        TODO: wire command parser, history, and live uplink I/O. Current
        responses are mock stubs. Try help, status, whoami, clear.
      </p>
    </section>
  )
}

function respond(cmd: string): string {
  const key = cmd.toLowerCase()
  if (key === 'help') return 'AVAILABLE (stub): help, clear, status, whoami'
  if (key === 'status') return 'NODE 07  UPLINK OK  CORE NOMINAL'
  if (key === 'whoami') return 'operator@decoder  uid=07  shell=phosphor'
  return `COMMAND NOT BOUND: ${cmd}`
}
