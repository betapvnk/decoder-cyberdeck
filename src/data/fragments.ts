/**
 * 12 Core Fragments — Oracle database.
 * Visual + essence are verbatim from the locked spec; readings and vibe tags
 * are horoscope-style derivations. Add new fragments to CORE_FRAGMENTS later
 * (stable string ids) without changing the spread assembler.
 */

export const SAMPLE_ORACLE_ERAS = ['PAST', 'PRESENT', 'FUTURE'] as const
export type OracleEra = (typeof SAMPLE_ORACLE_ERAS)[number]

export type CoreFragment = {
  id: string
  number: number
  name: string
  /** Verbatim visual from the Core Fragments spec. */
  visual: string
  /** Verbatim essence from the Core Fragments spec. */
  essence: string
  vibe: string
  /** Fallback noun phrase for stitched transmissions. */
  theme: string
  /** Position-specific noun phrases so the transmission reads naturally. */
  themes: { past: string; present: string; future: string }
  meaning: string
  past: string
  present: string
  future: string
}

export const CORE_FRAGMENTS = [
  {
    id: 'staff',
    number: 1,
    name: 'THE STAFF',
    visual: 'Clean vertical metal column.',
    essence: 'stability, spine, the frame that holds. Things are more solid than they feel.',
    vibe: 'SOLID FRAME',
    theme: 'a frame that is more solid than it feels',
    themes: {
      past: 'a spine you had before you trusted it',
      present: 'a frame that is more solid than it feels',
      future: 'a steadier hold already coming into view',
    },
    meaning: 'The Staff: lean on the routines and people that help you feel steady.',
    past: 'Your routines and the people around you helped you through earlier challenges.',
    present: 'Rely on your usual routines and supportive people to keep today steady.',
    future: 'The habits you build now will help you feel more secure in the days ahead.',
  },
  {
    id: 'wing',
    number: 2,
    name: 'THE WING',
    visual: 'Single industrial wing, edges sharp, one side only.',
    essence: 'lift that is incomplete, movement that still needs a counterpart, potential that hasn’t fully engaged.',
    vibe: 'INCOMPLETE LIFT',
    theme: 'potential that still needs its counterpart',
    themes: {
      past: 'a lift you started with only one wing',
      present: 'potential that still needs its counterpart',
      future: 'the other half of the wing clicking in',
    },
    meaning: 'The Wing: you do not have to do everything alone. Accept help when you need it.',
    past: 'You once tried to handle too much by yourself, and asking for help would have made it easier.',
    present: 'You have made a start. Consider asking someone you trust to help with the next step.',
    future: 'You may meet someone whose skills or ideas complement your own.',
  },
  {
    id: 'vein',
    number: 3,
    name: 'THE VEIN',
    visual: 'Red organic line cutting through metal.',
    essence: 'the live current, the pressure that wants to move, the thing that cannot be ignored.',
    vibe: 'LIVE CURRENT',
    theme: 'pressure that wants a clean path',
    themes: {
      past: 'a current you tried to route around',
      present: 'pressure that wants a clean path',
      future: 'a live wire that finally has somewhere to go',
    },
    meaning: 'The Vein: take a moment to notice what matters most to you today.',
    past: 'Something important to you has been waiting for your attention.',
    present: 'If you have something important to say, find a calm and respectful way to say it.',
    future: 'Once you act on what matters to you, you may feel more motivated.',
  },
  {
    id: 'circle',
    number: 4,
    name: 'THE CIRCLE',
    visual: 'Closed geometric ring, seamless.',
    essence: 'a loop, a boundary that is complete, something repeating or contained.',
    vibe: 'CLOSED LOOP',
    theme: 'a complete boundary, or a cycle asking to be seen',
    themes: {
      past: 'a ring you kept walking because it felt complete',
      present: 'a boundary that is already whole, or a cycle asking to be seen',
      future: 'a loop that loosens, or becomes a clean container',
    },
    meaning: 'The Circle: it is okay to set boundaries and make time for yourself.',
    past: 'You have spent some time repeating the same routine or returning to the same thoughts.',
    present: 'Notice which habits are helping you and which ones you would like to change.',
    future: 'You can let go of a routine that no longer helps and keep what still works.',
  },
  {
    id: 'fracture',
    number: 5,
    name: 'THE FRACTURE',
    visual: 'Metal cracked, red showing through the break.',
    essence: 'the break that reveals what’s underneath, pressure that has already found a weak point.',
    vibe: 'BREAK REVEALED',
    theme: 'a break that shows what is underneath',
    themes: {
      past: 'a crack that already showed you the truth underneath',
      present: 'pressure that has found a weak point, and wants honesty',
      future: 'a break that lets the light in once it is named',
    },
    meaning: 'The Fracture: every experience can teach you something useful.',
    past: 'An earlier difficulty taught you something useful about yourself.',
    present: 'If something is not working, take a closer look and change one part of it. There is no need to start over.',
    future: 'Talking openly about a problem can help you find a better solution.',
  },
  {
    id: 'triangle',
    number: 6,
    name: 'THE TRIANGLE',
    visual: 'Upward or inverted geometric frame.',
    essence: 'direction, focus, a point that is aiming or receiving.',
    vibe: 'LOCKED AIM',
    theme: 'one clear point to aim at, or receive from',
    themes: {
      past: 'aim you softened so it would not look like wanting',
      present: 'one clear point to aim at, or receive from',
      future: 'a focused yes, lined up and on its way',
    },
    meaning: 'The Triangle: choose one thing to give your attention to today.',
    past: 'You may have held back from pursuing something you really wanted.',
    present: 'Choose one priority for today and give it your full attention.',
    future: 'Focusing on a clear goal will make your next steps easier.',
  },
  {
    id: 'hum',
    number: 7,
    name: 'THE HUM',
    visual: 'Faint vibration lines, almost invisible against the metal.',
    essence: 'the background signal, the thing that is present even when nothing looks like it’s happening.',
    vibe: 'BACKGROUND SIGNAL',
    theme: 'a hum that is on even when nothing looks like it is happening',
    themes: {
      past: 'a quiet signal you almost talked yourself out of',
      present: 'a hum that is on even when nothing looks like it is happening',
      future: 'a background yes becoming visible in an ordinary way',
    },
    meaning: 'The Hum: small, quiet moments can be meaningful too.',
    past: 'You may have overlooked some quiet progress in the past.',
    present: 'Even if nothing big is happening today, small efforts still count.',
    future: 'Look for small improvements in everyday life over the coming days.',
  },
  {
    id: 'coil',
    number: 8,
    name: 'THE COIL',
    visual: 'Twisted metal under tension.',
    essence: 'stored pressure, something wound tight that can release or lock further.',
    vibe: 'STORED TENSION',
    theme: 'stored pressure that can release, or hold, on purpose',
    themes: {
      past: 'pressure you stored just to get through',
      present: 'a coil that can release, or lock, on purpose',
      future: 'a safe unspooling, or a hold that is actually useful',
    },
    meaning: 'The Coil: give yourself permission to relax and take a break.',
    past: 'You have carried some stress, and you found ways to get through it.',
    present: 'If you feel tense, take a break, go for a walk, or postpone something that can wait.',
    future: 'Making time to rest will help you approach new challenges with more energy.',
  },
  {
    id: 'gate',
    number: 9,
    name: 'THE GATE',
    visual: 'Open rectangular frame.',
    essence: 'a threshold, a place where something can pass through, an opening that is already there.',
    vibe: 'OPEN THRESHOLD',
    theme: 'an opening that is already there',
    themes: {
      past: 'a gate you waited beside, already open',
      present: 'an opening that is already there',
      future: 'a passage that can finally be used',
    },
    meaning: 'The Gate: be open to new possibilities, and move at your own pace.',
    past: 'An opportunity was available to you before, even if you hesitated to take it.',
    present: 'There is an opportunity to send a message, start a conversation, or try something new.',
    future: 'You can move forward when you are ready. There is no need to rush.',
  },
  {
    id: 'residue',
    number: 10,
    name: 'THE RESIDUE',
    visual: 'Leftover metal dust, oxidation, faint marks.',
    essence: 'what remains after the main event, the trace, the thing that hasn’t fully cleared.',
    vibe: 'WHAT LINGERS',
    theme: 'what remains after the main event',
    themes: {
      past: 'a trace that stayed after the main event',
      present: 'what has not fully cleared, treated gently',
      future: 'leftover static fading, with the lesson kept',
    },
    meaning: 'The Residue: keep the good memories, and be gentle with yourself about the rest.',
    past: 'Something from the past stayed with you because it mattered.',
    present: 'Give yourself time to process old feelings, and enjoy the memories that make you happy.',
    future: 'As time passes, old worries may fade while the useful lessons remain.',
  },
  {
    id: 'mirror',
    number: 11,
    name: 'THE MIRROR',
    visual: 'Reflective plate, slightly distorted.',
    essence: 'what is being shown back, a reflection that is not quite accurate, feedback.',
    vibe: 'OFF-ANGLE FEEDBACK',
    theme: 'feedback that may be slightly off',
    themes: {
      past: 'a reflection you treated as the whole truth',
      present: 'feedback that may be slightly off, checked against your own signal',
      future: 'a clearer, kinder picture coming back',
    },
    meaning: 'The Mirror: listen to other people’s views, and remember that you know yourself too.',
    past: 'Someone’s comment or reaction may have affected how you saw yourself.',
    present: 'Consider other people’s feedback, but do not treat a single comment as the whole truth.',
    future: 'With time, you may get a clearer and kinder view of yourself.',
  },
  {
    id: 'mark',
    number: 12,
    name: 'THE MARK',
    visual: 'The mXm itself, small and precise.',
    essence: 'the signature, the point of origin, the thing that identifies the source.',
    vibe: 'SOURCE SIGNATURE',
    theme: 'your own signature, claimed as the source',
    themes: {
      past: 'a signature you hid so you would fit the room',
      present: 'your own mark, placed honestly',
      future: 'a source that is finally easy to recognize as yours',
    },
    meaning: 'The Mark: your own perspective is valuable. Stay true to yourself.',
    past: 'You may have hidden some of your interests or opinions to fit in.',
    present: 'Share an idea or set a boundary in a way that feels true to you.',
    future: 'Being yourself will help you connect with people who appreciate you for who you are.',
  },
] as const satisfies readonly CoreFragment[]

export type FragmentId = (typeof CORE_FRAGMENTS)[number]['id']
export type Fragment = (typeof CORE_FRAGMENTS)[number]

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
