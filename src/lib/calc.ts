/** Pure calculator math: a safe expression parser, conversions, and helpers. */
export type EvalOk = { ok: true; value: number; formatted: string }
export type EvalErr = { ok: false; error: string }
export type EvalResult = EvalOk | EvalErr

const OPS = new Set(['+', '-', '*', '/', '^'])

type Op = '+' | '-' | '*' | '/' | '^'
type Token =
  | { t: 'num'; v: number }
  | { t: 'op'; v: Op }
  | { t: 'lp' }
  | { t: 'rp' }
  | { t: 'pct' }

type Amt = { v: number; pct: boolean }

function normalizeExpr(src: string): string {
  return src
    .replace(/[×∙⋅]/g, '*')
    .replace(/[÷]/g, '/')
    .replace(/[−–—]/g, '-')
    .replace(/\*\*/g, '^')
}

export function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return Number.isNaN(n) ? 'undefined' : '∞'
  if (Object.is(n, -0) || n === 0) return '0'
  const abs = Math.abs(n)
  if (abs >= 1e15 || abs < 1e-10) {
    return n.toExponential(8).replace(/\.?0+e/, 'e')
  }
  const rounded = Number(n.toPrecision(12))
  if (Number.isInteger(rounded) && Math.abs(rounded) <= Number.MAX_SAFE_INTEGER) {
    return String(rounded)
  }
  let s = rounded.toFixed(12)
  if (s.includes('.')) s = s.replace(/\.?0+$/, '')
  return s
}

export function roundCents(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100
}

function tokenize(src: string): Token[] {
  const s = normalizeExpr(src)
  const out: Token[] = []
  let i = 0

  const implicit = (tok: Token) => {
    const prev = out[out.length - 1]
    if (
      prev &&
      (tok.t === 'num' || tok.t === 'lp') &&
      (prev.t === 'num' || prev.t === 'rp' || prev.t === 'pct')
    ) {
      out.push({ t: 'op', v: '*' })
    }
    out.push(tok)
  }

  while (i < s.length) {
    const c = s[i]!
    if (c === ' ' || c === '\t' || c === '\n' || c === '\r') {
      i += 1
      continue
    }
    if (c === '(') {
      implicit({ t: 'lp' })
      i += 1
      continue
    }
    if (c === ')') {
      out.push({ t: 'rp' })
      i += 1
      continue
    }
    if (c === '%') {
      out.push({ t: 'pct' })
      i += 1
      continue
    }
    if (OPS.has(c)) {
      out.push({ t: 'op', v: c as Op })
      i += 1
      continue
    }
    if (c === '.' || (c >= '0' && c <= '9')) {
      const slice = s.slice(i)
      const m = slice.match(/^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/)
      if (!m) throw new Error('bad number')
      const v = Number(m[0])
      if (!Number.isFinite(v)) throw new Error('bad number')
      implicit({ t: 'num', v })
      i += m[0].length
      continue
    }
    throw new Error(`unexpected '${c}'`)
  }
  return out
}

class Parser {
  private i = 0
  private readonly tokens: Token[]
  constructor(tokens: Token[]) {
    this.tokens = tokens
  }

  peek(): Token | undefined {
    return this.tokens[this.i]
  }

  private eat(): Token {
    const tok = this.tokens[this.i]
    if (!tok) throw new Error('bad expression')
    this.i += 1
    return tok
  }

  expectEnd(): void {
    if (this.i !== this.tokens.length) throw new Error('bad expression')
  }

  parseExpr(): number {
    let left = unwrap(this.parseTerm())
    for (;;) {
      const tok = this.peek()
      if (!tok || tok.t !== 'op' || (tok.v !== '+' && tok.v !== '-')) break
      this.eat()
      const right = this.parseTerm()
      if (right.pct) {
        const delta = left * (right.v / 100)
        left = tok.v === '+' ? left + delta : left - delta
      } else {
        left = tok.v === '+' ? left + right.v : left - right.v
      }
    }
    return left
  }

