import { useEffect, useRef, useState } from 'react'
import { OracleGlyph } from '../components/OracleGlyph'
import { Button } from '../components/ui/Button'
import { Field } from '../components/ui/Field'
import {
  CORE_FRAGMENTS,
  SAMPLE_ORACLE_ERAS,
  type FragmentId,
  type OracleEra,
} from '../data/fragments'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import {
  STORAGE_CAPS,
  STORAGE_KEYS,
  capStart,
  usePersistentState,
} from '../hooks/usePersistentState'
import {
  formatVibeLine,
  formatVibeTip,
  getFragment,
  pullSpread,
  recoverTransmission,
  recoverVibe,
  type VibeCheck,
} from '../lib/oracleSpread'
import { formatClock } from '../lib/session'

type Draw = {
  id: FragmentId
  name: string
  meaning: string
  vibe?: string
}

type Consult = {
  id: number
  t: string
  question: string
  draws: Record<OracleEra, Draw>
  readings: Record<OracleEra, string>
  transmission?: string
  vibe?: VibeCheck
}

const FRAGMENT_IDS = new Set<string>(CORE_FRAGMENTS.map((s) => s.id))

function isDraw(value: unknown): value is Draw {
  if (value === null || typeof value !== 'object') return false
  const draw = value as Draw
  return (
    typeof draw.id === 'string' &&
    FRAGMENT_IDS.has(draw.id) &&
    typeof draw.name === 'string' &&
    typeof draw.meaning === 'string' &&
    (draw.vibe === undefined || typeof draw.vibe === 'string')
  )
}

function isVibeCheck(value: unknown): value is VibeCheck {
  if (value === null || typeof value !== 'object') return false
  const vibe = value as VibeCheck
  return (
    typeof vibe.number === 'number' &&
    typeof vibe.hour === 'string' &&
    typeof vibe.color === 'string' &&
    typeof vibe.do === 'string' &&
    typeof vibe.dont === 'string'
  )
}

function isConsult(value: unknown): value is Consult {
  if (value === null || typeof value !== 'object') return false
  const row = value as Consult
  if (typeof row.id !== 'number' || typeof row.t !== 'string' || typeof row.question !== 'string') {
    return false
  }
  if (!row.draws || !row.readings) return false
  if (row.transmission !== undefined && typeof row.transmission !== 'string') return false
  if (row.vibe !== undefined && !isVibeCheck(row.vibe)) return false
  return SAMPLE_ORACLE_ERAS.every(
    (era) => isDraw(row.draws[era]) && typeof row.readings[era] === 'string',
  )
}

function isConsultList(value: unknown): value is Consult[] {
  return Array.isArray(value) && value.every(isConsult)
}

function shownFrom(consult: Consult): Record<OracleEra, FragmentId> {
  return {
    PAST: consult.draws.PAST.id,
    PRESENT: consult.draws.PRESENT.id,
    FUTURE: consult.draws.FUTURE.id,
  }
}

function idsFrom(consult: Consult): Record<OracleEra, string> {
  return shownFrom(consult)
}

function bumpConsultSeq(rows: Consult[]) {
  const maxId = rows.reduce((max, row) => Math.max(max, row.id), 0)
  if (maxId >= consultSeq) consultSeq = maxId + 1
}

let consultSeq = 1

function randomIds(): Record<OracleEra, FragmentId> {
  const used = new Set<string>()
  const one = (): FragmentId => {
    const pool = CORE_FRAGMENTS.filter((s) => !used.has(s.id))
    const pick = pool[Math.floor(Math.random() * pool.length)] ?? CORE_FRAGMENTS[0]
    used.add(pick.id)
    return pick.id
  }
  return { PAST: one(), PRESENT: one(), FUTURE: one() }
}

function cardVibe(draw: Draw): string | undefined {
  return draw.vibe ?? getFragment(draw.id)?.vibe
}

function consultTransmission(consult: Consult): string | null {
  if (consult.transmission) return consult.transmission
  return recoverTransmission(idsFrom(consult), consult.question)
}

function consultVibe(consult: Consult): VibeCheck | null {
  return consult.vibe ?? recoverVibe(idsFrom(consult), consult.question)
}

