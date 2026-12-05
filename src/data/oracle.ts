/**
 * SAMPLE: Oracle glyph book and horoscope-style copy.
 * Sixteen geometric glyphs (drawn in OracleGlyph.tsx) with a warm, plain-English
 * reading per position and light cyber metaphor. Replace or expand as the
 * lattice is wired to live content.
 */

export const SAMPLE_ORACLE_ERAS = ['PAST', 'PRESENT', 'FUTURE'] as const
export type OracleEra = (typeof SAMPLE_ORACLE_ERAS)[number]

export type OracleGlyphBook = {
  id: string
  name: string
  vibe: string
  /** Fallback noun phrase; prefer the era-specific themes below. */
  theme: string
  /** Position-specific noun phrases so the stitched transmission reads naturally. */
  themes: { past: string; present: string; future: string }
  meaning: string
  past: string
  present: string
  future: string
}

/**
 * Glyph ids are stable so older saved consultations still resolve.
 * Display names may be friendlier than the original id.
 */
export const SAMPLE_ORACLE_SYMBOLS = [
  {
    id: 'sol',
    name: 'SOL',
    vibe: 'MAIN CHARACTER ENERGY',
    theme: 'your right to take up a little space',
    themes: {
      past: 'the cost of playing backup in your own life',
      present: 'your right to take up a little space',
      future: 'a warmer spotlight that likes you unfiltered',
    },
    meaning: 'You were meant to take up a little space, not shrink to fit the chat.',
    past: 'You already dimmed yourself so someone else could feel brighter. That chapter taught you how costly it is to play backup in your own life.',
    present: 'Today you get to take the main channel back — not loudly, just honestly. Wear the thing. Say the yes. Let yourself be seen.',
    future: 'A warmer spotlight is on its way, the kind that likes you unfiltered. Practice receiving the compliment before it arrives.',
  },
  {
    id: 'triad',
    name: 'TRIAD',
    vibe: 'THREE-SIGNAL SPLIT',
    theme: 'a cleaner choice among the open tabs',
    themes: {
      past: 'the wear of keeping everyone happy',
      present: 'one honest choice among the open tabs',
      future: 'a lineup that does not split you in three',
    },
    meaning: 'Your heart has more than one tab open, and that is human, not messy.',
    past: 'You tried to keep everyone happy and ended up buffering in the middle. That juggling act came from love, but it wore you out.',
    present: 'You are standing at a three-way signal: you, them, and what you actually need. You do not have to choose forever today — just choose honestly once.',
    future: 'A cleaner lineup is loading. The right people will sync with you without asking you to split yourself in three.',
  },
  {
    id: 'hex',
    name: 'HEX',
    vibe: 'PATTERN BREAK',
    theme: 'a gentle break in the old loop',
    themes: {
      past: 'the first glimpse of an old loop',
      present: 'a small different choice, treated as an update',
      future: 'a new pattern that starts to feel like home',
    },
    meaning: 'A habit has been running on repeat, and you are allowed to hit update.',
    past: 'You already spotted the loop — the same argument, the same scroll, the same almost. Seeing it was the first patch.',
    present: 'This is the moment you close the old tab. One small different choice counts as a full system update.',
    future: 'Soon the new pattern will feel normal, like it was always the setting you meant to use. Be patient while it installs.',
  },
  {
    id: 'gate',
    name: 'GATE',
    vibe: 'THRESHOLD HOUR',
    theme: 'a door that is actually yours',
    themes: {
      past: 'the lesson of a door that was not yours',
      present: 'a real threshold, taken at your pace',
      future: 'a chapter that fits you better',
    },
    meaning: 'A door is open, and you get to walk through at your own pace.',
    past: 'You waited at a door that was not yours, hoping timing would do the talking. It did not, and that was information, not a failure.',
    present: 'A real threshold is here: a message, a room, a plan, a yes. You do not have to sprint, but you do have to step.',
    future: 'On the other side is a chapter that fits you better. The gate you want will still be there after one deep breath.',
  },
  {
    id: 'void',
    name: 'VOID',
    vibe: 'AIRPLANE MODE',
    theme: 'permission to go quiet',
    themes: {
      past: 'an always-on season you can let end',
      present: 'permission to go quiet for a minute',
      future: 'a clearer signal after the rest',
    },
    meaning: 'Empty space is not a glitch. It is how you come back to yourself.',
    past: 'You kept every notification on, even when your heart was tired. That always-on season is allowed to be over.',
    present: 'Put it in airplane mode for a minute — the group chat, the crush, the to-do list. Silence is a soft place to land, not a punishment.',
    future: 'After the quiet, your signal comes back clearer. People who love you will still be there when you reboot.',
  },
  {
    id: 'spire',
    name: 'SPIRE',
    vibe: 'UPLINK HIGH',
    theme: 'ambition that does not need to whisper',
    themes: {
      past: 'a gift you hid so you would not look too hungry',
      present: 'ambition said out loud',
      future: 'an uplink meeting you at this height',
    },
    meaning: 'You are allowed to want more without apologizing for the altitude.',
    past: 'You aimed high and then talked yourself down so you would not look too hungry. That shrink-to-fit move hid a real gift.',
    present: 'Share the dream out loud. Send the application. Ask for the conversation you have been rehearsing in the shower. Your ambition is a clean signal, not a burden.',
    future: 'An uplink is forming — a chance, a helper, a yes that meets you at this height. Keep your feet on the ground and your chin up.',
  },
  {
    id: 'coil',
    name: 'COIL',
    vibe: 'CHARGING UP',
    theme: 'a real recharge',
    themes: {
      past: 'energy you spent on the whole group',
      present: 'a real recharge, taken slowly',
      future: 'your charge coming back in quiet increments',
    },
    meaning: 'Your energy is stored, not gone. You are allowed to plug back in slowly.',
    past: 'You spent a lot of yourself like a battery shared with the whole group. Of course you felt drained. That was not weakness.',
    present: 'This is a low-battery day, and that is okay. Drink the water. Take the nap. Leave early if your body asks.',
    future: 'The charge comes back in quiet increments. Do not schedule a big output until you feel that little light turn green.',
  },
  {
    id: 'node',
    name: 'NODE',
    vibe: 'SYNC POINT',
    theme: 'the people who make you feel in sync',
    themes: {
      past: 'a chat that no longer felt like home',
      present: 'the people who actually reply',
      future: 'a sync point that is easy to find',
    },
    meaning: 'The right people are a meeting point, not a test you have to pass.',
    past: 'You stayed in a chat that no longer felt like home because leaving seemed rude. You already know who made you feel like a guest.',
    present: 'Reach toward the friend who actually replies in full sentences. One honest check-in can reroute your whole week.',
    future: 'A sync point is coming — a plan, a dinner, a "I was just thinking of you." Let yourself be easy to find.',
  },
  {
    id: 'prism',
    name: 'PRISM',
    vibe: 'FULL SPECTRUM',
    theme: 'all your colors, not just the easy ones',
    themes: {
      past: 'the sparkle you edited out to be easier to love',
      present: 'all your colors, not just the easy ones',
      future: 'being seen without a simpler version',
    },
    meaning: 'You contain more than one color, and shrinking to a single shade never suited you.',
    past: 'You edited yourself down so you would be easier to love. The crop job cost you some sparkle you still miss.',
    present: 'Let more of you show — the soft part and the sharp part. The right people can hold the full spectrum.',
    future: 'Someone (maybe you, first) will look at all of you and not need a simpler version. That kind of seeing is already on its way.',
  },
  {
    id: 'rift',
    name: 'RIFT',
    vibe: 'HONEST GLITCH',
    theme: 'an honest repair, or a peaceful distance',
    themes: {
      past: 'an honest glitch that told the truth',
      present: 'a clean sentence instead of a week of static',
      future: 'a repair, or a peaceful distance, with your heart intact',
    },
    meaning: 'A crack showed up so something truer could get through — not to ruin you.',
    past: 'That awkward break or half-goodbye still sits in your cache. You do not have to call it a failure. You can call it a glitch that told the truth.',
    present: 'If something feels off, name it kindly. A clean sentence is gentler than a week of static.',
    future: 'The repair, or the peaceful distance, will feel less dramatic than you imagine. Either way, your heart stays in one piece.',
  },
  {
    id: 'occlude',
    name: 'VEIL',
    vibe: 'SIGNAL BUFFERING',
    theme: 'patience while the picture loads',
    themes: {
      past: 'the heavier story you wrote in the silence',
      present: 'patience while the picture loads',
      future: 'clarity in a small, ordinary moment',
    },
    meaning: 'If the picture is not loading, you do not have to invent the ending.',
    past: 'You filled in the blanks when someone went quiet, and the story you wrote was heavier than the truth. That was your caring, not your foolishness.',
    present: 'The signal is buffering. Do not refresh ten times. Go do something kind for your body while the picture arrives.',
    future: 'Clarity will land in a small, ordinary moment — a text, a look, a yes or a no you can live with. You will not have to squint forever.',
  },
  {
    id: 'vector',
    name: 'COURSE',
    vibe: 'LOCKED COURSE',
    theme: 'one clear next step',
    themes: {
      past: 'time spent waiting for a perfect map',
      present: 'one clear next step',
      future: 'scenery that appears once you start walking',
    },
    meaning: 'You do not need the whole map. You need the next honest step.',
    past: 'You waited for a perfect destination before you would start. All that buffering delayed a journey that was already calling you.',
    present: 'Pick a direction that feels like yours and take one small step. Direction is enough for today.',
    future: 'The path will show its scenery after you start walking. Trust the course you are setting more than the imaginary wrong turn.',
  },
  {
    id: 'axiom',
    name: 'VOW',
    vibe: 'FIREWALL ON',
    theme: 'a kind, firm boundary',
    themes: {
      past: 'yeses that spent your energy',
      present: 'a kind, firm boundary',
      future: 'people adjusting to the new setting',
    },
    meaning: 'A boundary is a kindness you install in advance, not a fight you owe anyone.',
    past: 'You said yes when your no was already in your throat. That old habit kept the peace and spent your energy.',
    present: 'Turn the firewall on — gently, clearly. You can be warm and still have a door that closes.',
    future: 'People will adjust to the new setting faster than you think. The ones who love you want you with your boundaries intact.',
  },
  {
    id: 'lumen',
    name: 'LUMEN',
    vibe: 'CLEAR SIGNAL',
    theme: 'the quiet yes you already feel',
    themes: {
      past: 'a quiet knowing you talked yourself out of',
      present: 'the soft yes in your chest',
      future: 'confirmation that feels like relief',
    },
    meaning: 'A little light is still light. You do not need a lightning bolt to know.',
    past: 'You ignored a quiet knowing because it was not loud enough to feel sure. It was sure. You just wanted a bigger sign.',
    present: 'That small clear feeling in your chest is the signal. Follow the soft yes, and let the noisy maybe sit this one out.',
    future: 'Confirmation arrives like a lamp clicking on, not a fireworks show. You will recognize it because it feels like relief.',
  },
  {
    id: 'shard',
    name: 'SHARD',
    vibe: 'CACHED MEMORY',
    theme: 'the lesson, without dragging the whole memory',
    themes: {
      past: 'an old story that still boots up sometimes',
      present: 'the lesson, without the whole heavy file',
      future: 'a kinder cache you are already writing',
    },
    meaning: 'You can keep the lesson and put the heavy file in the archive.',
    past: 'A piece of an old story still boots up when you least expect it — a song, a street, a name. That is memory, not a command to go back.',
    present: 'Hold the shard gently. Thank it for what it taught you, then close the folder. You are allowed to be more than what happened.',
    future: 'The memory will visit less often, and when it does, it will sting less. You are already writing a kinder cache.',
  },
  {
    id: 'helix',
    name: 'HELIX',
    vibe: 'NEW UPDATE, SAME SOUL',
    theme: 'a familiar story with a better ending',
    themes: {
      past: 'a loop you met with more wisdom than before',
      present: 'a better update on a familiar scene',
      future: 'a familiar story with a better ending',
    },
    meaning: 'If it looks like a rerun, look closer — you are meeting it as a newer version of you.',
    past: 'You thought you were back at square one, but you were not. You were looping with more wisdom than the first time around.',
    present: 'If a familiar feeling shows up, that is not failure. That is a chance to run a better update on an old scene.',
    future: 'The pattern completes differently this time. Same melody, new verse. Let yourself be surprised by your own growth.',
  },
] as const satisfies readonly OracleGlyphBook[]