  private parseTerm(): Amt {
    let left = this.parsePower()
    for (;;) {
      const tok = this.peek()
      if (!tok || tok.t !== 'op' || (tok.v !== '*' && tok.v !== '/')) break
      this.eat()
      const right = this.parsePower()
      const l = unwrap(left)
      const r = unwrap(right)
      if (tok.v === '/') {
        if (r === 0) throw new Error(l === 0 ? 'undefined' : 'division by zero')
        left = { v: l / r, pct: false }
      } else {
        left = { v: l * r, pct: false }
      }
    }
    return left
  }

  private parsePower(): Amt {
    const base = this.parseUnary()
    const tok = this.peek()
    if (tok && tok.t === 'op' && tok.v === '^') {
      this.eat()
      const exp = this.parsePower()
      return { v: Math.pow(unwrap(base), unwrap(exp)), pct: false }
    }
    return base
  }

  private parseUnary(): Amt {
    const tok = this.peek()
    if (tok && tok.t === 'op' && tok.v === '-') {
      this.eat()
      const inner = this.parseUnary()
      return { v: -unwrap(inner), pct: false }
    }
    if (tok && tok.t === 'op' && tok.v === '+') {
      this.eat()
      return this.parseUnary()
    }
    return this.parsePostfix()
  }

  private parsePostfix(): Amt {
    let primary = this.parsePrimary()
    while (this.peek()?.t === 'pct') {
      this.eat()
      if (primary.pct) primary = { v: primary.v / 100, pct: true }
      else primary = { v: primary.v, pct: true }
    }
    return primary
  }

  private parsePrimary(): Amt {
    const tok = this.peek()
    if (!tok) throw new Error('bad expression')
    if (tok.t === 'num') {
      this.eat()
      return { v: tok.v, pct: false }
    }
    if (tok.t === 'lp') {
      this.eat()
      const value = this.parseExpr()
      const close = this.peek()
      if (!close || close.t !== 'rp') throw new Error('missing )')
      this.eat()
      return { v: value, pct: false }
    }
    throw new Error('bad expression')
  }
}

function unwrap(a: Amt): number {
  return a.pct ? a.v / 100 : a.v
}

export function evaluate(input: string): EvalResult {
  const src = input.trim()
  if (!src) return { ok: false, error: 'empty expression' }
  try {
    const tokens = tokenize(src)
    if (!tokens.length) return { ok: false, error: 'empty expression' }
    const parser = new Parser(tokens)
    const value = parser.parseExpr()
    parser.expectEnd()
    if (Number.isNaN(value)) return { ok: false, error: 'undefined' }
    if (!Number.isFinite(value)) return { ok: false, error: 'division by zero' }
    return { ok: true, value, formatted: formatNumber(value) }
  } catch (err) {
    const error = err instanceof Error ? err.message : 'bad expression'
    return { ok: false, error }
  }
}

/** Live preview: drop a trailing operator and auto-close parentheses. */
export function previewExpression(input: string): EvalOk | null {
  let s = normalizeExpr(input).trim()
  if (!s) return null
  s = s.replace(/[+\-*/^]+\s*$/, '').trim()
  if (!s) return null
  const opens = (s.match(/\(/g) ?? []).length
  const closes = (s.match(/\)/g) ?? []).length
  if (closes > opens) return null
  if (opens > closes) s += ')'.repeat(opens - closes)
  const result = evaluate(s)
  return result.ok ? result : null
}

