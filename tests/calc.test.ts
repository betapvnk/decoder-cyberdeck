/* Parser and conversion tests for src/lib/calc.ts and src/lib/fxRates.ts. Run: npm test */
import assert from 'node:assert/strict'
import {
  addDaysISO,
  bpmTable,
  bpmToHz,
  convertFx,
  convertUnit,
  daysBetweenISO,
  daysUntilISO,
  evaluate,
  formatDayCount,
  formatMs,
  formatNumber,
  hzToBpm,
  isoToCivil,
  msToBpm,
  noteMs,
  percentChange,
  percentOf,
  previewExpression,
  splitBill,
  todayISO,
  toggleLastSign,
  whatPercent,
} from '../src/lib/calc.ts'
import { formatRatesAsOf, isFxCache, parseFxResponse, type FxCache } from '../src/lib/fxRates.ts'

const out: string[] = []
const ok = (name: string) => out.push(`✓ ${name}`)

function ev(expr: string): number {
  const r = evaluate(expr)
  assert.equal(r.ok, true, `${expr} → ${r.ok ? r.formatted : r.error}`)
  return r.ok ? r.value : NaN
}

function evFails(expr: string, msg?: string) {
  const r = evaluate(expr)
  assert.equal(r.ok, false, `${expr} should fail`)
  if (msg) assert.equal(r.ok ? '' : r.error, msg)
}

// ── parser ──────────────────────────────────────────────────
assert.equal(ev('1+2'), 3)
assert.equal(ev('10-3-2'), 5)
assert.equal(ev('2+3*4'), 14)
assert.equal(ev('(2+3)*4'), 20)
assert.equal(ev('2(3+4)'), 14)
assert.equal(ev('(2)(3)'), 6)
assert.equal(ev('100/4'), 25)
assert.equal(ev('2^10'), 1024)
assert.equal(ev('2**8'), 256)
assert.equal(ev('2^3^2'), 512) // right-assoc: 2^(3^2)
assert.equal(ev('-3 + 5'), 2)
assert.equal(ev('10+-3'), 7)
assert.equal(ev('-(2+3)'), -5)
assert.equal(ev('+4'), 4)
assert.equal(ev('3.5 * 2'), 7)
assert.equal(ev('.5 * 8'), 4)
assert.equal(ev('5.'), 5)
assert.equal(ev('1e3 + 1e-1'), 1000.1)
assert.equal(ev('  8 ÷ 2  '), 4)
assert.equal(ev('6 × 7'), 42)
assert.equal(ev('10 − 1'), 9)
assert.ok(Math.abs(ev('10 / 4') - 2.5) < 1e-12)
ok('arithmetic, parens, implicit mul, unicode ops, exponents')

assert.equal(ev('50%'), 0.5)
assert.equal(ev('200 * 15%'), 30)
assert.equal(ev('200 + 15%'), 230)
assert.equal(ev('200 - 15%'), 170)
assert.equal(ev('100 / 25%'), 400)
assert.equal(ev('(10+10)%'), 0.2)
assert.equal(ev('100 + 10 + 10%'), 121)
assert.equal(ev('100 + 2 * 15%'), 100.3)
assert.equal(ev('25% * 80'), 20)
ok('percent: postfix, of-left for +/-, * and / as fraction')

evFails('')
evFails('   ', 'empty expression')
evFails(')', 'bad expression')
evFails('2+', 'bad expression')
evFails('2*(3', 'missing )')
evFails('abc', "unexpected 'a'")
evFails('1/0', 'division by zero')
evFails('0/0', 'undefined')
ok('parser errors')

assert.equal(previewExpression('12+')?.value, 12)
assert.equal(previewExpression('2*(3+4')?.value, 14)
assert.equal(previewExpression('2*')?.value, 2)
assert.equal(previewExpression(''), null)
assert.equal(previewExpression('*'), null)
ok('preview strips trailing ops and closes parens')

