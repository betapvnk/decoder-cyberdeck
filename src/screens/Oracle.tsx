import { useState } from 'react'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'

const ERAS = ['PAST', 'PRESENT', 'FUTURE'] as const

const SYMBOLS = [
  { id: 'sol', name: 'SOL' },
  { id: 'triad', name: 'TRIAD' },
  { id: 'hex', name: 'HEX' },
  { id: 'gate', name: 'GATE' },
  { id: 'void', name: 'VOID' },
  { id: 'spire', name: 'SPIRE' },
  { id: 'coil', name: 'COIL' },
  { id: 'node', name: 'NODE' },
] as const

type SymbolDef = (typeof SYMBOLS)[number]

const INITIAL: SymbolDef[] = [SYMBOLS[0], SYMBOLS[1], SYMBOLS[2]]

export function Oracle() {
  const reduced = usePrefersReducedMotion()
  const [drawn, setDrawn] = useState<SymbolDef[]>(INITIAL)
  const [scanning, setScanning] = useState(false)

  function consult() {
    if (scanning) return
    const next = ERAS.map((_, era) => pick(era, Date.now()))
    if (reduced) {
      setDrawn(next)
      return
    }
    setScanning(true)
    let ticks = 0
    const id = window.setInterval(() => {
      ticks += 1
      setDrawn(ERAS.map((_, era) => pick(era, Date.now() + ticks * 17)))
      if (ticks >= 8) {
        window.clearInterval(id)
        setDrawn(next)
        setScanning(false)
      }
    }, 70)
  }

  return (
    <section className="screen">
      <h1 className="screen-title">
        ORACLE <span className="tag">LATTICE</span>
      </h1>
      <div className="oracle-slots">
        {ERAS.map((era, i) => {
          const symbol = drawn[i] ?? SYMBOLS[0]
          return (
            <div
              key={era}
              className={scanning ? 'oracle-slot is-scanning' : 'oracle-slot'}
            >
              <div className="oracle-era">{era}</div>
              <OracleGlyph id={symbol.id} />
              <div className="oracle-name">{scanning ? '••••' : symbol.name}</div>
            </div>
          )
        })}
      </div>
      <button
        type="button"
        className="oracle-consult"
        onClick={consult}
        disabled={scanning}
      >
        {scanning ? 'CONSULTING' : 'CONSULT'}
      </button>
      <p className="todo-note">
        TODO: replace mock glyphs with the locked Oracle symbol set and hook
        consultation to a real reading table (seed, spread, interpretation).
      </p>
    </section>
  )
}

function pick(era: number, salt: number): SymbolDef {
  return SYMBOLS[(salt + era * 3) % SYMBOLS.length]
}

function OracleGlyph({ id }: { id: SymbolDef['id'] }) {
  return (
    <svg
      className="oracle-symbol"
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      {id === 'sol' && (
        <>
          <circle cx="32" cy="32" r="10" />
          <path d="M32 8v8M32 48v8M8 32h8M48 32h8M14 14l6 6M44 44l6 6M14 50l6-6M44 20l6-6" />
        </>
      )}
      {id === 'triad' && <path d="M32 10L54 50H10L32 10z" />}
      {id === 'hex' && (
        <path d="M32 8l18 10v20L32 56 14 38V18L32 8z" />
      )}
      {id === 'gate' && (
        <path d="M12 52V20l20-10 20 10v32M12 52h40M22 52V32h20v20" />
      )}
      {id === 'void' && (
        <>
          <circle cx="32" cy="32" r="18" />
          <circle cx="32" cy="32" r="4" fill="currentColor" stroke="none" />
        </>
      )}
      {id === 'spire' && <path d="M32 8v48M20 20l12-8 12 8M20 44l12 8 12-8" />}
      {id === 'coil' && (
        <path d="M20 16c20 0 20 10 0 10s-16 10 8 10 24 10 0 16" />
      )}
      {id === 'node' && (
        <>
          <rect x="24" y="24" width="16" height="16" />
          <path d="M32 8v16M32 40v16M8 32h16M40 32h16" />
        </>
      )}
    </svg>
  )
}
