/** Build the PAST / PRESENT / FUTURE spread and TRANSMISSION for a given answer. */
import { SPECIAL_TIMELINES, TOPIC_TIMELINES, type SpreadBranch, type Timeline } from '../data/oracleTimeline.ts'
import { classifyQuestion, composeAnswer, type OracleAnswer } from './oracleAnswer.ts'
import { matchSecrets } from './oracleRewards.ts'
import { deepTimeline } from './oracleDeep.ts'
import { fallbackTimeline } from './oracleFallback.ts'

export type SpreadDirection = SpreadBranch | 'special'

const SPECIAL_MAP: Record<string, Timeline> = {
  'pet-health': SPECIAL_TIMELINES.pet,
  medication: SPECIAL_TIMELINES.health,
  'physical-health': SPECIAL_TIMELINES.health,
  'physical-health-open': SPECIAL_TIMELINES.health,
  'risk-money': SPECIAL_TIMELINES.risk,
  'worry-money': SPECIAL_TIMELINES.money_worry,
  afford: SPECIAL_TIMELINES.money_worry,
  legal: SPECIAL_TIMELINES.legal,
  'legal-open': SPECIAL_TIMELINES.legal,
  harm: SPECIAL_TIMELINES.harm,
  alone: SPECIAL_TIMELINES.reassure,
  'self-worth': SPECIAL_TIMELINES.reassure,
  'self-forgive': SPECIAL_TIMELINES.reassure,
  'negative-outcome': SPECIAL_TIMELINES.negative,
  ex: SPECIAL_TIMELINES.ex,
  'ex-outcome': SPECIAL_TIMELINES.ex,
  overwork: SPECIAL_TIMELINES.overwork,
  missing: SPECIAL_TIMELINES.missing,
  'past-decision': SPECIAL_TIMELINES.past_decision,
  help: SPECIAL_TIMELINES.help,
  'new-friends': SPECIAL_TIMELINES.new_friends,
  argument: SPECIAL_TIMELINES.argument,
  'need-to-hear': TOPIC_TIMELINES.self.yes,
}

/** Read the actual verdict, which can differ from the internal tone for sensitive questions. */
export function spreadBranch(answer: OracleAnswer): SpreadBranch {
  if (answer.kind === 'yesno' || answer.kind === 'should') {
    const verdict = answer.wrap.replace(/^So the answer is:?\s*/i, '').toLowerCase()
    if (/^yes,\s*if\b/.test(verdict)) return 'conditional'
    if (/^yes\b/.test(verdict)) return 'yes'
    if (/^(no|not today|probably no|probably not)\b/.test(verdict)) return 'no'
    return 'wait'
  }
  if (answer.kind === 'why') return 'reflect'
  if (answer.kind === 'when') return 'when'
  if (answer.kind === 'who') return 'who'
  return 'open'
}

export function composeTimeline(question: string, answer: OracleAnswer = composeAnswer(question)): Timeline & { branch: SpreadDirection } {
  const c = classifyQuestion(question)
  if (c.crisis) return { ...SPECIAL_TIMELINES.crisis, branch: 'special' }
  if (answer.special?.startsWith('deep-')) {
    const deep = deepTimeline(answer.special.slice(5))
    if (deep) return { ...deep, branch: 'special' }
  }
  if (answer.special === 'fallback') return { ...fallbackTimeline(c.text), branch: 'special' }
  if (matchSecrets(question).length) return { ...SPECIAL_TIMELINES.secret, branch: 'special' }

  const branch = spreadBranch(answer)
  if (answer.special) {
    const special = Object.hasOwn(SPECIAL_MAP, answer.special) ? SPECIAL_MAP[answer.special] : undefined
    if (special) return { ...special, branch: 'special' }
    if (answer.special === 'quit') {
      const t = branch === 'conditional' ? TOPIC_TIMELINES.decision.yes! : TOPIC_TIMELINES.decision.wait
      if (branch === 'conditional') {
        return {
          past: 'You have been thinking about leaving your job for some time.',
          present: 'You are now weighing the costs of leaving against what you might gain.',
          future: 'Leaving your job can work out if you prepare a reasonable plan for what comes next.',
          transmission: 'Changing jobs is a big step. Before giving notice, make sure you have a practical plan for your next move.',
          branch,
        }
      }
      return { ...t, branch }
    }
  }

  const low = c.text.toLowerCase()
  if ((answer.kind === 'yesno') && /\b(get|getting|land|get offered|offer)\b.*\b(job|position)\b|\b(hired|get the offer)\b/.test(low) && answer.topic === 'work') {
    if (branch === 'yes') return { ...SPECIAL_TIMELINES.job_yes, branch }
    if (branch === 'conditional') return { ...SPECIAL_TIMELINES.job_conditional, branch }
    if (branch === 'wait') return { ...SPECIAL_TIMELINES.job_wait, branch }
    if (branch === 'no') return { ...SPECIAL_TIMELINES.job_no, branch }
  }
  if (/\bred\b.*\bor\b.*\bblue\b|\bblue\b.*\bor\b.*\bred\b/.test(low) && answer.kind === 'what') {
    return { ...SPECIAL_TIMELINES.choice_red_blue, branch: 'special' }
  }
  if (answer.kind === 'none' || answer.restate.startsWith("I couldn't make out")) {
    return { ...SPECIAL_TIMELINES.empty, branch: 'special' }
  }

  if (answer.kind === 'who' && answer.topic === 'general') {
    return { ...SPECIAL_TIMELINES.who_support, branch: 'who' }
  }

  const set = TOPIC_TIMELINES[answer.topic]
  let timeline = set[branch]
  if (!timeline) {
    if (branch === 'conditional') timeline = set.wait
    else timeline = set.open
  }
  return { ...timeline, branch }
}
