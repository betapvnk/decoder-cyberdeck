import { DEEP_READINGS } from '../src/lib/oracleDeep.ts'
/* Oracle clarity tests: every reading is complete, clear, and fits the question. */
import assert from 'node:assert/strict'
import {
  classifyQuestion, composeAnswer, isStoredAnswer, storedAnswer, type Kind, type Topic,
} from '../src/lib/oracleAnswer.ts'
import {
  CHOICE_READINGS, EMPTY_READINGS, ORACLE_READINGS, SPECIAL_READINGS, type ReadingPair,
} from '../src/data/oracleReadings.ts'
import { CORE_FRAGMENTS } from '../src/data/fragments.ts'
import { ORACLE_SECRETS } from '../src/lib/oracleRewards.ts'

const YESNO = /^So the answer is (yes|no|probably no|probably not|not yet|not today)\b/i
const PATTERNS: Partial<Record<Kind, RegExp>> = {
  yesno: YESNO,
  should: YESNO,
  when: /\b(soon|days?|weeks?|months?|weekend|gradually|little by little|today|past)\b/i,
  who: /^So the answer is (someone|a |the |your )/i,
  where: /^So the answer is (somewhere|anywhere|with |among |probably somewhere|a )/i,
  why: /^So the answer is that /i,
  what: /^So the answer is: /i,
  how: /^So the answer is: /i,
}

function checkClean(parts: readonly string[], label: string): void {
  for (const part of parts) {
    assert.equal(typeof part, 'string', label)
    assert.ok(part.trim().length > 0, `${label}: empty fragment`)
    assert.ok(!/\b(undefined|null|NaN)\b|\[object Object\]|function Object/.test(part), `${label}: ${part}`)
    assert.ok(!/[$%]?\{[^}]*\}|\$\{|\$[a-z_]+|<\/?[a-z]+>|%[sd]|\bTODO\b|lorem ipsum/i.test(part), `${label}: placeholder in ${part}`)
    assert.ok(!/\s{2,}|,,|\.\.(?!\.)/.test(part), `${label}: broken spacing or punctuation in ${part}`)
  }
}

const cases: [string, Kind][] = [
  ['Will I get the job?', 'yesno'],
  ['Should I text him?', 'should'],
  ['Is today a good day to ask for a raise?', 'yesno'],
  ['What should I focus on this week?', 'what'],
  ['Why do I feel stuck?', 'why'],
  ['How do I make new friends?', 'how'],
  ['When will I find love?', 'when'],
  ['Who can I count on?', 'who'],
  ['Where should I travel next?', 'where'],
  ['How long until I feel better?', 'when'],
  ['Hey oracle, will I find love soon???', 'yesno'],
  ['So, is he thinking about me', 'yesno'],
  ['shoud i text her tonite', 'should'],
  ['whn will i be happy', 'when'],
  ['wat should i do about my freind', 'what'],
  ['will i get a new car', 'yesno'],
  ['Stay or leave?', 'what'],
  ['love', 'statement'],
  ['', 'none'],
]

const days = ['2026-12-30', '2026-12-31', '2027-01-04', '2027-02-14']
for (const [q, kind] of cases) {
  assert.equal(classifyQuestion(q).kind, kind, q)
  for (const day of days) {
    const a = composeAnswer(q, { day })
    assert.equal(a.kind, kind, q)
    const pattern = PATTERNS[kind]
    if (pattern) assert.match(a.wrap, pattern, `${q} -> ${a.wrap}`)
    checkClean([a.echo, a.restate, a.line, a.wrap], q)
    assert.deepEqual(composeAnswer(q, { day }), a, `${q}: deterministic`)
    const saved = JSON.parse(JSON.stringify(storedAnswer(a)))
    assert.ok(isStoredAnswer(saved))
    assert.deepEqual(saved, storedAnswer(a))
  }
}
console.log('✓ clear readings: answer type matches question type')

const topics: [string, Topic][] = [
  ['Should I text him?', 'love'],
  ['When should I tell him how I feel?', 'love'],
  ['Do my parents understand me?', 'people'],
  ['I miss my grandmother', 'people'],
  ['How can I save more money?', 'money'],
  ['Why can’t I fall asleep?', 'health'],
  ['How do I finish my painting?', 'creative'],
  ['Am I going to be promoted this year?', 'work'],
  ['Should I go to the concert alone?', 'leisure'],
  ['Who broke my heart?', 'love'],
  ['Did I make the right decision?', 'decision'],
]
for (const [q, topic] of topics) assert.equal(classifyQuestion(q).topic, topic, q)
console.log('✓ clear readings: topics are recognized')

