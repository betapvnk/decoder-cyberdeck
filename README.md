# DECODER CYBERDECK v2.7.1

Vertical CRT-style green phosphor cyberdeck interface. A portrait, phone-like deck (~430px wide, centered on larger viewports) with a pure black field, lime phosphor typography, and a subtle CRT filter (fine scanlines, grain, and occasional glitches).

## Screens

- **Terminal** — working command line with typewriter output, command history (up/down), a blinking block cursor, and a boot banner on first load. Mobile-friendly input (16px type, `enterKeyHint=send`).
- **Tools** — utilities in a grid. Tapping one opens its panel at `#/tools/<id>` with a back control.
  - **Signal** — frequency tuner, strength meter, sweep, and lock-on near 440 MHz (simulated).
  - **Key** — key generator from `crypto.getRandomValues` (hex, Base32, passphrase) with copy.
  - **Pulse** — real heart rate from the phone camera (fingertip PPG, torch on where supported): live filtered pulse trace, ACQUIRING → LOCKED BPM, signal quality, last 3 readings saved locally; tap-to-sync fallback. Signal processing is pure and unit-tested (`src/lib/ppg.ts`, `npm test`). For fun & curiosity, not a medical device.
  - **Ghost** — EMF / anomaly detector with a sensitivity slider and spike event list (simulated).
  - **Residue** — live camera light map (back camera, torch off): 16×12 Rec. 709 brightness grid with CRT-style afterglow trails (DECAY short/med/long ≈ 0.5s/2s/6s half-life, AUTO/ABS gain), hotspot / avg light / residue % readouts, FREEZE snapshots saved locally (`decoder:v1:residue-snapshots`, last 5). Relative brightness, not heat or lux. The old sample SCAN remains as a fallback. Processing is pure and unit-tested (`src/lib/lightmap.ts`); camera lifecycle is shared in `src/lib/camera.ts`.
  - **Blackbox** — event recorder: record/stop, timestamped playback, clear (session-only).
  - **Cipher** — real encode/decode for Caesar (shift), ROT13, Vigenère (key), Atbash, Base64, binary, and hex.
  - **Hash** — live SHA-1 / SHA-256 / SHA-384 / SHA-512 of typed text via Web Crypto, with copy.
  - **Tuner** — chromatic tuner from the mic (`#/tools/tuner`): YIN pitch detection with parabolic interpolation (`src/lib/pitch.ts`), note + octave, Hz, cents needle, IN TUNE lock within ±5¢, A4 reference 430–450 Hz, noise gate, and guitar / bass / ukulele string presets that highlight the nearest string. The mic is released on STOP, unmount and page hidden. Settings in `decoder:v1:tuner-settings`.
  - **Metronome** — Web Audio click on a lookahead scheduler driven by the audio clock (`src/lib/metronome.ts`), 30–300 BPM (+/-, slider, tap tempo), 2/4 3/4 4/4 5/4 6/8 7/8 with accented downbeat and group accents, subdivisions (none / 8ths / triplets / 16ths), a phosphor beat indicator, and a visual-only mode. Settings in `decoder:v1:metronome-settings`. On iPhone the silent switch can mute the click.
  - **Calc** — daily-use multi-function calculator: a safe expression parser (no `eval`) with parentheses, %, ±, memory, and a persisted history tape; bill + tip split with round-up; percent helpers; unit conversion (length, weight, temperature, volume, speed, data); FX with a cached public rate table (`RATES AS OF …`, works offline); date math (days between, days until, add/subtract days); and BPM-to-milliseconds (straight / dotted / triplet note values, ms→BPM, Hz). Parser and conversions are unit-tested (`src/lib/calc.ts`, `npm test`). Terminal: `calc <expr>`.
