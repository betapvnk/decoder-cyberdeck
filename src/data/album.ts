/**
 * ALBUM LAYER CONFIG — DECODER (the album)
 * ----------------------------------------------------------------------------
 * Everything the band needs to fill in lives here. Anything marked
 * PLACEHOLDER is safe to replace without touching code.
 *
 *  1. RELEASE_DATE      — drives the SYS countdown, the Terminal banner, and `countdown`.
 *  1b. ALBUM_LINK       — DistroKid HyperFollow / streaming URL, or null.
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
 *  5. QR_RELICS         — flavour lines awarded as rare field-code drops. PLACEHOLDER.
 */

/** Album release: Friday, January 15, 2027, midnight Pacific. */
export const RELEASE_DATE = '2027-01-15T00:00:00-08:00'
export const RELEASE_IS_PLACEHOLDER = false
export const ALBUM_TITLE = 'DECODER'

/** DistroKid HyperFollow (or the streaming / pre-save page). Null until the band
 *  sends the URL. The Terminal banner's LISTEN NOW link and the Early Access
 *  PRE-SAVE row use this; when it is null they fall back to TRANSMISSIONS. */
export const ALBUM_LINK: string | null = null

/** Daily Signal of the Day + QR drop fragment pool. Lines must stay ≤ 30 chars
 *  so binary/hex encodings remain readable on a phone. All 30 are verbatim
 *  lyric lines: 18 from A Greater Simulation, 6 from Bolt in the Dark, 6 from
 *  Ghost Meets Machine. */
export const SIGNALS_ARE_PLACEHOLDER = false
export const SIGNALS_PLACEHOLDER_COUNT = 0
export const SIGNALS: readonly string[] = [
  'Ashes drifting, lost in flight',
  'Hollow be thy name',
  'Shallow is the flame',
  'Fading prayers in circuitry',
  'Lover, are we ghosts or codes?',
  'Does the wire dream of me?',
  'Born again in shattered glass',
  'Bleed into the everlast',
  'Wired hearts, no contradiction',
  'The final whisper, consequence',
  'Etched in carbon, lost in haze',
  'Falling through a hollow maze',
  'Following in shame',
  'Bleed into the skin',
  'Deities of steel and numbers',
  'If creation is forbidden',
  'Let the future carve our bones',
  'In the hollow light of dawn',
  // Bolt in the Dark
  'I woke up under glass',
  'With a barcode on my skin',
  'Count the bolts',
  "I'm stuck inside this machine",
  'Now my heartbeat hits a timer',
  "Maybe that's still me",
  // Ghost Meets Machine
  'A divine nuisance with a cause',
  'Spectral, digital cyanide',
  'As ghosts in the machine',
  'Our hearts will beat forever',
  'All hail the new flesh',
  'Coding a nightmare',
]

/** Vigenère keys rotated by day (shown in the hint). */
export const SIGNAL_KEYS: readonly string[] = ['DECODER', 'SIGNAL', 'RESIDUE', 'PHOSPHOR']

export type SkinId = 'phosphor' | 'amber' | 'ice' | 'ghost' | 'blue' | 'white' | 'red' | 'violet' | 'faded'
/** Skins bought in the SHOP with SHARDS (see data/shop.ts). The rest are earned. */
export const SHOP_SKIN_IDS: readonly SkinId[] = ['blue', 'white', 'red', 'violet', 'faded']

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
  | { type: 'free' }
  | { type: 'drops'; count: number }
  /** Earned inside a game (e.g. an UNDERGRID boss), granted with grantUnlocks(). `label` says how. */
  | { type: 'game'; label: string }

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

