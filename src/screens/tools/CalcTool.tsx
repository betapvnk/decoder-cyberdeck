import { useCallback, useEffect, useMemo, useState } from 'react'
import { CopyButton } from '../../components/ui/CopyButton'
import { Field } from '../../components/ui/Field'
import { Segmented } from '../../components/ui/Segmented'
import { Toggle } from '../../components/ui/Toggle'
import { capEnd, usePersistentState } from '../../hooks/usePersistentState'
import {
  BPM_FEELS,
  BPM_NOTES,
  UNIT_DIMS,
  addDaysISO,
  bpmToHz,
  convertFx,
  convertUnit,
  daysUntilISO,
  daysBetweenISO,
  evaluate,
  formatDayCount,
  formatMoney,
  formatMs,
  formatNumber,
  msToBpm,
  noteMs,
  percentChange,
  percentOf,
  previewExpression,
  splitBill,
  todayISO,
  toggleLastSign,
  unitsFor,
  whatPercent,
  type BpmFeelId,
  type BpmNoteId,
  type UnitDim,
} from '../../lib/calc'
import {
  FX_CODES,
  formatRatesAsOf,
  loadFxRates,
  type FxLoad,
} from '../../lib/fxRates'

const MODES = [
  { id: 'basic', label: 'BASIC' },
  { id: 'split', label: 'SPLIT' },
  { id: 'percent', label: 'PERCENT' },
  { id: 'units', label: 'UNITS' },
  { id: 'fx', label: 'FX' },
  { id: 'date', label: 'DATE' },
  { id: 'bpm', label: 'BPM' },
] as const

type CalcMode = (typeof MODES)[number]['id']

const MODE_IDS: readonly string[] = MODES.map((m) => m.id)

function isCalcMode(value: unknown): value is CalcMode {
  return typeof value === 'string' && MODE_IDS.includes(value)
}

type HistItem = { id: string; expr: string; result: string; at: number }

