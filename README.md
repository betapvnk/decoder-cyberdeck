# DECODER CYBERDECK v2.7.1

Vertical CRT-style green phosphor cyberdeck interface. This repository holds the initial layout and navigation scaffold so individual screens can be iterated on next.

The visual language is a portrait, phone-like deck (~430px wide, centered on larger viewports) with a pure black field, lime phosphor typography, and heavy scanlines.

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
- **CRT treatment:** heavy scanlines (`repeating-linear-gradient` overlay), vignette, subtle flicker, and a slight curved-glass inset. Animations, flicker, and blinks respect `prefers-reduced-motion`.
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
  screens/
    Terminal.tsx
    Tools.tsx
    Oracle.tsx
    Logs.tsx
    Sys.tsx
    Scope.tsx
    Spectrum.tsx
  styles/
    theme.css             # design tokens + CRT overlay + layout
```

Navigation uses a tiny hash router (`#/terminal`, `#/sys`, …) so tabs are shareable and survive a refresh.

## Status

Layout and navigation first. Header and toolbar are locked. Screen bodies still use sample data and TODO notes for the next iteration.
