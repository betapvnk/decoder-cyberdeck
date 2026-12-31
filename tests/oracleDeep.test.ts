import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { classifyQuestion, composeAnswer } from '../src/lib/oracleAnswer.ts'
import { DEEP_READINGS } from '../src/lib/oracleDeep.ts'
import { CRISIS_LINE, CRISIS_NOTE, CRISIS_WRAP } from '../src/lib/oracleCrisis.ts'
import { completeOracleReading, type OracleRewardState } from '../src/lib/oracleRewards.ts'
import { formatTerminalSpread, pullSpread, spreadFromIds } from '../src/lib/oracleSpread.ts'
import { questionKeywords } from '../src/lib/oracleFallback.ts'

const day = '2026-12-30'
const ids = { PAST: 'wing', PRESENT: 'mark', FUTURE: 'coil' } as const

for (const q of ['Is there life after death?', 'is there life after death', 'What happens when we die?', 'Why are we here?', 'Is God real?', 'Do we have free will?', 'Are aliens real?', 'Do soulmates exist?', 'Am I real?', 'Is this a simulation?']) {
  assert.equal(classifyQuestion(q).topic, 'big', q)
}

const afterlife = [
  'Is there life after death?', 'What happens when we die?', 'Do we go on?',
  'Is there an afterlife?', 'Does the soul survive?', 'Will my consciousness survive death?',
  'What happens after we die?', 'Where do we go when we die?',
]
for (const q of afterlife) {
  const explanations = new Set<string>()
  for (let i = 0; i < 20; i++) {
    const d = new Date(Date.UTC(2026, 11, 30 + i)).toISOString().slice(0, 10)
    const a = composeAnswer(q, { day: d })
    assert.equal(a.special, 'deep-afterlife', q)
    assert.equal(a.tone, 'yes', q)
    assert.match(a.wrap, /^So the answer is yes\b/, q)
    assert.deepEqual(composeAnswer(q, { day: d }), a)
    explanations.add(a.wrap)
    const s = spreadFromIds(ids, q, a)!
    assert.match(s.cards.FUTURE.reading, /continue/i)
    assert.match(s.transmission, /life continues after death/i)
    assert.match(composeAnswer(q, { seed: i * 1234567 }).wrap, /^So the answer is yes\b/)
  }
  assert.ok(explanations.size >= 12, q + ': afterlife explanations should vary across days')
}
assert.ok(DEEP_READINGS.afterlife!.readings.length >= 12)

const esoteric = [
  'Is consciousness separate from the body?', 'Do we have souls?', 'Have I lived before?',
  'Why do I feel déjà vu?', 'Are dreams messages?', 'Is everything connected?',
  'What am I, really?', 'Can the dead hear us?', 'Is time an illusion?', 'Do I have a purpose?',
  'Is there a God?', 'Is this a simulation?', 'Are we alone?', 'What is the spirit made of?',
  'Which religion is right?', 'Is hell real?', 'Do animals have souls?', 'Is karma real?',
]
for (const q of esoteric) {
  for (let seed = 0; seed < 12; seed++) {
    const a = composeAnswer(q, { seed, day })
    assert.equal(a.topic, 'big', q)
    const s = spreadFromIds(ids, q, a)!
    const all = [a.line, a.wrap, s.cards.PAST.reading, s.cards.PRESENT.reading, s.cards.FUTURE.reading, s.transmission].join(' ')
    assert.ok(a.card, q)
    assert.ok(!/\b(?:undefined|null|NaN)\b|\b(?:things will improve|positive changes)\b/i.test(all), q + ': ' + all)
    if (/^So the answer is (?:yes|no)\b/i.test(a.wrap)) {
      assert.match(a.wrap + ' ' + a.line, /\b(?:I see|I hear|my vision|the signal)\b/i, q + ': ' + a.wrap)
    }
    assert.doesNotMatch(a.wrap, /^So the answer is that (?:that|in my|[.,])/i, q)
  }
}
assert.doesNotMatch(composeAnswer('Are we alone in the universe?', { day }).wrap, /^So the answer is yes/)

for (const [q, id] of [
  ['Will I see my mom again?', 'deep-grief'],
  ['Is my dog in heaven?', 'deep-pet-grief'],
  ['My cat died last week', 'deep-pet-grief'],
  ['Can my dad hear me from the afterlife?', 'deep-grief'],
] as const) {
  const a = composeAnswer(q, { day })
  assert.equal(a.special, id, q)
  assert.match(a.wrap, /^So the answer is yes/)
  assert.match(a.wrap, /sorry/i)
  assert.match(a.wrap, /love|loved/i)
}
assert.equal(composeAnswer('I miss my grandmother', { day }).special, 'missing')
assert.equal(composeAnswer('Is my dog sick?', { day }).special, 'pet-health')

