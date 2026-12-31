/**
 * Plain-language Oracle answer. Pure and offline: no browser APIs, no server, no AI.
 *
 * Every reading has three parts, in everyday words:
 *   1. restate : "You asked if you're loved."        (question echoed back, I -> you)
 *   2. line    : "Someone thinks of you more often than they say."
 *   3. wrap    : "So the answer is yes, you are loved."  (gentle, conversational, not a banner)
 *
 * The same question on the same local day always gives the same answer.
 * Unit-tested in tests/oracleAnswer.test.ts.
 */

import { matchSecrets } from './oracleRewards.ts'

export type Topic = 'love' | 'work' | 'health' | 'creative' | 'people' | 'future' | 'self' | 'general'
export type Kind = 'yesno' | 'should' | 'when' | 'who' | 'what' | 'where' | 'why' | 'how' | 'statement' | 'none'
export type Tone = 'yes' | 'mixed' | 'no'

export type Classified = {
  /** Cleaned question text (no trailing ?!. and no wrapping quotes). */
  text: string
  kind: Kind
  topic: Topic
  /** Emotionally vulnerable (loved, enough, worth...): always answered warmly. */
  tender: boolean
  /** Mentions self-harm: gets a caring, direct answer instead of a reading. */
  crisis: boolean
}

export type OracleAnswer = {
  /** "> AM I LOVED?" */
  echo: string
  restate: string
  line: string
  wrap: string
  kind: Kind
  topic: Topic
  tone: Tone
}

// ---------- classification ----------

const BE = ['am', 'is', 'are', 'was', 'were']
const MODAL = ['will', 'would', 'can', 'could', 'should', 'shall', 'may', 'might', 'must', 'have', 'has', 'had']
const DO = ['do', 'does', 'did']
const NEG_AUX: Record<string, { base: string }> = {
  "isn't": { base: 'is' }, "aren't": { base: 'are' }, "wasn't": { base: 'was' }, "weren't": { base: 'were' },
  "won't": { base: 'will' }, "can't": { base: 'can' }, "shouldn't": { base: 'should' }, "wouldn't": { base: 'would' },
  "couldn't": { base: 'could' }, "don't": { base: 'do' }, "doesn't": { base: 'does' }, "didn't": { base: 'did' },
  "haven't": { base: 'have' }, "hasn't": { base: 'has' },
}
const WH = ['when', 'who', 'whom', 'what', 'where', 'why', 'how', 'which']

function words(s: string): string[] {
  return s.split(' ').filter(Boolean)
}