- **Oracle** — Past / Present / Future consultation in a warm horoscope voice with cyber metaphor (signal, reboot, firewall, and friends). Optional question, a 1.5–2.5s consultation sequence (scan pulse, typed status lines, staggered glyph reveal), and a pull from the **12 Core Fragments** (Staff, Wing, Vein, Circle, Fracture, Triangle, Hum, Coil, Gate, Residue, Mirror, Mark) with vibe tags, position-specific horoscope readings, a stitched transmission, a vibe check, a Fragments index, and session history.
- **Logs** — live sample stream (new entries every few seconds), filter chips by channel and level, pause/resume, clear, autoscroll, and an entry count.
- **SYS** — live fluctuating sample stats: core temp, voltage, uptime, memory, link, CPU load, fan, and SNR, each with a meter, sparkline, and warn/alert thresholds.
- **Scope** — canvas oscilloscope with a graticule, waveform selector (sine, square, saw, triangle, noise), frequency / amplitude / timebase, run/stop, and measurements. Optional **MIC** input via `getUserMedia` + Web Audio (falls back to the sample source if denied).
- **Spectrum** — animated bar analyzer with peak-hold markers, frequency axis labels, band count and decay controls, sample source by default, and the same optional **MIC** toggle.

### Terminal commands

| Command | Action |
| --- | --- |
| `help` | List commands |
| `status` | Node / uplink / core snapshot from the shared sample telemetry |
| `scan` | Sweep the sample RF band |
| `encode <text>` | Base64 encode |
| `decode <text>` | Base64 decode |
| `hash <text>` | SHA-256 digest |
| `calc <expr>` | Evaluate an expression with the same parser as CALC |
| `oracle` | Horoscope pull from the 12 Core Fragments |
| `tuner` | Open the chromatic tuner |
| `metronome` | Open the metronome |
| `guide [screen]` | Print a screen guide, and open it |
| `ping` | Uplink echo (sample RTTs) |
| `uptime` | Time since this session boot |
| `date` | Local clock |
| `whoami` | Operator identity |
| `history` | Commands entered this session |
| `open <screen>` | Jump to a screen or tool (`open sys`, `open cipher`, …) |
| `clear` | Wipe the buffer |

## Design notes

Palette, typography, and CRT treatment live in `src/styles/theme.css` as CSS variables so later passes can retune the look in one place. Shared controls (buttons, toggles, sliders, fields, chips, sparklines) live in `src/components/ui/` and `src/styles/ui.css`.

- **Palette:** pure black background (`#000000`) and lime phosphor (`#39ff14`) with dim/faint variants and a soft glow via `text-shadow` / `box-shadow`.
- **Typography:** monospace (`Share Tech Mono`, system mono fallbacks).
- **CRT treatment:** a subtle, authentic filter over the whole deck (header, content, and toolbar), implemented in `src/components/CrtFilter.tsx`. Fine low-contrast scanlines with slightly brighter phosphor row centers, faint monochrome grain, a very slow rolling hum bar, a soft vignette / glass inset, and rare brief glitches (a thin horizontal slice, faint chromatic ghosting, a quick brightness flicker). Glitches are cheap (CSS transforms and opacity, no full-screen per-frame filters). Visual strengths are CSS variables in `src/styles/theme.css`; timing lives in `src/crt.ts`. Defaults are intentionally low:

  | Token | Default | Meaning |
  | --- | --- | --- |
  | `--crt-scanline-pitch` | `2px` | Scanline row height |
  | `--crt-scanline-opacity` | `0.16` | Darkness of the trough between rows |
  | `--crt-scanline-highlight` | `0.03` | Phosphor glow at the center of each row |
  | `--crt-grain-opacity` | `0.06` | Fine monochrome grain |
  | `--crt-grain-size` | `128px` | Grain tile size (1:1, not scaled up) |
  | `--crt-hum-opacity` | `0.11` | Rolling hum / raster bar |
  | `--crt-hum-duration` | `18s` | One slow sweep of the hum bar |
  | `--crt-vignette-strength` | `0.5` | Edge darkening |
  | `--crt-glitch-ghost` | `0.16` | Chromatic / phosphor ghost on a glitch slice |

  Timing defaults in `CRT_MOTION`: grain re-offset every 70ms; a glitch every 4–8.5s, held for 90ms. Append `?glitch=1` to the URL (for example `/?glitch=1#/sys`) to hold a visible glitch frame for inspection. `prefers-reduced-motion` keeps static scanlines and static grain, and turns off glitches, the hum bar, grain animation, typewriter delay, and the Oracle scramble.
