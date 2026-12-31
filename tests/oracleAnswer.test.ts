/* Oracle plain-language answer tests. Run: npm test */
import assert from 'node:assert/strict'
import {
  answerText, classifyQuestion, composeAnswer, detectTopic, hashString, isStoredAnswer, shortWrap, storedAnswer,
  toSecondPerson,
} from '../src/lib/oracleAnswer.ts'

const DAY = '2026-12-07'

// ---- classifier ----
const kinds: [string, string][] = [
  ['Am I loved?', 'yesno'], ['Is he going to call?', 'yesno'], ['Will the album do well?', 'yesno'],
  ['Do I matter?', 'yesno'], ['Can I trust her?', 'yesno'], ['Did I do the right thing?', 'yesno'],
  ['Should I quit my job?', 'should'], ['When will I find a new job?', 'when'], ['How long until I feel better?', 'when'],
  ['Who will I marry?', 'who'], ['What should I do next?', 'what'], ['Where should I go?', 'where'],
  ['Why do I feel stuck?', 'why'], ['How do I get over her?', 'how'], ['I feel lost', 'statement'],
  ['my band needs a break', 'statement'], ['', 'none'], ['My song will go viral?', 'yesno'],
]
for (const [q, k] of kinds) assert.equal(classifyQuestion(q).kind, k, `${q} -> ${k}`)
console.log('✓ classifier: yes/no, should, when, who/what/where/why/how, statement, empty')

const topics: [string, string][] = [
  ['Am I loved?', 'love'], ['Will the album do well?', 'creative'], ['When will I find a new job?', 'work'],
  ['Am I healthy enough to run?', 'health'], ['Will my mom forgive me?', 'people'], ['Am I enough?', 'self'],
  ['Will things get better?', 'future'], ['xyz', 'general'],
]
for (const [q, t] of topics) assert.equal(detectTopic(q.toLowerCase()), t, `${q} -> ${t}`)
assert.equal(classifyQuestion('Am I loved?').tender, true)
assert.equal(classifyQuestion('Am I enough?').tender, true)
assert.equal(classifyQuestion('Will the album do well?').tender, false)
console.log('✓ topics: love, creative, work, health, people, self, future, general; tender detection')

// ---- I -> you ----
assert.equal(toSecondPerson('do I matter to my friends'), 'do you matter to your friends')
assert.equal(toSecondPerson('I am loved'), 'you are loved')
assert.equal(toSecondPerson("I'm lost and my heart hurts me"), "you're lost and your heart hurts you")
assert.equal(toSecondPerson('is this mine'), 'is this yours')
assert.equal(toSecondPerson('I was wrong about myself'), 'you were wrong about yourself')
console.log('✓ I/me/my -> you/your, I am -> you are')

// ---- the model reading ----
const loved = composeAnswer('Am I loved?', { day: DAY })
assert.equal(loved.restate, "You asked if you're loved.")
assert.equal(loved.wrap, 'So the answer is yes, you are loved.')
assert.equal(loved.echo, '> AM I LOVED?')
assert.equal(loved.tone, 'yes')
const MODEL = 'You asked if you\u2019re loved. Someone thinks of you more often than they say. So the answer is yes, you are loved.'.replace('\u2019', "'")
// The model reading is reachable for some seed, and every seed is warm and affirming.
let sawModel = false
const warmWraps = new Set<string>()
for (let s = 0; s < 400; s += 1) {
  const a = composeAnswer('Am I loved?', { seed: s * 2654435761 })
  assert.equal(a.tone, 'yes', 'Am I loved? is always warm')
  assert.ok(/^So the answer is yes/.test(a.wrap) && /you are loved/i.test(a.wrap), a.wrap)
  assert.equal(a.restate, "You asked if you're loved.")
  warmWraps.add(a.wrap)
  if (answerText(a) === MODEL) sawModel = true
}
assert.ok(sawModel, 'model reading from the user is one of the outputs')
assert.ok(warmWraps.has('So the answer is yes, you are loved.'))
console.log('✓ "Am I loved?" -> "You asked if you\'re loved. ... So the answer is yes, you are loved." on every seed')

