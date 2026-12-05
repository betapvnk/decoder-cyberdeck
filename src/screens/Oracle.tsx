import { useEffect, useRef, useState } from 'react'
import { OracleGlyph } from '../components/OracleGlyph'
import { Button } from '../components/ui/Button'
import { Field } from '../components/ui/Field'
import {
  SAMPLE_ORACLE_ERAS,
  SAMPLE_ORACLE_READINGS,
  SAMPLE_ORACLE_SYMBOLS,
  type OracleEra,
  type OracleSymbolId,
} from '../data/sample'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { formatClock } from '../lib/session'

type Draw = {
  id: OracleSymbolId
  name: string
  meaning: string
}

type Consult = {
  id: number
  t: string
  question: string
  draws: Record<OracleEra, Draw>
  readings: Record<OracleEra, string>
}

let consultSeq = 1

function pickDraw(except: Set<string>): Draw {
  const pool = SAMPLE_ORACLE_SYMBOLS.filter((s) => !except.has(s.id))
  const pick = pool[Math.floor(Math.random() * pool.length)] ?? SAMPLE_ORACLE_SYMBOLS[0]
  except.add(pick.id)
  return { id: pick.id, name: pick.name, meaning: pick.meaning }
}

function pickReading(era: OracleEra): string {
  const list = SAMPLE_ORACLE_READINGS[era]
  return list[Math.floor(Math.random() * list.length)]!
}

function randomDraws(): Record<OracleEra, Draw> {
  const used = new Set<string>()
  return {
    PAST: pickDraw(used),
    PRESENT: pickDraw(used),
    FUTURE: pickDraw(used),
  }
}

function randomIds(): Record<OracleEra, OracleSymbolId> {
  const used = new Set<string>()
  const one = () => pickDraw(used).id
  return { PAST: one(), PRESENT: one(), FUTURE: one() }
}

export function Oracle() {
  const reduced = usePrefersReducedMotion()
  const [question, setQuestion] = useState('')
  const [busy, setBusy] = useState(false)
  const [shown, setShown] = useState<Record<OracleEra, OracleSymbolId> | null>(null)
  const [current, setCurrent] = useState<Consult | null>(null)
  const [history, setHistory] = useState<Consult[]>([])
  const timerRef = useRef<number | null>(null)

  useEffect(() => () => {
    if (timerRef.current !== null) window.clearInterval(timerRef.current)
  }, [])

  const consult = () => {
    if (busy) return
    const result: Consult = {
      id: consultSeq++,
      t: formatClock(),
      question: question.trim(),
      draws: randomDraws(),
      readings: {
        PAST: pickReading('PAST'),
        PRESENT: pickReading('PRESENT'),
        FUTURE: pickReading('FUTURE'),
      },
    }
    if (reduced) {
      setShown({
        PAST: result.draws.PAST.id,
        PRESENT: result.draws.PRESENT.id,
        FUTURE: result.draws.FUTURE.id,
      })
      setCurrent(result)
      setHistory((prev) => [result, ...prev].slice(0, 8))
      return
    }
    setBusy(true)
    setCurrent(null)
    let ticks = 0
    if (timerRef.current !== null) window.clearInterval(timerRef.current)
    timerRef.current = window.setInterval(() => {
      ticks += 1
      setShown(randomIds())
      if (ticks >= 14) {
        if (timerRef.current !== null) window.clearInterval(timerRef.current)
        timerRef.current = null
        setShown({
          PAST: result.draws.PAST.id,
          PRESENT: result.draws.PRESENT.id,
          FUTURE: result.draws.FUTURE.id,
        })
        setCurrent(result)
        setHistory((prev) => [result, ...prev].slice(0, 8))
        setBusy(false)
      }
    }, 70)
  }

  return (
    <section className="screen screen-oracle">
      <header className="screen-title">
        ORACLE <span className="tag">LATTICE</span>
      </header>
      <Field
        label="QUESTION  ·  optional"
        value={question}
        onChange={(e) => setQuestion(e.target.value)}
        placeholder="ask the lattice..."
        autoComplete="off"
        maxLength={120}
      />
      <div className="oracle-slots">
        {SAMPLE_ORACLE_ERAS.map((era) => {
          const id = shown?.[era]
          const symbol = id ? SAMPLE_ORACLE_SYMBOLS.find((s) => s.id === id) : null
          const settled = current && !busy ? current.draws[era] : null
          return (
            <article key={era} className={busy ? 'oracle-slot is-scanning' : 'oracle-slot'}>
              <span className="oracle-era">{era}</span>
              <div className="oracle-symbol">
                {symbol ? <OracleGlyph id={symbol.id} size={52} /> : <span className="oracle-empty">—</span>}
              </div>
              <span className="oracle-name">{settled?.name ?? (busy ? '····' : 'READY')}</span>
            </article>
          )
        })}
      </div>
      <Button className="oracle-consult" onClick={consult} disabled={busy}>
        {busy ? 'DECODING...' : 'CONSULT'}
      </Button>
      {current && !busy ? (
        <div className="oracle-reading">
          {current.question ? <p className="oracle-q">Q: {current.question}</p> : null}
          {SAMPLE_ORACLE_ERAS.map((era) => (
            <p key={era}>
              <strong>{era} · {current.draws[era].name}.</strong>{' '}
              {current.draws[era].meaning} {current.readings[era]}
            </p>
          ))}
        </div>
      ) : null}
      {history.length > 0 ? (
        <div className="oracle-history">
          <h2 className="ui-label">HISTORY</h2>
          <ul>
            {history.map((h) => (
              <li key={h.id}>
                <span className="log-time">{h.t}</span>
                <span>
                  {SAMPLE_ORACLE_ERAS.map((era) => h.draws[era].name).join(' · ')}
                  {h.question ? ` — ${h.question}` : ''}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  )
}