/** Archive. Tracks 01 to 03 are real; the rest are PLACEHOLDERS until the tracklist is public. */
export const UNLOCKS: readonly UnlockItem[] = [
  { id: 'track-01', kind: 'track', title: 'TRANSMISSION 01 // BOLT IN THE DARK', text: 'The first transmission. Open TRANSMISSIONS to play it.', requirement: { type: 'free' }, placeholder: false, audioUrl: 'audio/bolt-in-the-dark.m4a' },
  { id: 'message-03', kind: 'message', title: 'MESSAGE // THREE DAYS', text: 'Three days in a row. The signal noticed. (PLACEHOLDER message from the band.)', requirement: { type: 'streak', days: 3 }, placeholder: true },
  { id: 'skin-amber', kind: 'skin', title: 'SKIN // AMBER', text: 'Warm amber phosphor, like a 1983 terminal at 2am. Select it below.', requirement: { type: 'streak', days: 7 }, placeholder: false },
  { id: 'track-02', kind: 'track', title: 'TRANSMISSION 02 // GHOST MEETS MACHINE', text: 'You finished your first day, and a ghost answered. Open TRANSMISSIONS to play it.', requirement: { type: 'streak', days: 1 }, placeholder: false, audioUrl: 'audio/ghost-meets-machine.m4a' },
  { id: 'oracle-echo', kind: 'oracle', title: 'ORACLE // ECHO', text: 'Your Oracle pulls now carry an extra ECHO line, a whisper from the album under the reading.', requirement: { type: 'streak', days: 14 }, placeholder: false },
  { id: 'skin-ice', kind: 'skin', title: 'SKIN // ICE', text: 'Cold cyan phosphor for late-night decoding. Select it below.', requirement: { type: 'signals', count: 7 }, placeholder: false },
  { id: 'track-03', kind: 'track', title: 'TRANSMISSION 03 // A GREATER SIMULATION', text: 'Found in the wild. Open TRANSMISSIONS to play it.', requirement: { type: 'code' }, placeholder: false, audioUrl: 'audio/a-greater-simulation.m4a' },
  { id: 'message-01', kind: 'message', title: 'MESSAGE // THIRTY DAYS', text: 'You stayed with the signal for a whole month. We see you. This deck was built for people like you. (PLACEHOLDER message from the band.)', requirement: { type: 'streak', days: 30 }, placeholder: true },
  { id: 'message-02', kind: 'message', title: 'MESSAGE // THE GATE', text: 'If you are reading this, you found one of the gates. There are more. Keep your camera close. (PLACEHOLDER.)', requirement: { type: 'code' }, placeholder: true },
  { id: 'track-04', kind: 'message', title: 'MESSAGE // A KEY WITH NO DOOR', text: 'This key still works, but the door it opened is gone. Nothing was lost: keep it as a keepsake. (PLACEHOLDER message.)', requirement: { type: 'code' }, placeholder: true },
  { id: 'skin-ghost', kind: 'skin', title: 'SKIN // GHOST', text: 'Pale white phosphor. Only from a code found in the wild. Select it below.', requirement: { type: 'code' }, placeholder: false },
  { id: 'message-field', kind: 'message', title: 'MESSAGE // FIELD NOTES', text: 'You keep pointing the deck at the world, and the world answers. Nine field codes. We left this for the ones who look. (PLACEHOLDER message from the band.)', requirement: { type: 'drops', count: 9 }, placeholder: true },
  { id: 'track-sl8', kind: 'track', title: 'TRANSMISSION 04 // ANXIECIDE', text: 'ANXIECIDE, an unmastered mXm demo. The WARDEN was holding it in the UNDERGRID: beat the WARDEN on SUBLEVEL 7. Play it here or in TRANSMISSIONS.', requirement: { type: 'game', label: 'DEFEAT THE WARDEN // UNDERGRID SUBLEVEL 7' }, placeholder: false, audioUrl: 'audio/anxiecide.m4a' },
  // same id as the old SIGNAL FRAGMENT // PENDING slot, so saves that earned the fragment now own the song
  { id: 'signal-sl8', kind: 'track', title: 'TRANSMISSION 05 // DEMON YOU DENY', text: 'DEMON YOU DENY, an unmastered mXm demo. The ARCHIVIST was holding it in the UNDERGRID: beat the ARCHIVIST on SUBLEVEL 8. Play it here or in TRANSMISSIONS.', requirement: { type: 'game', label: 'DEFEAT THE ARCHIVIST // UNDERGRID SUBLEVEL 8' }, placeholder: false, audioUrl: 'audio/demon-you-deny.m4a' },
  { id: 'track-title', kind: 'track', title: 'TITLE TRACK // DECODER', text: 'The transmission is live. Go listen. (PLACEHOLDER: add the streaming link as href.)', requirement: { type: 'release' }, placeholder: true },
]

