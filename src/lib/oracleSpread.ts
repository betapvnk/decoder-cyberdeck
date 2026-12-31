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
} from '../data/fragments'
import { composeAnswer } from './oracleAnswer'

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

export function composeTransmission(
  _past: Pick<SpreadCard, 'theme'>,
  _present: Pick<SpreadCard, 'theme'>,
  _future: Pick<SpreadCard, 'theme'>,
  question = '',
  variant = 0,
): string {
  const cores = [
    'Use what you have learned, take care of one thing today, and stay open to what comes next.',
    'Keep the lessons from your past, focus on the present, and give yourself time to see what happens next.',
    'Your past has given you experience. Start with a small step today and adjust your plans as you go.',
    'You have learned from earlier days. Be patient with yourself today and leave room for new possibilities.',
  ]
  const core = cores[Math.abs(variant) % cores.length]!
  const q = question.trim()
  if (!q) return core
  return `About "${q}": ${core}`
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


export function spreadFromIds(
  ids: Record<OracleEra, FragmentId>,
  question = '',
): OracleSpread | null {
  const past = getFragment(ids.PAST)
  const present = getFragment(ids.PRESENT)
  const future = getFragment(ids.FUTURE)
  if (!past || !present || !future) return null
  const cards = {
    PAST: cardFrom(past, 'PAST'),
    PRESENT: cardFrom(present, 'PRESENT'),
    FUTURE: cardFrom(future, 'FUTURE'),
  }
  const seed = hashSpread([past.id, present.id, future.id, question.trim()])
  return {
    cards,
    question: question.trim(),
    transmission: composeTransmission(cards.PAST, cards.PRESENT, cards.FUTURE, question, seed),
    vibe: composeVibeCheck(seed),
  }
}

export function pullSpread(question = '', rand: () => number = Math.random): OracleSpread {
  const [past, present, future] = pickUnique(3, rand)
  if (!past || !present || !future) {
    throw new Error('oracle book is empty')
  }
  const cards = {
    PAST: cardFrom(past, 'PAST'),
    PRESENT: cardFrom(present, 'PRESENT'),
    FUTURE: cardFrom(future, 'FUTURE'),
  }
  const seed = hashSpread([past.id, present.id, future.id, question.trim()])
  return {
    cards,
    question: question.trim(),
    transmission: composeTransmission(cards.PAST, cards.PRESENT, cards.FUTURE, question, seed),
    vibe: composeVibeCheck(seed),
  }
}

export function formatTerminalSpread(spread: OracleSpread): string[] {
  const answer = composeAnswer(spread.question)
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