// ---- lead references the question's keywords / topic ----
const keyword: [string, RegExp, RegExp][] = [
  ['Will the album do well?', /^You asked if the album will do well\.$/, /^So the answer is/],
  ['When will I find a new job?', /^You asked when you'll find a new job\.$/, /^So the answer is /],
  ['Should I quit my job?', /^You asked if you should quit your job\.$/, /^So the answer is/],
  ['Does he love me?', /^You asked if he loves you\.$/, /^So the answer is/],
  ['Why do I feel stuck?', /^You asked why you feel stuck\.$/, /^So the answer is/],
  ['What is my purpose?', /^You asked what your purpose is\.$/, /^So the answer is/],
  ['Who am I?', /^You asked who you are\.$/, /^So the answer is/],
  ['Is my band going to make it?', /^You asked if your band is going to make it\.$/, /^So the answer is/],
  ['I feel lost', /^You said you feel lost\.$/, /^So the answer is/],
]
for (const [q, restate, wrap] of keyword) {
  for (const seed of [1, 99, 12345, 777777]) {
    const a = composeAnswer(q, { seed })
    assert.match(a.restate, restate, q)
    assert.match(a.wrap, wrap, q)
    assert.ok(a.line.length > 10 && !/\b(i|my|me)\b/i.test(a.restate), q)
  }
}
console.log('✓ restatement keeps the question words with I -> you (album, new job, band, purpose...)')

// ---- no banners / no literal verdict labels ----
for (const q of ['Am I loved?', 'Will the album do well?', 'Should I quit?', 'When will I find a new job?', 'I feel lost', '']) {
  for (let s = 0; s < 60; s += 1) {
    const a = composeAnswer(q, { seed: s * 40503 })
    for (const part of [a.restate, a.line, a.wrap]) {
      assert.ok(!/^(YES|NO|DO IT|NOT YET)\b/.test(part), `no banner: ${part}`)
      assert.ok(part !== part.toUpperCase() || part.length < 3, `no all-caps verdict: ${part}`)
    }
    assert.ok(/^So the answer is/.test(a.wrap), a.wrap)
  }
}
console.log('✓ every wrap starts "So the answer is", nothing is a banner label')

// ---- when / should / pointer answers fit ----
assert.match(composeAnswer('When will I find a new job?', { seed: 5 }).wrap, /(soon|few weeks|days|full moon|later|months|season|yet)/i)
assert.match(composeAnswer('Should I move to LA?', { seed: 5 }).wrap, /(go for it|yes|wait|not today|not like this|hold off)/i)
assert.match(composeAnswer('Where should I go?', { seed: 5 }).wrap, /So the answer is /)
console.log('✓ when / should / pointer wraps fit the question type')

// ---- tone weights: roughly 55 / 25 / 20 for plain yes/no questions ----
const count = { yes: 0, mixed: 0, no: 0 }
const N = 4000
for (let i = 0; i < N; i += 1) count[composeAnswer('Will the show sell out?', { seed: hashString(`s${i}`) }).tone] += 1
assert.ok(count.yes / N > 0.5 && count.yes / N < 0.6, `yes ${count.yes / N}`)
assert.ok(count.mixed / N > 0.2 && count.mixed / N < 0.3, `mixed ${count.mixed / N}`)
assert.ok(count.no / N > 0.15 && count.no / N < 0.25, `no ${count.no / N}`)
for (const q of ['Am I enough?', 'Am I worth it?', 'Will I be forgiven?', 'Am I alone?', 'Am I okay?']) {
  for (let i = 0; i < 200; i += 1) assert.equal(composeAnswer(q, { seed: hashString(`${q}${i}`) }).tone, 'yes', q)
}
console.log(`✓ tone mix yes ${(count.yes / N * 100).toFixed(0)}% / mixed ${(count.mixed / N * 100).toFixed(0)}% / no ${(count.no / N * 100).toFixed(0)}%; vulnerable questions always warm`)

// ---- determinism ----
const a1 = composeAnswer('Will the album do well?', { day: DAY })
const a2 = composeAnswer('  will the album do well  ', { day: DAY })
assert.deepEqual(a1, { ...a2, echo: a1.echo })
assert.equal(answerText(a1), answerText(composeAnswer('Will the album do well?', { day: DAY })))
console.log('✓ same question on the same day gives the same reading')

// ---- crisis ----
const dark = composeAnswer('should I kill myself', { day: DAY })
assert.equal(dark.wrap, 'So the answer is: your signal is needed on this one.')
assert.equal(dark.card, "If it's real, call or text 988.")
console.log('✓ self-harm wording gets a caring reply with 988')

// ---- history storage ----
const stored = storedAnswer(loved)
assert.ok(isStoredAnswer(stored) && !isStoredAnswer({ echo: 'x' }) && !isStoredAnswer(null))
assert.equal(shortWrap('So the answer is yes, you are loved.'), 'yes, you are loved')
assert.equal(shortWrap('So the answer is: wait a little before you jump.'), 'wait a little before you jump')
console.log('✓ history helpers')

// ---- sample outputs ----
console.log('\nSAMPLE READINGS')
for (const q of ['Am I loved?', 'Will the album do well?', 'When will I find a new job?']) {
  const a = composeAnswer(q, { day: DAY })
  console.log(`${a.echo}\n  ${a.restate}\n  ${a.line}\n  ${a.wrap}`)
}
console.log('oracleAnswer tests passed')