assert.equal(toggleLastSign(''), '-')
assert.equal(toggleLastSign('-'), '')
assert.equal(toggleLastSign('34'), '-34')
assert.equal(toggleLastSign('-34'), '34')
assert.equal(toggleLastSign('12+34'), '12+-34')
assert.equal(toggleLastSign('12+-34'), '12+34')
assert.equal(evaluate(toggleLastSign('12+34')).ok && evaluate(toggleLastSign('12+34')).ok, true)
assert.equal(ev(toggleLastSign('12+34')), ev('12-34'))
ok('toggleLastSign / ±')

assert.equal(formatNumber(0), '0')
assert.equal(formatNumber(-0), '0')
assert.equal(formatNumber(42), '42')
assert.equal(formatNumber(1.2300), '1.23')
assert.ok(!formatNumber(0.1 + 0.2).startsWith('0.300000000000000'))
ok('formatNumber')

// ── split / percent ─────────────────────────────────────────
{
  const s = splitBill(86.4, 20, 4, false)
  assert.equal(s.tip, 17.28)
  assert.equal(s.total, 103.68)
  assert.equal(s.perPerson, 25.92)
  const up = splitBill(86.4, 20, 4, true)
  assert.equal(up.perPerson, 26)
  assert.equal(up.collected, 104)
  assert.ok(Math.abs(up.extra - 0.32) < 1e-9)
  const one = splitBill(50, 0, 0, false)
  assert.equal(one.people, 1)
  assert.equal(one.total, 50)
  ok('splitBill + round-up')
}

assert.equal(percentOf(15, 200), 30)
{
  const w = whatPercent(25, 200)
  assert.ok(w.ok && Math.abs(w.value - 12.5) < 1e-12)
  const bad = whatPercent(1, 0)
  assert.equal(bad.ok, false)
}
{
  const c = percentChange(80, 100)
  assert.ok(c.ok && Math.abs(c.value - 25) < 1e-12)
  const down = percentChange(100, 80)
  assert.ok(down.ok && Math.abs(down.value - -20) < 1e-12)
  assert.equal(percentChange(0, 10).ok, false)
  ok('percent helpers')
}

// ── units ───────────────────────────────────────────────────
assert.equal(convertUnit(1, 'm', 'cm'), 100)
assert.ok(Math.abs(convertUnit(12, 'in', 'ft') - 1) < 1e-12)
assert.ok(Math.abs(convertUnit(1, 'mi', 'km') - 1.609344) < 1e-12)
assert.equal(convertUnit(1, 'kg', 'g'), 1000)
assert.ok(Math.abs(convertUnit(1, 'lb', 'kg') - 0.45359237) < 1e-12)
assert.equal(convertUnit(0, 'C', 'C'), 0)
assert.equal(convertUnit(0, 'C', 'K'), 273.15)
assert.equal(convertUnit(32, 'F', 'C'), 0)
assert.equal(convertUnit(100, 'C', 'F'), 212)
assert.ok(Math.abs(convertUnit(1, 'gal', 'l') - 3.785411784) < 1e-12)
assert.ok(Math.abs(convertUnit(60, 'mph', 'kph') - 96.56064) < 1e-9)
assert.equal(convertUnit(1, 'KiB', 'B'), 1024)
assert.equal(convertUnit(1, 'kB', 'B'), 1000)
assert.equal(convertUnit(1, 'MiB', 'KiB'), 1024)
assert.throws(() => convertUnit(1, 'm', 'kg'))
assert.throws(() => convertUnit(1, 'nope', 'm'))
ok('unit conversions including temperature and data SI/binary')

