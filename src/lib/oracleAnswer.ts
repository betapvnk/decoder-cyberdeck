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

import { isCrisisQuestion, CRISIS_SUPPORT } from './oracleCrisis.ts'
import { DEEP_READINGS, detectDeep } from './oracleDeep.ts'
import { fallbackReading, isFactualQuestion, isPersonalYesNo } from './oracleFallback.ts'
import { matchSecrets } from './oracleRewards.ts'
import { CHOICE_READINGS, EMPTY_READINGS, ORACLE_READINGS, SPECIAL_READINGS, type ReadingPair } from '../data/oracleReadings.ts'

export type Topic = 'love' | 'work' | 'money' | 'health' | 'creative' | 'people' | 'decision' | 'future' | 'self' | 'fun' | 'leisure' | 'general' | 'big'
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
  /** Specific spiritual or grieving subject. */
  deep?: string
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
  /** Id of a specific question pattern, when one supplied the answer. */
  special?: string
  /** Dim card text for this reading, without the card's name. */
  card?: string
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

const FAMILY = String.raw`friends?|friendship|mom|mum|mommy|mummy|dad|daddy|mother|father|family|families|sisters?|brothers?|siblings?|kids?|child|children|parents?|son|daughter|grand(ma|mother|pa|father|parents?)|aunt|uncle|cousins?|roommates?|coworkers?|co-workers?|colleagues?|people|everyone|neighbou?rs?|in-laws`
const rx = (s: string): RegExp => new RegExp(String.raw`\b(?:${s})\b`, 'i')

const TOPIC_RULES: [Topic, RegExp][] = [
  ['health', rx(String.raw`health\w*|sick|ill|illness|body|sleep\w*|asleep|insomnia|awake|nap|anxiety|anxious|tired|exhausted|fatigue\w*|stress\w*|pain|pains|painful|heal\w*|therapy|therapist|doctor|weight|diet|energy|depress\w*|burn(ed|t)? ?out|overwork\w*|working too (hard|much)|overthink\w*|mood|sad|sadness|lonely|loneliness|upset|angry|hurt|hurts|hurting|headaches?|cancer|disease|diagnos\w*|medication|medicine|symptoms?|pregnan\w*|surgery|exercise|workout|mental|feel(?:ing)? better|feel better|panic\w*|overwhelm\w*|recover\w*|feel(?:ing)? better|feel like myself|fever|hospital`)],
  ['money', rx(String.raw`money|monies|rich|wealthy|wealth|rent|pay|paid|paying|paychecks?|broke|salary|debts?|afford\w*|invest\w*|financ\w*|bills?|budget\w*|savings?|save more|crypto\w*|bitcoin|stocks?|cash|expensive|costs?|lottery|gambl\w*|loans?|mortgage|bankrupt\w*|evict\w*|buy|buying|purchase|prices?`)],
  ['love', rx(String.raw`tell (him|her|them) how i feel|confess\w*|ask (him|her|them) out|love|loved|loving|lover|lovers|lovable|unlovable|loves|crush|date|dating|dated|partner|boyfriends?|girlfriends?|husband|wife|ex|ex-(boyfriend|girlfriend)|relationships?|marr(y|ied|ying|iage)|wedding|romance|romantic|soulmate|kiss\w*|heart|heartbreak\w*|break ?up|broke up|breakup|text me|miss me|likes? me|back together|get over (him|her|them)|propose|flirt\w*|single|soul mate`)],
  ['people', rx(FAMILY + '|trust|trusted|forgive|forgiven')],
  ['fun', rx(String.raw`aliens?|ufo|unicorns?|dragons?|zombies?|ghosts?|pizza|tacos?|superpowers?|dinosaurs?|secretly|magic|santa`)],
  ['leisure', rx(String.raw`travel\w*|vacation|trips?|concerts?|party|parties|weekend|go out|christmas|holidays?|restaurants?|dinner|cats?|dogs?|pets?|kittens?|puppy`)],
  ['creative', rx(String.raw`music|songs?|albums?|band|bands|art|arts|artist|artwork|write|writing|writer|written|creat\w*|paint\w*|draw\w*|record|recording|release|gig|shows?|mxm|decoder|elara|books?|novels?|film|films|movies?|poems?|poetry|design\w*|stream|streams|fans|tour|hobb(y|ies)|lyrics?|sing|singing|photos?|photography|inspiration|inspired|uninspired`)],
  ['work', rx(String.raw`jobs?|work|works|working|worked|career|boss|business|promot\w*|hir(e|ed|ing)|startup|school|exams?|tests?|degree|college|university|class|classes|study|studying|interview\w*|raise|company|resum[eé]|cv|team|manager|quit|resign\w*|fired|laid off|office|employ\w*|unemploy\w*|projects?`)],
  ['decision', rx(String.raw`decisions?|decide|deciding|choos\w*|choice|choices|options?|move|moving|relocat\w*|advice|dilemma`)],
  ['fun', rx(String.raw`luck|lucky`)],
  ['self', rx(String.raw`myself|self|worth|enough|purpose|happy|happiness|confidence|confident|proud|feel|feelings?|feeling|stuck|lost|scared|afraid|fear|who am i|belong|bored|boring|motivation|motivated|lazy|mistake`)],
  ['love', rx(String.raw`him|her|he|she`)],
  ['future', rx(String.raw`future|tomorrow|today|tonight|this week|next week|next year|life|destiny|fate|years?|someday|eventually|things|it all|better`)],
]