export function Oracle() {
  const reduced = usePrefersReducedMotion()
  const [question, setQuestion] = useState('')
  const [busy, setBusy] = useState(false)
  const [showIndex, setShowIndex] = useState(false)
  const [focused, setFocused] = useState<FragmentId | null>(null)
  const [history, setHistory] = usePersistentState<Consult[]>(
    STORAGE_KEYS.oracleHistory,
    [],
    { validate: isConsultList, cap: capStart(STORAGE_CAPS.oracleHistory) },
  )
  bumpConsultSeq(history)
  const [current, setCurrent] = useState<Consult | null>(() => history[0] ?? null)
  const [shown, setShown] = useState<Record<OracleEra, FragmentId> | null>(() =>
    history[0] ? shownFrom(history[0]) : null,
  )
  const timerRef = useRef<number | null>(null)
  const focusedFragment = focused ? getFragment(focused) : null

  useEffect(() => () => {
    if (timerRef.current !== null) window.clearInterval(timerRef.current)
  }, [])

  const makeConsult = (): Consult => {
    const spread = pullSpread(question)
    return {
      id: consultSeq++,
      t: formatClock(),
      question: spread.question,
      draws: {
        PAST: {
          id: spread.cards.PAST.id,
          name: spread.cards.PAST.name,
          meaning: spread.cards.PAST.meaning,
          vibe: spread.cards.PAST.vibe,
        },
        PRESENT: {
          id: spread.cards.PRESENT.id,
          name: spread.cards.PRESENT.name,
          meaning: spread.cards.PRESENT.meaning,
          vibe: spread.cards.PRESENT.vibe,
        },
        FUTURE: {
          id: spread.cards.FUTURE.id,
          name: spread.cards.FUTURE.name,
          meaning: spread.cards.FUTURE.meaning,
          vibe: spread.cards.FUTURE.vibe,
        },
      },
      readings: {
        PAST: spread.cards.PAST.reading,
        PRESENT: spread.cards.PRESENT.reading,
        FUTURE: spread.cards.FUTURE.reading,
      },
      transmission: spread.transmission,
      vibe: spread.vibe,
    }
  }

  const consult = () => {
    if (busy) return
    const result = makeConsult()
    if (reduced) {
      setShown(shownFrom(result))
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
        setShown(shownFrom(result))
        setCurrent(result)
        setHistory((prev) => [result, ...prev].slice(0, STORAGE_CAPS.oracleHistory))
        setBusy(false)
      }
    }, 70)
  }

  const transmission = current && !busy ? consultTransmission(current) : null
  const vibe = current && !busy ? consultVibe(current) : null

  return (
    <section className="screen screen-oracle">
      <header className="screen-title">
        <span>
          ORACLE <span className="tag">DAILY PULL</span>
        </span>
        <Button
          variant="ghost"
          compact
          className="oracle-index-toggle"
          aria-pressed={showIndex}
          onClick={() => setShowIndex((open) => !open)}
        >
          {showIndex ? 'PULL' : 'FRAGMENTS'}
        </Button>
      </header>

      {showIndex ? (
        <div className="oracle-index">
          <p className="oracle-index-lead">12 CORE FRAGMENTS</p>
          <div className="oracle-index-grid">
            {CORE_FRAGMENTS.map((fragment) => (
              <button
                key={fragment.id}
                type="button"
                className={focused === fragment.id ? 'oracle-index-cell is-on' : 'oracle-index-cell'}
                onClick={() => setFocused((id) => (id === fragment.id ? null : fragment.id))}
              >
                <OracleGlyph id={fragment.id} size={44} />
                <span className="oracle-index-num">{String(fragment.number).padStart(2, '0')}</span>
                <span className="oracle-name">{fragment.name}</span>
              </button>
            ))}
          </div>
          {focusedFragment ? (
            <article className="oracle-index-detail">
              <header>
                {focusedFragment.name} <span className="oracle-vibe">{focusedFragment.vibe}</span>
              </header>
              <p className="oracle-index-visual">{focusedFragment.visual}</p>
              <p>{focusedFragment.essence}</p>
            </article>
          ) : (
            <p className="oracle-index-hint">Tap a fragment to read its essence.</p>
          )}
        </div>
      ) : (
        <>
          <Field
            label="QUESTION  ·  optional"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="love, work, energy… what's on your heart?"
            autoComplete="off"
            maxLength={120}
          />
          <div className="oracle-slots">
            {SAMPLE_ORACLE_ERAS.map((era) => {
              const id = shown?.[era]
              const fragment = id ? getFragment(id) : null
              const settled = current && !busy ? current.draws[era] : null
              const vibeTag = settled ? cardVibe(settled) : null
              return (
                <article key={era} className={busy ? 'oracle-slot is-scanning' : 'oracle-slot'}>
                  <span className="oracle-era">{era}</span>
                  <div className="oracle-symbol">
                    {fragment ? <OracleGlyph id={fragment.id} size={48} /> : <span className="oracle-empty">—</span>}
                  </div>
                  <span className="oracle-name">{settled?.name ?? (busy ? '····' : 'READY')}</span>
                  {vibeTag ? <span className="oracle-vibe">{vibeTag}</span> : null}
                </article>
              )
            })}
          </div>
          <Button className="oracle-consult" onClick={consult} disabled={busy}>
            {busy ? 'DECODING...' : 'CONSULT'}
          </Button>
          {current && !busy ? (
            <div className="oracle-reading">
              {SAMPLE_ORACLE_ERAS.map((era) => {
                const draw = current.draws[era]
                const tag = cardVibe(draw)
                return (
                  <article key={era} className="oracle-read-block">
                    <header className="oracle-read-head">
                      <span className="oracle-era">{era}</span>
                      <span className="oracle-name">{draw.name}</span>
                      {tag ? <span className="oracle-vibe">{tag}</span> : null}
                    </header>
                    <p>{current.readings[era]}</p>
                  </article>
                )
              })}
              {transmission ? (
                <section className="oracle-transmission">
                  <h2 className="ui-label">TRANSMISSION</h2>
                  <p>{transmission}</p>
                </section>
              ) : null}
              {vibe ? (
                <section className="oracle-vibecheck">
                  <h2 className="ui-label">VIBE CHECK</h2>
                  <p>{formatVibeLine(vibe)}</p>
                  <p>{formatVibeTip(vibe)}</p>
                </section>
              ) : null}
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
        </>
      )}
    </section>
  )
}
