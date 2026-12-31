/**
 * In-app newbie guides for every screen and tool.
 * Edit copy here; the Guide panel and the Terminal `guide` command both read this.
 */
import { isShelved } from './features'

/** Every guide that has data, shelved tools included. */
export const ALL_GUIDE_IDS = [
  'terminal',
  'tools',
  'signal',
  'vitals',
  'ghost',
  'residue',
  'blackbox',
  'cipher',
  'uplink',
  'tune',
  'scan',
  'archive',
  'transmissions',
  'calc',
  'oracle',
  'logs',
  'sys',
  'scope',
  'spectrum',
] as const

export type GuideId = (typeof ALL_GUIDE_IDS)[number]

/** Guide topics people can see: shelved v2 tools are hidden (their data stays below). */
export const GUIDE_IDS: readonly GuideId[] = ALL_GUIDE_IDS.filter((id) => !isShelved(id))

export type GuideSee = {
  label: string
  text: string
}

export type Guide = {
  id: GuideId
  title: string
  what: string
  steps: string[]
  see: GuideSee[]
  tip: string
}

export const GUIDES: Record<GuideId, Guide> = {
  terminal: {
    id: 'terminal',
    title: 'TERMINAL',
    what: 'Home base. The TODAY card at the top shows your 3 daily tasks and your streak, and below it is a command shell for talking to the deck, like a tiny green text chat with the machine.',
    steps: [
      'Type a command in the line at the bottom and press Enter (or Send).',
      'Start with the TODAY card: tap any of the 3 tasks to jump to it. Each box ticks itself when you really do the thing. Finish all 3 and the day counts toward your streak.',
      'Type help to see every command. Type intro to replay the welcome screens.',
      'The blue banner under the title is the album countdown. Tap “or click here to unlock it early” for the EARLY ACCESS panel, or type countdown.',
      'Use the up and down arrows to walk back through commands you already ran.',
      'Try open oracle or open cipher to jump straight to another screen.',
      'Type clear if you want a fresh buffer. Your command history still stays saved.',
    ],
    see: [
      { label: 'COUNTDOWN BANNER', text: 'A blue two-line clock pinned under the title: COUNTDOWN TO DECODER ALBUM, ticking down to release. After release it reads TRANSMISSION LIVE with a LISTEN NOW link.' },
      { label: 'TODAY CARD', text: 'Three big boxes: Decode today\'s signal, Ask the Oracle, Play a song. When all three are ticked you get DAY COMPLETE and your streak goes up by one. Under them is your streak (▲ N DAY STREAK), your free pass, and the unlock road with a NEXT line.' },
      { label: 'FREE PASS', text: 'Everyone gets 1 free pass every 7 days. If you miss exactly one day, the pass covers it automatically and your streak keeps going (you will see FREE PASS USED). Miss two days in a row and the streak starts over.' },
      { label: 'EARLY ACCESS', text: 'Open it from the banner or with the countdown command. It shows your streak and the next reward, buttons to jump to the Oracle, today\'s signal, Scan and Rewards, and a coming-soon supporter unlock. The daily game stays free.' },
      { label: 'ALBUM COMMANDS', text: 'today shows your 3 tasks, signal shows today\'s coded message, solve <answer> submits it, countdown shows the album release clock and opens Early Access, redeem <code> enters a secret DECODER code, intro replays the welcome, and status includes your streak.' },
      {
        label: 'BOOT LINES',
        text: 'A short welcome the first time. If you come back later, your earlier scrollback comes back as you left it.',
      },
      {
        label: 'COMMANDS',
        text: 'help, status, scan, encode / decode (Base64), hash (SHA-256), calc <expr>, oracle, tune, ping, uptime, date, whoami, history, open <screen>, clear, and guide <screen>.',
      },
      {
        label: 'SCAN / STATUS / PING',
        text: 'SCAN and PING are playful readouts, not a live radio. STATUS prints your real uptime, streak, signals and rewards, and points you to SYS for the full numbers.',
      },
      {
        label: 'HISTORY',
        text: 'Commands and the scrollback survive a refresh. Clear wipes the visible buffer, and a long-press of history lives with the saved list.',
      },
    ],
    tip: 'Type guide oracle (or any screen name) to read that screen’s guide right here in the shell.',
  },
  tools: {
    id: 'tools',
    title: 'TOOLS',
    what: 'A rack of everyday modules — a vitals reader, a light map, ciphers, a calculator, a tuner and metronome, an oscilloscope, and your rewards vault, plus the GAMES tile at the top — you can open one at a time.',
    steps: [
      'Tap a tile to open that tool.',
      'Use the ◀ TOOLS button at the top to come back to this grid.',
      'GAMES sits at the very top: UNDERGRID, PULSE and more. TODAY\'S SIGNAL is right under it (task 1 of your 3 daily tasks). Then open any tool, in order: Scan, Rewards, Calc, Tune, Cipher, Vitals, Scope or Residue.',
      'Each tool has its own ? guide once you are inside.',
    ],
    see: [
      { label: 'TODAY\'S SIGNAL', text: 'A new coded message every day. Tap CRACK IN CIPHER to decode it, then type the answer and tap SOLVE. That ticks off "Decode today\'s signal" on your TODAY card.' },
      { label: 'GAMES', text: 'UNDERGRID (a first-person maze), PULSE (a wireframe heart flapping through grid walls), Signal Match, Lock and Spectrum. Spectrum moved there from this grid.' },
      { label: 'SCOPE', text: 'An oscilloscope. Sample waves by default, or your mic if you allow it.' },
      { label: 'SCAN', text: 'A real QR code reader. Scan any QR code for a bonus drop (3 a day). Secret codes that start with DECODER: unlock hidden rewards and do not count toward the 3.' },
      { label: 'REWARDS', text: 'Everything you have unlocked: songs, deck skins, Oracle extras and messages.' },
      { label: 'VITALS', text: 'A heartbeat trace you can tap to a beat. It used to be called Pulse; that name now belongs to the game in GAMES.' },
      { label: 'RESIDUE', text: 'A residual-energy heatmap you can scan.' },
      { label: 'CIPHER', text: 'Real encode / decode for classic ciphers, plus a random key maker (KEY tab) and live SHA hashes (HASH tab).' },
      { label: 'TUNE', text: 'A mic tuner and a metronome in one tool. Switch with the TUNER / METRONOME tabs.' },
      { label: 'CALC', text: 'A daily-use calculator: math, tip splits, units, currency, dates, and BPM.' },
    ],
    tip: 'The album player is TRNS on the bottom bar, not a tile here. From the Terminal you can skip the grid and type open cipher, open tune, open scope, and so on.',
  },
  signal: {
    id: 'signal',
    title: 'SIGNAL',
    what: 'A practice RF tuner. You slide across a radio band and watch for a lock — it is a simulation, not a live radio.',
    steps: [
      'Drag the FREQ slider to wander the band (80 to 980 MHz).',
      'Watch STRENGTH. It climbs as you near the hidden carrier.',
      'Tap SWEEP to let the tuner walk the band upward on its own. Tap the slider to stop it.',
      'Tap NUDGE 440 to jump to 440.0 MHz, the sample lock point.',
    ],
    see: [
      { label: 'FREQ', text: 'The frequency you are tuned to, in megahertz.' },
      { label: 'STRENGTH', text: 'How strong the sample signal is at that frequency, as a percent.' },
      {
        label: 'LOCK ON',
        text: 'Shows when you are within 4 MHz of 440.0 and strength is over 70%. Otherwise it says searching.',
      },
    ],
    tip: 'The lock point is baked in for the beta, so you can always find it. Real airwaves are not being scanned.',
  },
  vitals: {
    id: 'vitals',
    title: 'VITALS',
    what: 'A heart-rate reader that uses your phone camera. Your fingertip gets a tiny bit darker every time your heart pushes blood into it, and Vitals turns that flicker into a live heartbeat trace and a BPM number. For fun & curiosity, not a medical device.',
    steps: [
      'Tap START SCAN and allow the camera. On most Android phones the flashlight turns on by itself.',
      'Rest one fingertip over the back camera so it covers the lens AND the flash completely. Press lightly. Pressing hard squeezes the blood out and flattens the signal.',
      'Hold still and breathe normally for about 10 seconds. The status goes from PLACE FINGERTIP OVER CAMERA to ACQUIRING… to LOCKED.',
      'Tap STOP when you are done. The reading is saved to the list below, and the camera and flash switch off.',
      'No camera, or it will not cooperate? Tap TAP TO SYNC along with your pulse instead. RESET clears the taps.',
    ],
    see: [
      { label: 'TRACE', text: 'While scanning, this is your real pulse wave, filtered live from the camera. Each bump is one heartbeat. When you are not scanning, it is an animated beat at the tapped tempo.' },
      { label: 'STATUS', text: 'PLACE FINGERTIP… means the lens is not fully covered. ACQUIRING… shows progress while it collects a steady signal. LOCKED means the beat has held steady for 6+ seconds. Lifting your finger starts over.' },
      { label: 'BPM / QUALITY', text: 'Beats per minute, plus a signal-quality percentage. Low quality usually means movement, too much pressure, or not enough light.' },
      { label: 'SOURCE', text: 'CAMERA while scanning, TAP when the number comes from your taps.' },
      { label: 'LAST READINGS', text: 'Your three most recent locked camera readings with the time. They stay on this device only.' },
    ],
    tip: 'iPhones (Safari) do not let web apps turn on the flashlight, so hold the phone near a bright lamp or window with your finger over the camera. A warm room helps too, because cold fingers give a weak signal. And again: for fun & curiosity, not a medical device.',
  },
  ghost: {
    id: 'ghost',
    title: 'GHOST',
    what: 'A playful “anomaly” meter. The EMF reading wanders and occasionally spikes — all of it is simulated for the beta.',
    steps: [
      'Watch the EMF meter. It drifts on its own and sometimes jumps.',
      'Raise SENSITIVITY if you want more of those jumps to be logged as events.',
      'Lower it if you only want the bigger spikes to show up in the list.',
      'When a spike clears the threshold, a timestamped note appears in the log.',
    ],
    see: [
      { label: 'SENSITIVITY', text: 'How easily a spike becomes a logged event, from 10% to 100%.' },
      { label: 'EMF', text: 'A sample field strength in µT. The bar color warms up as the value climbs.' },
      { label: 'EVENT LOG', text: 'Up to 12 recent notes, with a time and a level. They reset if you leave the tool.' },
    ],
    tip: 'Nothing here is measuring a real room. It is a mood-and-atmosphere toy with sample blips.',
  },
  residue: {
    id: 'residue',
    title: 'RESIDUE',
    what: 'A live light map. Residue turns what your back camera sees into a grid of glowing cells: brighter light means a brighter cell. Anything bright leaves a slowly fading afterglow trail, like the glow on an old CRT screen. That leftover glow is the “residue”. It is thermal-camera style, but it is not thermal.',
    steps: [
      'Tap START CAMERA and allow camera access. The flashlight stays off, since this measures the scene instead of lighting it.',
      'Point the back camera at lights, a window, a lamp or a screen. The grid fills with green: the brighter the spot, the brighter the cell.',
      'Sweep a flashlight or a phone screen across the view to draw a trail. Use DECAY (SHORT, MED, LONG) to choose how long trails take to fade, and GAIN to switch between AUTO (stretches the scene so even dim rooms show detail) and ABS (true brightness, so a dark room stays dark).',
      'Tap FREEZE to capture the map, trails included. It is saved as a small thumbnail under SNAPSHOTS. Tap a thumbnail to look at it again. The last 5 are kept on this device. RESUME carries on live, and STOP switches the camera off.',
      'No camera, or permission blocked? SCAN still rolls the old sample map, and SOURCE tells you which one you are looking at.',
    ],
    see: [
      { label: 'GRID', text: 'The camera view cut into 16 × 12 cells, the right way up and not mirrored. The outlined cell is the hotspot. The sample map is a smaller 10 × 8 grid.' },
      { label: 'HOTSPOT', text: 'Column,row of the brightest cell, then its brightness from 0 to 100. Counting starts at 0 in the top-left corner.' },
      { label: 'AVG LIGHT', text: 'The average brightness of the whole view from 0 to 100. It is relative. It is not lux and it is not a light-meter reading.' },
      { label: 'RESIDUE %', text: 'How much of the grid is lit only by fading afterglow rather than by light happening right now. Sweep a light and watch it climb.' },
      { label: 'SOURCE', text: 'CAMERA while live, SAMPLE for the pretend map, SNAPSHOT when you are looking at a saved one.' },
    ],
    tip: 'Honest note: this shows relative brightness, not real heat. Do not use it to hunt for hot spots. For the best trails, try a dim room and wave a phone screen slowly in front of the lens.',
  },
  blackbox: {
    id: 'blackbox',
    title: 'BLACKBOX',
    what: 'A little event recorder. While it is rolling, it stamps a new note every couple of seconds and keeps the tape on this device.',
    steps: [
      'Tap RECORD to start. The status flips to RECORDING and a “REC start” line is added.',
      'Watch the list grow. New lines arrive about every 1.6 seconds from a sample phrase list.',
      'Tap STOP when you are done. A “REC stop” line is added, and you can still scroll the tape.',
      'Tap CLEAR to erase the saved log. That also stops a recording if one is running.',
    ],
    see: [
      { label: 'STATUS', text: 'IDLE if the tape is empty, RECORDING while live, or STOPPED once you have frames to read back.' },
      { label: 'LOG', text: 'Timestamped lines, newest at the bottom of the growing list, saved in this browser.' },
      { label: 'CLEAR', text: 'Wipes the saved tape completely.' },
    ],
    tip: 'The notes themselves are sample flavor text. The timestamps and the fact that the log survives a refresh are real.',
  },
  cipher: {
    id: 'cipher',
    title: 'CIPHER',
    what: 'Your code workshop: a real encoder and decoder for classic ciphers, a random key maker, and a SHA hash tool, all in one place. What you type is transformed right here in the browser.',
    steps: [
      'Pick a TOOL tab at the top: CIPHER (the default), KEY or HASH.',
      'On the CIPHER tab, pick a CIPHER: Caesar, ROT13, Vigenère, Atbash, Base64, Binary, or Hex.',
      'Choose MODE — ENCODE to scramble, DECODE to come back.',
      'If you picked Caesar, set the SHIFT (0–25). For Vigenère, type a KEY.',
      'Type or paste your text in INPUT. The OUTPUT updates as you go.',
      'Tap COPY to grab the output. If decode fails, you will see a short error instead.',
      'KEY tab: choose HEX, BASE32 or PHRASE, set the length, and tap GENERATE for a fresh random key. COPY puts it on the clipboard.',
      'HASH tab: choose SHA-1, SHA-256, SHA-384 or SHA-512, type text, and the DIGEST updates live. COPY grabs it.',
    ],
    see: [
      { label: 'CAESAR / ROT13 / ATBASH', text: 'Letter-shift ciphers. ROT13 is a fixed 13-step Caesar. Atbash flips the alphabet.' },
      { label: 'VIGENERE', text: 'Uses your KEY to shift letters. Needs a key to work.' },
      { label: 'BASE64 / BINARY / HEX', text: 'Turns text into those encodings, or back again in DECODE.' },
      { label: 'OUTPUT', text: 'The live result, or an error if the input cannot be decoded with that cipher.' },
      { label: 'KEY', text: 'Real random keys from the browser’s crypto (crypto.getRandomValues). Nothing is saved unless you copy it.' },
      { label: 'HASH', text: 'A fingerprint of your text. The same input and algorithm always give the same digest, and you cannot turn a digest back into text.' },
    ],
    tip: 'Today’s signal opens here with CRACK IN CIPHER. These are real transforms for play and puzzle-solving, not for hiding anything important.',
  },
  uplink: {
    id: 'uplink',
    title: 'UPLINK',
    what: 'A focus timer, framed as holding an uplink. You work for a stretch, then take a short break. After four focus sessions you get a longer break. Finishing one session ticks off "Run one Uplink" on your TODAY card, raises your signal strength, and sometimes gives a bonus drop.',
    steps: [
      'Pick a length: 15, 25 or 50 minutes. Breaks run themselves — a short one after each focus, and a longer one after every four.',
      'Tap START. The big countdown is the time left in this phase. The dots under the clock are how many focus sessions you have in the current set of four.',
      'PAUSE holds the remaining time. RESET drops the current window without logging it and clears the set.',
      'Stay with the uplink. A brief switch is fine, but leaving mid-focus for more than about ten seconds can glitch the signal, and that partial session will not count. Locking the phone is usually treated as a freeze, not a leave, so a locked session can still complete.',
      'When a focus session finishes you get a short decode burst, and about one in five times a bonus drop, like the ones from SCAN. Optional: turn on HUM for a low ambient drone while you focus.',
    ],
    see: [
      { label: 'COUNTDOWN', text: 'Minutes and seconds left, with a ring that fills as the phase runs. UPLINK HELD is a focus window; BREAK is a rest.' },
      { label: 'SIGNAL STRENGTH', text: 'A rank that climbs with every completed focus session: WEAK, STABLE, LOCKED, BEACON, then GHOST, shown as one to five bars.' },
      { label: 'FOCUS DAYS', text: 'How many days in a row you have finished at least one focus session. This is separate from your main streak, which needs all 3 daily tasks.' },
      { label: 'HUM', text: 'A generated ambient drone during focus. Off by default. A track from the album can replace it later.' },
    ],
    tip: 'The timer follows the clock, so it stays honest if you lock the phone or refresh the page. A focus session is only logged if you actually finish it. Uplink bonus drops do not use up your 3 daily QR drops.',
  },
  tune: {
    id: 'tune',
    title: 'TUNE',
    what: 'Two music helpers in one tool. TUNER listens through your microphone and tells you which note you are playing and whether it is flat or sharp. METRONOME gives you a steady click to practice with.',
    steps: [
      'Pick a tab at the top: TUNER or METRONOME. Only the open tab is running, so the mic and the click stop when you switch.',
      'TUNER: tap START TUNER and allow the microphone. Play or sing one note at a time and let it ring. The big letter is the note the deck hears.',
      'Watch the needle. Left of center means flat (too low), right means sharp (too high). When the readout says IN TUNE and the box glows, you are within 5 cents of perfect.',
      'Playing guitar, bass or ukulele? Pick it under INSTRUMENT. The strings show up as a row, and the closest one lights up.',
      'METRONOME: set the BPM with − and +, the slider, or TAP TEMPO along to a song. Pick a TIME SIGNATURE (4/4, 3/4, 6/8, 7/8 and more) and an optional SUBDIVISION.',
      'Tap START. The first beat of each bar is higher and brighter so you always know where “one” is. Tap STOP when you are done. Settings are saved for next time.',
    ],
    see: [
      { label: 'NOTE / HZ', text: 'The nearest note name and octave, like A4 or E2, and the exact pitch the mic heard. Concert A is 440 Hz.' },
      { label: 'CENTS', text: 'How far off you are. 100 cents is one whole piano key, so 5 cents is a tiny sliver. A plus means sharp, a minus means flat.' },
      { label: 'NEEDLE', text: 'Slides along a scale from −50 to +50 cents. The bright band in the middle is the IN TUNE zone.' },
      { label: 'STRINGS', text: 'In a guitar, bass or ukulele preset, the target strings with their pitches. The nearest one is highlighted.' },
      { label: 'A4 REFERENCE', text: 'What pitch the note A above middle C should be. 440 Hz is standard. Slide it between 430 and 450 if your band or recording uses a different reference.' },
      { label: 'BEAT LIGHTS', text: 'One box per beat in the bar. The lit box is the beat you are on, and the tall one on the left is beat one.' },
      { label: 'BPM / TAP TEMPO', text: 'Beats per minute, 30 to 300. Tap a few times at your own pace and the deck works out the BPM. If you stop for two seconds it starts counting again.' },
      { label: 'VISUAL ONLY', text: 'Turns the click sound off and leaves just the flashing lights. Handy in a quiet room.' },
    ],
    tip: 'Tuner: go somewhere quiet, pluck one string at a time, and hold the phone close. If the mic is blocked, allow microphone access for this site in your browser settings. Metronome: no sound on an iPhone? The silent switch can mute web audio, so flip it or use VISUAL ONLY.',
  },
  scan: {
    id: 'scan',
    title: 'SCAN',
    what: 'A real QR code reader that uses your back camera. Point it at anything — a menu, a poster, a Wi-Fi card — and the deck may give you a bonus drop. Secret codes that start with DECODER: still open their special rewards, and those do not count toward the 3 a day.',
    steps: [
      'Tap START SCAN and allow the camera.',
      'Hold the code inside the frame, about a hand\'s length away, in decent light. It locks on by itself.',
      'If it is a new everyday code, a short animation reveals a BONUS DROP: a line from the album, an Oracle whisper, a step closer to a locked reward, or a rare find.',
      'You can get 3 bonus drops per local day. The line "Scan any QR code for a bonus drop (n/3 today)" shows how many you have used. After that the code still reads normally, and the same code can still earn a drop after midnight.',
      'Each unique code only drops once. The deck stores a hash of what it saw, never the original text.',
      'If it was a DECODER: code, you will see KEY ACCEPTED. That is a specific secret, not a random drop, and it does not use up a daily drop.',
      'Read what it found. COPY puts the text on your clipboard. For links, OPEN asks you to confirm first, so nothing opens by surprise.',
      'Camera blocked, or the code is in a screenshot? Tap FROM PHOTO and pick an image instead.',
    ],
    see: [
      { label: 'VIEWFINDER', text: 'The live camera picture with corner brackets. The camera switches off as soon as a code is found, or when you leave the screen.' },
      { label: '(n/3 today)', text: 'How many bonus drops you have found today. It resets at local midnight. DECODER: codes do not change this number.' },
      { label: 'BONUS DROP', text: 'A short decode, then a surprise: a line from the album, an Oracle whisper, a step toward a locked reward, or a rare find.' },
      { label: 'DROP LIMIT', text: 'After 3 drops, new everyday codes still show their text or link, plus BONUS DROP LIMIT REACHED — 3/3 TODAY · RESETS AT MIDNIGHT. Those codes are not marked as used, so they can drop tomorrow.' },
      { label: 'LINK / TEXT', text: 'Exactly what the code contains. Links show their website name before you open them.' },
      { label: 'SECRET CODE', text: 'KEY ACCEPTED means a new DECODER: unlock. KEY ALREADY USED means you already have it. UNKNOWN means the code is not one of ours.' },
    ],
    tip: 'Only open links you trust, since anyone can print a QR code. You can also type a DECODER: code in the Terminal with redeem <code>. Track 04 (A Greater Simulation) and one keepsake message stay exclusive to their hidden codes. Bonus drops cannot open them.',
  },
  transmissions: {
    id: 'transmissions',
    title: 'TRANSMISSIONS',
    what: 'The music player for the album DECODER. A coming-soon teaser of Elara sits at the top, and she also appears on the lock screen while a track plays. Tracks start locked, and you open them by playing the deck: the first one is free, the next opens when you solve a Signal of the Day, and a hidden one opens with a QR code found in the wild.',
    steps: [
      'Open it from the TRNS button on the bottom bar. A compact TRANSMISSION 00 // TEASER sits at the top. Tap the poster to expand it and play the coming-soon clip of Elara, with sound. Playing the teaser pauses the album tracks, and hitting PLAY on a track pauses the teaser.',
      'Tap PLAY to start the first transmission, Empty Saint. You can also tap any unlocked track in the list.',
      'Drag or tap the time bar to jump around in the song. Times on either side are how far you are and the total length. ◀◀ restarts if you are more than 3 seconds in, otherwise it goes to the previous unlocked track. ▶▶ skips to the next unlocked one. −10 and +10 jump ten seconds. REPEAT cycles ALL (loop the unlocked tracks), ONE (loop this track) and OFF (stop after the last one).',
      'If the track has lyrics, tap LYRICS to read along. The words open in a panel under the title, so the time bar and buttons stay on screen. The line being sung lights up and the text scrolls by itself. Swipe it if you want to look ahead, and it will follow again after a few seconds.',
      'Locked tracks show [LOCKED] TRANSMISSION 03 and a hint. Finish your first day (all 3 tasks on the TODAY card) to open the third one, and scan a secret DECODER: code with SCAN to open the fourth.',
      'Keep playing while you use the rest of the deck. A NOW PLAYING strip appears at the bottom of the screen, and the lock screen shows Elara with play, pause, skip and seek controls.',
    ],
    see: [
      { label: 'TEASER', text: 'TRANSMISSION 00 is a short coming-soon clip of Elara. It starts as a small 16:9 thumbnail so the Play button and time bar below stay on screen. Tap it to expand and play; tap again to pause. It uses a regular video element, not the album player, so lock-screen controls stay tied to the music.' },
      { label: 'VISUAL', text: 'Phosphor bars that pulse with the song and the beat. It is a visual effect that moves with the playback time and the lyrics, not a live analysis of the sound.' },
      { label: 'LYRICS', text: 'A scrollable phosphor panel with the words in stanzas. It only appears for an unlocked track that has lyrics. Official lyrics, like A Greater Simulation, have no [Verse] or [Chorus] labels.' },
      { label: 'NOW PLAYING', text: 'A small strip at the bottom of other screens while music is going. Tap it, or the TRNS button on the bar, to come back to the player. On the lock screen, Elara is the artwork and the artist is mXm.' },
      { label: 'BACKGROUND PLAY', text: 'Music keeps going if you switch apps or lock the screen, and it moves on to the next unlocked track by itself.' },
    ],
    tip: 'TRNS on the bottom bar always opens this player. On iPhone, background and lock-screen play works best when you open the deck in Safari. The home-screen app can pause the music when you lock the phone on some iOS versions. If it stops, open the lock-screen controls or come back and tap PLAY. The silent switch can also mute web audio, so flip it so no orange shows.',
  },
  archive: {
    id: 'archive',
    title: 'REWARDS',
    what: 'Your vault of rewards for the album DECODER: album tracks, deck skins, Oracle extras and hidden messages. Locked items show as [LOCKED] along with what earns them. Unlocked tracks have a PLAY button that opens them in TRANSMISSIONS.',
    steps: [
      'Check the summary line for how many rewards you have, your streak and your decoded signals.',
      'Read a locked item\'s requirement: a streak length, a number of decoded signals, a secret code found in the wild, or release day.',
      'Earn them by finishing your 3 daily tasks to grow your streak, and by scanning secret DECODER: codes. Bonus drops from SCAN can help too.',
      'Once you unlock a skin (AMBER, ICE or GHOST), pick it under ACTIVE SKIN. It recolors the whole deck.',
    ],
    see: [
      { label: 'REWARDS X/Y', text: 'How much of the vault you have opened.' },
      { label: '3/7 DAYS', text: 'How close you are to a streak reward.' },
      { label: 'ACTIVE SKIN', text: 'The deck color. Only unlocked skins can be picked. PHOSPHOR green is always available.' },
    ],
    tip: 'Progress is saved on this device only. Clearing site data or switching phones starts you fresh.',
  },
  calc: {
    id: 'calc',
    title: 'CALC',
    what: 'A daily-use calculator in the same green phosphor as the rest of the deck. It does ordinary math, plus bill splitting, percentages, unit and currency conversion, date math, and BPM-to-milliseconds for delay and reverb settings.',
    steps: [
      'Pick a MODE along the top: BASIC, SPLIT, PERCENT, UNITS, FX, DATE, or BPM.',
      'In BASIC, tap the keys or type on a keyboard. A running result appears as you go. Press = to lock it onto the tape.',
      'ANS recalls the last result. MC / MR / M+ / M− are a memory that survives a refresh. Tap a tape line to reuse it.',
      'SPLIT takes a bill, a tip percent, and a head count, then shows the total and each person’s share. ROUND UP sends each share to the next dollar.',
      'PERCENT answers three everyday questions: X% of Y, X is what % of Y, and the percent change from A to B.',
      'UNITS converts length, weight, temperature, volume, speed, and data sizes. SWAP flips the two sides.',
      'FX converts currencies using a public rate feed, then remembers the table so it still works offline. DATE counts days between, days until, or a date plus or minus a number of days.',
      'BPM turns a tempo into millisecond timings for whole, half, quarter, eighth, and sixteenth notes — straight, dotted, and triplet. You can also go from milliseconds back to BPM, and see the beat in Hz.',
    ],
    see: [
      { label: 'BASIC', text: 'The expression on top, the live result underneath, and a short history tape. Parentheses, %, and ± are all supported. The parser never uses eval.' },
      { label: 'SPLIT', text: 'Tip presets at 15 / 18 / 20 / 25%, or type your own. Per-person and total amounts, with an optional round-up.' },
      { label: 'FX', text: 'A “RATES AS OF …” stamp tells you when the table was last fetched. If the network is down, it uses the saved table and says so.' },
      { label: 'BPM', text: 'A grid of delay times at the current tempo. Tap a cell to load that note into the ms-to-BPM box.' },
    ],
    tip: 'From the Terminal you can type calc 19.99*1.08 and get the answer without leaving the shell. Currency rates are stored on this device, so FX still works mid-flight after one successful fetch.',
  },
  oracle: {
    id: 'oracle',
    title: 'ORACLE',
    what: 'A three-card horoscope drawn from 12 Core Fragments. It talks in warm, plain language with a little cyber metaphor.',
    steps: [
      'Type a question — love, work, the album, whatever is on your heart. A statement works too.',
      'Tap CONSULT and wait through the short scan. Status lines type out, then the glyphs flicker in from Past to Future.',
      'Read your answer at the top: your question restated, one image, then a plain "So the answer is…" line. Tap FULL SPREAD for each card, the TRANSMISSION and the VIBE CHECK.',
      'Tap FRAGMENTS in the title to browse all 12. Tap one to read its essence, then PULL to return.',
      'Your pulls stay in HISTORY. CLEAR wipes that saved list.',
    ],
    see: [
      { label: 'STREAK', text: 'Asking the Oracle is task 2 of your 3 daily tasks (the first ask each local day ticks it). Finish all 3 tasks to add a day to your streak. A free pass (1 every 7 days) covers one missed day. Streak days 1, 3, 7, 14 and 30 unlock rewards.' },
      {
        label: 'THE 12 CORE FRAGMENTS',
        text: 'Staff, Wing, Vein, Circle, Fracture, Triangle, Hum, Coil, Gate, Residue, Mirror, and Mark. Each one has its own glyph and meaning, and it reads differently in Past, Present, or Future.',
      },
      {
        label: 'CONSULT SEQUENCE',
        text: 'A 1.5 to 2.5 second scan with typed status lines, then the three glyphs resolve one after another. If you prefer reduced motion, you get a calm 0.6 second pause instead.',
      },
      {
        label: 'YOUR ANSWER',
        text: 'Three short parts: what you asked, one line of imagery, then a gentle wrap-up that starts "So the answer is…". It reads the words of your question (love, work, music, health, when, should…) so the reading is about what you asked. Ask the same question on the same day and you get the same answer. A small dim line underneath keeps the old mood of the cards.',
      },
      {
        label: 'TRANSMISSION',
        text: 'A short summary that ties the three cards together. If you asked a question, it starts with About "…":.',
      },
      {
        label: 'VIBE CHECK',
        text: 'A light extra: lucky number, power hour, mood color, and a do / don’t tip. Not advice about health, money, or the law.',
      },
      {
        label: 'HISTORY',
        text: 'Recent pulls are saved on this device and come back after a refresh.',
      },
    ],
    tip: 'You can also type oracle in the Terminal (and add a question after it) for the same kind of reading in text form.',
  },
  logs: {
    id: 'logs',
    title: 'LOGS',
    what: 'Your activity feed. Every line is something you really did on this deck: unlocks, finished days, signals decoded, secret codes, bonus drops, songs played, Oracle questions, Vitals readings and more. Nothing is simulated.',
    steps: [
      'Read the feed from the top. The newest line is first, grouped by day.',
      'Tap a filter chip to narrow it: REWARDS (unlocks, secret codes, skins, songs, bonus drops), DAILY (finished days, free passes, signals, Oracle) or TOOLS (Vitals, Residue). ALL shows everything.',
      'Gold lines are things you earned: an unlock or a redeemed code.',
      'CLEAR wipes the feed (tap it twice). Your progress, streak and unlocks are not touched.',
      'Nothing yet? Consult the Oracle, crack today’s signal or play a transmission, and the first lines appear here.',
    ],
    see: [
      { label: 'COUNTER', text: 'The title tag is the lines you can see over the total lines kept.' },
      { label: 'TIME', text: 'The clock time on your device. “--:--” means only the day was known, and EARLIER means it happened before the feed started.' },
      { label: 'TAG', text: 'What kind of event it was: UNLOCK, SECRET, SKIN, STREAK, SIGNAL, ORACLE, TRACK, BONUS, VITALS, RESIDUE or UPLINK.' },
    ],
    tip: 'The feed lives only on this device and keeps the latest 400 lines. Use the Oracle and the daily signal to watch it fill.',
  },
  sys: {
    id: 'sys',
    title: 'SYS',
    what: 'Your deck status: the album countdown, how long this session has been running, and your streak, your free pass, the full unlock road, and your real numbers. Everything here is read from this device.',
    steps: [
      'Check the ALBUM line at the top for the time left until the album DECODER is out.',
      'UPTIME is how long you have had the deck open this visit. It ticks every second.',
      'Read the streak line and the UNLOCK ROAD: it lists days 1, 2, 3, 5, 7, 10, 14, 21 and 30, what each one unlocks, a lock until you get there, and how many days to the NEXT one.',
      'Tap REPLAY INTRO any time to see the 3 welcome screens again.',
      'Read the stats: your streak, signals decoded, Oracle asks, secret codes and so on.',
      'The two bars show how many REWARDS and SONGS you have unlocked.',
      'TODAY shows which of the 3 tasks (signal, Oracle, song) are done, and how many bonus drops you have found today.',
    ],
    see: [
      { label: 'ALBUM COUNTDOWN', text: 'Counts down to the release of the album DECODER. When it hits zero it reads TRANSMISSION LIVE and unlocks the title track in your rewards.' },
      { label: 'UPTIME', text: 'Hours, minutes and seconds since this session booted.' },
      { label: 'STREAK / BEST', text: 'Days in a row you finished all 3 daily tasks, and your longest run. A free pass (1 every 7 days) covers one missed day.' },
      { label: 'SIGNALS', text: 'Daily coded signals you have solved.' },
      { label: 'REWARDS / SONGS', text: 'Rewards and album songs unlocked, out of the total.' },
      { label: 'PLAYS / VITALS', text: 'Track listens since the activity feed started, and the Vitals readings saved on this device.' },
      { label: 'BONUS DROPS n/3', text: 'Bonus drops found today, on the TODAY row. It resets at local midnight. DECODER: codes do not count.' },
    ],
    tip: 'These numbers never leave your phone. To earn more of them: do your 3 daily tasks, scan any QR code for bonus drops (3 a day), or find secret DECODER: codes in the wild.',
  },
  scope: {
    id: 'scope',
    title: 'SCOPE',
    what: 'An oscilloscope — a graph of a wave over time — now a module in Tools. It can play a built-in sample wave, or try to listen to your microphone.',
    steps: [
      'Open SCOPE from the Tools grid (it used to live on the bottom bar).',
      'Pick a WAVE (sine, square, saw, triangle, or noise) when you are on the sample source.',
      'Use FREQ, AMP, and TIMEBASE to change how the sample wave looks.',
      'Tap RUN / STOP to freeze or restart the trace.',
      'Turn MIC on if you want the trace to follow your mic. If permission is denied, it stays on the sample wave.',
      'Read FREQ, VPP, and RMS under the screen — live measurements of what you are seeing.',
    ],
    see: [
      { label: 'SAMPLE / MIC TAG', text: 'The tag above the trace tells you which source is driving it.' },
      { label: 'FREQ / VPP / RMS', text: 'Estimated frequency, peak-to-peak amplitude, and RMS level of the current trace.' },
      { label: 'FREQ & TIMEBASE', text: 'Locked out while the mic is live, because those sliders belong to the sample generator.' },
      { label: 'AMP', text: 'Scales the vertical size of the trace, for both sample and mic.' },
    ],
    tip: 'SCOPE sits in Tools, next to TUNE. The built-in waves are a demo signal. MIC is the one that tries to show the real world, and only after you allow it.',
  },
  spectrum: {
    id: 'spectrum',
    title: 'SPECTRUM',
    what: 'A spectrum analyzer — bars that show how much energy sits in each frequency band — now in GAMES. Sample animation by default, or your mic if you allow it.',
    steps: [
      'Open SPECTRUM from GAMES (Tools → GAMES tile). It used to live in the Tools grid.',
      'Watch the bars dance. The default view is a sample spectrum for the beta.',
      'Turn MIC on to try a live analysis of whatever the microphone hears.',
      'Use BANDS to choose how many bars you see (12 to 48).',
      'Use DECAY to control how quickly a bar falls after a peak — lower is snappier, higher is smoother.',
    ],
    see: [
      { label: 'SAMPLE / MIC TAG', text: 'The tag above the bars shows which source is driving them.' },
      { label: 'BANDS', text: 'How finely the spectrum is split. More bands, more detail.' },
      { label: 'DECAY', text: 'How long a peak lingers before the bar drops.' },
      { label: 'MIC ERROR', text: 'If the browser blocks the mic, a short hint appears and the sample view stays on.' },
    ],
    tip: 'SPECTRUM sits in GAMES now. If the bars look “fake,” check the SAMPLE / MIC tag. SAMPLE means the demo; MIC means it is listening.',
  },
}

