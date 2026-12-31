/** Neutral readings when the Oracle cannot place a question. */
import type { Kind } from './oracleAnswer.ts'
import type { Timeline } from '../data/oracleTimeline.ts'

const STOP = new Set((
  'a an the and or but if then is are am was were be been being do does did doing have has had will would can could should shall may might must ' +
  'what when where which who whom whose why how whether i me my mine myself we us our ours you your yours he him his she her hers it its they them their theirs ' +
  'this that these those there here to of in on at by for from with about into over under as than so very really just any some anything something ' +
  'tell me please oracle hey hi hello yes no not dont get go going thing things want know think ever much many ' +
  'made made-of happened happen happens tall old far'
).split(/\s+/))

export function questionKeywords(text: string): string[] {
  const clean = text.normalize('NFKC').replace(/[^\p{L}\p{N}\s+*/=×÷'’-]/gu, ' ')
  const arithmetic = clean.match(/\d+(?:\s*[+*/=×÷-]\s*\d+)+/)
  if (arithmetic) return [arithmetic[0]!.replace(/\s+/g, '')]
  const tokens = clean.split(/\s+/).map((w) => w.replace(/^['’-]+|['’+-]+$/g, '')).filter(Boolean)
  const out: string[] = []
  for (const token of tokens) {
    const low = token.toLowerCase()
    if (STOP.has(low) || !/[\p{L}\p{N}]/u.test(low)) continue
    const word = low.slice(0, 30)
    if (!out.includes(word)) out.push(word)
    if (out.length === 3) break
  }
  return out
}

function quoteKeywords(keys: string[]): string {
  if (!keys.length) return 'this question'
  const q = keys.map((k) => '“' + k + '”')
  if (q.length === 1) return q[0]!
  return q.slice(0, -1).join(', ') + ' and ' + q[q.length - 1]
}

const START = /^(?:am|is|are|was|were|will|would|can|could|should|shall|may|might|must|have|has|had|do|does|did|isn't|aren't|wasn't|weren't|won't|can't|shouldn't|wouldn't|couldn't|don't|doesn't|didn't|haven't|hasn't)\b/i

/** A clear yes/no question about the person asking, rather than a general fact. */
export function isPersonalYesNo(text: string, kind: Kind): boolean {
  if (kind !== 'yesno' && kind !== 'should') return false
  const s = text.toLowerCase().trim()
  if (!START.test(s)) return false
  if (/\b(?:did|have) i (?:turn(?:ed)? off|lock(?:ed)?|leave|left|switch(?:ed)? off|unplug(?:ged)?)\b/.test(s)) return false
  return /^(?:\S+)\s+(?:i|i'm|i've|i'll|we|my|our)\b/.test(s) ||
    /^(?:is|are|was|were|will|would|can|could|should|do|does|did|has|have)\s+(?:\S+\s+){0,3}(?:my|our)\b/.test(s)
}

const PERSONAL = /\b(?:i|i'm|i've|i'll|i'd|me|my|mine|myself|we|us|our|ours|you|your)\b/i

/** General knowledge questions can contain a word that otherwise suggests an everyday topic. */
export function isFactualQuestion(text: string): boolean {
  const s = text.toLowerCase()
  if (PERSONAL.test(s)) return false
  if (/\d+\s*[+*/=×÷-]\s*\d+/.test(s)) return true
  if (/^(?:who (?:invented|discovered|wrote|created|founded|built|painted)|where is the capital|what is the capital|how (?:tall|old|far|heavy|deep|big) (?:is|are|was)|when (?:was|were|did))\b/.test(s)) return true
  if (/^(?:what (?:is|are) (?:the )?)(?:definition|meaning|difference|cause|formula)\b/.test(s)) return true
  if (/^(?:do|does|can|could|are|is|why do|why does|how do|how does)\b.*\b(?:cats?|dogs?|fish|birds?|animals?|plants?|bees|trees|the moon|the sun|the sky|the earth|gravity|light)\b/.test(s)) return true
  return false
}

export function fallbackReading(text: string, kind: Kind, seed: number): readonly [string, string] {
  const keys = quoteKeywords(questionKeywords(text))
  const lines = [
    'A faint signal flickers when I listen for ' + keys + '.',
    'I hear ' + keys + ' through a soft layer of static.',
    'The screen shimmers around ' + keys + ', but no clear picture forms.',
  ]
  let suggestion = 'Try looking for a reliable source or asking someone who knows about this subject.'
  if (kind === 'who') suggestion = 'Try checking a reliable record or asking someone who would know.'
  else if (kind === 'where') suggestion = 'Try checking a map, looking through reliable sources, or asking someone familiar with the place.'
  else if (kind === 'when') suggestion = 'Try checking records or another reliable source for the timing.'
  else if (kind === 'statement') suggestion = 'If there is more on your mind, ask me a more specific question and I will try again.'
  else if (/\b(?:i|my|me|we|our)\b/i.test(text)) suggestion = 'Try telling me a little more about your situation, or talk it through with someone you trust.'
  if (/\d/.test(text) && /[+*/=×÷-]/.test(text)) suggestion = 'Try working out the numbers with a calculator.'
  if (/\b(?:did|have) i (?:turn(?:ed)? off|lock(?:ed)?|leave|left|switch(?:ed)? off|unplug(?:ged)?)\b/i.test(text)) {
    suggestion = 'If you can, check it yourself rather than relying on a reading.'
  }
  return [lines[(seed >>> 0) % lines.length]!, 'So the answer is that the signal isn’t clear on that one. ' + suggestion]
}

export function fallbackTimeline(text: string): Timeline {
  const keys = quoteKeywords(questionKeywords(text))
  return {
    past: 'Something you encountered may have sparked your curiosity about ' + keys + '.',
    present: 'Right now, I cannot give you a clear answer about ' + keys + '.',
    future: 'Looking into ' + keys + ' through a reliable source could give you a clearer answer later.',
    transmission: 'The signal about ' + keys + ' is unclear, so treat this as an open question and look for more information before drawing a conclusion.',
  }
}