/** Flip the sign of the last number in an expression (the ± key). */
export function toggleLastSign(expr: string): string {
  const s = expr.trimEnd()
  if (!s) return '-'
  const match = s.match(/^(.*?)([+\-*/^(]*)\s*(-)?(\d+\.?\d*|\.\d+)((?:[eE][+-]?\d+)?)$/)
  if (!match) {
    if (s === '-') return ''
    if (s.endsWith(')')) return s.startsWith('-(') && !s.slice(2, -1).includes('(') ? s.slice(2, -1) : `-(${s})`
    return `-(${s})`
  }
  const head = match[1] ?? ''
  const ops = match[2] ?? ''
  const sign = match[3] ?? ''
  const digits = match[4] ?? ''
  const exp = match[5] ?? ''
  const number = digits + exp
  if (sign) return `${head}${ops}${number}`
  if (ops.endsWith('-') && (ops.length === 1 || '+-*/^('.includes(ops[ops.length - 2]!))) {
    // already a unary minus written as an operator: 12+-3
    return `${head}${ops.slice(0, -1)}${number}`
  }
  if (!ops && !head) return `-${number}`
  return `${head}${ops}-${number}`
}

/* ── bill split ─────────────────────────────────────────────── */

export type SplitResult = {
  bill: number
  tipPct: number
  people: number
  tip: number
  total: number
  perPerson: number
  rounded: boolean
  collected: number
  extra: number
}

export function splitBill(bill: number, tipPct: number, people: number, roundUp: boolean): SplitResult {
  const safeBill = Number.isFinite(bill) && bill >= 0 ? bill : 0
  const safeTip = Number.isFinite(tipPct) ? tipPct : 0
  const n = Number.isFinite(people) ? Math.max(1, Math.floor(people)) : 1
  const tip = roundCents(safeBill * (safeTip / 100))
  const total = roundCents(safeBill + tip)
  const raw = total / n
  const perPerson = roundUp ? Math.ceil(raw - 1e-12) : roundCents(raw)
  const collected = roundCents(perPerson * n)
  const extra = roundCents(collected - total)
  return {
    bill: safeBill,
    tipPct: safeTip,
    people: n,
    tip,
    total,
    perPerson,
    rounded: roundUp,
    collected,
    extra,
  }
}

export function formatMoney(n: number, currency = 'USD'): string {
  try {
    return n.toLocaleString('en-US', { style: 'currency', currency, maximumFractionDigits: 2 })
  } catch {
    return `${formatNumber(roundCents(n))} ${currency}`
  }
}

/* ── percent helpers ─────────────────────────────────────────── */

export function percentOf(pct: number, of: number): number {
  return of * (pct / 100)
}

export function whatPercent(part: number, whole: number): EvalResult {
  if (whole === 0) return { ok: false, error: 'cannot divide by zero' }
  const value = (part / whole) * 100
  return { ok: true, value, formatted: `${formatNumber(value)}%` }
}

export function percentChange(from: number, to: number): EvalResult {
  if (from === 0) return { ok: false, error: 'cannot divide by zero' }
  const value = ((to - from) / from) * 100
  return { ok: true, value, formatted: `${formatNumber(value)}%` }
}

/* ── units ──────────────────────────────────────────────────── */

export const UNIT_DIMS = ['length', 'weight', 'temperature', 'volume', 'speed', 'data'] as const
export type UnitDim = (typeof UNIT_DIMS)[number]

export type UnitDef = {
  id: string
  dim: UnitDim
  label: string
  symbol: string
  /** value_in_base = value * factor  (temperature is special-cased) */
  factor: number
}

const U = (id: string, dim: UnitDim, label: string, symbol: string, factor: number): UnitDef => ({
  id,
  dim,
  label,
  symbol,
  factor,
})

export const UNITS: readonly UnitDef[] = [
  // length — base: metre
  U('mm', 'length', 'millimetre', 'mm', 0.001),
  U('cm', 'length', 'centimetre', 'cm', 0.01),
  U('m', 'length', 'metre', 'm', 1),
  U('km', 'length', 'kilometre', 'km', 1000),
  U('in', 'length', 'inch', 'in', 0.0254),
  U('ft', 'length', 'foot', 'ft', 0.3048),
  U('yd', 'length', 'yard', 'yd', 0.9144),
  U('mi', 'length', 'mile', 'mi', 1609.344),
  U('nmi', 'length', 'nautical mile', 'nmi', 1852),
  // weight — base: gram
  U('mg', 'weight', 'milligram', 'mg', 0.001),
  U('g', 'weight', 'gram', 'g', 1),
  U('kg', 'weight', 'kilogram', 'kg', 1000),
  U('t', 'weight', 'tonne', 't', 1_000_000),
  U('oz', 'weight', 'ounce', 'oz', 28.349523125),
  U('lb', 'weight', 'pound', 'lb', 453.59237),
  U('st', 'weight', 'stone', 'st', 6350.29318),
  // temperature — factor unused, ids are reserved
  U('C', 'temperature', 'Celsius', '°C', 1),
  U('F', 'temperature', 'Fahrenheit', '°F', 1),
  U('K', 'temperature', 'Kelvin', 'K', 1),
  // volume — base: litre
  U('ml', 'volume', 'millilitre', 'ml', 0.001),
  U('l', 'volume', 'litre', 'L', 1),
  U('m3', 'volume', 'cubic metre', 'm³', 1000),
  U('tsp', 'volume', 'teaspoon (US)', 'tsp', 0.00492892159375),
  U('tbsp', 'volume', 'tablespoon (US)', 'tbsp', 0.01478676478125),
  U('cup', 'volume', 'cup (US)', 'cup', 0.2365882365),
  U('floz', 'volume', 'fluid ounce (US)', 'fl oz', 0.0295735295625),
  U('pt', 'volume', 'pint (US)', 'pt', 0.473176473),
  U('qt', 'volume', 'quart (US)', 'qt', 0.946352946),
  U('gal', 'volume', 'gallon (US)', 'gal', 3.785411784),
  // speed — base: m/s
  U('mps', 'speed', 'metres / sec', 'm/s', 1),
  U('kph', 'speed', 'kilometres / hour', 'km/h', 1000 / 3600),
  U('mph', 'speed', 'miles / hour', 'mph', 1609.344 / 3600),
  U('knot', 'speed', 'knot', 'kn', 1852 / 3600),
  U('fps', 'speed', 'feet / sec', 'ft/s', 0.3048),
  // data — base: byte. SI (1000) and binary (1024) both present.
  U('B', 'data', 'byte', 'B', 1),
  U('kB', 'data', 'kilobyte', 'kB', 1e3),
  U('MB', 'data', 'megabyte', 'MB', 1e6),
  U('GB', 'data', 'gigabyte', 'GB', 1e9),
  U('TB', 'data', 'terabyte', 'TB', 1e12),
  U('PB', 'data', 'petabyte', 'PB', 1e15),
  U('KiB', 'data', 'kibibyte', 'KiB', 1024),
  U('MiB', 'data', 'mebibyte', 'MiB', 1024 ** 2),
  U('GiB', 'data', 'gibibyte', 'GiB', 1024 ** 3),
  U('TiB', 'data', 'tebibyte', 'TiB', 1024 ** 4),
  U('PiB', 'data', 'pebibyte', 'PiB', 1024 ** 5),
]

const UNIT_BY_ID = new Map(UNITS.map((u) => [u.id, u]))

export function unitsFor(dim: UnitDim): UnitDef[] {
  return UNITS.filter((u) => u.dim === dim)
}

export function getUnit(id: string): UnitDef | undefined {
  return UNIT_BY_ID.get(id)
}

function toKelvin(value: number, id: string): number {
  if (id === 'C') return value + 273.15
  if (id === 'F') return (value - 32) * (5 / 9) + 273.15
  if (id === 'K') return value
  throw new Error('unknown unit')
}

function fromKelvin(kelvin: number, id: string): number {
  if (id === 'C') return kelvin - 273.15
  if (id === 'F') return (kelvin - 273.15) * (9 / 5) + 32
  if (id === 'K') return kelvin
  throw new Error('unknown unit')
}

export function convertUnit(value: number, fromId: string, toId: string): number {
  const from = UNIT_BY_ID.get(fromId)
  const to = UNIT_BY_ID.get(toId)
  if (!from || !to) throw new Error('unknown unit')
  if (from.dim !== to.dim) throw new Error('unit dimensions do not match')
  if (from.dim === 'temperature') return fromKelvin(toKelvin(value, from.id), to.id)
  return (value * from.factor) / to.factor
}

/* ── currency (pure; rates come from the cache) ─────────────── */

export function convertFx(
  amount: number,
  from: string,
  to: string,
  rates: Record<string, number>,
): EvalResult {
  const a = rates[from]
  const b = rates[to]
  if (a == null || b == null) return { ok: false, error: `no rate for ${a == null ? from : to}` }
  if (a === 0) return { ok: false, error: 'bad rate' }
  const value = (amount / a) * b
  if (!Number.isFinite(value)) return { ok: false, error: 'bad conversion' }
  return { ok: true, value, formatted: formatNumber(value) }
}

/* ── dates ──────────────────────────────────────────────────── */

export type CivilDate = { y: number; m: number; d: number }

export function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

export function civilToISO(d: CivilDate): string {
  return `${d.y}-${pad2(d.m)}-${pad2(d.d)}`
}

export function isoToCivil(iso: string): CivilDate | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim())
  if (!m) return null
  const y = Number(m[1])
  const mo = Number(m[2])
  const d = Number(m[3])
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null
  const utc = new Date(Date.UTC(y, mo - 1, d))
  if (utc.getUTCFullYear() !== y || utc.getUTCMonth() !== mo - 1 || utc.getUTCDate() !== d) return null
  return { y, m: mo, d }
}