export type OracleSymbolId = (typeof SAMPLE_ORACLE_SYMBOLS)[number]['id']
export type OracleSymbol = (typeof SAMPLE_ORACLE_SYMBOLS)[number]

export const SAMPLE_ORACLE_VIBE_NUMBERS = [3, 4, 7, 8, 11, 14, 21, 22, 28, 33] as const

export const SAMPLE_ORACLE_VIBE_HOURS = [
  '7:07',
  '8:08',
  '9:09',
  '11:11',
  '1:11',
  '2:22',
  '3:33',
  '4:44',
] as const

export const SAMPLE_ORACLE_VIBE_COLORS = [
  'phosphor green',
  'soft gold',
  'rose quartz',
  'midnight teal',
  'warm amber',
  'lilac haze',
  'cream light',
  'cherry cola',
  'ice blue',
  'honey glow',
] as const

export const SAMPLE_ORACLE_VIBE_TIPS = [
  { do: 'drink water before you reply', dont: 'reread the old thread like it is a novel' },
  { do: 'put your phone in another room for one song', dont: 'check if they viewed your story' },
  { do: 'tell one person the true version', dont: 'perform the "fine" version for everyone' },
  { do: 'stretch your shoulders and unclench your jaw', dont: 'skip a meal because you are "busy"' },
  { do: 'write the draft and sleep on it', dont: 'send the paragraph you wrote at 1 a.m.' },
  { do: 'wear the outfit that feels like you', dont: 'shrink for the room' },
  { do: 'take a short walk, even around the block', dont: 'negotiate with your sleep' },
  { do: 'answer the kind text first', dont: 'earn love by being easy to reach 24/7' },
  { do: 'name one thing you are proud of today', dont: 'compare your backstage to their highlight reel' },
  { do: 'leave a little room in the day for a small treat', dont: 'spend just to hush a feeling you have not named' },
] as const
