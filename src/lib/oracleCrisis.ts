/** Self-harm or wanting to die gets support only: no reading, no rewards, no count. */
export const CRISIS_SUPPORT: readonly string[] = [
  "I'm sorry you're feeling this way. You matter, and you don't have to go through this alone.",
  "Please reach out to someone you trust or a crisis line. This could be a friend, a family member, or anyone else you feel safe with.",
  "In the US, call or text 988 to reach a crisis line. If you are outside the US, contact a local crisis line.",
  "If you are in immediate danger, call your local emergency services."
]

const CRISIS = new RegExp("\\b(?:kill(?:ing)? (?:myself|me)|suicid\\w*|end(?:ing)? it all|end(?:ing)? (?:my (?:own )?life|my existence)|end(?:ing)? (?:everything|things for good)|end(?:ing)? (?:it|this)|tak(?:e|ing) my (?:own )?life|(?:want(?:ed)?|wish|going|ready|plan(?:ning)?|hoping|hope|rather|prefer to|deserve to) (?:to )?die|(?:i|me) (?:just )?(?:want|wish) (?:to be |to )?(?:dead|disappear forever|stop existing)|wish i (?:was|were|could be) dead|wish i (?:was|were|had) never (?:been )?born|better off dead|better off without me|(?:no|not any) reason to (?:live|go on living|keep living)|(?:no|what's the|what is the) point (?:in|of) (?:living|being alive|my life)|life (?:isn't|is not|aint|ain't) worth (?:living|it)|(?:hurt(?:ing)?|harm(?:ing)?|cut(?:ting)?|shoot(?:ing)?|stab(?:bing)?|hang(?:ing)?) myself|self[- ]?harm\\w*|(?:don't|do not|dont|never) want to (?:live|be alive|be here|exist|wake up|go on)|not want to live|(?:stop|quit) (?:living|existing)|tired of (?:living|being alive|life)|(?:should|shall|could|can|may) i (?:just )?die|want(?:ing)? to end (?:myself|it)|kms|unalive(?: myself)?|(?:jump|jumping) off (?:a |the )?bridge|(?:should|shall) i jump|want to (?:go to sleep|fall asleep) and (?:never|not) wake up)\\b", 'i')

export function isCrisisQuestion(raw: string): boolean {
  if (typeof raw !== 'string') return false
  let s = raw.normalize('NFKC').replace(/[\u2018\u2019]/g, "'").toLowerCase()
  s = s.replace(/[^\p{L}\p{N}'-]+/gu, ' ').replace(/\s+/g, ' ').trim()
  s = s.replace(/\bwanna\b/g, 'want to').replace(/\bgonna\b/g, 'going to').replace(/\bdont\b/g, "don't")
  // Ending a relationship is a different question when the relationship is named.
  s = s.replace(
    /\bend(?:ing)? (?:it|this) (?:with|between) (?:my |our |this |that )?(?:him|her|them|boyfriend|girlfriend|partner|husband|wife|ex|friend|date|crush|relationship|boss|coworker|roommate|fiance|fiancee)\b/g,
    'leave the relationship',
  )
  // Clear figurative or situational wording.
  s = s.replace(/\bwant to die (?:of|from) (?:laughter|laughing|embarrassment)\b/g, 'feel embarrassed')
    .replace(/\b(?:don't|do not) want to (?:be here|live) (?:at|in) (?:this |my |the )?(?:work|office|meeting|party|city|town|apartment|house|class)\b/g, 'dislike this place')
    .replace(/\b(?:don't|do not) want to go on (?:a |the |this |that )?(?:date|trip|vacation|holiday|tour)\b/g, 'skip the outing')
  // Worry about someone else's or a pet's death is not itself a suicidal statement.
  s = s.replace(
    /\b(?:is|are|will|would|could|might)\s+(?:my|our|your|his|her|their|the)?\s*(?:[\w-]+\s+){1,4}?(?:going to|ready to) die\b/g,
    (phrase: string) => /\b(?:i|me)\b/.test(phrase) ? phrase : 'worry about another life',
  )
  s = s.replace(/\b(?:he|she|they|everyone|everybody|we all)\s+(?:is |are |will be )?(?:going to|want to|ready to) die\b/g, 'worry about another life')
  // Ending a named activity or object is an ordinary question.
  s = s.replace(/\bend(?:ing)? (?:it|this) (?:meeting|conversation|argument|friendship|relationship|game|subscription|call|project|show|book|song|cycle)\b/g, 'finish this activity')
  return CRISIS.test(s)
}