export const GUIDE_ALIASES: Record<string, GuideId> = {
  terminal: 'terminal',
  term: 'terminal',
  shell: 'terminal',
  tools: 'tools',
  tool: 'tools',
  signal: 'signal',
  key: 'cipher',
  keys: 'cipher',
  pulse: 'vitals',
  vitals: 'vitals',
  ghost: 'ghost',
  residue: 'residue',
  blackbox: 'blackbox',
  box: 'blackbox',
  cipher: 'cipher',
  hash: 'cipher',
  uplink: 'uplink',
  focus: 'uplink',
  pomodoro: 'uplink',
  timer: 'uplink',
  tuner: 'tune',
  tune: 'tune',
  tuning: 'tune',
  metronome: 'tune',
  metro: 'tune',
  click: 'tune',
  bpm: 'tune',
  scan: 'scan',
  qr: 'scan',
  archive: 'archive',
  vault: 'archive',
  unlocks: 'archive',
  rewards: 'archive',
  streak: 'terminal',
  today: 'terminal',
  intro: 'terminal',
  transmissions: 'transmissions',
  trns: 'transmissions',
  xmit: 'transmissions',
  music: 'transmissions',
  tracks: 'transmissions',
  player: 'transmissions',
  album: 'transmissions',
  calc: 'calc',
  calculator: 'calc',
  oracle: 'oracle',
  orcl: 'oracle',
  logs: 'logs',
  log: 'logs',
  sys: 'sys',
  system: 'sys',
  scope: 'scope',
  spectrum: 'spectrum',
  spec: 'spectrum',
}

export function isGuideId(value: string): value is GuideId {
  return (GUIDE_IDS as readonly string[]).includes(value)
}

export function resolveGuideId(value: string): GuideId | null {
  const key = value.trim().toLowerCase()
  const id = GUIDE_ALIASES[key]
  return id && !isShelved(id) ? id : null
}

export function formatGuideLines(guide: Guide): string[] {
  const lines = [
    `${guide.title}  —  GUIDE`,
    'WHAT IT IS',
    `  ${guide.what}`,
    'HOW TO USE',
  ]
  guide.steps.forEach((step, i) => {
    lines.push(`  ${i + 1}. ${step}`)
  })
  lines.push("WHAT YOU'LL SEE")
  for (const row of guide.see) {
    lines.push(`  ${row.label} — ${row.text}`)
  }
  lines.push('TIP')
  lines.push(`  ${guide.tip}`)
  return lines
}
