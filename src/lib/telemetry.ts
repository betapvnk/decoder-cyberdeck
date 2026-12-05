/**
 * Deterministic-feeling sample telemetry derived from wall time.
 * SYS, Terminal `status`, and related readouts share this generator.
 * SAMPLE: replace with live sensors when hardware is wired.
 */
import { SAMPLE_SYS } from '../data/sample'
import { getUptimeMs } from './session'

export type Telemetry = {
  tempC: number
  volt: number
  memPct: number
  linkPct: number
  cpuPct: number
  fanRpm: number
  snrDb: number
  uptimeMs: number
}

function drift(t: number, period: number, amp: number, phase: number): number {
  return Math.sin(t / period + phase) * amp
}

export function getTelemetry(now = Date.now()): Telemetry {
  const t = now / 1000
  const tempC = SAMPLE_SYS.tempBaseC + drift(t, 7.3, 1.6, 0.2) + drift(t, 2.1, 0.25, 1.4)
  const volt = SAMPLE_SYS.voltBase + drift(t, 9.1, 0.04, 0.7) + drift(t, 1.7, 0.008, 2.1)
  const memPct = SAMPLE_SYS.memUsedPct + drift(t, 11, 2.4, 0.3)
  const linkPct = SAMPLE_SYS.linkPct + drift(t, 5.5, 4.2, 1.1)
  const cpuPct = SAMPLE_SYS.cpuBasePct + drift(t, 3.4, 8.5, 0.6) + drift(t, 0.9, 2.2, 0.1)
  const fanRpm = SAMPLE_SYS.fanBaseRpm + drift(t, 6.2, 180, 0.4) + (tempC - SAMPLE_SYS.tempBaseC) * 40
  const snrDb = SAMPLE_SYS.snrBaseDb + drift(t, 8.4, 1.8, 2.2)
  return {
    tempC: clamp(tempC, 20, 99),
    volt: clamp(volt, 4.6, 5.4),
    memPct: clamp(memPct, 8, 98),
    linkPct: clamp(linkPct, 12, 100),
    cpuPct: clamp(cpuPct, 2, 99),
    fanRpm: clamp(fanRpm, 800, 4200),
    snrDb: clamp(snrDb, 4, 48),
    uptimeMs: getUptimeMs(now),
  }
}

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
