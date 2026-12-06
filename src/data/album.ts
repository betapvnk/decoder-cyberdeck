/**
 * ALBUM LAYER CONFIG — DECODER (the album)
 * ----------------------------------------------------------------------------
 * Everything the band needs to fill in lives here. Anything marked
 * PLACEHOLDER is safe to replace without touching code.
 *
 *  1. RELEASE_DATE      — drives the SYS countdown + Terminal `countdown`.
 *  2. SIGNALS           — one is picked per local day, encoded with a deck
 *                         cipher, and cracked in CIPHER. Swap in lyric fragments.
 *  3. UNLOCKS           — ARCHIVE items (tracks, skins, oracle flavour, messages)
 *                         and what earns them. audioUrl / imageUrl / href are ready
 *                         for real assets later.
 *  4. CODE_UNLOCKS      — QR payloads `DECODER:<code>` map to an unlock. Only the
 *                         SHA-256 of `decoder:<CODE>` is stored here. This is light
 *                         obfuscation so codes are not readable in the source, NOT
 *                         security: anyone determined can brute force short codes
 *                         or edit localStorage. Plain codes live outside the repo.
 */

/** PLACEHOLDER release moment. Use an ISO string with the timezone offset. */
export const RELEASE_DATE = '2027-02-13T00:00:00-08:00'
export const RELEASE_IS_PLACEHOLDER = true
export const ALBUM_TITLE = 'DECODER'

/** PLACEHOLDER signals: short (≤ 30 chars) so binary/hex stay readable. Swap for lyric fragments. */
export const SIGNALS_ARE_PLACEHOLDER = true
export const SIGNALS: readonly string[] = [
  'THE SIGNAL WAS ALWAYS ON',
  'DECODE THE QUIET',
  'STATIC REMEMBERS YOU',
  'WE LEFT A TRACE FOR YOU',
  'THE GATE IS ALREADY OPEN',
  'RESIDUE IS A LOVE LETTER',
  'LISTEN UNDER THE HUM',
  'EVERY CRACK LETS LIGHT IN',
  'YOUR PULSE IS THE KEY',
  'MIRRORS LIE KINDLY',
  'TUNE TO THE SPINE',
  'THE COIL WANTS TO SING',
  'ORIGIN POINT CONFIRMED',
  'WE ARE THE NOISE FLOOR',
  'HOLD THE FREQUENCY',
  'NOTHING CLEARS FULLY',
  'THE WING FINDS ITS PAIR',
  'TRANSMISSION INBOUND',
  'PHOSPHOR NEVER SLEEPS',
  'BREAK THE LOOP GENTLY',
  'YOU ARE THE MARK',
  'SIGNAL OVER SILENCE',
  'LEAN INTO THE STATIC',
  'FOLLOW THE RED VEIN',
  'THE TAPE IS STILL ROLLING',
  'GHOSTS HUM IN B MINOR',
  'LIGHT LEAVES A TRAIL',
  'SAY IT BACKWARDS',
  'THE DECK HEARS YOU',
  'SEE YOU ON THE OTHER SIDE',
]

/** Vigenère keys rotated by day (shown in the hint). */
export const SIGNAL_KEYS: readonly string[] = ['DECODER', 'SIGNAL', 'RESIDUE', 'PHOSPHOR']

export type SkinId = 'phosphor' | 'amber' | 'ice' | 'ghost'

export const SKINS: readonly { id: SkinId; name: string; unlock: string | null }[] = [
  { id: 'phosphor', name: 'PHOSPHOR', unlock: null },
  { id: 'amber', name: 'AMBER', unlock: 'skin-amber' },
  { id: 'ice', name: 'ICE', unlock: 'skin-ice' },
  { id: 'ghost', name: 'GHOST', unlock: 'skin-ghost' },
]

export type UnlockRequirement =
  | { type: 'streak'; days: number }
  | { type: 'signals'; count: number }
  | { type: 'code' }
  | { type: 'release' }

export type UnlockKind = 'track' | 'skin' | 'oracle' | 'message'

export type UnlockItem = {
  id: string
  kind: UnlockKind
  title: string
  /** Shown once unlocked. */
  text: string
  requirement: UnlockRequirement
  placeholder: boolean
  /** Ready for real assets later. */
  audioUrl?: string
  imageUrl?: string
  href?: string
}