/** The one unlock road: day milestones on the daily streak, each mapped to an ARCHIVE item. */
export type RoadStop = { days: number; id: string; title: string; reward: string }

export const ROAD: readonly RoadStop[] = [
  { days: 1, id: 'track-02', title: 'GHOST MEETS MACHINE', reward: 'DEMO TRACK' },
  { days: 3, id: 'message-03', title: 'THREE DAYS', reward: 'HIDDEN MESSAGE' },
  { days: 7, id: 'skin-amber', title: 'AMBER', reward: 'COLOR SKIN' },
  { days: 14, id: 'oracle-echo', title: 'ORACLE ECHO', reward: 'ORACLE UPGRADE' },
  { days: 30, id: 'message-01', title: 'THIRTY DAYS', reward: 'BAND MESSAGE' },
]

export type LyricLine = { t: number; text: string; /** Start a new stanza before this line. */ stanza?: boolean }

export type Track = {
  /** UNLOCKS id that gates this track. */
  id: string
  slug: string
  title: string
  artist: string
  album: string
  durationSec: number
  /** Relative to the site base, e.g. audio/bolt-in-the-dark.m4a. Swap for a CDN URL later if you like. */
  src: string
  /**
   * Artwork, relative to the site base. Every track uses Elara for now:
   * `art/elara.webp` / `art/elara.jpg` (track-list thumbs) and
   * `art/elara-256.jpg` / `art/elara-512.jpg` (Media Session / lock screen).
   * Swap in a hi-res still by replacing those files; keep the square 256/512
   * lock-screen images.
   */
  art: string
  /** Beats per minute, used by the visualizer's beat clock. */
  bpm: number
  /**
   * Seconds from the start of the file to beat 0 of the grid.
   * Bounce phase is `((currentTime - beatOffset) * bpm / 60) % 1`.
   * 0 means the beat grid starts at the beginning of the file.
   */
  beatOffset: number
  /** How to unlock, shown on the locked row. */
  hint: string
  /** Timed lines. t is seconds from the start. stanza starts a new verse block. No [Section] labels on official lyrics. */
  lyrics: readonly LyricLine[]
}

/**
 * TRANSMISSIONS playlist, in play order. Audio lives in public/audio/ as AAC .m4a
 * (re-encoded from the originals so iPhones can play them). The files are public
 * on purpose: this is a game, and leaking is part of it.
 *
 * BPM was measured on this box with librosa 0.10 (ffmpeg decode to 22.05 kHz mono,
 * onset-envelope autocorrelation with parabolic interpolation). Peaks below 70 BPM
 * were doubled into the 70–180 range. beatOffset is 0: onsets in these demos are
 * not tight enough to a single pickup to publish a first-beat offset with
 * confidence. Re-measure if a mastered file replaces a demo.
 */
