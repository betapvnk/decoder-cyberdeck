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
    meaning: 'Things are more solid than they feel. You already have a spine.',
    past: 'You already had a spine under the wobble, even when it felt like everything could tip. That season taught you the frame was there before you trusted it.',
    present: 'Things are more solid than they feel today. Lean on the part of you that holds — your routine, your people, your own word — and let the shake pass around it.',
    future: 'A steadier chapter is loading, the kind with a clean vertical hold. You will look back and see you were already standing on something real.',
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
    meaning: 'The lift is real, but it still needs its other half.',
    past: 'You started the lift but flew with one wing — talent, a crush, a plan — and wondered why the air felt thin. The missing counterpart was never a personal defect.',
    present: 'The lift is real, but it is only halfway engaged. Name the other half — the person, the practice, the yes you have not asked for — and stop trying to take off alone.',
    future: 'A counterpart is approaching, the other side of the wing. When it clicks in, the movement you already started will finally have somewhere to go.',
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
    meaning: 'A live current is already in the room, and it wants to move.',
    past: 'Something in you was already lit — a feeling, a want, a truth — and you tried to route around it. That current did not leave; it just hummed under the metal.',
    present: 'The live wire is in the room. Do not mute it. Let the pressure move in a clean direction: a conversation, a decision, a step you cannot un-feel.',
    future: 'What will not be ignored finds a path. Once you give that current somewhere to go, it stops rattling the whole frame and starts powering you.',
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
    meaning: 'A loop or a complete boundary is in play — contained, not unfinished.',
    past: 'You kept walking the same ring — the habit, the almost, the conversation on repeat — because it felt complete, even when it was just closed. A finished loop is not always a finished lesson.',
    present: 'A boundary is already whole around you, or a cycle is asking to be noticed. You can stay inside what is safe, or you can choose, gently, where the ring opens.',
    future: 'The loop loosens or becomes a clean container, not a trap. What repeats will only stay if you still need it.',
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
    meaning: 'A break is showing what was underneath. That is information, not a verdict.',
    past: 'A crack already showed, and through it you saw something truer than the smooth surface. That break was information, not a verdict on your worth.',
    present: 'The weak point is visible now, and that is a kindness. You do not have to smash anything. You only have to look at what the break is showing you and be honest about the pressure.',
    future: 'What is underneath gets air, and the pressure eases once it is named. The crack becomes a place light gets in, not a place you have to hide.',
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
    meaning: 'Pick a point. Today is for aiming, or for receiving — one direction.',
    past: 'You scattered your aim so no one could say you wanted it too much. That soft focus cost you a clean shot you were already lined up for.',
    present: 'Pick a point and face it — a goal, a person, a question. Today is for aiming or for receiving, not for both at once. One clear direction is enough.',
    future: 'A focused yes arrives, or you become the point something good is aimed toward. Keep the frame simple and let the line stay true.',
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
    meaning: 'A background signal is on, even when the screen looks still.',
    past: 'Even in the quiet seasons, a small signal was on — a crush, a calling, a knowing you almost talked yourself out of because nothing "looked" like it was happening.',
    present: 'Nothing dramatic is on the screen, and that does not mean nothing is running. Trust the faint hum: the mood, the maybe, the background yes. You do not need fireworks to know it is there.',
    future: 'What has been quietly present becomes visible in a small, ordinary way. You will recognize it because it was already in the room.',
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
    meaning: 'Something is wound tight. You get to choose a clean release, or a useful hold.',
    past: 'You wound yourself tight to get through it — work, caretaking, holding the peace — and called it being fine. That stored pressure was real, even when you smiled over it.',
    present: 'Something in you is coiled. You get to choose the next turn: a clean release (the nap, the truth, the walk) or one more lock if you truly need to hold. Do not pretend the tension is not there.',
    future: 'The spring finds a safe way to let go, or it holds only what is still useful. You will not have to stay wound just to prove you can.',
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
    meaning: 'A threshold is already open. You do not have to invent the door.',
    past: 'You stood at an opening and waited for a louder invitation. The gate was already there; the delay was only your permission to step.',
    present: 'A threshold is open in front of you — a message, a room, a job, a hard conversation. You do not have to sprint through. You only have to notice that the frame is already clear.',
    future: 'Something wanted is able to pass — you toward it, or it toward you. The opening does not vanish if you take one breath first.',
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
    meaning: 'Something still lingers after the main event. Treat the trace gently.',
    past: 'The main event ended, but a film of it stayed — a name, a habit, a feeling in your chest. That residue was not you failing to move on. It was the trace of something that mattered.',
    present: 'Something has not fully cleared, and you can treat it gently. Wipe what is ready to go, and let the rest fade at its own pace. You do not have to scrub your heart raw today.',
    future: 'The leftover dust settles. You will keep the lesson and lose the static, and the room will feel like yours again.',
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
    meaning: 'Something is being shown back to you — useful, and slightly off.',
    past: 'You took a warped reflection as the whole truth — a comment, a silence, a version of you in someone else\'s eyes. That feedback was data, but it was slightly off, and it is allowed to be.',
    present: 'Notice what is being shown back to you, then check it against your own signal. If the picture feels a little distorted, trust the tilt. You do not have to become the slightly wrong version.',
    future: 'Clearer feedback arrives, or you get better at spotting the warp. The reflection gets kinder, and closer to who you actually are.',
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
    meaning: 'Your signature is the point of origin. You are the source, not a copy.',
    past: 'You hid your signature so you would fit the room — your taste, your name, the odd thing that makes you you. The source was still there, small and precise, waiting to be claimed.',
    present: 'Put your mark on it. Not loudly, just honestly: the idea, the boundary, the yes that sounds like you. You are the source, not a copy of the feed.',
    future: 'What is yours will be recognizable as yours. People (and you) will know the signature when they see it, and that is a good kind of being found.',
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