- **In-app guides:** every screen and tool has a `?` button in its title row. Tap it for a short “what it is / how to use / what you’ll see / tip” panel. Copy lives in `src/data/guides.ts`. A gentle first-visit hint dismisses after the first open (`decoder:v1:guides-seen`). The Terminal `help` and `guide` commands point to the same copy.
- **Header and toolbar are locked** and are rendered once in the shared app shell (`src/App.tsx`), with fixed heights, so they stay identical on every screen. Header: stylized geometric **D** logo, `DECODER CYBERDECK v2.7.1`, and node / uplink status. Bottom toolbar: icon buttons for all seven screens. Only the active-tab highlight changes as you move between menus.
- **Screen interiors use sample data** for readings, log templates, oracle glyphs/meanings, tool blurbs, passphrase words, and synthetic analyzer traces. That content is centralized in `src/data/sample.ts` (clearly marked SAMPLE) and is meant to be replaced with live data later. Real work already in the deck: text codecs, Web Crypto hashes, `getRandomValues` keys, optional microphone input, Pulse camera heart-rate, Residue camera light maps, and the CALC tool (math, split, units, FX, dates, BPM).
- **Persistence:** Terminal command history and scrollback, Blackbox recordings, Pulse camera readings (`decoder:v1:pulse-readings`), Residue snapshots (`decoder:v1:residue-snapshots`), album progress (`decoder:v1:progress`), Uplink focus sessions and log (`decoder:v1:uplink-session`, `decoder:v1:uplink-log`, `decoder:v1:uplink-settings`), CALC history / memory / last mode (`decoder:v1:calc-*`) and cached FX rates (`decoder:v1:fx-rates`), and Oracle consultation history are saved in `localStorage` (via `src/hooks/usePersistentState.ts`) and survive a refresh. Terminal and Blackbox use `decoder:v1:*` keys; Oracle history uses `decoder:v2:oracle-history` so older 16-glyph pulls are left behind and cannot crash the new book. Clear actions wipe the matching stored data. Fragment copy lives in `src/data/fragments.ts` and is easy to extend.

## Run

```bash
npm install
npm run dev
```

Then open the local URL Vite prints (default `http://localhost:5173`).

```bash
npm run build    # typecheck + production bundle to dist/
npm run preview  # serve the production build
```


## Live link

The deck is published from `main` to GitHub Pages:

**https://betapvnk.github.io/decoder-cyberdeck/**

Production builds use the base path `/decoder-cyberdeck/`. Override it with the `VITE_BASE` env var (must be `/` or end with a trailing slash). Local `npm run dev` stays at `/`. `npm run build` reads `.env.production`, which sets `VITE_BASE=/decoder-cyberdeck/` so the production bundle matches Pages. Manifest `start_url` / `scope` and the service worker are relative (`./`), so they follow whatever base you set.

Icons can be regenerated from the locked D logo with:

```bash
npm run icons
```

## Install on your phone

The live site is an installable web app (PWA). After you open the link once on HTTPS, you can add it to your home screen and use it full-screen, including offline after that first load.

- **iPhone / iPad (Safari):** open the live link → Share → Add to Home Screen. Open it from the home-screen icon for full-screen (standalone) mode.
- **Android (Chrome):** open the live link → the install banner, or the menu → Install app / Add to Home screen.

On a phone in standalone mode the deck fills the screen and respects the notch and home-indicator safe areas. In a regular browser (and on desktop) it stays in the centered 430×932 frame.

## Project structure