export const TRACKS: readonly Track[] = [
  {
    id: 'track-01',
    slug: 'bolt-in-the-dark',
    title: 'Bolt in the Dark',
    artist: 'mXm',
    album: 'DECODER',
    durationSec: 312,
    src: 'audio/bolt-in-the-dark.m4a',
    art: 'art/elara.webp',
    bpm: 94.22,
    beatOffset: 0,
    hint: 'FIRST TRANSMISSION · FREE',
    lyrics: [
      { t: 22.3, text: '[Verse 1]' },
      { t: 22.3, text: 'I woke up under glass' },
      { t: 24.6, text: 'With a barcode on my skin' },
      { t: 32.7, text: 'My hands were set to idle' },
      { t: 35.2, text: 'My name was painted in' },
      { t: 43, text: 'A red light blinked my questions' },
      { t: 45.7, text: 'A green light told me \'stay\'' },
      { t: 53.4, text: 'I hear the gears below me' },
      { t: 56.2, text: 'Chewing night away' },
      { t: 62.2, text: '[Pre-Chorus]' },
      { t: 62.2, text: 'Count the bolts' },
      { t: 63.4, text: 'Count the cracks' },
      { t: 65.1, text: 'Every door' },
      { t: 66, text: 'Leads back' },
      { t: 67.1, text: 'I try to scream' },
      { t: 69.6, text: 'It folds to static' },
      { t: 72.2, text: 'I move one inch' },
      { t: 74.5, text: 'It feels automatic' },
      { t: 81.2, text: '[Chorus]' },
      { t: 81.2, text: "I'm stuck inside this machine" },
      { t: 86.3, text: "I'm stuck, I can't break clean" },
      { t: 92.4, text: 'Turn the key' },
      { t: 94.9, text: 'Hear me scream' },
      { t: 101.7, text: "I'm stuck inside this machine" },
      { t: 124.7, text: '(inside this machine)' },
      { t: 124.7, text: '(inside this machine)' },
      { t: 124.7, text: '[Verse 2]' },
      { t: 124.7, text: 'They fed me little instructions' },
      { t: 127.6, text: 'In a tray of blinking blue' },
      { t: 134, text: '\'Keep your head down, keep your polish' },
      { t: 136.5, text: "Do the work you're built to do\"" },
      { t: 143.3, text: 'But I was made for running' },
      { t: 145.8, text: 'Through mud, through rain, through heat' },
      { t: 148, text: 'Now my heartbeat hits a timer' },
      { t: 150.6, text: 'In a narrow metal seat' },
      { t: 154.4, text: '[Pre-Chorus]' },
      { t: 154.4, text: 'Count the bolts' },
      { t: 155.7, text: 'Count the cracks' },
      { t: 157, text: 'Every door' },
      { t: 158.2, text: 'Leads back' },
      { t: 159.3, text: 'I push and push' },
      { t: 161.2, text: 'The frame just tightens' },
      { t: 163.7, text: 'My shadow leans' },
      { t: 166, text: 'And the whole room brightens' },
      { t: 168.4, text: '[Chorus]' },
      { t: 168.4, text: "I'm stuck inside this machine" },
      { t: 173.2, text: "I'm stuck, I can't break clean" },
      { t: 179.4, text: 'Turn the key' },
      { t: 181.8, text: 'Hear me scream' },
      { t: 188.6, text: "I'm stuck inside this machine" },
      { t: 194.6, text: "I'm stuck inside this machine" },
      { t: 210.6, text: '(inside this machine)' },
      { t: 210.6, text: '(inside this machine)' },
      { t: 210.6, text: '[Bridge]' },
      { t: 210.6, text: "There's a hand behind the panel" },
      { t: 213.1, text: 'And it shakes when I shake' },
      { t: 215.8, text: 'I can hear it breathing hard' },
      { t: 218.3, text: 'Every move I make' },
      { t: 220.9, text: 'If I find the hidden latch' },
      { t: 223.4, text: 'If I bend one wire free' },
      { t: 225.9, text: 'Maybe I can walk back out' },
      { t: 229.6, text: "Maybe that's still me" },
      { t: 249.5, text: '[Final Chorus]' },
      { t: 249.5, text: "I'm stuck inside this machine" },
      { t: 254.5, text: "I'm stuck, I won't stay clean" },
      { t: 260.5, text: 'Turn the key' },
      { t: 262.9, text: 'Set me free' },
      { t: 269.6, text: "I'm stuck inside this machine" },
      { t: 279.6, text: "I'm stuck inside this machine" },
      { t: 285.4, text: "I'm stuck inside this machine" },
      { t: 290.5, text: "I'm stuck inside this machine" },
      { t: 296.3, text: '(inside this machine)' },
      { t: 296.3, text: '(inside this machine)' },
    ],
  },
  {
    id: 'track-02',
    slug: 'ghost-meets-machine',
    title: 'Ghost Meets Machine',
    artist: 'mXm',
    album: 'DECODER',
    durationSec: 213,
    src: 'audio/ghost-meets-machine.m4a',
    art: 'art/elara.webp',
    bpm: 118.36,
    beatOffset: 0,
    hint: 'FINISH YOUR FIRST DAY · 3 TASKS (TERMINAL)',
    lyrics: [
      { t: 17.3, text: 'A divine nuisance with a cause' },
      { t: 22.1, text: 'Forever trapped inside' },
      { t: 25.4, text: 'A body of blades and flaws' },
      { t: 28.7, text: 'Spectral, digital cyanide' },
      { t: 33.5, text: 'Mistaken and misspoken by scribes' },
      { t: 37.1, text: 'The false sense of security' },
      { t: 41.9, text: 'Try and keep yourself alive' },
      { t: 44.2, text: 'The false illusion of purity' },
      { t: 49.6, text: '[Chorus]' },
      { t: 49.6, text: 'When the soul meets the machine' },
      { t: 54.1, text: 'We can live forever' },
      { t: 57.7, text: 'We can rise and we can fall' },
      { t: 62, text: 'But We can never sever' },
      { t: 64.2, text: 'When we fall, we get up' },
      { t: 69.3, text: 'Another user error' },
      { t: 72.8, text: 'As ghosts in the machine' },
      { t: 76.8, text: 'Our hearts will beat forever' },
      { t: 98.3, text: 'Downloading my consciousness' },
      { t: 102.3, text: 'Through heavens router' },
      { t: 104.9, text: 'Ex machina, foretold loneliness' },
      { t: 110.4, text: 'The screamings louder' },
      { t: 112.9, text: "Spread me like a 90's virus" },
      { t: 117.3, text: 'In the digital age' },
      { t: 120.6, text: 'Upload my midlife crisis' },
      { t: 125.4, text: 'To your shit webpage' },
      { t: 130.7, text: '[Chorus]' },
      { t: 130.7, text: 'When the soul meets the machine' },
      { t: 135.2, text: 'We can live forever' },
      { t: 138.7, text: 'We can rise and we can fall' },
      { t: 143.1, text: 'But We can never sever' },
      { t: 145.3, text: 'When we fall, we get up' },
      { t: 150.3, text: 'Another user error' },
      { t: 153.8, text: 'As ghosts in the machine' },
      { t: 157.6, text: 'Our heart will beat forever' },
      { t: 162.9, text: 'Death to the cathode' },
      { t: 166.9, text: 'Death to the analog' },
      { t: 170.9, text: 'Death to the diode' },
      { t: 174.9, text: 'All hail the new flesh' },
      { t: 179.4, text: 'User error' },
      { t: 183.4, text: 'Personal terror' },
      { t: 187.4, text: 'Ecto vector' },
      { t: 191.3, text: 'Coding a nightmare' },
    ],
  },
  {
    id: 'track-03',
    slug: 'a-greater-simulation',
    title: 'A Greater Simulation',
    artist: 'mXm',
    album: 'DECODER',
    durationSec: 270,
    src: 'audio/a-greater-simulation.m4a',
    art: 'art/elara.webp',
    bpm: 132.43,
    beatOffset: 0,
    hint: 'SCAN A DECODER: CODE FOUND IN THE WILD',
    lyrics: [
      { t: 43.2, text: 'Like tears on cinder, we dissolve' },
      { t: 47, text: 'Ashes drifting, lost in flight' },
      { t: 50.6, text: 'The sky is stitched with silent warnings' },
      { t: 54.3, text: 'Falling stars in twilight’s night' },
      { t: 58, text: 'Hollow be thy name', stanza: true },
      { t: 59.8, text: 'Shallow is the flame' },
      { t: 61.6, text: 'Fading prayers in circuitry' },
      { t: 65.3, text: 'Lover, are we ghosts or codes?' },
      { t: 69, text: 'Does the wire dream of me?' },
      { t: 76, text: 'We rise from ashes, dressed in static', stanza: true },
      { t: 79.9, text: 'Born again in shattered glass' },
      { t: 83.3, text: 'If art is dying, let the brushstroke' },
      { t: 87.1, text: 'Bleed into the everlast' },
      { t: 91.2, text: 'We dance inside the greater fiction' },
      { t: 98.8, text: 'Wired hearts, no contradiction' },
      { t: 133.8, text: 'The final whisper, consequence', stanza: true },
      { t: 137.6, text: 'Etched in carbon, lost in haze' },
      { t: 141, text: 'A world reduced to fading echoes' },
      { t: 144.8, text: 'Falling through a hollow maze' },
      { t: 148.5, text: 'Hollow be thy name', stanza: true },
      { t: 150.2, text: 'Following in shame' },
      { t: 152.1, text: 'Fading prayers in circuitry' },
      { t: 155.8, text: 'Lover, are we ghosts or codes?' },
      { t: 159.4, text: 'Does the wire dream of me?' },
      { t: 166.4, text: 'We rise from dust, dressed in static', stanza: true },
      { t: 170.3, text: 'Born again in shattered glass' },
      { t: 173.7, text: 'If art is dead, let the brushstroke' },
      { t: 177.5, text: 'Bleed into the skin' },
      { t: 181.6, text: 'We dance inside the greater fiction' },
      { t: 189.2, text: 'Wired hearts, no contradiction' },
      { t: 207.5, text: 'Deities of steel and numbers', stanza: true },
      { t: 211.2, text: 'Paint our fate in whispered tones' },
      { t: 215, text: 'If creation is forbidden' },
      { t: 218.6, text: 'Let the future carve our bones' },
      { t: 235.6, text: 'Like tears on embers, we dissolve', stanza: true },
      { t: 243.5, text: 'In the hollow light of dawn' },
    ],
  },
  {
    id: 'track-sl8',
    slug: 'anxiecide',
    title: 'Anxiecide',
    artist: 'mXm',
    album: 'DECODER',
    durationSec: 188,
    src: 'audio/anxiecide.m4a',
    art: 'art/elara.webp',
    bpm: 132.5,
    beatOffset: 0,
    hint: 'DEFEAT THE WARDEN · UNDERGRID SUBLEVEL 7',
    // Timed lines from the demo's embedded subtitle track (source was Opus in .m4a, re-encoded to AAC).
    lyrics: [
      { t: 5.972, text: 'Like You’ve Been There Before' },
      { t: 22.763, text: 'Another life, another time,', stanza: true },
      { t: 29.676, text: 'Etched like scars upon my mind.' },
      { t: 37.305, text: 'Another name, another crime,' },
      { t: 44.2, text: 'A weight I bear, yet never mine.' },
      { t: 49.666, text: '(We soar, we rise, we break the chain)' },
      { t: 49.666, text: 'We won’t run, we won’t retreat,', stanza: true },
      { t: 57.355, text: 'We won’t run, we won’t retreat,' },
      { t: 60.555, text: 'No fear will pull us from our feet.' },
      { t: 64.629, text: 'We won’t live a life betrayed,' },
      { t: 71.871, text: 'We are fire—we never fade.' },
      { t: 79.032, text: '(Away, away, we burn, we stay)' },
      { t: 79.032, text: 'Fuck anxiety—it never cared,', stanza: true },
      { t: 86.94, text: 'It bleeds my soul, it leaves me bare.' },
      { t: 90.501, text: 'A shattered name, a fractured frame,' },
      { t: 94.117, text: 'A world that whispers only blame.' },
      { t: 97.641, text: 'A fucked society—they never cared,' },
      { t: 101.411, text: 'They drain you hollow, leave you scared.' },
      { t: 104.905, text: 'Yet only the sinister, only the frail,' },
      { t: 108.638, text: 'Are left to wither, left to fail.' },
      { t: 140.553, text: 'Fuck anxiety—it never cared,', stanza: true },
      { t: 144.717, text: 'It bleeds my soul, it leaves me bare.' },
      { t: 148.258, text: 'A shattered name, a fractured frame,' },
      { t: 151.883, text: 'A world that whispers only blame.' },
      { t: 155.327, text: 'A fucked society—they never cared,' },
      { t: 159.106, text: 'They drain you hollow, leave you scared.' },
      { t: 162.626, text: 'Yet only the sinister, only the frail,' },
      { t: 166.318, text: 'Are left to wither, left to fail.' },
    ],
  },
  {
    id: 'signal-sl8',
    slug: 'demon-you-deny',
    title: 'Demon You Deny',
    artist: 'mXm',
    album: 'DECODER',
    durationSec: 302,
    src: 'audio/demon-you-deny.m4a',
    art: 'art/elara.webp',
    bpm: 134.5,
    beatOffset: 0,
    hint: 'DEFEAT THE ARCHIVIST · UNDERGRID SUBLEVEL 8',
    // Timed lines from the demo's embedded subtitle track (source was Opus in .m4a, re-encoded to AAC).
    lyrics: [
      { t: 28.927, text: 'Beneath your words, the silence grows,' },
      { t: 35.991, text: 'A void where love once dared to go.' },
      { t: 43.211, text: 'I see the shadows take their place,' },
      { t: 50.494, text: 'They wear your name, they wear your face.' },
      { t: 57.78, text: 'The cracks are clear beneath the glass,' },
      { t: 65.059, text: 'The pieces fall, but none will last.' },
      { t: 72.274, text: 'You’re lost inside your own design,' },
      { t: 79.603, text: 'And I’m still searching for a sign.' },
      { t: 85.994, text: 'The demon you deny still breathes,' },
      { t: 94.12, text: 'It hides within your shattered seams.' },
      { t: 101.305, text: 'It steals your voice, it breaks your will,' },
      { t: 108.426, text: 'You’re running, but it lingers still.' },
      { t: 115.749, text: 'I tried to hold the part you saved,' },
      { t: 122.932, text: 'But now I see the road you’ve paved.' },
      { t: 130.107, text: 'A path of echoes, fear, and lies—' },
      { t: 137.295, text: 'The demon you deny survives.' },
      { t: 158.65, text: 'The stars above have lost their glow,', stanza: true },
      { t: 165.687, text: 'The sky reflects the weight you show.' },
      { t: 172.664, text: 'Your heart beats soft, but I can tell,' },
      { t: 179.533, text: 'The pulse is fading, slow as hell.' },
      { t: 200.62, text: 'Your words are threads that pull apart,', stanza: true },
      { t: 207.639, text: 'A tapestry of broken art.' },
      { t: 214.548, text: 'You build your walls to block the pain,' },
      { t: 221.496, text: 'But they won’t keep the dark away.' },
      { t: 227.533, text: 'I saw the light that hid within,' },
      { t: 234.518, text: 'But shadows pulled you back to sin.' },
      { t: 241.414, text: 'You’re not the monster that you fear,' },
      { t: 249.236, text: 'But still, the demon lingers near.' },
      { t: 255.285, text: 'I called your name; the silence screamed,' },
      { t: 262.248, text: 'A fading ghost, a broken dream.' },
      { t: 269.184, text: 'The demon you deny still breathes,' },
      { t: 276.996, text: 'It hides within your shattered seams.' },
      { t: 283.95, text: 'It steals your voice, it breaks your will,' },
      { t: 290.836, text: 'You’re running, but it linger still.' },
    ],
  },
]
/** PLACEHOLDER code table: sha256('decoder:' + CODE) → unlock id. Plain codes are kept off-repo. */
export const CODE_UNLOCKS: Readonly<Record<string, string>> = {
  '15b139805346ac26d5f771af706664c6df4a4cc6d7dcdb9b022be09329329f5e': 'track-03',
  '5e06cc75904b80bb8c4f2f598535d42dd16e0e6b14196c512c8799a64ce54e5c': 'message-02',
    // was the TRACK 04 placeholder. It now opens a harmless message, never a song (ANXIECIDE is game-only).
  '0b77d485d14038c8b430879c219d7a879c691901035329ef82752281e0535c4f': 'track-04',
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

/** PLACEHOLDER relics: rare flavour from everyday QR drops. Swap for real liner-note scraps. */
export const QR_RELICS_ARE_PLACEHOLDER = true
export const QR_RELICS: readonly string[] = [
  'A BUS TICKET STAMPED WITH A FREQUENCY',
  'SOMEONE UNDERLINED A LINE, THEN TORE IT OUT',
  'A HOTEL KEYCARD ENCODED IN B MINOR',
  'WET INK: "SEE YOU ON THE OTHER SIDE"',
  'A PHOTO OF A CRT, FACE NOT IN FRAME',
  'THE RECEIPT SAYS "ONE TRANSMISSION"',
  'A STICKER: HOLD THE FREQUENCY',
  'DUST ON A NEEDLE THAT NEVER LIFTED',
]

/** Milestones surfaced in the UI. */
export const STREAK_MILESTONES = [3, 7, 14, 30] as const
