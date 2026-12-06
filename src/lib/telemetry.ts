/** Small numeric helpers and meter tones shared by the Meter, Ghost and Spectrum. */

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n))
}

export type MeterTone = 'ok' | 'warn' | 'alert'

export function toneFor(value: number, warn: number, alert: number, invert = false): MeterTone {
  if (invert) {
    if (value <= alert) return 'alert'
    if (value <= warn) return 'warn'
    return 'ok'
  }
  if (value >= alert) return 'alert'
  if (value >= warn) return 'warn'
  return 'ok'
}