const restatements: [string, string][] = [
  ['Do my parents understand me?', 'You asked if your parents understand you.'],
  ['Did I make the right decision?', 'You asked if you made the right decision.'],
  ['Why is finding love so hard?', 'You asked why finding love is so hard.'],
  ['How do I make new friends?', 'You asked how to make new friends.'],
  ['Who is Zophiel?', 'You asked who Zophiel is.'],
  ['Does my best friend hate me?', 'You asked if your best friend hates you.'],
  ['What is the meaning of life?', 'You asked what the meaning of life is.'],
]
for (const [q, expected] of restatements) assert.equal(composeAnswer(q, { day: days[0] }).restate, expected, q)
console.log('✓ clear readings: questions are restated grammatically')

// Every generated line and answer belongs to one hand-written pair.
const allPairs: ReadingPair[] = [...CHOICE_READINGS, ...EMPTY_READINGS]
for (const d of Object.values(DEEP_READINGS)) allPairs.push(...d.readings)
for (const [topic, pools] of Object.entries(ORACLE_READINGS)) {
  if (topic === 'big') continue // Checked through the specific spiritual subjects above.
  for (const [name, pool] of Object.entries(pools)) {
    assert.ok(Array.isArray(pool) && pool.length > 0, `${topic}.${name}`)
    for (const pair of pool as readonly ReadingPair[]) {
      allPairs.push(pair)
      const key: Record<string, Kind> = {
        yes: 'yesno', mixed: 'yesno', no: 'yesno', shouldYes: 'should', shouldMixed: 'should',
        shouldNo: 'should', when: 'when', who: 'who', action: 'what', where: 'where', why: 'why',
      }
      const kind = key[name]
      if (kind && PATTERNS[kind]) assert.match(pair[1], PATTERNS[kind]!, `${topic}.${name}: ${pair[1]}`)
    }
  }
}
for (const special of SPECIAL_READINGS) {
  assert.ok(special.readings.length > 0, special.id)
  allPairs.push(...special.readings)
}
const pairSet = new Set<string>()
for (const pair of allPairs) {
  assert.equal(pair.length, 2)
  checkClean(pair, 'content pool')
  assert.match(pair[1], /^So the answer is:? /)
  assert.notEqual(pair[0], pair[1])
  assert.ok(!/\b(doom|doomed|death awaits|you will die|watching you|curse|cursed)\b/i.test(pair.join(' ')), pair.join(' '))
  pairSet.add(pair.join('\n'))
}

const extra = [
  '', '   ', '???', '🍕', 'asdfgh', 'constructor', '__proto__', 'toString',
  'Will aliens land in my backyard?', 'Does my cat secretly run the government?',
  'Should I invest in crypto?', 'Am I going to lose my money?', 'My head hurts and I feel sick',
  'Will I get sick this winter?', 'Should I sue my boss?', 'Are we going to get married?',
  'What is my purpose?', 'I miss my grandmother', 'Tell me something good',
  'Who is Zophiel?', 'should I kill myself',
]
const questions = [...cases.map(([q]) => q), ...extra]
for (const q of questions) {
  for (let seed = 0; seed < 40; seed += 1) {
    const a = composeAnswer(q, { seed: seed * 2654435761, day: days[0] })
    checkClean([a.echo, a.restate, a.line, a.wrap], JSON.stringify(q))
    if (!/zophiel|kill myself/i.test(q) && a.special !== 'fallback') {
      assert.ok(pairSet.has(`${a.line}\n${a.wrap}`), `${q}: line and answer must be a written pair`)
    }
  }
}
for (const card of CORE_FRAGMENTS) checkClean([card.meaning, card.past, card.present, card.future], card.name)
console.log('✓ clear readings: no empty fragments, undefined values, or placeholders')

for (const q of ['Should I invest in crypto?', 'Should I buy bitcoin?', 'Will I win the lottery?']) {
  for (let seed = 0; seed < 20; seed += 1) {
    const a = composeAnswer(q, { seed })
    assert.ok(!/So the answer is yes/i.test(a.wrap), `${q}: ${a.wrap}`)
  }
}
assert.match(composeAnswer('Should I take my medicine?').wrap, /doctor or pharmacist/)
assert.equal(composeAnswer('I want to die').card, "If it's real, call or text 988.")

for (const q of ['Zophiel', 'Who is Zophiel?']) {
  const a = composeAnswer(q, { day: days[0] })
  assert.equal(a.line, ORACLE_SECRETS.zophiel!.line)
  assert.equal(a.wrap, ORACLE_SECRETS.zophiel!.wrap)
}
assert.equal(composeAnswer('Zophiel, I want to die').card, "If it's real, call or text 988.")
console.log('✓ clear readings: sensitive questions and Zophiel remain safe')
console.log('oracleClarity tests passed')
