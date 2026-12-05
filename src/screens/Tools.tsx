import { useState } from 'react'

const TOOLS = [
  {
    id: 'signal',
    name: 'SIGNAL',
    blurb: 'Sweep RF / link channels and flag anomalies.',
  },
  {
    id: 'key',
    name: 'KEY',
    blurb: 'Keystore and session token locker.',
  },
  {
    id: 'pulse',
    name: 'PULSE',
    blurb: 'Emit a timed ping burst across the uplink.',
  },
  {
    id: 'ghost',
    name: 'GHOST',
    blurb: 'Mask operator signature on the local bus.',
  },
  {
    id: 'residue',
    name: 'RESIDUE',
    blurb: 'Inspect leftover packets after a drop.',
  },
  {
    id: 'blackbox',
    name: 'BLACKBOX',
    blurb: 'Flight recorder dump from the last cycle.',
  },
  {
    id: 'cipher',
    name: 'CIPHER',
    blurb: 'Encode / decode payloads with deck ciphers.',
  },
  {
    id: 'hash',
    name: 'HASH',
    blurb: 'Digest and compare hashes of captured data.',
  },
] as const

type ToolId = (typeof TOOLS)[number]['id']

export function Tools() {
  const [active, setActive] = useState<ToolId>('signal')
  const tool = TOOLS.find((t) => t.id === active) ?? TOOLS[0]

  return (
    <section className="screen">
      <h1 className="screen-title">
        TOOLS <span className="tag">BAY / 8</span>
      </h1>
      <div className="tool-grid" role="tablist" aria-label="Decoder tools">
        {TOOLS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={item.id === active}
            className={item.id === active ? 'tool-tile is-active' : 'tool-tile'}
            onClick={() => setActive(item.id)}
          >
            <ToolGlyph id={item.id} />
            <span className="tool-name">{item.name}</span>
          </button>
        ))}
      </div>
      <div className="panel tool-panel" role="tabpanel">
        <h2>{tool.name}</h2>
        <p>{tool.blurb}</p>
        <p className="todo-note" style={{ marginTop: 10 }}>
          TODO: implement the {tool.name} workspace. This panel is a layout
          stub only — no live capture, crypto, or network calls yet.
        </p>
      </div>
    </section>
  )
}

function ToolGlyph({ id }: { id: ToolId }) {
  return (
    <svg
      className="tool-glyph"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="square"
      aria-hidden="true"
    >
      {id === 'signal' && <path d="M4 14c2-6 4-6 6 0s4 6 6 0 4-6 6 0" />}
      {id === 'key' && (
        <path d="M13 12.5a4 4 0 1 0-2.5 1.5H19v2h-2v-2h-2v-2h-1.5" />
      )}
      {id === 'pulse' && <path d="M3 12h4l2-6 3 12 2-6h7" />}
      {id === 'ghost' && (
        <path d="M8 10a4 4 0 0 1 8 0v8l-2-1.5-2 1.5-2-1.5-2 1.5V10z" />
      )}
      {id === 'residue' && (
        <path d="M7 7h10v10H7zM7 7l10 10M17 7L7 17" />
      )}
      {id === 'blackbox' && <path d="M5 7h14v12H5zM8 11h8M8 15h5" />}
      {id === 'cipher' && (
        <path d="M7 8l5-3 5 3v5c0 3-2.5 5.5-5 6.5C9.5 18.5 7 16 7 13V8z" />
      )}
      {id === 'hash' && <path d="M8 5v14M16 5v14M5 9h14M5 15h14" />}
    </svg>
  )
}