export function cleanQuestion(raw: string): string {
  let s = raw.replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, ' ').trim()
  s = s.replace(/^["'`]+|["'`]+$/g, '').trim()
  s = s.replace(/[?!.\s]+$/g, '').trim()
  return s
}

const TENDER = /\b(loved|lovable|unlovable|enough|ok|okay|worth|worthy|forgiven|alone|lonely|wanted|deserve|deserving|matter|matters|good enough|broken|safe|not a burden|burden)\b/i
const CRISIS = /\b(kill myself|killing myself|suicid\w*|end it all|want to die|wanna die|hurt myself|self[- ]?harm|don'?t want to (live|be here))\b/i

const TOPIC_RULES: [Topic, RegExp][] = [
  ['love', /\b(love|loved|lover|crush|date|dating|partner|boyfriend|girlfriend|husband|wife|ex|relationship|marry|marriage|wedding|romance|romantic|soulmate|kiss|heart|breakup|text me|miss me|like me|likes me|back together|get over (him|her|them))\b/i],
  ['creative', /\b(music|song|songs|album|band|art|write|writing|create|paint|record|recording|release|gig|show|mxm|decoder|elara|book|film|poem|design|creative|stream|streams|fans|tour)\b/i],
  ['work', /\b(money|job|jobs|work|career|boss|pay|paid|rich|rent|business|promotion|hired|broke|salary|debt|afford|interview|raise|company|invest|startup|school|exam|degree)\b/i],
  ['health', /\b(health|healthy|sick|ill|illness|body|sleep|anxiety|anxious|tired|stress|stressed|pain|heal|healing|therapy|doctor|weight|diet|energy|depress\w*|burnout)\b/i],
  ['people', /\b(friend|friends|mom|mum|dad|mother|father|family|sister|brother|kid|kids|child|children|parents|son|daughter|roommate|coworker|people|everyone|trust|neighbor)\b/i],
  ['self', /\b(myself|self|worth|enough|purpose|happy|happiness|confidence|confident|proud|forgive|forgiven|feel|feeling|stuck|lost|scared|afraid|fear|who am i)\b/i],
  ['future', /\b(future|tomorrow|next year|life|destiny|fate|years|someday|eventually|things|it all|better|change|move|moving)\b/i],
]

export function detectTopic(text: string): Topic {
  for (const [topic, re] of TOPIC_RULES) if (re.test(text)) return topic
  return 'general'
}

export function classifyQuestion(raw: string): Classified {
  const hadMark = /\?/.test(raw)
  const text = cleanQuestion(raw)
  const lower = text.toLowerCase()
  const tender = TENDER.test(lower)
  const crisis = CRISIS.test(lower)
  let topic = detectTopic(lower)
  const w = words(lower)
  const first = w[0] ?? ''
  const firstBase = NEG_AUX[first]?.base ?? first
  let kind: Kind
  if (!text) kind = 'none'
  else if (WH.includes(first)) {
    if (first === 'when' || /^how (long|soon|many days|many weeks)\b/.test(lower)) kind = 'when'
    else if (first === 'who' || first === 'whom') kind = 'who'
    else if (first === 'where') kind = 'where'
    else if (first === 'why') kind = 'why'
    else if (first === 'how') kind = 'how'
    else kind = 'what'
  } else if (firstBase === 'should' || firstBase === 'shall') kind = 'should'
  else if (BE.includes(firstBase) || MODAL.includes(firstBase) || DO.includes(firstBase)) kind = 'yesno'
  else if (hadMark) kind = 'yesno'
  else kind = 'statement'
  if (topic === 'general' && (kind === 'when' || kind === 'where' || kind === 'how' || kind === 'what' || kind === 'why')) topic = 'future'
  return { text, kind, topic, tender, crisis }
}

// ---------- I -> you ----------

const DET = ['the', 'a', 'an', 'my', 'our', 'his', 'her', 'their', 'your', 'this', 'that', 'these', 'those', 'some', 'any']
const PRON_SUBJ = ['i', 'we', 'you', 'he', 'she', 'they', 'it', 'there', 'everyone', 'someone', 'anyone', 'nobody', 'everything', 'something', 'this', 'that']
const STOP = new Set([
  ...DO, ...BE, ...MODAL, 'be', 'get', 'make', 'find', 'win', 'work', 'happen', 'come', 'go', 'last', 'change', 'grow', 'sell', 'matter', 'mean',
  'love', 'like', 'want', 'need', 'stay', 'end', 'start', 'begin', 'succeed', 'fail', 'take', 'see', 'hear', 'know', 'become', 'turn', 'pay',
  'bring', 'feel', 'good', 'ok', 'okay', 'enough', 'right', 'true', 'real', 'safe', 'worth', 'ready', 'happy', 'in', 'on', 'at', 'going',
  'not', 'too', 'still', 'ever', 'really', 'about', 'gonna', 'likely', 'meant', 'loved', 'wrong', 'any', 'a', 'an', 'the', 'doing', 'for',
  'to', 'with', 'of', 'out', 'back', 'up', 'over', 'sound', 'taste', 'look', 'fall', 'run', 'play', 'say', 'tell', 'give', 'help', 'try',
  'keep', 'let', 'put', 'think', 'miss', 'hurt', 'break', 'open', 'close', 'build', 'write', 'sing', 'release', 'blow', 'catch', 'reach',
])

function preserveCase(raw: string): boolean {
  return /[a-z]/.test(raw)
}

const BRAND: Record<string, string> = { mxm: 'mXm', elara: 'Elara', decoder: 'Decoder' }

function convertWord(tok: string, prev: string | undefined): string {
  const low = tok.toLowerCase()
  switch (low) {
    case 'i': return 'you'
    case "i'm": return "you're"
    case "i've": return "you've"
    case "i'll": return "you'll"
    case "i'd": return "you'd"
    case 'me': return 'you'
    case 'my': return 'your'
    case 'mine': return 'yours'
    case 'myself': return 'yourself'
    case 'am': return prev === 'i' ? 'are' : tok
    case 'was': return prev === 'i' ? 'were' : tok
    default: return BRAND[low] ?? tok
  }
}

/** Convert first-person words to second person ("I am loved" -> "you are loved"). */
export function toSecondPerson(text: string): string {
  const keep = preserveCase(text)
  const toks = words(text.replace(/[\u2018\u2019]/g, "'"))
  const out: string[] = []
  toks.forEach((t, i) => {
    const base = keep ? t : t.toLowerCase()
    const prev = i > 0 ? toks[i - 1]!.toLowerCase() : undefined
    out.push(convertWord(base, prev))
  })
  return out.join(' ')
}

function conj3(verb: string): string {
  if (/(s|x|z|ch|sh)$/.test(verb)) return `${verb}es`
  if (/[^aeiou]y$/.test(verb)) return `${verb.slice(0, -1)}ies`
  if (verb === 'have') return 'has'
  if (verb === 'go') return 'goes'
  if (verb === 'do') return 'does'
  return `${verb}s`
}

type Parsed = { subj: string; auxFull: string; auxShort: string | null; pred: string; dropAux: boolean }

/** Split "will the album do well" style text (after any wh-word) into subject / aux / predicate. */
function parseInverted(toks: string[], keep: boolean): Parsed | null {
  if (toks.length < 2) return null
  const auxRaw = toks[0]!.toLowerCase()
  const neg = NEG_AUX[auxRaw]
  const aux = neg ? auxRaw : auxRaw
  const base = neg ? neg.base : auxRaw
  const isBe = BE.includes(base)
  const isDo = DO.includes(base)
  if (!isBe && !isDo && !MODAL.includes(base)) return null
  const rest = toks.slice(1)
  const low = rest.map((t) => t.toLowerCase())
  let n = 0
  if (PRON_SUBJ.includes(low[0]!)) n = 1
  else if (DET.includes(low[0]!)) {
    n = 1
    while (n < rest.length && n < 3 && !STOP.has(low[n]!)) n += 1
    if (n === 1 && rest.length > 1 && !STOP.has(low[1]!)) n = 2
  } else n = STOP.has(low[0]!) ? 0 : 1
  if (n === 0) return null
  const subjToks = rest.slice(0, n)
  const predToks = rest.slice(n)
  const subjLowFirst = low[0]!
  const subj = convertSubject(subjToks, keep)
  const subjIsYou = subj.toLowerCase() === 'you'
  const isThird = !subjIsYou && ['he', 'she', 'it', 'there'].includes(subj.toLowerCase()) || (!PRON_SUBJ.includes(subjLowFirst) && !/s$/i.test(subjToks[subjToks.length - 1]!))
  let pred = toSecondPerson(predToks.join(' ')).trim()
  if (!keep) pred = pred.toLowerCase()
  let auxFull = aux
  let dropAux = false
  if (isBe) {
    auxFull = aux
    if (subjLowFirst === 'i' && !neg) auxFull = aux === 'am' ? 'are' : aux === 'was' ? 'were' : aux
  } else if (isDo && !neg) {
    dropAux = true
    if (aux === 'did') {
      const p0 = pred.split(' ')[0] ?? ''
      if (p0 === 'do') pred = pred.split(' ').slice(1).join(' ') // "did I do the right thing" -> "you did the right thing"
      auxFull = 'did'
      dropAux = false
    } else if (aux === 'does' || (isThird && aux === 'do')) {
      const ps = pred.split(' ')
      ps[0] = conj3(ps[0] ?? '')
      pred = ps.join(' ')
    }
  }
  let auxShort: string | null = null
  if (subjIsYou && !neg) {
    if (auxFull === 'are') auxShort = "'re"
    else if (auxFull === 'will') auxShort = "'ll"
    else if (auxFull === 'would') auxShort = "'d"
    else if (auxFull === 'have') auxShort = "'ve"
    else if (auxFull === 'had') auxShort = "'d"
  }
  return { subj, auxFull, auxShort, pred, dropAux }
}

function convertSubject(toks: string[], keep: boolean): string {
  const s = toSecondPerson(toks.join(' '))
  return keep ? s : s.toLowerCase()
}

function stmtOf(p: Parsed): string {
  const aux = p.dropAux ? '' : ` ${p.auxFull}`
  return `${p.subj}${aux} ${p.pred}`.replace(/\s+/g, ' ').trim()
}

function restateClause(p: Parsed, trailing: boolean): string {
  if (p.dropAux) return `${p.subj} ${p.pred}`.replace(/\s+/g, ' ').trim()
  if (p.auxShort && p.pred && !trailing) return `${p.subj}${p.auxShort} ${p.pred}`
  return stmtOf(p)
}

type Shape = {
  /** Restatement sentence, e.g. "You asked if you're loved." */
  restate: string
  /** "you are loved" when the question can be turned into a statement. */
  statement: string | null
}

export function shapeQuestion(c: Classified, rawForCase: string): Shape {
  const keep = preserveCase(rawForCase)
  const t = c.text
  const toks = words(t)
  const first = (toks[0] ?? '').toLowerCase()
  const fallback = (verb: string): Shape => ({ restate: `You ${verb}: \u201c${toSecondPerson(keep ? t : t.toLowerCase())}\u201d.`, statement: null })
  if (c.kind === 'none') return { restate: "You didn't ask anything, so here's a general reading for today.", statement: null }
  if (c.kind === 'statement') {
    const conv = toSecondPerson(keep ? t : t.toLowerCase())
    const lead = /^(i|i'm|i've|i'll|i'd|my|me)\b/i.test(t) ? 'You said' : 'You mentioned'
    return { restate: `${lead} ${conv}.`, statement: null }
  }
  if (c.kind === 'yesno' || c.kind === 'should') {
    const p = parseInverted(toks, keep)
    if (!p) return fallback('asked')
    return { restate: `You asked if ${restateClause(p, false)}.`, statement: stmtOf(p) }
  }
  // wh- questions
  const wh = first === 'whom' ? 'who' : first
  const restToks = toks.slice(1)
  if (c.kind === 'when' && wh === 'how') {
    // "how long until I..." -> keep it simple and safe
    return { restate: `You asked ${toSecondPerson(keep ? toks.join(' ').toLowerCase() : toks.join(' ').toLowerCase())}.`, statement: null }
  }
  const low1 = (restToks[0] ?? '').toLowerCase()
  const auxBase = NEG_AUX[low1]?.base ?? low1
  if (restToks.length && (BE.includes(auxBase) || MODAL.includes(auxBase) || DO.includes(auxBase))) {
    const p = parseInverted(restToks, keep)
    if (p) {
      const nextLow = (restToks[1] ?? '').toLowerCase()
      const inverted = !BE.includes(auxBase) || DET.includes(nextLow) || PRON_SUBJ.includes(nextLow)
      if (inverted && p.pred !== undefined) {
        const trailing = !p.pred
        return { restate: `You asked ${wh} ${restateClause(p, trailing)}.`, statement: null }
      }
    }
  }
  return { restate: `You asked ${toSecondPerson(keep ? `${wh} ${restToks.join(' ')}` : `${wh} ${restToks.join(' ')}`.toLowerCase())}.`, statement: null }
}

// ---------- seeded picks ----------

export function hashString(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export function localDayKey(d: Date = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

function pick<T>(pool: readonly T[], seed: number, salt = 0): T {
  return pool[((seed >>> salt) >>> 0) % pool.length]!
}

/** About 55% yes-ish, 25% mixed, 20% no-ish. Tender questions are always warm. */
export function rollTone(seed: number, tender: boolean, allowNo = true): Tone {
  if (tender) return 'yes'
  const r = ((seed >>> 8) >>> 0) % 100
  if (r < 55) return 'yes'
  if (r < 80 || !allowNo) return 'mixed'
  return 'no'
}

// ---------- copy ----------

type Pool = Record<Tone, readonly string[]>

const LINES: Record<Topic, Pool> = {
  love: {
    yes: [
      'Someone thinks of you more often than they say.',
      'Someone saves a small place for you in their day and never mentions it.',
      'The warmth you keep sending out is finding its way back to you.',
    ],
    mixed: [
      'Something real is growing here, slowly, and it is not finished yet.',
      'The feeling is real. The timing is still getting dressed.',
    ],
    no: [
      'This one may not be built to last, and that says nothing bad about you.',
      'What you want is real, but this is not quite the right doorway.',
    ],
  },
  work: {
    yes: [
      'The effort you have been putting in is quietly adding up.',
      'Someone has already noticed your work, even if they have not said so.',
      'Things are lining up in the background, a little ahead of schedule.',
    ],
    mixed: [
      'Progress is happening underground. You just cannot see it yet.',
      'Things are moving, just not on your schedule.',
    ],
    no: [
      'The current plan is stretched thin. A smarter route is sitting nearby.',
      'This version is not the one. The next one fits you better.',
    ],
  },
  health: {
    yes: [
      'Your body is on your side. It is asking for rest, not punishment.',
      'Small habits are doing more for you than you think.',
      'You are healing faster than it feels.',
    ],
    mixed: [
      'Healing is not a straight line, but you are pointed the right way.',
      'You are closer to steady than you feel today.',
    ],
    no: [
      'Something needs your care before it needs your effort.',
      'Rest first. The rest of the plan can wait a few days.',
    ],
  },
  creative: {
    yes: [
      'What you are making is reaching more people than you know.',
      'The thing only you can make is closer to done than it feels.',
      'Someone out there is waiting for exactly this sound.',
    ],
    mixed: [
      'The work is good. It just needs a little more time in the dark before it lands.',
      'People are listening, quietly, before they say anything.',
    ],
    no: [
      'It may not land the way you picture it, but it will still land somewhere.',
      'Not every plan fits, but the music itself is safe.',
    ],
  },
  people: {
    yes: [
      'Someone in your circle has been hoping you would reach out.',
      'The bond is sturdier than the last awkward moment.',
      'The people who matter are closer than they look.',
    ],
    mixed: [
      'A little distance now, a lot more closeness later.',
      'Give the other person a little room, and they will come back around.',
    ],
    no: [
      'Some people are only passing through, and that is allowed.',
      'This one may need more space than you want to give it.',
    ],
  },
  future: {
    yes: [
      'What is coming is gentler than the version you rehearse at night.',
      'The road ahead has more light than it looks like from here.',
      'Good things are already on their way to you.',
    ],
    mixed: [
      'The next chapter is loading. Do not skip the part where you wait.',
      'It is closer than it looks, but it is not ready yet.',
    ],
    no: [
      'The plan will change, and the change will turn out to be a favor.',
      'It will not go the way you pictured, and that may be a good thing.',
    ],
  },
  self: {
    yes: [
      'You are more solid than your worst thoughts say.',
      'The version of you that other people see is the accurate one.',
      'You are doing better than your inner critic admits.',
    ],
    mixed: [
      'You are in the middle of becoming, and that is an awkward place to stand.',
      'You are closer to who you want to be than it feels.',
    ],
    no: [
      'You have been measuring yourself with the wrong ruler.',
      'Be gentler with yourself today. That is the real work.',
    ],
  },
  general: {
    yes: [
      'The next few days are kinder than they look.',
      'Something good is already in motion, quietly.',
    ],
    mixed: [
      'Things are moving, just a little slower than you want.',
      'You are closer than you think.',
    ],
    no: [
      'Not everything needs an answer today.',
      'The plan may change, and that can be a gift.',
    ],
  },
}

const YES_WRAPS = (stmt: string | null): readonly string[] =>
  stmt
    ? [`So the answer is yes, ${stmt}.`, `So the answer is yes, truly. ${cap(stmt)}.`, `So the answer is yes: ${stmt}.`]
    : ['So the answer is yes, it looks good from here.', 'So the answer is yes, and it is closer than you think.']

const MIXED_WRAPS = [
  'So the answer is not yet, but soon.',
  'So the answer is almost. Give it a little more time.',
  'So the answer is maybe, and it leans toward yes.',
] as const

const NO_WRAPS = [
  'So the answer is probably not this way, and that is okay. A better path is close.',
  'So the answer is not like this, but something fits you better.',
  'So the answer is not right now. Keep your eyes open.',
] as const

const SHOULD_WRAPS: Pool = {
  yes: ['So the answer is go for it, at your own pace.', 'So the answer is yes, take the step you keep circling.'],
  mixed: ['So the answer is: wait a little before you jump.', 'So the answer is: not today, but sooner than you think.'],
  no: ['So the answer is not like this. Slow down and look for a softer route.', 'So the answer is: hold off, and ask again when it feels lighter.'],
}

const WHEN_WRAPS: Pool = {
  yes: [
    'So the answer is soon. Give it a few weeks.',
    'So the answer is sooner than you think, probably within a few days.',
    'So the answer is before the next full moon.',
  ],
  mixed: [
    'So the answer is later than you would like, but sooner than you fear.',
    'So the answer is in a few months, so keep going.',
  ],
  no: [
    'So the answer is not this week, but the door is already moving.',
    'So the answer is not this season, but the ground is already moving.',
    'So the answer is not yet. Use the wait to get ready.',
  ],
}

const POINTERS: Record<'who' | 'what' | 'where' | 'why' | 'how', readonly string[]> = {
  who: [
    'So the answer is someone close. Look at who already shows up for you.',
    'So the answer is a person you have been overlooking.',
    'So the answer is you, first. Everyone else follows.',
  ],
  what: [
    'So the answer is the small thing you keep putting off.',
    'So the answer is something simple: rest, then begin.',
    'So the answer is the thing that feels a little scary and a lot like you.',
  ],
  where: [
    'So the answer is closer than you think. Start where you are standing.',
    'So the answer is somewhere quiet, at first.',
    'So the answer is wherever you feel least like performing.',
  ],
  why: [
    'So the answer is that you care more than you admit.',
    'So the answer is that something in you is ready to change.',
    'So the answer is that you are tired of waiting, and that is a good sign.',
  ],
  how: [
    'So the answer is one small step today, then another tomorrow.',
    'So the answer is slowly, and with someone beside you.',
    'So the answer is by starting before you feel ready.',
  ],
}

const STATEMENT_WRAPS: Record<Topic, readonly string[]> = {
  love: ['So the answer is: go gently with your heart, it is doing its best.'],
  work: ['So the answer is: keep going, your effort is adding up.'],
  health: ['So the answer is: rest a little, you are doing enough.'],
  creative: ['So the answer is: keep making it, someone is waiting for it.'],
  people: ['So the answer is: reach out first, it will be welcome.'],
  future: ['So the answer is: be patient, it is moving your way.'],
  self: ['So the answer is: be kind to yourself today, you are closer than you think.'],
  general: ['So the answer is: go gently today, something kind is already in motion.'],
}

function cap(s: string): string {
  return s ? s[0]!.toUpperCase() + s.slice(1) : s
}

const CRISIS_LINE = 'That sounds really heavy, and you matter more than this feeling does.'
const CRISIS_WRAP = "So the answer is: please talk to someone you trust today, or call or text 988 if you're in the US."

function echoOf(c: Classified): string {
  if (!c.text) return '> GENERAL READING'
  const asks = c.kind !== 'statement'
  return `> ${c.text.toUpperCase()}${asks ? '?' : ''}`
}

/**
 * Compose the three-part reading. `seed` defaults to a hash of the question and the local day, so
 * the same question gives the same answer all day.
 */
export function composeAnswer(question: string, opts: { seed?: number; day?: string } = {}): OracleAnswer {
  const c = classifyQuestion(question)
  const seed = opts.seed ?? hashString(`${c.text.toLowerCase()}|${opts.day ?? localDayKey()}`)
  const shape = shapeQuestion(c, question)
  const echo = echoOf(c)
  if (c.crisis) {
    return { echo, restate: shape.restate, line: CRISIS_LINE, wrap: CRISIS_WRAP, kind: c.kind, topic: c.topic, tone: 'yes' }
  }
  const canBeNo = c.kind === 'yesno' || c.kind === 'should' || c.kind === 'when'
  const tone = rollTone(seed, c.tender, canBeNo)
  const lineTopic: Topic = c.kind === 'none' ? 'general' : c.topic
  const pool = LINES[lineTopic][tone]
  const line = pick(pool, seed, 4)
  let wrap: string
  switch (c.kind) {
    case 'yesno':
      wrap = pick(tone === 'yes' ? YES_WRAPS(shape.statement) : tone === 'mixed' ? MIXED_WRAPS : NO_WRAPS, seed, 12)
      break
    case 'should':
      wrap = pick(SHOULD_WRAPS[tone], seed, 12)
      break
    case 'when':
      wrap = pick(WHEN_WRAPS[tone], seed, 12)
      break
    case 'who':
      wrap = /^who am i\b/i.test(c.text) ? 'So the answer is someone still becoming, and that is a good thing to be.' : pick(POINTERS.who, seed, 12)
      break
    case 'what':
    case 'where':
    case 'why':
    case 'how':
      wrap = pick(POINTERS[c.kind], seed, 12)
      break
    default:
      wrap = pick(STATEMENT_WRAPS[lineTopic], seed, 12)
  }
  const secret = matchSecrets(question)[0]
  if (secret) return { echo, restate: shape.restate, line: secret.line, wrap: secret.wrap, kind: c.kind, topic: c.topic, tone }
  return { echo, restate: shape.restate, line, wrap, kind: c.kind, topic: c.topic, tone }
}

export function answerText(a: Pick<OracleAnswer, 'restate' | 'line' | 'wrap'>): string {
  return `${a.restate} ${a.line} ${a.wrap}`
}

/** Short conclusion for history rows: the wrap without "So the answer is". */
export function shortWrap(wrap: string): string {
  return wrap.replace(/^So the answer is:?\s*/i, '').replace(/\.$/, '')
}

/** Pull just the stored fields (what is saved in history). */
export type StoredAnswer = { echo: string; restate: string; line: string; wrap: string }

export function storedAnswer(a: OracleAnswer): StoredAnswer {
  return { echo: a.echo, restate: a.restate, line: a.line, wrap: a.wrap }
}

export function isStoredAnswer(v: unknown): v is StoredAnswer {
  if (!v || typeof v !== 'object') return false
  const a = v as Record<string, unknown>
  return ['echo', 'restate', 'line', 'wrap'].every((k) => typeof a[k] === 'string')
}
