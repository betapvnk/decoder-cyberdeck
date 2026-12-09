import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'

/** Namespaced localStorage keys for deck session data. */
export const STORAGE_KEYS = {
  terminalHistory: 'decoder:v1:terminal-history',
  terminalScrollback: 'decoder:v1:terminal-scrollback',
  blackboxEntries: 'decoder:v1:blackbox-entries',
  oracleHistory: 'decoder:v2:oracle-history',
  guidesSeen: 'decoder:v1:guides-seen',
  pulseReadings: 'decoder:v1:pulse-readings',
  residueSnapshots: 'decoder:v1:residue-snapshots',
  uplinkSession: 'decoder:v1:uplink-session',
  uplinkLog: 'decoder:v1:uplink-log',
  uplinkSettings: 'decoder:v1:uplink-settings',
  tunerSettings: 'decoder:v1:tuner-settings',
  metronomeSettings: 'decoder:v1:metronome-settings',
  progress: 'decoder:v1:progress',
  events: 'decoder:v1:events',
  qrDrops: 'decoder:v1:qr-drops',
  player: 'decoder:v1:player',
  introSeen: 'decoder:v1:intro-seen',
  wallet: 'decoder:v1:wallet',
} as const

export const STORAGE_CAPS = {
  terminalHistory: 100,
  terminalScrollback: 200,
  blackboxEntries: 200,
  oracleHistory: 50,
  pulseReadings: 10,
  residueSnapshots: 5,
  uplinkLog: 400,
} as const

export function readStored<T>(key: string, fallback: T, validate?: (value: unknown) => value is T): T {
  try {
    const raw = window.localStorage.getItem(key)
    if (raw == null) return fallback
    const parsed: unknown = JSON.parse(raw)
    if (validate && !validate(parsed)) return fallback
    return parsed as T
  } catch {
    return fallback
  }
}

export function writeStored(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* quota, private mode, or disabled storage */
  }
}

export function clearStored(key: string): void {
  try {
    window.localStorage.removeItem(key)
  } catch {
    /* ignore */
  }
}

export function capEnd<T>(max: number) {
  return (values: T[]): T[] => (values.length > max ? values.slice(-max) : values)
}

export function capStart<T>(max: number) {
  return (values: T[]): T[] => (values.length > max ? values.slice(0, max) : values)
}

export function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

/**
 * useState that hydrates from localStorage and writes back on change.
 * Invalid or unreadable JSON falls back to `initial`. Optional `cap` is applied
 * on read, on write, and on every set.
 */
export function usePersistentState<T>(
  key: string,
  initial: T,
  options: {
    validate?: (value: unknown) => value is T
    cap?: (value: T) => T
  } = {},
): [T, Dispatch<SetStateAction<T>>] {
  const optionsRef = useRef(options)
  optionsRef.current = options

  const [state, setState] = useState<T>(() => {
    const stored = readStored(key, initial, options.validate)
    return options.cap ? options.cap(stored) : stored
  })

  useEffect(() => {
    const { cap } = optionsRef.current
    writeStored(key, cap ? cap(state) : state)
  }, [key, state])

  const setCapped: Dispatch<SetStateAction<T>> = useCallback((action) => {
    setState((prev) => {
      const next = typeof action === 'function' ? (action as (p: T) => T)(prev) : action
      const { cap } = optionsRef.current
      return cap ? cap(next) : next
    })
  }, [])

  return [state, setCapped]
}