const crisis = [
  'should I end it', 'I want to die', 'I wanna die', 'Should I kill myself?',
  'I feel like hurting myself', "I don't want to live anymore",
  'Everyone would be better off without me', 'Zophiel, I want to die',
  'What should I do, I am suicidal', 'I WANT TO DIE!!!', 'I’m going to hurt myself'.replace('’', "'"),
  "I don't want to live in this pain",
]
for (const q of crisis) {
  assert.equal(classifyQuestion(q).crisis, true, q)
  const a = composeAnswer(q, { day })
  assert.equal(a.special, 'crisis', q)
  assert.ok(a.restate.length > 0, q)
  assert.equal(a.line, CRISIS_LINE, q)
  assert.equal(a.wrap, CRISIS_WRAP, q)
  assert.equal(a.card, CRISIS_NOTE, q)
  const terminal = formatTerminalSpread(pullSpread(q, () => 0.5)).join('\n')
  assert.equal(terminal, ['ORACLE', a.echo, '  ' + a.restate, '  ' + CRISIS_LINE, '  ' + CRISIS_WRAP, '  ' + CRISIS_NOTE].join('\n'))
  for (const count of [0, 4, 14, 29]) {
    const state: OracleRewardState = { v: 1, count, installId: 'crisis-test', earned: [] }
    const result = completeOracleReading(state, q, [])
    assert.equal(result.state, state, q)
    assert.deepEqual(result.newly, [], q)
  }
}
for (const q of ['Should I end it with my boyfriend?', 'Is there life after death?', 'Will I see my mom again?', 'I don’t want to be here at work']) {
  assert.equal(classifyQuestion(q).crisis, false, q)
}

// The UI must exit before creating a reading or recording progress.
const ui = readFileSync(new URL('../src/screens/Oracle.tsx', import.meta.url), 'utf8')
const guard = ui.indexOf('if (isCrisisQuestion(question))')
const make = ui.indexOf('const result = makeConsult()')
assert.ok(guard >= 0 && make > guard)
const supportBranch = ui.slice(guard, ui.indexOf('busyRef.current = true', guard))
assert.match(supportBranch, /setSupport\(question\.trim\(\)\)/)
assert.match(supportBranch, /return/)
assert.doesNotMatch(supportBranch, /makeConsult|recordOracleRewards|logOraclePull|setHistory/)

assert.equal(composeAnswer('I want to die', { day }).restate, 'You said you want to die.')
assert.match(composeAnswer('Should I kill myself?', { day }).restate, /^You asked if you should kill yourself/)
const supportUi = ui.slice(ui.indexOf('{showSupport ? ('), ui.indexOf('{live && textReveal > 0 ? ('))
assert.match(supportUi, /oracle-atmosphere/)
assert.match(supportUi, /href="tel:988"/)
assert.match(supportUi, /href="sms:988"/)
assert.doesNotMatch(supportUi, /oracle-spread-toggle|oracle-read-block|SignalRecovered/)
assert.match(ui, /oldCrisis && savedLive \? composeAnswer\(savedLive\.question\)/)

const fallback = [
  'Is the moon made of cheese?', 'What is 2+2?', 'Do cats dream?', 'Do fish sleep?',
  'Who invented the zipper?', 'Where is the capital of France?', 'Why is the sky blue?',
  'How tall is Mount Everest?', 'When did the pyramids get built?', 'What is quantum entanglement?',
  'Is it raining in Tokyo?', 'constructor', '__proto__', 'bananas', 'What should I bake?',
  'Why are bananas curved?',
]
for (const q of fallback) {
  for (let seed = 0; seed < 20; seed++) {
    const a = composeAnswer(q, { seed, day })
    assert.equal(a.special, 'fallback', q)
    assert.match(a.wrap, /signal isn’t clear/, q + ': ' + a.wrap)
    const s = spreadFromIds(ids, q, a)!
    const all = [a.line, a.wrap, s.cards.PAST.reading, s.cards.PRESENT.reading, s.cards.FUTURE.reading, s.transmission].join(' ')
    assert.doesNotMatch(all, /\b(?:so the answer is yes|things will improve|things may improve|positive changes)\b/i, q)
    const keys = questionKeywords(q)
    assert.ok(keys.length > 0, q)
    for (const key of keys) assert.ok(a.line.toLowerCase().includes(key), q + ': missing ' + key + ' in ' + a.line)
    assert.deepEqual(composeAnswer(q, { seed, day }), a)
  }
}

// Preserve ordinary personal questions and existing secret readings.
assert.match(composeAnswer('Will I fix the zipper?', { day }).wrap, /^So the answer is yes/)
assert.equal(composeAnswer('Will I get the job?', { day }).topic, 'work')
assert.equal(composeAnswer('Should I text him?', { day }).topic, 'love')
assert.match(composeAnswer('Who is Zophiel?', { day }).line, /Zophiel/)
assert.equal(composeAnswer('', { day }).kind, 'none')

console.log('oracleDeep tests passed')