export function todayISO(now = new Date()): string {
  return civilToISO({ y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() })
}

function utcDays(d: CivilDate): number {
  return Math.round(Date.UTC(d.y, d.m - 1, d.d) / 86_400_000)
}

export function daysBetweenISO(from: string, to: string): number | null {
  const a = isoToCivil(from)
  const b = isoToCivil(to)
  if (!a || !b) return null
  return utcDays(b) - utcDays(a)
}

export function addDaysISO(iso: string, days: number): string | null {
  const d = isoToCivil(iso)
  if (!d || !Number.isFinite(days)) return null
  const shift = Math.trunc(days)
  const dt = new Date(Date.UTC(d.y, d.m - 1, d.d) + shift * 86_400_000)
  return civilToISO({ y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() })
}

export function daysUntilISO(iso: string, from = todayISO()): number | null {
  return daysBetweenISO(from, iso)
}

export function formatDayCount(n: number): string {
  const abs = Math.abs(n)
  const unit = abs === 1 ? 'DAY' : 'DAYS'
  if (n === 0) return '0 DAYS  —  TODAY'
  if (n < 0) return `${abs} ${unit} AGO`
  const weeks = Math.floor(abs / 7)
  const rem = abs % 7
  const core = `${abs} ${unit}`
  if (weeks <= 0) return core
  return rem ? `${core}  (${weeks}w + ${rem}d)` : `${core}  (${weeks}w)`
}

