/**
 * CRT motion timing. Visual strengths (scanline pitch and opacity, grain,
 * hum, vignette, glitch shift) live in `src/styles/theme.css` as `--crt-*`
 * variables so they can be retuned without touching this file.
 *
 * Debug: append `?glitch=1` to the URL (e.g. `/?glitch=1#/sys`) to hold a
 * visible glitch frame for inspection.
 */
export const CRT_MOTION = {
  /** How often the grain tile is re-offset. */
  grainIntervalMs: 70,
  /** Random delay range between glitch events. */
  glitchMinDelayMs: 4000,
  glitchMaxDelayMs: 8500,
  /** How long a glitch stays on screen. */
  glitchHoldMs: 90,
  /** 1–2 frame jitter inside a glitch. */
  glitchJitterMs: 32,
} as const

export function isForcedGlitch(): boolean {
  if (typeof window === 'undefined') return false
  return new URLSearchParams(window.location.search).get('glitch') === '1'
}

export function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min)
}

export type CrtGlitch = {
  /** Vertical position of the slice, 0–1 through the deck. */
  y: number
  /** Horizontal displacement in pixels. */
  shift: number
  /** Slice height in pixels. */
  height: number
}

export function makeGlitch(stable = false): CrtGlitch {
  if (stable) {
    return { y: 0.42, shift: 3, height: 7 }
  }
  return {
    y: 0.12 + Math.random() * 0.72,
    shift: (Math.random() < 0.5 ? -1 : 1) * (2 + Math.random() * 2.5),
    height: 4 + Math.random() * 6,
  }
}

/** Fine monochrome noise tile as a data URL. Generated once at runtime. */
export function createGrainDataUrl(size = 128): string {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''
  const image = ctx.createImageData(size, size)
  const data = image.data
  for (let i = 0; i < data.length; i += 4) {
    const v = Math.floor(Math.random() * 256)
    data[i] = v
    data[i + 1] = v
    data[i + 2] = v
    data[i + 3] = 255
  }
  ctx.putImageData(image, 0, 0)
  return canvas.toDataURL('image/png')
}