export function detectTopic(text: string): Topic {
  if (detectDeep(text)) return 'big'
  text = text.replace(/\b(broke|broken) my heart\b/gi, 'heartbroken').replace(/\bheart ?broken\b/gi, 'heartbroken')
  if (/\bheartbroken\b/i.test(text)) return 'love'
  if (/\bforgive myself\b/i.test(text)) return 'self'
  if (/\bdoes everyone like me\b/i.test(text)) return 'people'
  // Family affection is about family, even when the question uses the word "love".
  if (rx(FAMILY).test(text) && !rx(String.raw`date|dating|boyfriend|girlfriend|husband|wife|partner|crush|marry|married|marriage`).test(text)) {
    const first = TOPIC_RULES.find(([topic, re]) => (topic === 'health' || topic === 'money') && re.test(text))
    if (first) return first[0]
    if (rx('love|loved|loves|loving|heart').test(text)) return 'people'
  }
  // Physical or emotional health takes precedence, but a career raise is still about work.
  if (/\b(ask\w* for a raise|pay raise)\b/i.test(text) && !TOPIC_RULES[0]![1].test(text)) return 'work'
  for (const [topic, re] of TOPIC_RULES) {
    if (re.test(text)) {
      // "hurt" between friends or partners is usually emotional rather than medical.
      if (topic === 'health' && /\b(hurt|hurts|hurting)\b/i.test(text)) {
        if (/\b(hurt (him|her|them)|hurt my feelings|feelings)\b/i.test(text)) {
          if (rx(FAMILY).test(text)) return 'people'
          if (rx('him|her|he|she|love|relationship|partner').test(text)) return 'love'
        }
      }
      return topic
    }
  }
  return 'general'
}

const TYPOS: Record<string, string> = {
  shoud: 'should', shuold: 'should', shold: 'should', shoul: 'should', shoudl: 'should', sould: 'should',
  whn: 'when', wne: 'when', wehn: 'when', hwen: 'when', wen: 'when',
  wat: 'what', wta: 'what', whta: 'what', waht: 'what', wht: 'what',
  whre: 'where', wheer: 'where', wher: 'where', wich: 'which', whihc: 'which',
  wya: 'why', wy: 'why', hwy: 'why', woh: 'who', hwo: 'how',
  wil: 'will', wlil: 'will', wiil: 'will', wille: 'will', wl: 'will',
  freind: 'friend', freinds: 'friends', firend: 'friend', frend: 'friend',
  tonite: 'tonight', tonigh: 'tonight', tmrw: 'tomorrow', tmrow: 'tomorrow', tomorow: 'tomorrow',
  tommorow: 'tomorrow', tommorrow: 'tomorrow', tmr: 'tomorrow',
  luv: 'love', lvoe: 'love', loev: 'love', monay: 'money', moeny: 'money', mony: 'money',
  abt: 'about', aobut: 'about', abuot: 'about', pleae: 'please', plz: 'please', pls: 'please',
  u: 'you', ur: 'your', r: 'are', ya: 'you', yu: 'you', yuo: 'you',
  im: "i'm", ive: "i've", dont: "don't", cant: "can't", wont: "won't", didnt: "didn't",
  doesnt: "doesn't", isnt: "isn't", arent: "aren't", couldnt: "couldn't", shouldnt: "shouldn't",
  wouldnt: "wouldn't", havent: "haven't", hasnt: "hasn't", thats: "that's", whats: "what's",
  wheres: "where's", whos: "who's", hows: "how's", whens: "when's",
  coudl: 'could', cna: 'can', woudl: 'would', woud: 'would',
  doese: 'does', dso: 'does', becuase: 'because', beacuse: 'because', becaus: 'because',
  realy: 'really', reaily: 'really', happpy: 'happy', hapy: 'happy',
  boyfriendd: 'boyfriend', girlfreind: 'girlfriend', boyfreind: 'boyfriend',
  relatioship: 'relationship', realtionship: 'relationship',
  carier: 'career', carreer: 'career', fuure: 'future', futre: 'future',
  feelng: 'feeling', felling: 'feeling', anious: 'anxious', anxous: 'anxious',
  teh: 'the', adn: 'and', taht: 'that', thsi: 'this', wiht: 'with',
  somone: 'someone', someoen: 'someone', anyoen: 'anyone',
  marraige: 'marriage', marrige: 'marriage', creatve: 'creative',
  goign: 'going', giong: 'going', gonna: 'going to', wanna: 'want to',
  dooes: 'does', whcih: 'which', tel: 'tell',
}

