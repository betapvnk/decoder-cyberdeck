/**
 * In-app newbie guides for every screen and tool.
 * Edit copy here; the Guide panel and the Terminal `guide` command both read this.
 */

export const GUIDE_IDS = [
  'terminal',
  'tools',
  'signal',
  'key',
  'pulse',
  'ghost',
  'residue',
  'blackbox',
  'cipher',
  'hash',
  'uplink',
  'tuner',
  'metronome',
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

export type GuideId = (typeof GUIDE_IDS)[number]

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
    what: 'A command shell for talking to the deck, like a tiny green text chat with the machine.',
    steps: [
      'Type a command in the line at the bottom and press Enter (or Send).',
      'Start with help to see every command.',
      'The blue banner under the title is the album countdown. Tap “or click here to unlock it early” for the EARLY ACCESS panel, or type countdown.',
      'Use the up and down arrows to walk back through commands you already ran.',
      'Try open oracle or open cipher to jump straight to another screen.',
      'Type clear if you want a fresh buffer. Your command history still stays saved.',
    ],
    see: [
      { label: 'COUNTDOWN BANNER', text: 'A blue two-line clock pinned under the title: COUNTDOWN TO DECODER ALBUM, ticking down to release. After release it reads TRANSMISSION LIVE with a LISTEN NOW link.' },
      { label: 'EARLY ACCESS', text: 'Open it from the banner or with the countdown command. It shows your live Oracle streak and the next milestone, how many signals you have cracked, buttons to SCAN and ARCHIVE, and a coming-soon supporter unlock. The daily game stays free.' },
      { label: 'ALBUM COMMANDS', text: 'signal shows today\'s coded message, solve <answer> submits it, countdown shows the album release clock and opens Early Access, redeem <code> enters a DECODER code, and status now includes your streak.' },
      {
        label: 'BOOT LINES',
        text: 'A short welcome the first time, or “session restored” when your earlier scrollback comes back.',
      },
      {
        label: 'COMMANDS',
        text: 'help, status, scan, encode / decode (Base64), hash (SHA-256), calc <expr>, oracle, uplink, ping, uptime, date, whoami, history, open <screen>, clear, and guide <screen>.',
      },
      {
        label: 'SCAN / STATUS / PING',
        text: 'These print a flavorful snapshot of the deck. The numbers are sample readings for the beta, not a live radio.',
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
    what: 'A rack of little modules — tuners, metronomes, keys, ciphers, a calculator, a focus timer, and the like — you can open one at a time.',
    steps: [
      'Tap a tile to open that tool.',
      'Use the ◀ TOOLS button at the top to come back to this grid.',
      'Start with the INCOMING SIGNAL and TRANSMISSIONS at the top, then open any tool: Signal, Key, Pulse, Ghost, Residue, Blackbox, Cipher, Hash, Uplink, Tuner, Metronome, Scan, Archive or Calc.',
      'Each tool has its own ? guide once you are inside.',
    ],
    see: [
      { label: 'INCOMING SIGNAL', text: 'A new coded message every day. Tap CRACK IN CIPHER to decode it, then type the answer and tap SOLVE. Solved signals unlock things in the ARCHIVE.' },
      { label: 'TRANSMISSIONS', text: 'The album music player, shown as a tile under INCOMING SIGNAL. Tap PLAY right there, or open the full player with lyrics.' },
      { label: 'SCAN', text: 'A real QR code reader. Codes that start with DECODER: unlock hidden items.' },
      { label: 'ARCHIVE', text: 'Everything you have unlocked: track teasers, deck skins, Oracle extras and messages.' },
      { label: 'SIGNAL', text: 'A sample RF tuner you can sweep until it “locks.”' },
      { label: 'KEY', text: 'Makes real random keys and passphrases you can copy.' },
      { label: 'PULSE', text: 'A heartbeat trace you can tap to a beat.' },
      { label: 'GHOST', text: 'A playful EMF / anomaly meter with a spike log.' },
      { label: 'RESIDUE', text: 'A residual-energy heatmap you can scan.' },
      { label: 'BLACKBOX', text: 'A recorder that keeps timestamped notes on this device.' },
      { label: 'CIPHER', text: 'Real encode / decode for several classic ciphers.' },
      { label: 'HASH', text: 'Live SHA digests of whatever you type.' },
      { label: 'UPLINK', text: 'A focus timer you hold like an uplink, with an optional ambient hum.' },
      { label: 'CALC', text: 'A daily-use calculator: math, tip splits, units, currency, dates, and BPM.' },
    ],
    tip: 'From the Terminal you can skip the grid and type open cipher, open key, and so on.',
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
  key: {
    id: 'key',
    title: 'KEY',
    what: 'A key maker. It rolls a fresh random value using the browser’s real crypto, then shows it so you can copy it.',
    steps: [
      'Pick a FORMAT: HEX, BASE32, or PHRASE (a short word passphrase).',
      'Set the length — BYTES for hex and base32 (8–32), or WORDS for a phrase (4–10).',
      'Tap GENERATE any time you want a new one. Changing format or length also rolls a new key.',
      'Tap COPY to put it on the clipboard.',
    ],
    see: [
      { label: 'OUTPUT', text: 'The current key, in the format you picked.' },
      { label: 'GENERATE', text: 'Draws a new key. Nothing is saved unless you copy it.' },
      { label: 'ENTROPY NOTE', text: 'The hint at the bottom is literal: keys come from crypto.getRandomValues.' },
    ],
    tip: 'These are real random keys, but this screen does not store them. Copy anything you want to keep.',
  },
  pulse: {
    id: 'pulse',
    title: 'PULSE',
    what: 'A heart-rate reader that uses your phone camera. Your fingertip gets a tiny bit darker every time your heart pushes blood into it, and Pulse turns that flicker into a live heartbeat trace and a BPM number. For fun & curiosity, not a medical device.',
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
    what: 'A real encoder and decoder for several classic ciphers. What you type is transformed right here in the browser.',
    steps: [
      'Pick a CIPHER: Caesar, ROT13, Vigenère, Atbash, Base64, Binary, or Hex.',
      'Choose MODE — ENCODE to scramble, DECODE to come back.',
      'If you picked Caesar, set the SHIFT (0–25). For Vigenère, type a KEY.',
      'Type or paste your text in INPUT. The OUTPUT updates as you go.',
      'Tap COPY to grab the output. If decode fails, you will see a short error instead.',
    ],
    see: [
      { label: 'CAESAR / ROT13 / ATBASH', text: 'Letter-shift ciphers. ROT13 is a fixed 13-step Caesar. Atbash flips the alphabet.' },
      { label: 'VIGENERE', text: 'Uses your KEY to shift letters. Needs a key to work.' },
      { label: 'BASE64 / BINARY / HEX', text: 'Turns text into those encodings, or back again in DECODE.' },
      { label: 'OUTPUT', text: 'The live result, or an error if the input cannot be decoded with that cipher.' },
    ],
    tip: 'These are real transforms, not a demo. They are for play and puzzle-solving, not for hiding anything important.',
  },
  hash: {
    id: 'hash',
    title: 'HASH',
    what: 'A live fingerprint maker. It runs a real SHA hash of whatever you type, using the browser’s Web Crypto.',
    steps: [
      'Pick an ALGO: SHA-1, SHA-256, SHA-384, or SHA-512.',
      'Type or paste text in INPUT. The DIGEST updates on its own.',
      'Tap COPY to put the hex digest on the clipboard.',
    ],
    see: [
      { label: 'ALGO', text: 'Which SHA family to use. Longer names make longer digests.' },
      { label: 'DIGEST', text: 'The hash as hexadecimal. Same input and algo always give the same digest.' },
      { label: 'BYTE COUNT', text: 'The hint under the box tells you how many bytes the digest is (half the hex length).' },
    ],
    tip: 'A hash is a fingerprint, not a lockbox — you cannot turn the digest back into the original text.',
  },
  uplink: {
    id: 'uplink',
    title: 'UPLINK',
    what: 'A focus timer, framed as holding an uplink. You work for a stretch, then take a short break. After four focus sessions you get a longer break.',
    steps: [
      'Pick a preset: 25/5 (classic), 50/10, or CUSTOM to set your own focus and break lengths.',
      'Tap ESTABLISH UPLINK to start a focus window. The big countdown is the time left in this phase.',
      'PAUSE holds the remaining time. ABORT drops the current window without logging it.',
      'When focus ends you get a soft chime (and a buzz, if your phone allows it) and a break begins. The next focus starts itself after the break.',
      'Optional: turn on HUM for a low ambient drone while you focus. NOTIFY can also ping you when a phase ends, but only if you grant notification permission.',
    ],
    see: [
      { label: 'COUNTDOWN', text: 'Minutes and seconds left, with a ring that empties as the phase runs down.' },
      { label: 'FOCUS / BREAK / LONG BREAK', text: 'The current phase. A long break lands after every four completed focus sessions.' },
      { label: 'HUM', text: 'A generated ambient drone during focus, with a volume slider. It is designed so a track from the album can replace it later.' },
      { label: 'LOG', text: 'Today’s completed focus sessions, total focus minutes, a 7-day bar chart, and your current daily streak.' },
    ],
    tip: 'The timer follows the clock, not background ticking, so it stays honest if you lock the phone or refresh the page. A focus session is only logged if you actually finish it.',
  },
  tuner: {
    id: 'tuner',
    title: 'TUNER',
    what: 'A chromatic tuner that listens through your microphone and tells you which note you are playing and whether it is flat or sharp. Works for guitar, bass, ukulele, a violin, or just your own voice.',
    steps: [
      'Tap START TUNER and allow the microphone when your phone asks.',
      'Play or sing one note at a time and let it ring. The big letter is the note the deck hears.',
      'Watch the needle. Left of center means flat (too low), right means sharp (too high). Nudge your string or pitch until it sits in the middle.',
      'When the readout says IN TUNE and the box glows, you are within 5 cents of perfect.',
      'Playing guitar, bass or ukulele? Pick it under INSTRUMENT. The strings show up as a row, and the closest one lights up so you know which string you are tuning.',
      'Tap STOP when you are done. The microphone also switches off if you leave the screen.',
    ],
    see: [
      { label: 'NOTE', text: 'The nearest note name and octave, like A4 or E2. A # means a sharp note, the black keys on a piano.' },
      { label: 'HZ', text: 'The exact pitch the mic heard, in vibrations per second. Concert A is 440 Hz.' },
      { label: 'CENTS', text: 'How far off you are. 100 cents is one whole piano key, so 5 cents is a tiny sliver. A plus means sharp, a minus means flat.' },
      { label: 'NEEDLE', text: 'Slides along a scale from −50 to +50 cents. The bright band in the middle is the IN TUNE zone.' },
      { label: 'STRINGS', text: 'In a guitar, bass or ukulele preset, the target strings with their pitches. The nearest one is highlighted, and the cents readout is measured against that string.' },
      { label: 'A4 REFERENCE', text: 'What pitch the note A above middle C should be. 440 Hz is standard. Slide it between 430 and 450 if your band, piano or recording uses a different reference.' },
      { label: 'NO SIGNAL', text: 'The deck only shows a note when it hears a clear, steady pitch. Silence, room hiss and loud background talk are ignored on purpose.' },
    ],
    tip: 'Pluck one string at a time and let it ring for a moment. Hold the phone close to the sound, and go somewhere quiet. If the mic is blocked, allow microphone access for this site in your browser settings.',
  },
  metronome: {
    id: 'metronome',
    title: 'METRONOME',
    what: 'A steady click you can practice with, so your playing stays in time. Pick a speed and a beat pattern, then hit START and play along.',
    steps: [
      'Set the speed in BPM (beats per minute) with the − and + buttons, the slider, or by tapping TAP TEMPO along to a song. Hold − or + to move faster.',
      'Pick a TIME SIGNATURE. 4/4 is the usual pop and rock count. 3/4 is a waltz. 6/8 and 7/8 are the lopsided ones.',
      'Optional: add a SUBDIVISION to hear extra clicks between the beats, like 8ths (two per beat), triplets (three) or 16ths (four).',
      'Tap START. The first beat of each bar is higher and brighter so you always know where “one” is.',
      'Tap STOP when you are finished. Your settings are saved for next time.',
    ],
    see: [
      { label: 'BEAT LIGHTS', text: 'One box per beat in the bar. The lit box is the beat you are on, and the tall one on the left is beat one.' },
      { label: 'BPM', text: 'Beats per minute. 60 is one click per second. Slow songs sit around 60 to 80, and fast ones go past 140. The range here is 30 to 300.' },
      { label: 'TAP TEMPO', text: 'Tap a few times at your own pace and the deck works out the BPM for you. If you stop for two seconds it starts counting again.' },
      { label: 'ACCENTS', text: 'Beat one is the strongest click. In 5/4, 6/8 and 7/8 there is also a medium click where each group of beats starts, like 1-2-3 4-5 for 5/4.' },
      { label: 'X/8 TIMES', text: 'In 6/8 and 7/8 each beat is an eighth note, so BPM counts eighths. 6/8 at 120 feels like two big beats at 40 per minute.' },
      { label: 'VISUAL ONLY', text: 'Turns the sound off and leaves just the flashing lights. Handy in a quiet room or when you are playing along with headphones.' },
    ],
    tip: 'No sound on an iPhone? The silent switch on the side can mute web audio. Flip it so no orange shows, turn the volume up, or use VISUAL ONLY. The click keeps its time even if the screen is busy, but it can pause if you lock your phone.',
  },
  scan: {
    id: 'scan',
    title: 'SCAN',
    what: 'A real QR code reader that uses your back camera. Use it for everyday codes like menus, Wi-Fi cards and links. Some codes hidden in the world around the album DECODER start with DECODER: and unlock secret items in the ARCHIVE.',
    steps: [
      'Tap START SCAN and allow the camera.',
      'Hold the code inside the frame, about a hand\'s length away, in decent light. It locks on by itself.',
      'Read what it found. COPY puts the text on your clipboard. For links, OPEN asks you to confirm first, so nothing opens by surprise.',
      'If it was a DECODER: code, you will see KEY ACCEPTED. Tap VIEW ARCHIVE to see what you unlocked.',
      'Camera blocked, or the code is in a screenshot? Tap FROM PHOTO and pick an image instead.',
    ],
    see: [
      { label: 'VIEWFINDER', text: 'The live camera picture with corner brackets. The camera switches off as soon as a code is found, or when you leave the screen.' },
      { label: 'LINK / TEXT', text: 'Exactly what the code contains. Links show their website name before you open them.' },
      { label: 'ARCHIVE KEY', text: 'KEY ACCEPTED means a new unlock. KEY ALREADY USED means you already have it. UNKNOWN means the code is not one of ours.' },
    ],
    tip: 'Only open links you trust, since anyone can print a QR code. You can also type a code in the Terminal with redeem <code>.',
  },
  transmissions: {
    id: 'transmissions',
    title: 'TRANSMISSIONS',
    what: 'The music player for the album DECODER. Tracks start locked, and you open them by playing the deck: the first one is free, the next opens when you solve a Signal of the Day, and a hidden one opens with a QR code found in the wild.',
    steps: [
      'Tap PLAY to start the first transmission, Bolt in the Dark. You can also tap any unlocked track in the list.',
      'Use ◀◀ and ▶▶ to skip, and drag the seek bar to jump around. REPEAT cycles ALL (loop the unlocked tracks), ONE (loop this track) and OFF (stop after the last one).',
      'Tap LYRICS to read along. The line being sung lights up and the text scrolls by itself. Swipe it if you want to look ahead, and it will follow again after a few seconds.',
      'Locked tracks show [LOCKED] TRANSMISSION 02 and a hint. Solve the INCOMING SIGNAL in Tools to open the second one, and scan a DECODER: code with SCAN to open the third.',
      'Keep playing while you use the rest of the deck. A NOW PLAYING strip appears at the bottom of the screen, and the lock screen shows the track with play, pause, skip and seek controls.',
    ],
    see: [
      { label: 'VISUAL', text: 'Phosphor bars that pulse with the song. It is a visual effect that moves with the playback time and the lyrics, not a live analysis of the sound.' },
      { label: 'LYRICS', text: 'Section labels like [Verse 1] and [Chorus] stay in the text so you can see where you are.' },
      { label: 'NOW PLAYING', text: 'A small strip at the bottom of other screens while music is going. Tap it to come back to the player.' },
      { label: 'BACKGROUND PLAY', text: 'Music keeps going if you switch apps or lock the screen, and it moves on to the next unlocked track by itself.' },
    ],
    tip: 'On iPhone, background and lock-screen play works best when you open the deck in Safari. The home-screen app can pause the music when you lock the phone on some iOS versions. If it stops, open the lock-screen controls or come back and tap PLAY. The silent switch can also mute web audio, so flip it so no orange shows.',
  },
  archive: {
    id: 'archive',
    title: 'ARCHIVE',
    what: 'Your vault of unlocks for the album DECODER: album tracks, deck skins, Oracle extras and hidden messages. Locked items show as [LOCKED] along with what earns them. Unlocked tracks have a PLAY button that opens them in TRANSMISSIONS.',
    steps: [
      'Check the summary line for how many items you have, your Oracle streak and your solved signals.',
      'Read a locked item\'s requirement: a streak length, a number of solved signals, a code found in the wild, or release day.',
      'Earn them by consulting the Oracle once a day, solving the INCOMING SIGNAL in Tools, and scanning DECODER: codes.',
      'Once you unlock a skin (AMBER, ICE or GHOST), pick it under ACTIVE SKIN. It recolors the whole deck.',
    ],
    see: [
      { label: 'UNLOCKED X/Y', text: 'How much of the archive you have opened.' },
      { label: '3/7 style counters', text: 'How close you are to a streak or signal unlock.' },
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
      'Optionally type a question — love, work, energy, whatever is on your heart.',
      'Tap CONSULT and wait through the short scan. Status lines type out, then the glyphs flicker in from Past to Future.',
      'Read each position, then the TRANSMISSION (a stitch of the three) and the VIBE CHECK.',
      'Tap FRAGMENTS in the title to browse all 12. Tap one to read its essence, then PULL to return.',
      'Your pulls stay in HISTORY. CLEAR wipes that saved list.',
    ],
    see: [
      { label: 'STREAK', text: 'The first consult of each local day counts toward your streak. Miss one day and a grace day (one per week) keeps it alive. Streaks of 3, 7, 14 and 30 days unlock things in the ARCHIVE.' },
      {
        label: 'THE 12 CORE FRAGMENTS',
        text: 'Staff, Wing, Vein, Circle, Fracture, Triangle, Hum, Coil, Gate, Residue, Mirror, and Mark. Each one has its own glyph and meaning, and it reads differently in Past, Present, or Future.',
      },
      {
        label: 'CONSULT SEQUENCE',
        text: 'A 1.5 to 2.5 second scan with typed status lines, then the three glyphs resolve one after another. If you prefer reduced motion, you get a calm 0.6 second pause instead.',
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
    what: 'A live-looking event stream from the deck. New lines arrive on their own, and they are sample messages for the beta.',
    steps: [
      'Watch the list grow. A new line shows up every few seconds while LIVE is on.',
      'Tap a channel chip (SYS, RF, ORCL, NET, BUS) to show or hide that source.',
      'Tap a level chip (INFO, WARN, ALERT) to filter by seriousness.',
      'Flip the LIVE toggle to pause, or AUTOSCROLL if you want to read without being pulled to the bottom.',
      'CLEAR empties the list. It will start filling again unless you are paused.',
    ],
    see: [
      { label: 'COUNTER', text: 'The title tag is visible lines over the total lines, after filters.' },
      { label: 'TIME', text: 'Each line is stamped with session uptime.' },
      { label: 'CHANNEL / LEVEL', text: 'Where the note “came from” and how loud it is. The wording is sample flavor.' },
    ],
    tip: 'If the list looks empty, check that at least one channel and one level chip are still on.',
  },
  sys: {
    id: 'sys',
    title: 'SYS',
    what: 'A dashboard for “node 07.” Uptime is the real time since you opened this session. The other meters are simulated readings for the beta.',
    steps: [
      'Glance at UPTIME first — that one is a real clock for this visit.',
      'Read each row: a current value plus a little sparkline of recent history.',
      'Watch the bar color. It stays calm in the normal band and warms up toward a warning or alert.',
      'Let it sit for a few seconds — the numbers drift on a half-second tick.',
    ],
    see: [
      { label: 'ALBUM COUNTDOWN', text: 'The top line counts down to the release of the album DECODER. When it hits zero it reads TRANSMISSION LIVE and unlocks something in the ARCHIVE.' },
      { label: 'UPTIME', text: 'Hours, minutes, and seconds since this session booted. This one is real.' },
      { label: 'CORE TEMP / VOLTAGE / FAN', text: 'Sample “hardware” vitals, with bars and sparklines.' },
      { label: 'MEMORY / CPU LOAD', text: 'Sample usage percentages.' },
      { label: 'LINK / SNR', text: 'Sample link quality and signal-to-noise. Lower link or SNR is the unhappy direction.' },
    ],
    tip: 'Nothing here is reading your actual phone’s temperature or battery. It is a living prop for the deck.',
  },
  scope: {
    id: 'scope',
    title: 'SCOPE',
    what: 'An oscilloscope — a graph of a wave over time. It can play a built-in sample wave, or try to listen to your microphone.',
    steps: [
      'Pick a WAVE (sine, square, saw, triangle, or noise) when you are on the sample source.',
      'Use FREQ, AMP, and TIMEBASE to change how the sample wave looks.',
      'Tap RUN / STOP to freeze or restart the trace.',
      'Turn MIC on if you want the trace to follow your mic. If permission is denied, it stays on the sample wave.',
      'Read FREQ, VPP, and RMS under the screen — live measurements of what you are seeing.',
    ],
    see: [
      { label: 'SAMPLE / MIC TAG', text: 'The title tag tells you which source is driving the trace.' },
      { label: 'FREQ / VPP / RMS', text: 'Estimated frequency, peak-to-peak amplitude, and RMS level of the current trace.' },
      { label: 'FREQ & TIMEBASE', text: 'Locked out while the mic is live, because those sliders belong to the sample generator.' },
      { label: 'AMP', text: 'Scales the vertical size of the trace, for both sample and mic.' },
    ],
    tip: 'The built-in waves are a demo signal. MIC is the one that tries to show the real world, and only after you allow it.',
  },
  spectrum: {
    id: 'spectrum',
    title: 'SPECTRUM',
    what: 'A spectrum analyzer — bars that show how much energy sits in each frequency band. Sample animation by default, or your mic if you allow it.',
    steps: [
      'Watch the bars dance. The default view is a sample spectrum for the beta.',
      'Turn MIC on to try a live analysis of whatever the microphone hears.',
      'Use BANDS to choose how many bars you see (12 to 48).',
      'Use DECAY to control how quickly a bar falls after a peak — lower is snappier, higher is smoother.',
    ],
    see: [
      { label: 'SAMPLE / MIC TAG', text: 'The title tag shows which source is driving the bars.' },
      { label: 'BANDS', text: 'How finely the spectrum is split. More bands, more detail.' },
      { label: 'DECAY', text: 'How long a peak lingers before the bar drops.' },
      { label: 'MIC ERROR', text: 'If the browser blocks the mic, a short hint appears and the sample view stays on.' },
    ],
    tip: 'If the bars look “fake,” check the title tag. SAMPLE means the demo; MIC means it is listening.',
  },
}

export const GUIDE_ALIASES: Record<string, GuideId> = {
  terminal: 'terminal',
  term: 'terminal',
  shell: 'terminal',
  tools: 'tools',
  tool: 'tools',
  signal: 'signal',
  key: 'key',
  keys: 'key',
  pulse: 'pulse',
  ghost: 'ghost',
  residue: 'residue',
  blackbox: 'blackbox',
  box: 'blackbox',
  cipher: 'cipher',
  hash: 'hash',
  uplink: 'uplink',
  focus: 'uplink',
  pomodoro: 'uplink',
  timer: 'uplink',
  tuner: 'tuner',
  tune: 'tuner',
  tuning: 'tuner',
  metronome: 'metronome',
  metro: 'metronome',
  click: 'metronome',
  bpm: 'metronome',
  scan: 'scan',
  qr: 'scan',
  archive: 'archive',
  vault: 'archive',
  unlocks: 'archive',
  transmissions: 'transmissions',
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
  return GUIDE_ALIASES[key] ?? null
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