function isHist(value: unknown): value is HistItem[] {
  return (
    Array.isArray(value) &&
    value.every(
      (row) =>
        row &&
        typeof row === 'object' &&
        typeof (row as HistItem).id === 'string' &&
        typeof (row as HistItem).expr === 'string' &&
        typeof (row as HistItem).result === 'string' &&
        typeof (row as HistItem).at === 'number',
    )
  )
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function parseNum(raw: string): number | null {
  const s = raw.trim().replace(/,/g, '')
  if (!s || s === '-' || s === '.' || s === '-.') return null
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

function isDim(value: unknown): value is UnitDim {
  return typeof value === 'string' && (UNIT_DIMS as readonly string[]).includes(value)
}

const TIP_PRESETS = [15, 18, 20, 25] as const

const KEYS: { id: string; label: string; kind?: 'op' | 'eq' | 'fn' | 'mem'; span?: boolean }[][] = [
  [
    { id: 'MC', label: 'MC', kind: 'mem' },
    { id: 'MR', label: 'MR', kind: 'mem' },
    { id: 'M+', label: 'M+', kind: 'mem' },
    { id: 'M-', label: 'M-', kind: 'mem' },
    { id: 'ANS', label: 'ANS', kind: 'mem' },
  ],
  [
    { id: 'AC', label: 'AC', kind: 'fn' },
    { id: 'BKSP', label: 'BK', kind: 'fn' },
    { id: '(', label: '(', kind: 'fn' },
    { id: ')', label: ')', kind: 'fn' },
    { id: '%', label: '%', kind: 'fn' },
  ],
  [
    { id: '7', label: '7' },
    { id: '8', label: '8' },
    { id: '9', label: '9' },
    { id: '/', label: '÷', kind: 'op' },
    { id: '±', label: '±', kind: 'fn' },
  ],
  [
    { id: '4', label: '4' },
    { id: '5', label: '5' },
    { id: '6', label: '6' },
    { id: '*', label: '×', kind: 'op' },
    { id: '+', label: '+', kind: 'op' },
  ],
  [
    { id: '1', label: '1' },
    { id: '2', label: '2' },
    { id: '3', label: '3' },
    { id: '-', label: '−', kind: 'op' },
    { id: '=', label: '=', kind: 'eq' },
  ],
  [
    { id: '0', label: '0', span: true },
    { id: '.', label: '.' },
  ],
]

function stamp(at: number): string {
  const d = new Date(at)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function lastNumberHasDot(expr: string): boolean {
  const m = expr.match(/(\d*\.\d*|\d+)$/)
  return !!m && m[0].includes('.')
}

export function CalcTool() {
  const [mode, setMode] = usePersistentState<CalcMode>('decoder:v1:calc-mode', 'basic', {
    validate: isCalcMode,
  })

  return (
    <div className="tool-body calc-body">
      <Segmented compact label="MODE" value={mode} options={MODES} onChange={setMode} />
      {mode === 'basic' ? <BasicCalc /> : null}
      {mode === 'split' ? <SplitCalc /> : null}
      {mode === 'percent' ? <PercentCalc /> : null}
      {mode === 'units' ? <UnitsCalc /> : null}
      {mode === 'fx' ? <FxCalc /> : null}
      {mode === 'date' ? <DateCalc /> : null}
      {mode === 'bpm' ? <BpmCalc /> : null}
    </div>
  )
}

function BasicCalc() {
  const [expr, setExpr] = useState('')
  const [justEval, setJustEval] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [ans, setAns] = usePersistentState<number>('decoder:v1:calc-ans', 0, {
    validate: isFiniteNumber,
  })
  const [memory, setMemory] = usePersistentState<number>('decoder:v1:calc-memory', 0, {
    validate: isFiniteNumber,
  })
  const [history, setHistory] = usePersistentState<HistItem[]>('decoder:v1:calc-history', [], {
    validate: isHist,
    cap: capEnd(20),
  })

  const preview = useMemo(() => previewExpression(expr), [expr])
  const ansText = formatNumber(ans)
  const display = error ? error : justEval ? ansText : (preview?.formatted ?? '')

  const insert = useCallback(
    (chunk: string, startFresh: boolean) => {
      setError(null)
      setExpr((prev) => {
        if (startFresh) return chunk
        return prev + chunk
      })
      setJustEval(false)
    },
    [],
  )

  const commit = useCallback(() => {
    const result = evaluate(expr)
    if (!result.ok) {
      setError(result.error)
      setJustEval(true)
      return
    }
    setAns(result.value)
    setError(null)
    setJustEval(true)
    const item: HistItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      expr: expr.trim(),
      result: result.formatted,
      at: Date.now(),
    }
    setHistory((prev) => [...prev, item])
  }, [expr, setAns, setHistory])

  const press = useCallback(
    (id: string) => {
      if (id === 'AC') {
        setExpr('')
        setError(null)
        setJustEval(false)
        return
      }
      if (id === 'BKSP') {
        setError(null)
        if (justEval) {
          setJustEval(false)
          return
        }
        setExpr((prev) => prev.slice(0, -1))
        return
      }
      if (id === '±') {
        setError(null)
        if (justEval) {
          const flipped = -ans
          setAns(flipped)
          setExpr(formatNumber(flipped))
          setJustEval(true)
          return
        }
        setExpr((prev) => toggleLastSign(prev))
        return
      }
      if (id === 'MC') {
        setMemory(0)
        return
      }
      if (id === 'MR') {
        insert(formatNumber(memory), justEval)
        return
      }
      if (id === 'M+' || id === 'M-') {
        const source = justEval ? ans : preview?.value
        if (source == null) return
        setMemory((m) => (id === 'M+' ? m + source : m - source))
        return
      }
      if (id === 'ANS') {
        insert(ansText, justEval)
        return
      }
      if (id === '=') {
        if (justEval) return
        commit()
        return
      }
      if (id === '.') {
        if (justEval) {
          insert('0.', true)
          return
        }
        if (lastNumberHasDot(expr)) return
        insert('.', false)
        return
      }

      const isDigit = id >= '0' && id <= '9'
      const isOp = id === '+' || id === '-' || id === '*' || id === '/'
      if (isDigit) {
        insert(id, justEval)
        return
      }
      if (isOp) {
        setError(null)
        if (justEval) {
          setExpr(`${ansText}${id}`)
          setJustEval(false)
          return
        }
        if (!expr && (id === '*' || id === '/')) {
          setExpr(`${ansText}${id}`)
          return
        }
        // replace a trailing operator (keep a lone trailing '-' as unary after another op)
        setExpr((prev) => {
          if (/[+\-*/]$/.test(prev) && !(id === '-' && /[+\-*/]$/.test(prev))) {
            return prev.replace(/[+\-*/]+$/, id)
          }
          return prev + id
        })
        setJustEval(false)
        return
      }
      if (id === '%') {
        if (justEval) {
          setExpr(`${ansText}%`)
          setJustEval(false)
          setError(null)
          return
        }
        insert('%', false)
        return
      }
      if (id === '(' || id === ')') {
        insert(id, justEval)
        return
      }
    },
    [ans, ansText, commit, expr, insert, justEval, memory, preview, setAns, setMemory],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const tag = target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const k = e.key
      let id: string | null = null
      if (k >= '0' && k <= '9') id = k
      else if (k === '.' || k === ',') id = '.'
      else if (k === '+' || k === '-' || k === '*' || k === '/' || k === '%' || k === '(' || k === ')') id = k
      else if (k === 'Enter' || k === '=') id = '='
      else if (k === 'Backspace') id = 'BKSP'
      else if (k === 'Escape' || k === 'Delete') id = 'AC'
      else if (k === '^') {
        e.preventDefault()
        insert('^', justEval)
        return
      } else if (k === 'p' || k === 'P') id = '±'
      else return
      e.preventDefault()
      press(id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [insert, justEval, press])

  return (
    <>
      <div className="calc-display" aria-live="polite">
        <div className="calc-expr" title={expr || '0'}>
          {memory !== 0 ? <span className="calc-mem-flag">M</span> : null}
          <span className="calc-expr-text">{expr || '0'}</span>
        </div>
        <div className={error ? 'calc-result is-err' : 'calc-result'}>{display || ' '}</div>
      </div>

      <div className="calc-pad" role="group" aria-label="Calculator keypad">
        {KEYS.map((row, i) => (
          <div
            key={i}
            className="calc-pad-row"
          >
            {row.map((key) => (
              <button
                key={key.id}
                type="button"
                className={['calc-key', key.kind ? `is-${key.kind}` : '', key.span ? 'is-span' : '']
                  .filter(Boolean)
                  .join(' ')}
                aria-label={key.id === 'BKSP' ? 'backspace' : key.id}
                onClick={() => press(key.id)}
              >
                {key.label}
              </button>
            ))}
          </div>
        ))}
      </div>

      <div className="calc-tape">
        <div className="ui-output-head">
          <span className="ui-label">TAPE  ·  LAST {history.length}</span>
          <button
            type="button"
            className="ui-btn is-ghost is-compact"
            disabled={!history.length}
            onClick={() => setHistory([])}
          >
            CLEAR
          </button>
        </div>
        {history.length === 0 ? (
          <p className="ui-hint">Results land here. Tap a line to reuse it.</p>
        ) : (
          <ol className="calc-tape-list">
            {[...history].reverse().map((row) => (
              <li key={row.id}>
                <button
                  type="button"
                  className="calc-tape-item"
                  onClick={() => {
                    setExpr(row.result)
                    const n = Number(row.result)
                    if (Number.isFinite(n)) setAns(n)
                    setError(null)
                    setJustEval(true)
                  }}
                >
                  <span className="calc-tape-meta">
                    {stamp(row.at)}  {row.expr}
                  </span>
                  <span className="calc-tape-val">{row.result}</span>
                </button>
              </li>
            ))}
          </ol>
        )}
      </div>
    </>
  )
}

function SplitCalc() {
  const [bill, setBill] = usePersistentState('decoder:v1:calc-split-bill', '86.40')
  const [tip, setTip] = usePersistentState('decoder:v1:calc-split-tip', '20')
  const [people, setPeople] = usePersistentState('decoder:v1:calc-split-people', '4')
  const [roundUp, setRoundUp] = usePersistentState('decoder:v1:calc-split-round', false, {
    validate: (v: unknown): v is boolean => typeof v === 'boolean',
  })

  const billN = parseNum(bill) ?? 0
  const tipN = parseNum(tip) ?? 0
  const peopleN = parseNum(people) ?? 1
  const result = splitBill(billN, tipN, peopleN, roundUp)
  const presetOn = TIP_PRESETS.some((p) => String(p) === tip.trim())

  const copyText = [
    `bill ${formatMoney(result.bill)}  +  ${formatNumber(result.tipPct)}% tip`,
    `tip ${formatMoney(result.tip)}  ·  total ${formatMoney(result.total)}`,
    `${result.people} people  ·  ${formatMoney(result.perPerson)} each` +
      (result.rounded ? `  (rounded, collected ${formatMoney(result.collected)})` : ''),
  ].join('\n')

  return (
    <>
      <Field
        label="BILL"
        inputMode="decimal"
        value={bill}
        onChange={(e) => setBill(e.target.value)}
      />
      <div className="ui-field">
        <span className="ui-label">TIP %</span>
        <div className="ui-chip-row">
          {TIP_PRESETS.map((p) => (
            <button
              key={p}
              type="button"
              className={tip.trim() === String(p) ? 'ui-chip is-on' : 'ui-chip'}
              onClick={() => setTip(String(p))}
            >
              {p}%
            </button>
          ))}
          <button
            type="button"
            className={!presetOn ? 'ui-chip is-on' : 'ui-chip'}
            onClick={() => {
              if (presetOn) setTip('')
            }}
          >
            CUSTOM
          </button>
        </div>
        <input
          className="ui-input"
          inputMode="decimal"
          aria-label="Custom tip percent"
          value={tip}
          onChange={(e) => setTip(e.target.value)}
        />
      </div>
      <div className="calc-stepper">
        <span className="ui-label">PEOPLE</span>
        <div className="calc-stepper-row">
          <button
            type="button"
            className="calc-key is-fn"
            aria-label="fewer people"
            onClick={() => setPeople(String(Math.max(1, Math.floor(peopleN) - 1)))}
          >
            −
          </button>
          <input
            className="ui-input calc-stepper-input"
            inputMode="numeric"
            aria-label="Number of people"
            value={people}
            onChange={(e) => setPeople(e.target.value)}
          />
          <button
            type="button"
            className="calc-key is-fn"
            aria-label="more people"
            onClick={() => setPeople(String(Math.max(1, Math.floor(peopleN) + 1)))}
          >
            +
          </button>
        </div>
      </div>
      <Toggle label="ROUND UP  ·  NEXT DOLLAR" checked={roundUp} onChange={setRoundUp} />
      <div className="calc-out">
        <div className="ui-output-head">
          <span className="ui-label">SPLIT</span>
          <CopyButton compact text={copyText} />
        </div>
        <div className="calc-out-grid">
          <div>
            <span className="ui-label">TIP</span>
            <strong>{formatMoney(result.tip)}</strong>
          </div>
          <div>
            <span className="ui-label">TOTAL</span>
            <strong>{formatMoney(result.total)}</strong>
          </div>
          <div className="is-span">
            <span className="ui-label">PER PERSON</span>
            <strong className="calc-out-hero">{formatMoney(result.perPerson)}</strong>
          </div>
        </div>
        {roundUp && result.extra > 0 ? (
          <p className="ui-hint">
            Collects {formatMoney(result.collected)}  ·  {formatMoney(result.extra)} over
          </p>
        ) : (
          <p className="ui-hint">
            {result.people} ways  ·  {formatNumber(result.tipPct)}% on {formatMoney(result.bill)}
          </p>
        )}
      </div>
    </>
  )
}

function PercentCalc() {
  const [pct, setPct] = useState('15')
  const [of, setOf] = useState('200')
  const [part, setPart] = useState('25')
  const [whole, setWhole] = useState('200')
  const [from, setFrom] = useState('80')
  const [to, setTo] = useState('100')

  const ofN = parseNum(pct)
  const ofY = parseNum(of)
  const ofResult = ofN != null && ofY != null ? percentOf(ofN, ofY) : null

  const partN = parseNum(part)
  const wholeN = parseNum(whole)
  const what = partN != null && wholeN != null ? whatPercent(partN, wholeN) : null

  const fromN = parseNum(from)
  const toN = parseNum(to)
  const change = fromN != null && toN != null ? percentChange(fromN, toN) : null

  return (
    <>
      <section className="calc-card">
        <span className="ui-label">X% OF Y</span>
        <div className="calc-inline">
          <MiniNum label="X %" value={pct} onChange={setPct} />
          <MiniNum label="OF Y" value={of} onChange={setOf} />
        </div>
        <p className="calc-card-result">
          {ofResult == null ? '—' : formatNumber(ofResult)}
        </p>
      </section>
      <section className="calc-card">
        <span className="ui-label">X IS WHAT % OF Y</span>
        <div className="calc-inline">
          <MiniNum label="X" value={part} onChange={setPart} />
          <MiniNum label="OF Y" value={whole} onChange={setWhole} />
        </div>
        <p className="calc-card-result">{what ? (what.ok ? what.formatted : what.error) : '—'}</p>
      </section>
      <section className="calc-card">
        <span className="ui-label">% CHANGE  A → B</span>
        <div className="calc-inline">
          <MiniNum label="FROM A" value={from} onChange={setFrom} />
          <MiniNum label="TO B" value={to} onChange={setTo} />
        </div>
        <p className="calc-card-result">{change ? (change.ok ? change.formatted : change.error) : '—'}</p>
      </section>
    </>
  )
}

function MiniNum({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (v: string) => void
}) {
  return (
    <label className="ui-field">
      <span className="ui-label">{label}</span>
      <input className="ui-input" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}

function UnitsCalc() {
  const [dim, setDim] = usePersistentState<UnitDim>('decoder:v1:calc-unit-dim', 'length', {
    validate: isDim,
  })
  const [from, setFrom] = useState('m')
  const [to, setTo] = useState('ft')
  const [amount, setAmount] = useState('1')

  const list = unitsFor(dim)
  useEffect(() => {
    if (!list.some((u) => u.id === from) || !list.some((u) => u.id === to)) {
      setFrom(list[0]?.id ?? '')
      setTo(list[1]?.id ?? list[0]?.id ?? '')
    }
  }, [dim, from, list, to])

  const n = parseNum(amount)
  let result: string = '—'
  let err: string | null = null
  if (n != null && from && to) {
    try {
      result = formatNumber(convertUnit(n, from, to))
    } catch (e) {
      err = e instanceof Error ? e.message : 'bad conversion'
    }
  }

  const swap = () => {
    setFrom(to)
    setTo(from)
  }

  return (
    <>
      <Segmented
        compact
        label="DIMENSION"
        value={dim}
        options={UNIT_DIMS.map((id) => ({ id, label: id.toUpperCase() }))}
        onChange={setDim}
      />
      <MiniNum label="VALUE" value={amount} onChange={setAmount} />
      <div className="calc-inline">
        <UnitSelect label="FROM" dim={dim} value={from} onChange={setFrom} />
        <UnitSelect label="TO" dim={dim} value={to} onChange={setTo} />
      </div>
      <button type="button" className="ui-btn is-ghost" onClick={swap}>
        SWAP
      </button>
      <div className="calc-out">
        <div className="ui-output-head">
          <span className="ui-label">RESULT</span>
          <CopyButton compact text={err ? '' : `${result} ${list.find((u) => u.id === to)?.symbol ?? to}`} disabled={!!err || result === '—'} />
        </div>
        <p className="calc-out-hero">{err ?? `${result} ${list.find((u) => u.id === to)?.symbol ?? ''}`}</p>
      </div>
    </>
  )
}

function UnitSelect({
  label,
  dim,
  value,
  onChange,
}: {
  label: string
  dim: UnitDim
  value: string
  onChange: (id: string) => void
}) {
  return (
    <label className="ui-field">
      <span className="ui-label">{label}</span>
      <select className="ui-input calc-select" value={value} onChange={(e) => onChange(e.target.value)}>
        {unitsFor(dim).map((u) => (
          <option key={u.id} value={u.id}>
            {u.symbol}  —  {u.label}
          </option>
        ))}
      </select>
    </label>
  )
}

function FxCalc() {
  const [amount, setAmount] = usePersistentState('decoder:v1:calc-fx-amount', '100')
  const [from, setFrom] = usePersistentState('decoder:v1:calc-fx-from', 'USD')
  const [to, setTo] = usePersistentState('decoder:v1:calc-fx-to', 'EUR')
  const [load, setLoad] = useState<FxLoad | null>(null)
  const [busy, setBusy] = useState(false)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let cancelled = false
    setBusy(true)
    void loadFxRates({ force: tick > 0 }).then((next) => {
      if (!cancelled) {
        setLoad(next)
        setBusy(false)
      }
    })
    return () => {
      cancelled = true
    }
  }, [tick])

  const n = parseNum(amount)
  const rates = load?.cache?.rates
  const converted = n != null && rates ? convertFx(n, from.toUpperCase(), to.toUpperCase(), rates) : null
  const asOf = load?.cache ? formatRatesAsOf(load.cache) : null

  return (
    <>
      <MiniNum label="AMOUNT" value={amount} onChange={setAmount} />
      <div className="calc-inline">
        <FxSelect label="FROM" value={from} onChange={setFrom} rates={rates} />
        <FxSelect label="TO" value={to} onChange={setTo} rates={rates} />
      </div>
      <div className="ui-row">
        <button
          type="button"
          className="ui-btn is-ghost"
          onClick={() => {
            const a = from
            setFrom(to)
            setTo(a)
          }}
        >
          SWAP
        </button>
        <button
          type="button"
          className="ui-btn is-ghost"
          disabled={busy}
          onClick={() => setTick((n) => n + 1)}
        >
          {busy ? 'FETCHING…' : 'REFRESH'}
        </button>
      </div>
      <div className="calc-out">
        <div className="ui-output-head">
          <span className="ui-label">CONVERTED</span>
          <CopyButton
            compact
            text={converted?.ok ? `${converted.formatted} ${to}` : ''}
            disabled={!converted || !converted.ok}
          />
        </div>
        <p className="calc-out-hero">
          {!load && busy
            ? '…'
            : converted
              ? converted.ok
                ? `${converted.formatted} ${to}`
                : converted.error
              : '—'}
        </p>
        <p className="ui-hint">
          {asOf ? `RATES AS OF ${asOf}` : busy ? 'FETCHING RATES…' : 'NO RATES YET'}
          {load?.fromCache && load.cache ? '  ·  CACHED' : ''}
          {load?.error ? `  ·  ${load.error}` : ''}
        </p>
        <p className="ui-hint">Rates are stored on this device and work offline after a successful fetch. Not for trading.</p>
      </div>
    </>
  )
}

function FxSelect({
  label,
  value,
  onChange,
  rates,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  rates?: Record<string, number>
}) {
  const extras = rates
    ? Object.keys(rates).filter((c) => !(FX_CODES as readonly string[]).includes(c)).sort()
    : []
  return (
    <label className="ui-field">
      <span className="ui-label">{label}</span>
      <select className="ui-input calc-select" value={value} onChange={(e) => onChange(e.target.value)}>
        {FX_CODES.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
        {extras.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>
    </label>
  )
}

function DateCalc() {
  const sub = [
    { id: 'between' as const, label: 'BETWEEN' },
    { id: 'until' as const, label: 'UNTIL' },
    { id: 'shift' as const, label: 'SHIFT' },
  ]
  const [kind, setKind] = useState<(typeof sub)[number]['id']>('until')
  const today = todayISO()
  const [a, setA] = useState(today)
  const [b, setB] = useState(() => addDaysISO(today, 7) ?? today)
  const [days, setDays] = useState('14')

  const between = daysBetweenISO(a, b)
  const until = daysUntilISO(b, today)
  const dayN = parseNum(days)
  const shifted = dayN != null ? addDaysISO(a, Math.trunc(dayN)) : null

  return (
    <>
      <Segmented compact label="DATE MATH" value={kind} options={sub} onChange={setKind} />
      {kind === 'between' ? (
        <>
          <Field label="FROM" type="date" value={a} onChange={(e) => setA(e.target.value)} />
          <Field label="TO" type="date" value={b} onChange={(e) => setB(e.target.value)} />
          <DateOut
            label="SPAN"
            value={between == null ? '—' : formatDayCount(between)}
            copy={between == null ? '' : `${between} days from ${a} to ${b}`}
          />
        </>
      ) : null}
      {kind === 'until' ? (
        <>
          <Field label="TARGET" type="date" value={b} onChange={(e) => setB(e.target.value)} />
          <p className="ui-hint">From today ({today}).</p>
          <DateOut
            label="DAYS UNTIL"
            value={until == null ? '—' : formatDayCount(until)}
            copy={until == null ? '' : `${until} days until ${b}`}
          />
        </>
      ) : null}
      {kind === 'shift' ? (
        <>
          <Field label="DATE" type="date" value={a} onChange={(e) => setA(e.target.value)} />
          <MiniNum label="DAYS  (+/−)" value={days} onChange={setDays} />
          <div className="ui-chip-row">
            {[1, 7, 14, 30, 365].map((n) => (
              <button key={n} type="button" className="ui-chip" onClick={() => setDays(String(n))}>
                +{n}
              </button>
            ))}
            <button type="button" className="ui-chip" onClick={() => setDays(String(-(parseNum(days) || 0) || -7))}>
              NEGATE
            </button>
          </div>
          <DateOut label="RESULT" value={shifted ?? '—'} copy={shifted ?? ''} />
        </>
      ) : null}
    </>
  )
}

function DateOut({ label, value, copy }: { label: string; value: string; copy: string }) {
  return (
    <div className="calc-out">
      <div className="ui-output-head">
        <span className="ui-label">{label}</span>
        <CopyButton compact text={copy} disabled={!copy} />
      </div>
      <p className="calc-out-hero">{value}</p>
    </div>
  )
}

function BpmCalc() {
  const [bpm, setBpm] = usePersistentState('decoder:v1:calc-bpm', '120')
  const [ms, setMs] = useState('500')
  const [note, setNote] = useState<BpmNoteId>('1/4')
  const [feel, setFeel] = useState<BpmFeelId>('straight')

  const bpmN = parseNum(bpm)
  const valid = bpmN != null && bpmN > 0
  const hz = valid ? bpmToHz(bpmN) : null

  const msN = parseNum(ms)
  const noteMeta = BPM_NOTES.find((n) => n.id === note)!
  const feelMeta = BPM_FEELS.find((f) => f.id === feel)!
  let reverse: string = '—'
  if (msN != null && msN > 0) {
    reverse = `${formatNumber(msToBpm(msN, noteMeta.beats, feelMeta.factor))} BPM`
  }

  return (
    <>
      <MiniNum label="BPM" value={bpm} onChange={setBpm} />
      <p className="ui-hint">
        {hz == null ? 'Enter a tempo greater than 0.' : `${formatNumber(hz)} Hz  ·  beat = ${valid ? formatMs(noteMs(bpmN, 1, 1)) : '—'}`}
      </p>
      <div className="calc-bpm-wrap">
        <table className="calc-bpm">
          <thead>
            <tr>
              <th>NOTE</th>
              {BPM_FEELS.map((f) => (
                <th key={f.id}>{f.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {BPM_NOTES.map((n) => (
              <tr key={n.id}>
                <th>{n.label}</th>
                {BPM_FEELS.map((f) => {
                  const cell = valid ? formatMs(noteMs(bpmN, n.beats, f.factor)) : '—'
                  return (
                    <td key={f.id}>
                      <button
                        type="button"
                        className="calc-bpm-cell"
                        onClick={() => {
                          setNote(n.id)
                          setFeel(f.id)
                          if (valid) setMs(formatNumber(noteMs(bpmN, n.beats, f.factor)))
                        }}
                      >
                        {cell}
                      </button>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <section className="calc-card">
        <span className="ui-label">MS → BPM</span>
        <MiniNum label="MILLISECONDS" value={ms} onChange={setMs} />
        <div className="calc-inline">
          <label className="ui-field">
            <span className="ui-label">NOTE</span>
            <select className="ui-input calc-select" value={note} onChange={(e) => setNote(e.target.value as BpmNoteId)}>
              {BPM_NOTES.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.label}
                </option>
              ))}
            </select>
          </label>
          <label className="ui-field">
            <span className="ui-label">FEEL</span>
            <select className="ui-input calc-select" value={feel} onChange={(e) => setFeel(e.target.value as BpmFeelId)}>
              {BPM_FEELS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="calc-card-result">{reverse}</p>
        <p className="ui-hint">Tap a cell in the table to load that note into the reverse box. Times are delay / reverb settings at this tempo.</p>
      </section>
    </>
  )
}
