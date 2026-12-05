# DECODER CYBERDECK v2.7.1

Vertical CRT-style green phosphor cyberdeck interface. This repository holds the initial layout and navigation scaffold so individual screens can be iterated on next.

The visual language is a portrait, phone-like deck (~430px wide, centered on larger viewports) with a pure black field, lime phosphor typography, and heavy scanlines.

## Screens

- **Terminal** — command prompt with blinking cursor and mock output.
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
- **Header and toolbar are locked from the reference screens.** The stylized geometric **D** logo and the bottom toolbar icons currently in the repo are **placeholders**. Replace `src/components/DLogo.tsx` and the inline SVGs in `src/components/Toolbar.tsx` with the locked artwork before calling the chrome final.
- Persistent header: D logo, `DECODER CYBERDECK v2.7.1`, and node / uplink status (mock data).
- Persistent bottom toolbar: icon buttons for all seven screens.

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
  App.tsx                 # deck chrome + hash-based screen routing
  main.tsx
  index.css               # reset; imports theme
  nav.ts                  # screen ids and labels
  hooks/
    useHashRoute.ts
    usePrefersReducedMotion.ts
  components/
    DLogo.tsx             # PLACEHOLDER logo
    Header.tsx
    Toolbar.tsx           # PLACEHOLDER toolbar icons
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

Layout and navigation first. Screen bodies are stubs with representative mock content and TODO notes for the next iteration.