/* ── BPM / delay times ──────────────────────────────────────── */

export const BPM_NOTES = [
  { id: '1/1', label: '1/1', beats: 4 },
  { id: '1/2', label: '1/2', beats: 2 },
  { id: '1/4', label: '1/4', beats: 1 },
  { id: '1/8', label: '1/8', beats: 0.5 },
  { id: '1/16', label: '1/16', beats: 0.25 },
] as const

export const BPM_FEELS = [
  { id: 'straight', label: 'STRAIGHT', factor: 1 },
  { id: 'dotted', label: 'DOTTED', factor: 1.5 },
  { id: 'triplet', label: 'TRIPLET', factor: 2 / 3 },
] as const

export type BpmNoteId = (typeof BPM_NOTES)[number]['id']
export type BpmFeelId = (typeof BPM_FEELS)[number]['id']

export function noteMs(bpm: number, beats: number, factor: number): number {
  if (!(bpm > 0) || !Number.isFinite(bpm)) throw new Error('BPM must be > 0')
  return (60_000 / bpm) * beats * factor
}

export function msToBpm(ms: number, beats: number, factor: number): number {
  if (!(ms > 0) || !Number.isFinite(ms)) throw new Error('ms must be > 0')
  return (60_000 * beats * factor) / ms
}

export function bpmToHz(bpm: number): number {
  return bpm / 60
}

export function hzToBpm(hz: number): number {
  return hz * 60
}

export function formatMs(ms: number): string {
  if (!Number.isFinite(ms)) return '—'
  const nearest = Math.round(ms)
  if (Math.abs(ms - nearest) < 0.05) return `${nearest} ms`
  return `${formatNumber(Number(ms.toFixed(2)))} ms`
}

export type BpmCell = { note: BpmNoteId; feel: BpmFeelId; ms: number }

export function bpmTable(bpm: number): BpmCell[] {
  const cells: BpmCell[] = []
  for (const note of BPM_NOTES) {
    for (const feel of BPM_FEELS) {
      cells.push({ note: note.id, feel: feel.id, ms: noteMs(bpm, note.beats, feel.factor) })
    }
  }
  return cells
}
