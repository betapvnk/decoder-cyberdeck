# DECODER CYBERDECK v2.7.1

Vertical CRT-style green phosphor cyberdeck interface. This repository holds the initial layout and navigation scaffold so individual screens can be iterated on next.

The visual language is a portrait, phone-like deck (~430px wide, centered on larger viewports) with a pure black field, lime phosphor typography, and a subtle CRT filter (fine scanlines, grain, and occasional glitches).

## Screens

- **Terminal** — command prompt with blinking cursor and sample output.
- **Tools** — eight utilities, each opening a stub panel:
  - Signal
  - Key
  - Pulse
  - Ghost
  - Residue
  - Blackbox
  - Cipher
  - Hash
- **Oracle** — Past / Present / Future consultation with three symbol slots.
- **Logs** — scrolling event log with timestamps.
- **SYS** — system stats: core temp, voltage, uptime, memory, link strength.
- **Scope** — oscilloscope-style waveform.
- **Spectrum** — bar spectrum analyzer.

## Design notes

Palette, typography, and CRT treatment live in `src/styles/theme.css` as CSS variables so later passes can retune the look in one place.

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

  Timing defaults in `CRT_MOTION`: grain re-offset every 70ms; a glitch every 4–8.5s, held for 90ms. Append `?glitch=1` to the URL (for example `/?glitch=1#/sys`) to hold a visible glitch frame for inspection. `prefers-reduced-motion` keeps static scanlines and static grain, and turns off glitches, the hum bar, and grain animation.
- **Header and toolbar are locked** and are rendered once in the shared app shell (`src/App.tsx`), with fixed heights, so they stay identical on every screen. Header: stylized geometric **D** logo, `DECODER CYBERDECK v2.7.1`, and node / uplink status. Bottom toolbar: icon buttons for all seven screens. Only the active-tab highlight changes as you move between menus.
- **Screen interiors use sample data** for now (readings, logs, terminal output, oracle draws, tool blurbs, and synthetic scope/spectrum traces). That content lives in `src/data/sample.ts` and is meant to be replaced with live data as each screen is wired up.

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

## Project structure

```
src/
  App.tsx                 # shared shell (locked header + toolbar) and hash routing
  main.tsx
  index.css               # reset; imports theme
  nav.ts                  # screen ids and labels
  data/
    sample.ts             # sample / placeholder screen data
  hooks/
    useHashRoute.ts
    usePrefersReducedMotion.ts
  components/
    DLogo.tsx             # locked header logo
    Header.tsx            # locked shared header
    Toolbar.tsx           # locked shared toolbar
    Meter.tsx
    CrtFilter.tsx          # subtle scanlines, grain, hum bar, glitches
  screens/
    Terminal.tsx
    Tools.tsx
    Oracle.tsx
    Logs.tsx
    Sys.tsx
    Scope.tsx
    Spectrum.tsx
  styles/
    theme.css             # design tokens, CRT tunables, layout
```

Navigation uses a tiny hash router (`#/terminal`, `#/sys`, …) so tabs are shareable and survive a refresh.

## Status

Layout and navigation first. Header and toolbar are locked. Screen bodies still use sample data and TODO notes for the next iteration.