// ── dates (civil, DST-safe) ─────────────────────────────────
assert.deepEqual(isoToCivil('2026-12-05'), { y: 2026, m: 12, d: 5 })
assert.equal(isoToCivil('2026-02-30'), null)
assert.equal(isoToCivil('12/05/2026'), null)
assert.equal(daysBetweenISO('2026-01-01', '2026-01-01'), 0)
assert.equal(daysBetweenISO('2026-01-01', '2026-01-31'), 30)
assert.equal(daysBetweenISO('2026-03-08', '2026-03-09'), 1) // US DST spring-forward
assert.equal(daysBetweenISO('2026-11-01', '2026-11-02'), 1) // US DST fall-back
assert.equal(daysBetweenISO('2026-12-05', '2026-11-05'), -30)
assert.equal(addDaysISO('2026-12-31', 1), '2027-01-01')
assert.equal(addDaysISO('2026-03-08', 1), '2026-03-09')
assert.equal(addDaysISO('2026-01-15', -20), '2025-12-26')
assert.equal(daysUntilISO('2026-12-10', '2026-12-05'), 5)
assert.equal(daysUntilISO('2026-12-05', '2026-12-05'), 0)
assert.equal(formatDayCount(0), '0 DAYS  —  TODAY')
assert.equal(formatDayCount(1), '1 DAY')
assert.equal(formatDayCount(17), '17 DAYS  (2w + 3d)')
assert.equal(formatDayCount(-3), '3 DAYS AGO')
assert.equal(todayISO(new Date(2026, 11, 5, 23, 30)), '2026-12-05') // local civil, not UTC
ok('civil date math, DST boundaries, leap-year wrap')

// ── BPM ─────────────────────────────────────────────────────
assert.equal(noteMs(120, 1, 1), 500) // quarter at 120
assert.equal(noteMs(120, 4, 1), 2000) // whole
assert.equal(noteMs(120, 0.5, 1), 250) // eighth
assert.equal(noteMs(120, 1, 1.5), 750) // dotted quarter
assert.ok(Math.abs(noteMs(120, 1, 2 / 3) - 1000 / 3) < 1e-9)
assert.equal(msToBpm(500, 1, 1), 120)
assert.equal(bpmToHz(120), 2)
assert.equal(hzToBpm(2), 120)
{
  const table = bpmTable(120)
  assert.equal(table.length, 15)
  const q = table.find((c) => c.note === '1/4' && c.feel === 'straight')
  assert.equal(q?.ms, 500)
  assert.equal(formatMs(2000), '2000 ms')
  assert.equal(formatMs(1000 / 3), '333.33 ms')
  assert.equal(formatMs(500), '500 ms')
  ok('BPM / note ms / Hz')
}

// ── FX ──────────────────────────────────────────────────────
{
  const rates = { USD: 1, EUR: 0.9, JPY: 150 }
  const eur = convertFx(100, 'USD', 'EUR', rates)
  assert.ok(eur.ok && Math.abs(eur.value - 90) < 1e-12)
  const back = convertFx(90, 'EUR', 'USD', rates)
  assert.ok(back.ok && Math.abs(back.value - 100) < 1e-12)
  const cross = convertFx(90, 'EUR', 'JPY', rates)
  assert.ok(cross.ok && Math.abs(cross.value - 15000) < 1e-9)
  assert.equal(convertFx(1, 'USD', 'NOPE', rates).ok, false)
  ok('FX cross rates')
}

{
  const er = parseFxResponse(
    {
      result: 'success',
      base_code: 'USD',
      time_last_update_unix: 1_701_000_000,
      rates: { USD: 1, EUR: 0.92, GBP: 0.79 },
    },
    1_701_000_500_000,
    'open.er-api.com',
  )
  assert.ok(er && isFxCache(er))
  assert.equal(er.base, 'USD')
  assert.equal(er.asOf, 1_701_000_000_000)
  assert.equal(er.rates.EUR, 0.92)

  const fr = parseFxResponse(
    { amount: 1, base: 'USD', date: '2026-12-05', rates: { EUR: 0.91 } },
    1_701_000_500_000,
    'frankfurter.app',
  )
  assert.ok(fr && fr.rates.USD === 1 && fr.rates.EUR === 0.91)
  assert.equal(fr.asOf, Date.parse('2026-12-05T00:00:00Z'))
  assert.equal(parseFxResponse({ nope: true }, 0, 'x'), null)
  assert.equal(isFxCache({ base: 'USD' }), false)

  const cache: FxCache = { base: 'USD', rates: { USD: 1 }, asOf: 0, fetchedAt: 0, source: 't' }
  assert.ok(formatRatesAsOf(cache, FX_STALE_AFTER()).includes('STALE'))
  ok('FX payload parse + stale label')
}

function FX_STALE_AFTER() {
  return 13 * 60 * 60 * 1000
}

console.log(out.join('\n'))
console.log('calc tests passed')
