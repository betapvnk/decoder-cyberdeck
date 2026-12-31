import assert from 'node:assert/strict'
import { CORE_FRAGMENTS } from '../src/data/fragments.ts'
import { SPECIAL_TIMELINES, TOPIC_TIMELINES, type Timeline } from '../src/data/oracleTimeline.ts'
import { composeAnswer } from '../src/lib/oracleAnswer.ts'
import { composeTimeline, spreadBranch } from '../src/lib/oracleTimeline.ts'
import { formatTerminalSpread, pullSpread, spreadFromIds } from '../src/lib/oracleSpread.ts'

const ids = { PAST: 'staff', PRESENT: 'wing', FUTURE: 'gate' } as const
const other = { PAST: 'fracture', PRESENT: 'residue', FUTURE: 'mirror' } as const

const questions = [
  'Will I get the job?', 'Should I text him?', 'Is today a good day to ask for a raise?',
  'What should I focus on this week?', 'Why do I feel stuck?', 'When will I find love?',
  'Who can I count on?', 'Where should I travel next?', 'Will aliens land in my backyard?',
  'Will I be rich someday?', 'Should I invest in crypto?', 'My head hurts and I feel sick',
  'Will my family get along at the holidays?', 'Did I make the right decision?',
  'Can I turn my art into a career?', 'Am I happy?', 'Should I move to another city?',
  'I miss my grandmother', 'Will my dog live long?', 'Should I sue my boss?',
  'help', 'asdfgh', '🍕', '',
]

function clean(t: Timeline, label: string): void {
  const parts = [t.past, t.present, t.future, t.transmission]
  for (const part of parts) {
    assert.ok(typeof part === 'string' && part.trim().length > 15, `${label}: empty timeline part`)
    assert.ok(!/\b(undefined|null|NaN)\b|[{}]|\$\{|lorem ipsum/i.test(part), `${label}: ${part}`)
  }
  assert.equal(new Set(parts).size, 4, `${label}: repeated timeline parts`)
}

for (const [topic, set] of Object.entries(TOPIC_TIMELINES)) {
  for (const branch of ['yes', 'conditional', 'wait', 'no'] as const) {
    assert.ok(set[branch], `${topic} has ${branch}`)
  }
  for (const [branch, t] of Object.entries(set)) clean(t, `${topic}.${branch}`)
  const futures = (['yes', 'conditional', 'wait', 'no'] as const).map((b) => set[b]!.future)
  assert.equal(new Set(futures).size, futures.length, `${topic}: each verdict has its own future`)
}
for (const [id, t] of Object.entries(SPECIAL_TIMELINES)) clean(t, id)

let checked = 0
for (const q of questions) {
  for (let seed = 0; seed < 30; seed += 1) {
    const a = composeAnswer(q, { seed: seed * 2654435761, day: '2026-12-30' })
    const spread = spreadFromIds(ids, q, a)!
    const again = spreadFromIds(other, q, a)!
    const timeline = composeTimeline(q, a)
    assert.equal(spread.cards.PAST.reading, timeline.past, q)
    assert.equal(spread.cards.PRESENT.reading, timeline.present, q)
    assert.equal(spread.cards.FUTURE.reading, timeline.future, q)
    assert.equal(spread.transmission, timeline.transmission, q)
    // The meaning of the spread depends on the question and answer, not on a random card.
    assert.equal(again.cards.FUTURE.reading, spread.cards.FUTURE.reading, q)
    assert.equal(again.transmission, spread.transmission, q)

    const branch = spreadBranch(a)
    if (timeline.branch !== 'special') {
      assert.equal(timeline.branch, branch, `${q}: ${a.wrap}`)
      const t = timeline
      if (a.kind === 'yesno' || a.kind === 'should') {
        const set = TOPIC_TIMELINES[a.topic]
        const job = [SPECIAL_TIMELINES.job_yes, SPECIAL_TIMELINES.job_conditional, SPECIAL_TIMELINES.job_wait, SPECIAL_TIMELINES.job_no]
        if (job.some((j) => j.future === t.future)) {
          const expected = { yes: SPECIAL_TIMELINES.job_yes, conditional: SPECIAL_TIMELINES.job_conditional, wait: SPECIAL_TIMELINES.job_wait, no: SPECIAL_TIMELINES.job_no }
          assert.ok(branch === 'yes' || branch === 'conditional' || branch === 'wait' || branch === 'no')
          assert.equal(t.future, expected[branch as keyof typeof expected].future, `${q}: ${a.wrap}`)
        } else if (a.special !== 'quit') {
          assert.equal(t.future, set[branch]!.future, `${q}: ${a.wrap}`)
        }
      }
    }

    if (branch === 'no' && timeline.branch !== 'special') {
      assert.ok(!/\b(look good|look promising|things look promising|likely to go well)\b/i.test(timeline.future), `${q}: ${timeline.future}`)
    }
    if (branch === 'conditional' && timeline.branch !== 'special') {
      assert.match(timeline.future, /\bif\b/i, `${q}: conditional future: ${timeline.future}`)
    }
    checked += 1
  }
}

// Each main topic produces a spread about that topic.
const topicCases: [string, RegExp][] = [
  ['Will I get the job?', /\b(job|employer|work)\b/i],
  ['When will I find love?', /\b(love|heart|connection)\b/i],
  ['How can I save more money?', /\b(money|spending|budget|expenses)\b/i],
  ['I want to write a book', /\b(creative|create|creating|idea)\b/i],
  ['Will my family get along?', /\b(people|everyone|you)\b/i],
  ['Should I go to the concert alone?', /\b(outing|free time|routine)\b/i],
]
for (const [q, re] of topicCases) {
  const s = spreadFromIds(ids, q, composeAnswer(q, { day: '2026-12-30' }))!
  const all = [s.cards.PAST.reading, s.cards.PRESENT.reading, s.cards.FUTURE.reading, s.transmission].join(' ')
  assert.match(all, re, q)
}

// Yes/no and open questions about the same topic receive different spreads.
for (const [closed, open] of [
  ['Will I get the job?', 'How can I improve at work?'],
  ['Will I find love?', 'Why is finding love so hard?'],
  ['Will I be rich?', 'How can I save more money?'],
]) {
  const a = spreadFromIds(ids, closed, composeAnswer(closed, { day: '2026-12-30' }))!
  const b = spreadFromIds(ids, open, composeAnswer(open, { day: '2026-12-30' }))!
  assert.notEqual(a.cards.PRESENT.reading, b.cards.PRESENT.reading, `${closed} / ${open}`)
}

const deterministic = composeAnswer('Will I get the job?', { day: '2026-12-30' })
assert.deepEqual(composeTimeline('Will I get the job?', deterministic), composeTimeline('Will I get the job?', composeAnswer('Will I get the job?', { day: '2026-12-30' })))

const secret = pullSpread('Who is Zophiel?', () => 0.5)
assert.match(secret.transmission, /Zophiel/)
assert.ok(formatTerminalSpread(secret).join('\n').includes(secret.transmission))

const crisis = pullSpread('I want to die', () => 0.5)
assert.match(crisis.transmission + " " + crisis.cards.FUTURE.reading, /988/)
assert.equal(new Set(Object.values(crisis.cards).map((c) => c.id)).size, 3)
assert.equal(CORE_FRAGMENTS.length, 12)

console.log(`✓ full spreads: ${checked} readings have related past, present, future, and transmission sections`)
console.log('oracleSpread tests passed')