```
src/
  App.tsx                 # shared shell (locked header + toolbar) and hash routing
  main.tsx
  index.css               # reset; imports theme + ui + screens
  nav.ts                  # screen ids and labels
  crt.ts                  # CRT motion timing and grain/glitch helpers
  data/
    sample.ts             # sample / placeholder screen data
    fragments.ts          # 12 Core Fragments (Oracle book)
  lib/
    session.ts            # shared boot clock / uptime
    telemetry.ts          # sample SYS generator
    textCodec.ts          # Caesar, ROT13, Vigenère, Atbash, Base64, binary, hex
    hashText.ts           # Web Crypto digests
    keys.ts               # getRandomValues key material
    clipboard.ts
  hooks/
    useDeckRoute.ts       # hash route, including #/tools/<id>
    usePersistentState.ts # namespaced localStorage for history
    usePrefersReducedMotion.ts
    useMicAnalyser.ts     # optional getUserMedia analyser
  components/
    DLogo.tsx             # locked header logo
    Header.tsx            # locked shared header
    Toolbar.tsx           # locked shared toolbar
    Meter.tsx
    CrtFilter.tsx         # subtle scanlines, grain, hum bar, glitches
    OracleGlyph.tsx       # 12 Core Fragment glyphs
    ui/                   # buttons, toggles, sliders, fields, chips, sparklines
  screens/
    Terminal.tsx
    Tools.tsx
    tools/                # Signal, Key, Pulse, Ghost, Residue, Blackbox, Cipher, Hash, Uplink, Tuner, Metronome, Scan, Archive, Calc, Transmissions
    Oracle.tsx
    Logs.tsx
    Sys.tsx
    Scope.tsx
    Spectrum.tsx
  styles/
    theme.css             # design tokens, CRT tunables, locked chrome
    ui.css                # shared primitives
    screens.css           # screen interiors
```

Navigation uses a tiny hash router (`#/terminal`, `#/sys`, `#/tools/cipher`, …) so tabs are shareable and survive a refresh.

## Status

All seven screens are built out with working controls. Header, toolbar, and CRT filter remain locked. Screen bodies still use sample / placeholder data where live telemetry is not available.

## Album layer (DECODER)

Local-first, no server. All band-editable content lives in **`src/data/album.ts`** (search for `PLACEHOLDER`):