/** PLACEHOLDER archive. Titles/text are stand-ins until the tracklist is public. */
export const UNLOCKS: readonly UnlockItem[] = [
  { id: 'track-01', kind: 'track', title: 'TRACK 01 // BOOT SEQUENCE', text: 'Thirty seconds of a machine waking up and deciding to love you back. (PLACEHOLDER teaser.)', requirement: { type: 'streak', days: 3 }, placeholder: true },
  { id: 'skin-amber', kind: 'skin', title: 'SKIN // AMBER', text: 'Warm amber phosphor, like a 1983 terminal at 2am. Select it below.', requirement: { type: 'streak', days: 7 }, placeholder: false },
  { id: 'track-02', kind: 'track', title: 'TRACK 02 // NOISE FLOOR', text: 'A bassline recorded through a broken radio. The static is part of the song. (PLACEHOLDER teaser.)', requirement: { type: 'signals', count: 3 }, placeholder: true },
  { id: 'oracle-echo', kind: 'oracle', title: 'ORACLE // ECHO', text: 'Your Oracle pulls now carry an extra ECHO line, a whisper from the album under the reading.', requirement: { type: 'streak', days: 14 }, placeholder: false },
  { id: 'skin-ice', kind: 'skin', title: 'SKIN // ICE', text: 'Cold cyan phosphor for late-night decoding. Select it below.', requirement: { type: 'signals', count: 7 }, placeholder: false },
  { id: 'track-03', kind: 'track', title: 'TRACK 03 // RED VEIN', text: 'Found in the wild. A demo take with the vocal still raw. (PLACEHOLDER teaser.)', requirement: { type: 'code' }, placeholder: true },
  { id: 'message-01', kind: 'message', title: 'MESSAGE // THIRTY DAYS', text: 'You stayed with the signal for a whole month. We see you. This deck was built for people like you. (PLACEHOLDER message from the band.)', requirement: { type: 'streak', days: 30 }, placeholder: true },
  { id: 'message-02', kind: 'message', title: 'MESSAGE // THE GATE', text: 'If you are reading this, you found one of the gates. There are more. Keep your camera close. (PLACEHOLDER.)', requirement: { type: 'code' }, placeholder: true },
  { id: 'track-05', kind: 'track', title: 'TRACK 05 // MIRROR, SLIGHTLY OFF', text: 'A reversed vocal hides a line you will only hear once you know it is there. (PLACEHOLDER teaser.)', requirement: { type: 'code' }, placeholder: true },
  { id: 'skin-ghost', kind: 'skin', title: 'SKIN // GHOST', text: 'Pale white phosphor. Only from a code found in the wild. Select it below.', requirement: { type: 'code' }, placeholder: false },
  { id: 'track-title', kind: 'track', title: 'TITLE TRACK // DECODER', text: 'The transmission is live. Go listen. (PLACEHOLDER: add the streaming link as href.)', requirement: { type: 'release' }, placeholder: true },
]

/** PLACEHOLDER code table: sha256('decoder:' + CODE) → unlock id. Plain codes are kept off-repo. */
export const CODE_UNLOCKS: Readonly<Record<string, string>> = {
  '15b139805346ac26d5f771af706664c6df4a4cc6d7dcdb9b022be09329329f5e': 'track-03',
  '5e06cc75904b80bb8c4f2f598535d42dd16e0e6b14196c512c8799a64ce54e5c': 'message-02',
  '0b77d485d14038c8b430879c219d7a879c691901035329ef82752281e0535c4f': 'track-05',
  '796f34ae1a0f6625ad421ff11ee83359e1b34f7de2a07146c4d46012103513eb': 'skin-ghost',
}

/** PLACEHOLDER ECHO lines appended to Oracle pulls once 'oracle-echo' is unlocked. */
export const ORACLE_ECHOES: readonly string[] = [
  'the record is spinning somewhere you cannot see yet',
  'a chorus is waiting for your exact frequency',
  'turn it up; the quiet part is the message',
  'side B knows what side A was afraid to say',
  'the last note is a door, not an ending',
  'someone pressed record on this moment',
]

/** Milestones surfaced in the UI. */
export const STREAK_MILESTONES = [3, 7, 14, 30] as const