function fixTypos(s: string): string {
  return s.replace(/[A-Za-z]+(?:'[A-Za-z]+)?/g, (word) => (Object.hasOwn(TYPOS, word.toLowerCase()) ? TYPOS[word.toLowerCase()]! : word))
}

const QUESTION_START = new Set([
  ...BE, ...MODAL, ...DO, ...WH, ...Object.keys(NEG_AUX),
  "what's", "where's", "who's", "how's", "when's", "why's", "what're",
])

/** Remove greetings and filler before a question, without losing the question itself. */
function stripLeadIn(s: string): string {
  let out = s
  for (let i = 0; i < 5; i += 1) {
    const before = out
    const ci = /^(hey|hi|hello|yo|dear|ok|okay|so|um+|uh+|well|also|and|but|please|honestly|seriously|oracle|quick question)\b[\s,:;-]*/i
    const m = ci.exec(out)
    if (m && m[0].length < out.length) {
      const rest = out.slice(m[0].length)
      const lead = m[1]!.toLowerCase()
      // "well" and "and" can begin ordinary statements; strip only before questions or when punctuated.
      if (['so', 'and', 'but', 'well', 'also', 'please', 'ok', 'okay'].includes(lead)) {
        const next = (rest.split(/[\s,]+/)[0] ?? '').toLowerCase()
        if (QUESTION_START.has(next) || /[,:]/.test(m[0]) || /^(hey|hi|hello|oracle|dear)\b/i.test(rest) || (['and','but','so'].includes(lead) && /^(i|i'm|my|we)$/.test(next))) out = rest
      } else out = rest
    }
    const indirect = /^(?:(?:can|could|would|will) you (?:please )?tell me|tell me|i(?:'m| am)? wonder(?:ing)?|i want to know|i wanna know|i'd like to know|i need to know|i was wondering|do you know)\s+(?=(?:when|who|whom|what|where|why|how|which|if|whether)\b)/i
    const ind = indirect.exec(out)
    if (ind) {
      out = out.slice(ind[0].length)
      const ow = /^(if|whether)\s+(.*)$/i.exec(out)
      if (ow) {
        // "Tell me if I will get the job" -> "will I get the job"
        const t = ow[2]!.split(' ')
        if (t.length >= 2 && [...BE, ...MODAL, ...DO].includes(t[1]!.toLowerCase())) out = [t[1], t[0], ...t.slice(2)].join(' ')
        else if (/^i'll$/i.test(t[0] ?? '')) out = ['will', 'I', ...t.slice(1)].join(' ')
        else out = before
      }
    }
    const think = /^(?:do you think|d'you think|you think)\s+(.+)$/i.exec(out)
    if (think) {
      const rest = think[1]!
      const t = rest.split(' ')
      const first = (t[0] ?? '').toLowerCase()
      if (QUESTION_START.has(first)) out = rest
      else if (t.length >= 2 && [...BE, ...MODAL, ...DO].includes(t[1]!.toLowerCase())) out = [t[1], t[0], ...t.slice(2)].join(' ')
      else if (/^i'll$/i.test(first)) out = ['will', 'I', ...t.slice(1)].join(' ')
    }
    out = out.trim()
    if (out === before) break
  }
  return out
}

function expandContractions(s: string): string {
  return s
    .replace(/^what's\b/i, 'what is')
    .replace(/^where's\b/i, 'where is')
    .replace(/^who's\b/i, 'who is')
    .replace(/^how's\b/i, 'how is')
    .replace(/^when's\b/i, 'when is')
    .replace(/^why's\b/i, 'why is')
}

export function isChoiceQuestion(text: string): boolean {
  const low = text.toLowerCase().trim()
  if (!/\s+or\s+/.test(low) || /\bor not\b/.test(low)) return false
  if (/^(when|why|who|where|how)\b/.test(low)) return false
  const w = words(low)
  if (/^(which|what)\b/.test(low)) return /^(which)\b/.test(low) || /\b(better|choose|pick)\b/.test(low)
  if (/\b(choose|choosing|pick|select|decide|between|either|prefer|better)\b/.test(low)) return true
  if (/^(should|shall)\b/.test(low)) return true
  return w.length <= 6 && !QUESTION_START.has(w[0] ?? '')
}

function normalizedQuestion(raw: string): string {
  const cleaned = cleanQuestion(typeof raw === 'string' ? raw : '')
  if (!cleaned || !/[\p{L}\p{N}]/u.test(cleaned)) return cleaned && /[\p{Extended_Pictographic}]/u.test(cleaned) ? cleaned : ''
  let s = fixTypos(cleaned)
  s = s.replace(/[,;:]+$/, '').trim()
  const stripped = stripLeadIn(s)
  if (stripped) s = stripped
  s = expandContractions(s)
  // Standalone "i" is always capitalized in English.
  s = s.replace(/\bi(?=$|[\s'])/g, 'I')
  if (!/[a-z]/.test(cleaned) && /[A-Z]/.test(cleaned)) s = s.toLowerCase().replace(/\bi(?=$|[\s'])/g, 'I')
  return s
}

const COMMON_SHORT = new Set(['help', 'why', 'who', 'what', 'how', 'when', 'where', 'yes', 'no', 'ok', 'okay', 'hi', 'hello', 'hmm', 'gym', 'me', 'my', 'mom', 'dad', 'xyz'])

function isGibberish(text: string): boolean {
  const low = text.toLowerCase()
  if (!/^[a-z]+$/.test(low) || COMMON_SHORT.has(low)) return false
  if (detectTopic(low) !== 'general' || low === 'zophiel') return false
  if (/^(asdf\w*|qwert\w*|zxcv\w*|hjkl\w*|jkl\w*|sdfg\w*|dfgh\w*)$/.test(low)) return true
  return low.length >= 5 && !/[aeiouy]/.test(low)
}

export function classifyQuestion(raw: string): Classified {
  raw = typeof raw === 'string' ? raw : ''
  const hadMark = /\?/.test(raw)
  const text = normalizedQuestion(raw)
  const lower = text.toLowerCase()
  const tender = TENDER.test(lower)
  const crisis = isCrisisQuestion(raw) || isCrisisQuestion(lower)
  const deep = detectDeep(lower)
  let topic = detectTopic(lower)
  if (/🍕|🍔|🐱|🐶|👽|🦄|🎉/u.test(text) && topic === 'general') topic = 'fun'
  const w = words(lower)
  const first = w[0] ?? ''
  const firstBase = (Object.hasOwn(NEG_AUX, first) ? NEG_AUX[first]!.base : first)
  let kind: Kind
  if (!text) kind = 'none'
  else if (isChoiceQuestion(lower)) kind = 'what'
  else if (w.length === 1 && !crisis) {
    // A single word is a theme, not a complete question.
    kind = 'statement'
  } else if (WH.includes(first)) {
    if (first === 'when' || /^how (long|soon|many (days|weeks|months|years))\b/.test(lower) || /^how much (longer|time)\b/.test(lower)) kind = 'when'
    else if (first === 'who' || first === 'whom') kind = 'who'
    else if (first === 'where') kind = 'where'
    else if (first === 'why') kind = 'why'
    else if (first === 'how') kind = 'how'
    else kind = 'what'
  } else if (/^(at what time|by when|until when)\b/.test(lower)) kind = 'when'
  else if (firstBase === 'should' || firstBase === 'shall') kind = 'should'
  else if (/^(is|would) it (be )?(a good idea|wise|smart|better|ok|okay|worth)\b/.test(lower)) kind = 'should'
  else if (BE.includes(firstBase) || MODAL.includes(firstBase) || DO.includes(firstBase)) kind = 'yesno'
  else if (/\b(right|yes|no)\s*$/.test(lower) && hadMark && /,\s*(right|yes|no)$/.test(lower)) kind = 'yesno'
  else if (hadMark) {
    // "My song will go viral?" is a yes/no question; an unrecognized phrase is not always one.
    kind = /\b(will|would|can|could|should|is|are|am|was|were|do|does|did|has|have|going to)\b/.test(lower) ? 'yesno' : 'statement'
  } else kind = 'statement'

  if (kind === 'what' && isChoiceQuestion(lower) && (topic === 'general' || topic === 'future')) topic = 'decision'
  if (/^(?:do you think|you think)\b/.test(lower) && !WH.includes(w[3] ?? '')) kind = 'yesno'
  if (topic === 'general' && /^i (don't|do not) know what to do$/.test(lower)) topic = 'decision'
  if ((firstBase === 'should' || kind === 'should') && topic === 'future' && /\b(move|moving)\b/.test(lower)) topic = 'decision'
  return { text, kind, topic, tender, crisis, ...(deep ? { deep } : {}) }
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


const MORE_BOUNDARIES = `
understand understands care cares like likes love loves know knows trust forgive support support
want wants miss misses hate hates remember remember see sees notice notices respect respects
listen listens talk talks speak speaks call calls text texts reply replies answer answers
move moves leave leaves stay stays live lives work works help helps hurt hurts
agree agrees get gets argue fight fights decide decides choose chooses pick picks
expect expects think thinks believe believes worry worries wonder wonders
matter matters mean means deserve deserves appreciate appreciates understand
save saves spend spends lose loses win wins buy buys sell sells owe owes
enjoy enjoys prefer prefers ignore ignores avoid avoids treat treats treat
visit visits meet meets marry marries date dates kiss kisses cheat cheats
ask asks tell tells say says explain explains share shares show shows
finish finishes stop stops start starts try tries learn learns teach teaches
improve improves fail fails pass passes accept accepts reject rejects
dream dreams hope hopes wish wishes plan plans need needs use uses
control controls rule rules run runs land lands arrive arrives return returns
happen happens exist exists die dies survive survives recover recovers
sleep sleeps eat eats drink drinks wake wakes walk walks travel travels
laugh laughs cry cries smile smiles hide hides lie lies lies
 Actually actually also almost always still never ever just only really truly
 even already again so too very much many more less most least
 sure certain possible impossible likely unlikely better worse best worst
 hard difficult easy simple normal strange weird bad great terrible awful
 happy sad angry mad upset jealous proud tired afraid scared ok okay
 sick healthy broken ready available important true false real
 ready done finished over off out away here there now
 together apart interested serious honest kind
 will would can could should shall may might must has have had
 am is are was were be been being
 and but because if than as
 me you him her them us myself yourself
 secret secretly
`.trim().toLowerCase().split(/\s+/)
for (const w of MORE_BOUNDARIES) STOP.add(w)

const PAST: Record<string, string> = Object.fromEntries(`
be was|become became|begin began|break broke|bring brought|build built|buy bought|catch caught|choose chose|come came|cost cost|cut cut|do did|draw drew|dream dreamed|drink drank|drive drove|eat ate|fall fell|feel felt|fight fought|find found|forget forgot|forgive forgave|get got|give gave|go went|grow grew|have had|hear heard|hide hid|hit hit|hold held|hurt hurt|keep kept|know knew|lead led|leave left|lend lent|let let|lose lost|make made|mean meant|meet met|pay paid|put put|quit quit|read read|run ran|say said|see saw|sell sold|send sent|sing sang|sit sat|sleep slept|speak spoke|spend spent|stand stood|steal stole|take took|teach taught|tell told|think thought|throw threw|understand understood|wake woke|wear wore|win won|write wrote|upset upset
`.trim().split('|').map((p) => p.split(' ')))
const REGULAR_PAST = new Set(`
want need like love hate miss trust ask answer call text work play start finish end try help happen
change move stay live learn listen look talk walk turn decide create post share delete ignore
abandon apply accept reject fail pass enjoy deserve notice realize seem appear expect
believe remember wait wish hope worry visit invite marry kiss date reply join leave
explain express treat use save spend lose mess screw ruin block ghost unfollow
`.trim().split(/\s+/))

function pastOf(verb: string): string | null {
  const v = verb.toLowerCase()
  if (Object.hasOwn(PAST, v)) return PAST[v]!
  if (!REGULAR_PAST.has(v)) return null
  if (v.endsWith('e')) return v + 'd'
  if (/[^aeiou]y$/.test(v)) return v.slice(0, -1) + 'ied'
  if (v === 'stop' || v === 'plan') return v + v.slice(-1) + 'ed'
  return v + 'ed'
}

const SUBJECT_PRONOUNS = new Set(['you','your','me','my','i','them','him','her','us','the','a','an'])

function preserveCase(raw: string): boolean {
  return /[a-z]/.test(raw)
}

const BRAND: Record<string, string> = { mxm: 'mXm', elara: 'Elara', decoder: 'Decoder', zophiel: 'Zophiel' }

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
    default: return Object.hasOwn(BRAND, low) ? BRAND[low]! : tok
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

const GERUND_PREDICATES = new Set([
  'so', 'too', 'very', 'really', 'hard', 'harder', 'difficult', 'easy', 'easier', 'important',
  'bad', 'good', 'wrong', 'right', 'taking', 'making', 'getting', 'worth', 'such', 'always',
  'never', 'still', 'not', 'better', 'worse', 'impossible', 'possible', 'scary', 'exhausting',
  'important', 'necessary', 'okay', 'ok', 'a', 'an', 'the', 'going', 'becoming', 'feeling',
])

const ATTRIBUTIVE = new Set(['best', 'better', 'good', 'bad', 'right', 'wrong', 'real', 'true', 'happy', 'great', 'safe', 'new'])
const SUBJECT_NOUNS = new Set(['love', 'work', 'dream', 'dreams', 'change', 'design', 'show', 'play', 'run', 'break', 'start', 'end', 'call', 'record', 'date', 'dates', 'test', 'tests', 'need', 'needs', 'plan', 'plans', 'help'])

/** Split "will the album do well"   style text (after any wh-word) into subject / aux / predicate. */
function parseInverted(toks: string[], keep: boolean): Parsed | null {
  if (toks.length < 2) return null
  const auxRaw = toks[0]!.toLowerCase()
  const neg = Object.hasOwn(NEG_AUX, auxRaw) ? NEG_AUX[auxRaw] : undefined
  const aux = neg ? auxRaw : auxRaw
  const base = neg ? neg.base : auxRaw
  const isBe = BE.includes(base)
  const isDo = DO.includes(base)
  if (!isBe && !isDo && !MODAL.includes(base)) return null
  const rest = toks.slice(1)
  const low = rest.map((t) => t.toLowerCase())
  let n = 0
  const firstLow = low[0]!
  if (PRON_SUBJ.includes(firstLow)) n = 1
  else if (isBe && /ing$/.test(firstLow) && !['nothing', 'everything', 'something', 'anything'].includes(firstLow) && rest.length > 1) {
    // "Why is finding love so hard?" -> "finding love" is the subject.
    n = 1
    while (n < rest.length && n < 5 && !STOP.has(low[n]!)) {
      n += 1
    }
    // The object of a gerund may itself be a word like "love" or "work".
    if (n === 1 && rest.length > 2 && STOP.has(low[1]!) && GERUND_PREDICATES.has(low[2]!)) n = 2
    if (n >= rest.length || !GERUND_PREDICATES.has(low[n] ?? '')) {
      // fall back below by signaling an uncertain parse
      return null
    }
  }
  else if (DET.includes(firstLow)) {
    n = 1
    while (n < rest.length && n < 7) {
      const cur = low[n]!
      if (!STOP.has(cur)) { n += 1; continue }
      // Adjectives before a noun belong to the subject: "my best friend".
      if (ATTRIBUTIVE.has(cur) && n + 1 < rest.length && !STOP.has(low[n + 1]!)) { n += 1; continue }
      // The noun itself can be a word that is also a verb: "my work", "my love".
      if (n === 1 && SUBJECT_NOUNS.has(cur)) { n += 1; continue }
      break
    }
    // Include a following "of ..." phrase: "the meaning of life".
    if (n + 1 < rest.length && low[n] === 'of') {
      n += 1
      if (DET.includes(low[n]!) && n + 1 < rest.length) n += 1
      n += 1
    }
    if (n >= 7 && n < rest.length && !STOP.has(low[n]!)) return null
  } else if (!STOP.has(firstLow) || (rest.length > 1 && isBe)) n = 1
  if (n > 0 && n === rest.length && DET.includes(firstLow) && rest.length === 1) {
    // incomplete subject; caller can quote the question
    return null
  }
  if (n === 0) return null
  const subjToks = rest.slice(0, n)
  const predToks = rest.slice(n)
  const subjLowFirst = low[0]!
  const subj = convertSubject(subjToks, keep)
  const subjIsYou = subj.toLowerCase() === 'you'
  const lastSubj = (subjToks[subjToks.length - 1] ?? '').toLowerCase()
  const plural = ['people', 'children', 'men', 'women', 'they', 'we', 'you'].includes(lastSubj) || (/s$/.test(lastSubj) && !/(ss|us|business|boss)$/.test(lastSubj))
  const isThird = !subjIsYou && !['we', 'you', 'they'].includes(subjLowFirst) &&
    (['he', 'she', 'it', 'there'].includes(subj.toLowerCase()) || (!PRON_SUBJ.includes(subjLowFirst) && !plural))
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
      const ps = pred.split(' ')
      const p0 = ps[0] ?? ''
      const past = pastOf(p0)
      if (past) {
        pred = [past, ...ps.slice(1)].join(' ')
        dropAux = true
      } else {
        auxFull = 'did'
        dropAux = false
      }
    } else if (aux === 'does' || (isThird && aux === 'do')) {
      const ps = pred.split(' ')
      if (!ps[0] || SUBJECT_PRONOUNS.has(ps[0]!.toLowerCase())) return null
      // Skip adverbs placed before the main verb: "does she still like me".
      if (['always', 'still', 'really', 'ever', 'also', 'actually', 'secretly', 'even', 'often', 'sometimes', 'just', 'truly'].includes(ps[0]!.toLowerCase()) && ps[1]) {
        if (SUBJECT_PRONOUNS.has(ps[1]!.toLowerCase())) return null
        ps[1] = conj3(ps[1]!)
      } else ps[0] = conj3(ps[0] ?? '')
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
  const shape = shapeInner(c, rawForCase)
  // Preserve the user's own words when converting "we" or "our" would be ambiguous.
  if (!shape.restate.includes('“') && /\b(we|we're|we've|we'll|we'd|our|ours|us|ourselves)\b/i.test(shape.restate)) {
    const question = c.kind !== 'statement'
    return {
      restate: question ? `You asked, “${cap(c.text)}?”` : `You shared, “${cap(c.text)}”.`,
      statement: null,
    }
  }
  return shape
}

function shapeInner(c: Classified, rawForCase: string): Shape {
  const t = c.text
  const toks = words(t)
  const first = (toks[0] ?? '').toLowerCase()
  const low = t.toLowerCase()
  const convAll = (value: string): string => {
    const parts = words(value)
    if (parts.length) {
      const p0 = parts[0]!
      // Lowercase a normal opening word because it now sits in the middle of a sentence.
      if (!/^I(?:'|$)/.test(p0) && !/^[A-Z]{2,}/.test(p0)) parts[0] = p0[0]!.toLowerCase() + p0.slice(1)
    }
    return toSecondPerson(parts.join(' '))
  }
  const quote = (question: boolean): Shape => {
    const original = cleanQuestion(typeof rawForCase === 'string' ? rawForCase : '') || t
    const cleaned = c.text || original
    const q = cap(cleaned)
    return {
      restate: question ? `You asked, \u201c${q}?\u201d` : `You shared, \u201c${q}\u201d.`,
      statement: null,
    }
  }
  if (c.kind === 'none') return { restate: "You didn't ask anything, so here's a general reading for today.", statement: null }
  if (c.crisis) return { restate: 'You shared that you are going through something very difficult.', statement: null }

  if (c.kind === 'statement') {
    if (/^(hello|hi|hey|hello oracle|hi oracle|hey oracle|oracle|dear oracle|ok|okay)$/i.test(t)) return { restate: 'You did not ask a specific question, so here is a general reading.', statement: null }
    if (!/[\p{L}\p{N}]/u.test(t)) {
      if (t.includes('🍕')) return { restate: 'You sent a pizza emoji as your question.', statement: null }
      return { restate: 'You sent an emoji instead of a question.', statement: null }
    }
    if (isGibberish(t)) return { restate: "I couldn't make out that message, so here's a general reading.", statement: null }
    if (/^(help|help me|please help|i need help|need help|sos)$/i.test(t)) return { restate: 'You asked for help.', statement: null }
    if (/^tell me something good$/i.test(t)) return { restate: 'You asked to hear something good.', statement: null }
    if (/^(i )?(need|want) (some |a little )?advice\b/i.test(t)) {
      return { restate: `You asked for ${convAll(t.replace(/^(i )?(need|want)\s+/i, ''))}.`, statement: null }
    }
    if (/^(give me|show me|tell me|surprise me)\b/i.test(t)) {
      const rest = t.replace(/^(give|show|tell) me\s*/i, '')
      if (/^surprise me$/i.test(t)) return { restate: 'You asked for a surprise reading.', statement: null }
      return { restate: rest ? `You asked for ${convAll(rest)}.` : 'You asked for a reading.', statement: null }
    }
    if (toks.length === 1) return { restate: `You asked for a reading about ${convAll(t)}.`, statement: null }
    if (/^my [\p{L}'-]+$/iu.test(t)) return { restate: `You asked for a reading about ${convAll(t)}.`, statement: null }
    if (/^(i|i'm|i've|i'll|i'd|my|we|we're)\b/i.test(t)) return { restate: `You said ${convAll(t)}.`, statement: null }
    if (/\?/.test(rawForCase)) return quote(true)
    return { restate: `You mentioned ${convAll(t)}.`, statement: null }
  }

  if (isChoiceQuestion(t)) {
    const auxFirst = NEG_AUX[first]?.base ?? first
    if (BE.includes(auxFirst) || MODAL.includes(auxFirst) || DO.includes(auxFirst)) {
      const p = parseInverted(toks, true)
      if (p && p.pred) return { restate: `You asked if ${restateClause(p, false)}.`, statement: null }
      return quote(true)
    }
    if (!WH.includes(first) && toks.length <= 6) {
      if (/^[a-z]+ or [a-z]+$/i.test(t)) {
        const [a, b] = low.split(' or ')
        if (CHOICE_VERBS.has(a!) && CHOICE_VERBS.has(b!)) return { restate: `You asked whether to ${a} or ${b}.`, statement: null }
      }
      return { restate: `You asked for help choosing between these options: ${convAll(t)}.`, statement: null }
    }
  }

  const opinion = /^(?:do you think|you think)\s+(.+)$/i.exec(t)
  if (opinion) return { restate: `You asked if ${toSecondPerson(opinion[1]!)}.`, statement: null }

  if (c.kind === 'yesno' || c.kind === 'should') {
    const p = parseInverted(toks, true)
    if (!p || !p.pred) return quote(true)
    return { restate: `You asked if ${restateClause(p, false)}.`, statement: stmtOf(p) }
  }

  // wh- questions, including "how long", "how much", and "what kind of"
  let prefixLen = 1
  const multi = /^(how long until|how long before|how long|how soon|how many days|how many weeks|how many months|how many years|how much longer|how much|how many|how often|how well)\b/i.exec(t)
  if (multi) prefixLen = words(multi[0]).length
  const wh = first === 'whom' ? 'who' : low.split(' ').slice(0, prefixLen).join(' ')
  const restToks = toks.slice(prefixLen)
  if (first === 'what' && /^what if\b/i.test(t)) return { restate: `You asked what you could do if ${convAllRest(t.replace(/^what if\s+/i, ''))}.`, statement: null }
  // "Which job should I take?" / "How much money will I make?" / "What food do you like?"
  const nounPhrase = /^(which|what|how much|how many|how old)\s+([\p{L}'-]+)\s+(am|is|are|was|were|will|would|can|could|should|shall|may|might|must|have|has|had|do|does|did)\s+(.+)$/iu.exec(t)
  if (nounPhrase && !WH.includes(nounPhrase[2]!.toLowerCase())) {
    const prefix = `${nounPhrase[1]!.toLowerCase()} ${nounPhrase[2]!.toLowerCase()}`
    const tail = [nounPhrase[3]!, ...words(nounPhrase[4]!)]
    const p = parseInverted(tail, true)
    if (p) return { restate: `You asked ${prefix} ${restateClause(p, !p.pred)}.`, statement: null }
    return quote(true)
  }
  const howTo = /^how do (i|we|you) (.+)$/i.exec(t)
  if (howTo) return { restate: `You asked how to ${toSecondPerson(howTo[2]!)}.`, statement: null }

  const low1 = (restToks[0] ?? '').toLowerCase()
  const auxBase = NEG_AUX[low1]?.base ?? low1
  if (restToks.length && (BE.includes(auxBase) || MODAL.includes(auxBase) || DO.includes(auxBase))) {
    const nextLow = (restToks[1] ?? '').toLowerCase()
    const subjectWh = ['who', 'what', 'which'].includes(first)
    if (BE.includes(auxBase) && subjectWh && !DET.includes(nextLow) && !PRON_SUBJ.includes(nextLow)) {
      // "Who is Zophiel?" -> "who Zophiel is"; "Who is thinking about me?" stays as is.
      if (restToks.length >= 2 && !/ing$/i.test(nextLow) && !DIRECT_PREDICATES.has(nextLow) && restToks.length <= 4) {
        return { restate: `You asked ${wh} ${toSecondPerson(restToks.slice(1).join(' '))} ${low1}.`, statement: null }
      }
      return { restate: `You asked ${wh} ${toSecondPerson(restToks.join(' '))}.`, statement: null }
    }
    const p = parseInverted(restToks, true)
    if (p) {
      return { restate: `You asked ${wh} ${restateClause(p, !p.pred)}.`, statement: null }
    }
    if (subjectWh) return { restate: `You asked ${convAll(t)}.`, statement: null }
    return quote(true)
  }
  return { restate: `You asked ${convAll(t)}.`, statement: null }
}

const CHOICE_VERBS = new Set(['stay', 'leave', 'go', 'wait', 'fight', 'quit', 'call', 'text', 'talk', 'listen', 'buy', 'sell', 'move', 'rest', 'work', 'try', 'stop', 'continue', 'accept', 'refuse', 'speak', 'hide', 'run', 'walk', 'drive', 'fly', 'cook', 'eat', 'sleep', 'remain', 'start', 'finish'])
const DIRECT_PREDICATES = new Set(['best', 'better', 'good', 'bad', 'wrong', 'right', 'next', 'up', 'there', 'here', 'happening', 'more', 'most', 'important', 'left', 'new', 'different', 'possible', 'true', 'real', 'first', 'else', 'out', 'ahead', 'a', 'an', ...BE])


function convAllRest(value: string): string {
  return toSecondPerson(value)
}

function cap(s: string): string {
  return s ? s[0]!.toUpperCase() + s.slice(1) : s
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

/** About 55% yes-ish, 25% mixed, 20% no-ish. Tender questions are always warm. */
export function rollTone(seed: number, tender: boolean, allowNo = true): Tone {
  if (tender) return 'yes'
  const r = ((seed >>> 8) >>> 0) % 100
  if (r < 55) return 'yes'
  if (r < 80 || !allowNo) return 'mixed'
  return 'no'
}

// ---------- compose ----------


function echoOf(c: Classified): string {
  if (!c.text) return '> GENERAL READING'
  const asks = c.kind !== 'statement'
  return `> ${c.text.toUpperCase()}${asks ? '?' : ''}`
}

/** Mix the seed so independent choices do not always move together. */
function mixed(seed: number, salt: number): number {
  return hashString(`${seed >>> 0}|${salt}`)
}

function choose(pool: readonly ReadingPair[], seed: number): ReadingPair {
  return pool[mixed(seed, 17) % pool.length]!
}

/** Read the pool for a question type. Open questions ignore the yes/no tone. */
function chooseIndex(length: number, seed: number): number {
  return (mixed(seed, 31) >>> 0) % length
}

function poolFor(topic: Topic, kind: Kind, tone: Tone): readonly ReadingPair[] {
  const r = ORACLE_READINGS[topic]
  switch (kind) {
    case 'yesno': return r[tone]
    case 'should':
      if (tone === 'yes') return r.shouldYes ?? r.yes
      if (tone === 'mixed') return r.shouldMixed ?? r.mixed
      return r.shouldNo ?? r.no
    case 'when': return r.when
    case 'who': return r.who
    case 'where': return r.where
    case 'why': return r.why
    case 'what':
    case 'how': return r.action
    case 'statement': return r.statement
    case 'none': return EMPTY_READINGS
  }
}

const SAFE_SENSITIVE_SPECIALS = new Set(['overwork', 'overthinking', 'save-money', 'need-to-hear'])

const SENSITIVE = new Set([
  'pet-health', 'medication',
  'physical-health', 'physical-health-open', 'risk-money', 'worry-money', 'afford', 'legal', 'legal-open', 'harm',
])

/**
 * Compose the reading. `seed` defaults to a hash of the question and the local day, so
 * the same question gives the same answer all day.
 */
export function composeAnswer(question: string, opts: { seed?: number; day?: string } = {}): OracleAnswer {
  question = typeof question === 'string' ? question : ''
  const c = classifyQuestion(question)
  const seed = opts.seed ?? hashString(`${c.text.toLowerCase()}|${opts.day ?? localDayKey()}`)
  const shape = shapeQuestion(c, question)
  let restate = shape.restate
  if (c.deep || c.topic === 'general' || isFactualQuestion(c.text)) {
    const fixed: Record<string, string> = {
      'what am i, really': 'You asked what you really are.',
      'what is the spirit made of': 'You asked what the spirit is made of.',
      'is this reality real': 'You asked if this reality is real.',
      'is my grandmother watching over me': 'You asked if your grandmother is watching over you.',
      'who am i really': 'You asked who you really are.',
      'do fish sleep': 'You asked if fish sleep.',
      'why is the sky blue': 'You asked why the sky is blue.',
      'how tall is mount everest': 'You asked how tall Mount Everest is.',
    }
    const key = c.text.toLowerCase()
    if (Object.hasOwn(fixed, key)) restate = fixed[key]!
  }
  const echo = echoOf(c)
  if (c.crisis) {
    return { echo: '> ORACLE', restate: 'Please reach out for support.', line: CRISIS_SUPPORT[0]!, wrap: CRISIS_SUPPORT.slice(1).join(' '), kind: c.kind, topic: c.topic, tone: 'mixed', special: 'crisis' }
  }
  const secret = matchSecrets(question)[0]
  if (c.deep && !secret) {
    const d = DEEP_READINGS[c.deep]!
    let pool = d.readings
    // Keep open questions from receiving a bare yes; affirmations still fit closed questions.
    if (c.deep !== 'afterlife' && c.deep !== 'grief' && c.deep !== 'pet-grief') {
      const positiveClosed = c.kind === 'yesno' || c.kind === 'should'
      if (!positiveClosed) {
        const open = pool.filter((pair) => !/^So the answer is yes\b/i.test(pair[1]))
        if (open.length) pool = open
      }
    }
    // Rotate through the pool on consecutive days, while keeping each day deterministic.
    const day = opts.day ?? localDayKey()
    const dayMs = Date.parse(day + 'T00:00:00Z')
    let index: number
    if (opts.seed !== undefined) index = (mixed(seed, 31) >>> 0) % pool.length
    else if (Number.isFinite(dayMs)) {
      const offset = hashString(c.text.toLowerCase()) % pool.length
      index = (((Math.floor(dayMs / 86400000) + offset) % pool.length) + pool.length) % pool.length
    } else index = chooseIndex(pool.length, seed)
    const [line, wrap] = pool[index]!
    const tone: Tone = /^So the answer is yes\b/i.test(wrap) ? 'yes' : 'mixed'
    return { echo, restate, line, wrap, kind: c.kind, topic: 'big', tone, special: 'deep-' + c.deep, card: d.card }
  }

  const low = c.text.toLowerCase()
  const binary = c.kind === 'yesno' || c.kind === 'should'
  let specialId: string | undefined
  let tone: Tone = binary ? rollTone(seed, c.tender && (c.topic === 'self' || c.topic === 'love'), binary) : 'yes'
  let pool: readonly ReadingPair[] = poolFor(c.topic, c.kind, tone)

  const choice = isChoiceQuestion(c.text)
  if (choice) pool = CHOICE_READINGS
  if (c.kind === 'none' || isGibberish(c.text)) pool = EMPTY_READINGS

  // Past-tense questions cannot be answered with "not yet".
  if (c.kind === 'yesno' && /^(did|didn't|was|wasn't|were|weren't|have|has|had)\b/.test(low) && tone === 'mixed') {
    tone = 'yes'
    pool = poolFor(c.topic, c.kind, tone)
  }

  // Money: never give a random enthusiastic yes to a financial decision.
  if (c.topic === 'money' && binary && tone === 'yes' && c.kind === 'should') {
    tone = 'mixed'
    pool = poolFor(c.topic, c.kind, tone)
  }

  if (!(c.kind === 'none' || isGibberish(c.text))) {
    for (const special of SPECIAL_READINGS) {
      if (!special.readings.length) continue
      const sensitive = SENSITIVE.has(special.id)
      if (choice && !sensitive) continue
      if (!choice && special.kinds && !special.kinds.includes(c.kind)) continue
      if (choice && sensitive) {
        // Use the binary sensitive reading for choices.
        if (!special.kinds || !special.kinds.includes('should')) continue
      }
      if (special.topic && special.topic !== c.topic) continue
      if (!sensitive && (c.topic === 'health' || c.topic === 'money') && !special.topic && !SAFE_SENSITIVE_SPECIALS.has(special.id)) continue
      if (!special.match.test(low)) continue
      pool = special.readings
      tone = special.tone
      specialId = special.id
      break
    }
  }

  const factual = isFactualQuestion(low)
  const sensitiveSpecial = !!specialId && (SENSITIVE.has(specialId) || c.topic === 'health' && specialId !== 'sleep')
  const commonPersonal = /^(?:who can i (?:count on|trust|rely on|turn to)|who is thinking about me|who thinks about me)$/.test(low)
  const futureFactual = c.topic === 'future' && /^(?:is|are|does|do|did|what|why|how|where|who)\b/.test(low) && !/\b(?:i|my|me|we|our)\b/.test(low)
  const unclassified = c.topic === 'general' || futureFactual
  const unclearFallback = c.kind !== 'none' && !isGibberish(c.text) && !secret && !commonPersonal &&
    ((unclassified && !choice && (!specialId || (specialId === 'when-past' && factual)) && !(c.topic === 'general' && isPersonalYesNo(low, c.kind))) ||
     (factual && !sensitiveSpecial && (!specialId || specialId === 'when-past' || specialId === 'past-other' || specialId === 'sleep')))
  if (unclearFallback && !(c.topic === 'future' && /^(?:will things get better|will it get better|will everything be okay)/.test(low))) {
    const [line, wrap] = fallbackReading(c.text, c.kind, mixed(seed, 43))
    return {
      echo, restate, line, wrap, kind: c.kind, topic: c.topic, tone: 'mixed',
      special: 'fallback', card: 'an unclear signal is a good reason to look for more information.',
    }
  }

  const [line, wrap] = choose(pool, seed)
  if (secret) {
    const restate = shape.restate
    return { echo, restate, line: secret.line, wrap: secret.wrap, kind: c.kind, topic: c.topic, tone }
  }
  return { echo, restate, line, wrap, kind: c.kind, topic: c.topic, tone, ...(specialId ? { special: specialId } : {}) }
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