- **`RELEASE_DATE`**: Friday, January 22, 2027, midnight Pacific. Drives the SYS row `ALBUM: DECODER // RELEASE IN …`, the blue Terminal countdown banner, and the Terminal `countdown` command. After it passes, those read `TRANSMISSION LIVE` and the `track-title` unlock opens.
- **`ALBUM_LINK`**: DistroKid HyperFollow / streaming URL, or `null`. When set, the banner's LISTEN NOW link and the Early Access PRE-SAVE row point here; when null they open TRANSMISSIONS.
- **`SIGNALS`**: Signal of the Day and the QR drop fragment pool. One per local day, picked deterministically (the whole list plays before any repeat), encoded with a rotating deck cipher (Caesar, Atbash, Vigenère, Base64, Hex, Binary) plus a hint. All 30 lines are verbatim lyrics (each ≤ 30 characters): 18 from A Greater Simulation, 6 from Bolt in the Dark, and 6 from Ghost Meets Machine. It shows as the **INCOMING SIGNAL** tile at the top of Tools and via the Terminal `signal` command. Players crack it in CIPHER, then answer on the tile or with `solve <answer>`. Matching ignores case, spaces and punctuation.
- **`UNLOCKS`**: ARCHIVE items (tracks, skins, oracle extras, messages), each with a requirement: `streak` days, `signals` solved, `code`, `drops`, or `release`. `audioUrl`, `imageUrl` and `href` are ready for real assets.
- **`CODE_UNLOCKS`**: QR payloads `DECODER:<CODE>` (scanned in **SCAN**, or typed with `redeem <code>`) are checked against `sha256("decoder:" + CODE)`. **This is light obfuscation, not security.** It keeps plain codes out of the source, but short codes can be brute-forced and localStorage can be edited. Add a code with `node -e "console.log(require('crypto').createHash('sha256').update('decoder:MY-CODE').digest('hex'))"`.
- **Terminal countdown**: a sticky blue banner under the Terminal title (`COUNTDOWN TO DECODER ALBUM // 69D …`) with “or click here to unlock it early,” which opens an Early Access panel showing live streak, signals, SCAN and ARCHIVE paths, plus a disabled SUPPORTER UNLOCK — COMING SOON slot. The `countdown` command also opens the panel. The banner stays blue under AMBER/GHOST; under ICE it uses a deeper royal so it stays distinct from the cyan phosphor.
- **TODAY + one streak**: the Terminal TODAY card has three tasks that tick themselves: *Decode today's signal*, *Ask the Oracle*, *Play a song*. A day is COMPLETE when all three are done (local day), which fires a DAY COMPLETE flash and adds 1 to the streak (`recordTask` in `src/lib/progress.ts`). "Play a song" ticks after 30 seconds of real playback of an unlocked track (timeupdate / currentTime, including background and lock-screen play; just tapping Play is not enough). Free pass: every 7 days one single missed day is covered automatically (`streak.passDay`, shown as FREE PASS USED / READY). Two missed days in a row reset it. Migration: the old per-ISO-week `graceWeek` is dropped in `sanitizeProgress` (everyone starts with a fresh pass); `current`, `best`, `lastDay` and all unlocks carry over, and a day the old rule already credited is never counted twice. An Uplink session already finished today still counts as the third task. `reconcileToday()` also picks up Oracle events (and those leftover Uplink events) already in the log. Tasks only count for the local day they happen on.
- **Unlock road**: `ROAD` in `src/data/album.ts` maps streak days 1, 3, 7, 14, 30 to real `UNLOCKS` (demo track 03, hidden message, AMBER skin, Oracle echo, band message). Compact on TODAY, full in SYS. QR shards, fragments, whispers and field-drop counters still run behind the scenes but the UI only says BONUS DROP (3 a day from any QR code). Code-gated unlocks (`DECODER:`) are unchanged.
- **First-run intro**: three CRT screens (`src/components/FirstRunIntro.tsx`), shown once (`decoder:v1:intro-seen`). SKIP stores the flag. Replay with SYS → REPLAY INTRO or the Terminal `intro` command.
- **Skins**: AMBER, ICE and GHOST swap the phosphor CSS variables via `<html data-skin>` (`src/styles/theme.css`). Layout is unchanged.
- State lives in `decoder:v1:progress` (`src/lib/progress.ts` is pure and unit-tested; `src/hooks/useProgress.ts` is the store).

### TRANSMISSIONS (music player)

`#/tools/transmissions`, with a featured tile in the Tools hub and a NOW PLAYING strip on other screens.

- **Tracks:** `TRACKS` in `src/data/album.ts` (title, artist `mXm`, duration, art, BPM, hint, timed lyrics, unlock id). Audio is AAC `.m4a` in `public/audio/`. Add a track by dropping a file there, adding an entry, and an `UNLOCKS` item with the same id.
- **Artwork:** Elara, the singer in mXm and the character of the album, is the lock-screen / Media Session art (`public/art/elara-256.jpg` and `elara-512.jpg`) and the small thumbs in the track list (`elara.webp` / `elara.jpg`). The TRANSMISSIONS page itself does not show a large cover, so the teaser, lyrics, time bar and buttons have room. Replace those files to swap in a hi-res still.
- **Unlocks:** 01 Empty Saint and 02 Bolt in the Dark are free, 03 Ghost Meets Machine needs a finished first day (day-1 streak), 04 A Greater Simulation needs a QR code (`CODE_UNLOCKS`, hash only). Next/prev/auto-advance skip locked tracks.
- **Background / lock screen:** one global `HTMLAudioElement` (`src/lib/player.ts`) owned at app level, with no `AudioContext` in the output path, so iOS keeps playing when locked. Full Media Session (metadata + Elara artwork, artist mXm, play/pause/prev/next/seek, position state). Nothing pauses audio on `visibilitychange`; only the visualizer pauses while hidden. The visualizer is procedural (time, lyric cues and the beat clock), not an analyser.
- **PWA:** audio is excluded from the Workbox precache (`globIgnores: ['audio/**']`) so installing the app does not download the album; it streams on demand and is not available offline.
- **iPhone:** background play is most reliable in Safari; the home-screen app may pause when locked on some iOS versions.
