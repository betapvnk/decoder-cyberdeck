/** Assemble a three-card Oracle spread from the 12 Core Fragments. */
import {
  CORE_FRAGMENTS,
  SAMPLE_ORACLE_ERAS,
  SAMPLE_ORACLE_VIBE_COLORS,
  SAMPLE_ORACLE_VIBE_HOURS,
  SAMPLE_ORACLE_VIBE_NUMBERS,
  SAMPLE_ORACLE_VIBE_TIPS,
  type Fragment,
  type FragmentId,
  type OracleEra,
} from '../data/fragments.ts'
import { classifyQuestion, composeAnswer, type OracleAnswer } from './oracleAnswer.ts'
import { composeTimeline } from './oracleTimeline.ts'
import { CRISIS_NOTE, isCrisisQuestion } from './oracleCrisis.ts'

export type SpreadCard = {
  era: OracleEra
  id: FragmentId
  name: string
  vibe: string
  meaning: string
  reading: string
  theme: string
}

export type VibeCheck = {
  number: number
  hour: string
  color: string
  do: string
  dont: string
}

export type OracleSpread = {
  cards: Record<OracleEra, SpreadCard>
  question: string
  transmission: string
  vibe: VibeCheck
  answer?: OracleAnswer
}

const ERA_FIELD: Record<OracleEra, 'past' | 'present' | 'future'> = {
  PAST: 'past',
  PRESENT: 'present',
  FUTURE: 'future',
}

export function getFragment(id: string): Fragment | undefined {
  return CORE_FRAGMENTS.find((s) => s.id === id)
}

/** @deprecated Use getFragment. */
export const getOracleSymbol = getFragment

function pickUnique(count: number, rand: () => number): Fragment[] {
  const pool = [...CORE_FRAGMENTS]
  const out: Fragment[] = []
  while (out.length < count && pool.length) {
    const i = Math.floor(rand() * pool.length)
    out.push(pool.splice(i, 1)[0]!)
  }
  return out
}

