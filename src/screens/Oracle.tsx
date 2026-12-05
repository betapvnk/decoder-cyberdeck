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
import {
  STORAGE_CAPS,
  STORAGE_KEYS,
  capStart,
  usePersistentState,
} from '../hooks/usePersistentState'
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

const SYMBOL_IDS = new Set(SAMPLE_ORACLE_SYMBOLS.map((s) => s.id))

function isDraw(value: unknown): value is Draw {
  if (value === null || typeof value !== 'object') return false
  const draw = value as Draw
  return (
    typeof draw.id === 'string' &&
    SYMBOL_IDS.has(draw.id) &&
    typeof draw.name === 'string' &&
    typeof draw.meaning === 'string'
  )
}

function isConsult(value: unknown): value is Consult {
  if (value === null || typeof value !== 'object') return false
  const row = value as Consult
  if (typeof row.id !== 'number' || typeof row.t !== 'string' || typeof row.question !== 'string') {
    return false
  }
  if (!row.draws || !row.readings) return false
  return SAMPLE_ORACLE_ERAS.every(
    (era) => isDraw(row.draws[era]) && typeof row.readings[era] === 'string',
  )
}

function isConsultList(value: unknown): value is Consult[] {
  return Array.isArray(value) && value.every(isConsult)
}

function shownFrom(consult: Consult): Record<OracleEra, OracleSymbolId> {
  return {
    PAST: consult.draws.PAST.id,
    PRESENT: consult.draws.PRESENT.id,
    FUTURE: consult.draws.FUTURE.id,
  }
}

function bumpConsultSeq(rows: Consult[]) {
  const maxId = rows.reduce((max, row) => Math.max(max, row.id), 0)
  if (maxId >= consultSeq) consultSeq = maxId + 1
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
  const [history, setHistory] = usePersistentState<Consult[]>(
    STORAGE_KEYS.oracleHistory,
    [],
    { validate: isConsultList, cap: capStart(STORAGE_CAPS.oracleHistory) },
  )
  bumpConsultSeq(history)
  const [current, setCurrent] = useState<Consult | null>(() => history[0] ?? null)
  const [shown, setShown] = useState<Record<OracleEra, OracleSymbolId> | null>(() =>
    history[0] ? shownFrom(history[0]) : null,
  )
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
      setHistory((prev) => [result, ...prev].slice(0, STORAGE_CAPS.oracleHistory))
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
        setHistory((prev) => [result, ...prev].slice(0, STORAGE_CAPS.oracleHistory))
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
          <div className="ui-output-head">
            <h2 className="ui-label">HISTORY</h2>
            <Button
              variant="ghost"
              compact
              onClick={() => {
                setHistory([])
                setCurrent(null)
                setShown(null)
              }}
            >
              CLEAR
            </Button>
          </div>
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