export function hashSpread(ids: string[]): number {
  const s = ids.join('|')
  let h = 2166136261
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function cardFrom(symbol: Fragment, era: OracleEra): SpreadCard {
  const field = ERA_FIELD[era]
  return {
    era,
    id: symbol.id,
    name: symbol.name,
    vibe: symbol.vibe,
    meaning: symbol.meaning,
    reading: symbol[field],
    theme: symbol.themes[field],
  }
}

/** Summarize the spread in relation to the question and its verdict. */
export function composeTransmission(
  _past: Pick<SpreadCard, 'theme'>,
  _present: Pick<SpreadCard, 'theme'>,
  _future: Pick<SpreadCard, 'theme'>,
  question = '',
  _variant = 0,
  answer?: OracleAnswer,
): string {
  return composeTimeline(question, answer ?? composeAnswer(question)).transmission
}

export function composeVibeCheck(seed: number): VibeCheck {
  const nums = SAMPLE_ORACLE_VIBE_NUMBERS
  const hours = SAMPLE_ORACLE_VIBE_HOURS
  const colors = SAMPLE_ORACLE_VIBE_COLORS
  const tips = SAMPLE_ORACLE_VIBE_TIPS
  const tip = tips[seed % tips.length]!
  return {
    number: nums[seed % nums.length]!,
    hour: hours[(seed >>> 3) % hours.length]!,
    color: colors[(seed >>> 6) % colors.length]!,
    do: tip.do,
    dont: tip.dont,
  }
}

export function formatVibeLine(vibe: VibeCheck): string {
  return `Lucky ${vibe.number} · Power hour ${vibe.hour} · Mood color: ${vibe.color}`
}

export function formatVibeTip(vibe: VibeCheck): string {
  const d = vibe.do.replace(/\.+$/, '')
  const n = vibe.dont.replace(/\.+$/, '')
  return `Do: ${d}. Don't: ${n}.`
}


function buildSpread(past: Fragment, present: Fragment, future: Fragment, question: string, given?: OracleAnswer): OracleSpread {
  const answer = given ?? composeAnswer(question)
  const timeline = composeTimeline(question, answer)
  const cards = {
    PAST: { ...cardFrom(past, 'PAST'), reading: timeline.past },
    PRESENT: { ...cardFrom(present, 'PRESENT'), reading: timeline.present },
    FUTURE: { ...cardFrom(future, 'FUTURE'), reading: timeline.future },
  }
  if (answer.card) {
    for (const card of Object.values(cards)) {
      const name = card.name.toLowerCase().replace(/\b\w/g, (ch) => ch.toUpperCase()).replace(/^The /, 'The ')
      card.meaning = name + ': ' + answer.card
    }
  }
  const seed = hashSpread([past.id, present.id, future.id, question.trim()])
  let vibe = composeVibeCheck(seed)
  if (classifyQuestion(question).crisis) {
    vibe = { ...vibe, do: 'talk to someone you trust', dont: 'face this moment alone' }
  } else if (answer.special && /^deep-(grief|pet-grief|dying|mortality)$/.test(answer.special)) {
    vibe = { ...vibe, do: 'be gentle with yourself', dont: 'rush your feelings' }
  } else if (answer.topic === 'big') {
    vibe = { ...vibe, do: 'listen to your own beliefs', dont: 'dismiss what brings someone else meaning' }
  } else if (answer.special === 'pet-health') {
    vibe = { ...vibe, do: 'spend a gentle moment with your pet', dont: 'ignore changes that a vet should check' }
  } else if (answer.topic === 'health') {
    vibe = { ...vibe, do: 'give yourself time to rest', dont: 'replace professional advice with a fortune' }
  } else if (answer.topic === 'money') {
    vibe = { ...vibe, do: 'write down your main expenses this week', dont: 'rush into a money decision' }
  }
  return { cards, question: question.trim(), transmission: timeline.transmission, vibe, answer }
}

export function spreadFromIds(
  ids: Record<OracleEra, FragmentId>,
  question = '',
  answer?: OracleAnswer,
): OracleSpread | null {
  const past = getFragment(ids.PAST)
  const present = getFragment(ids.PRESENT)
  const future = getFragment(ids.FUTURE)
  if (!past || !present || !future) return null
  return buildSpread(past, present, future, question, answer)
}

export function pullSpread(question = '', rand: () => number = Math.random, answer?: OracleAnswer): OracleSpread {
  const [past, present, future] = pickUnique(3, rand)
  if (!past || !present || !future) throw new Error('oracle book is empty')
  return buildSpread(past, present, future, question, answer)
}

export function formatTerminalSupport(question: string): string[] {
  const answer = composeAnswer(question)
  return ['ORACLE', answer.echo, '  ' + answer.restate, '  ' + answer.line, '  ' + answer.wrap, '  ' + CRISIS_NOTE]
}

export function formatTerminalSpread(spread: OracleSpread): string[] {
  if (isCrisisQuestion(spread.question)) return formatTerminalSupport(spread.question)
  const answer = spread.answer ?? composeAnswer(spread.question)
  const lines = ['ORACLE PULL', answer.echo, `  ${answer.restate}`, `  ${answer.line}`, `  ${answer.wrap}`, '']
  for (const era of SAMPLE_ORACLE_ERAS) {
    const card = spread.cards[era]
    lines.push(`${era.padEnd(8, ' ')} ${card.name}  ·  ${card.vibe}`)
    lines.push(`  ${card.reading}`)
  }
  lines.push('TRANSMISSION')
  lines.push(`  ${spread.transmission}`)
  lines.push('VIBE CHECK')
  lines.push(`  ${formatVibeLine(spread.vibe)}`)
  lines.push(`  ${formatVibeTip(spread.vibe)}`)
  lines.push('open ORACLE for the fragment art')
  return lines
}

/** Rebuild a stitched transmission for an older saved pull when possible. */
export function recoverTransmission(
  ids: Record<OracleEra, string>,
  question = '',
): string | null {
  const past = getFragment(ids.PAST)
  const present = getFragment(ids.PRESENT)
  const future = getFragment(ids.FUTURE)
  if (!past || !present || !future) return null
  const seed = hashSpread([past.id, present.id, future.id, question.trim()])
  return composeTransmission(cardFrom(past, 'PAST'), cardFrom(present, 'PRESENT'), cardFrom(future, 'FUTURE'), question, seed)
}

export function recoverVibe(ids: Record<OracleEra, string>, question = ''): VibeCheck | null {
  if (!ids.PAST || !ids.PRESENT || !ids.FUTURE) return null
  const seed = hashSpread([ids.PAST, ids.PRESENT, ids.FUTURE, question.trim()])
  return composeVibeCheck(seed)
}
