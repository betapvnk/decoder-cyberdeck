/**
 * Sample / placeholder data for screen interiors: readings, logs, terminal
 * output, oracle draws, tool blurbs, and synthetic analyzer traces.
 *
 * Replace this module with live telemetry and content as each screen is
 * wired up. The shared header and toolbar are locked chrome and are not
 * defined here.
 */

export const SAMPLE_TERMINAL_BOOT_LINES = [
  'DECODER BIOS 2.7.1  —  NODE 07',
  'phosphor matrix ............. OK',
  'uplink handshake ............. OK',
  'oracle lattice ............... STANDBY',
  'ready.',
  '',
] as const

export const SAMPLE_TERMINAL_REPLIES: Record<string, string> = {
  help: 'AVAILABLE (stub): help, clear, status, whoami',
  status: 'NODE 07  UPLINK OK  CORE NOMINAL',
  whoami: 'operator@decoder  uid=07  shell=phosphor',
}

export const SAMPLE_TOOLS = [
  {
    id: 'signal',
    name: 'SIGNAL',
    blurb: 'Sweep RF / link channels and flag anomalies.',
  },
  {
    id: 'key',
    name: 'KEY',
    blurb: 'Keystore and session token locker.',
  },
  {
    id: 'pulse',
    name: 'PULSE',
    blurb: 'Emit a timed ping burst across the uplink.',
  },
  {
    id: 'ghost',
    name: 'GHOST',
    blurb: 'Mask operator signature on the local bus.',
  },
  {
    id: 'residue',
    name: 'RESIDUE',
    blurb: 'Inspect leftover packets after a drop.',
  },
  {
    id: 'blackbox',
    name: 'BLACKBOX',
    blurb: 'Flight recorder dump from the last cycle.',
  },
  {
    id: 'cipher',
    name: 'CIPHER',
    blurb: 'Encode / decode payloads with deck ciphers.',
  },
  {
    id: 'hash',
    name: 'HASH',
    blurb: 'Digest and compare hashes of captured data.',
  },
] as const

export type SampleToolId = (typeof SAMPLE_TOOLS)[number]['id']

export const SAMPLE_ORACLE_ERAS = ['PAST', 'PRESENT', 'FUTURE'] as const

export const SAMPLE_ORACLE_SYMBOLS = [
  { id: 'sol', name: 'SOL' },
  { id: 'triad', name: 'TRIAD' },
  { id: 'hex', name: 'HEX' },
  { id: 'gate', name: 'GATE' },
  { id: 'void', name: 'VOID' },
  { id: 'spire', name: 'SPIRE' },
  { id: 'coil', name: 'COIL' },
  { id: 'node', name: 'NODE' },
] as const

export type SampleOracleSymbol = (typeof SAMPLE_ORACLE_SYMBOLS)[number]

export const SAMPLE_ORACLE_INITIAL: SampleOracleSymbol[] = [
  SAMPLE_ORACLE_SYMBOLS[0],
  SAMPLE_ORACLE_SYMBOLS[1],
  SAMPLE_ORACLE_SYMBOLS[2],
]

export type SampleLogLevel = 'info' | 'warn' | 'alert'

export const SAMPLE_LOGS: {
  time: string
  channel: string
  level: SampleLogLevel
  msg: string
}[] = [
  { time: '07:41:02', channel: 'BOOT', level: 'info', msg: 'decoder core online' },
  { time: '07:41:03', channel: 'SYS', level: 'info', msg: 'phosphor rail locked at 12.04V' },
  { time: '07:41:08', channel: 'UPLINK', level: 'info', msg: 'handshake accepted  NODE 07' },
  { time: '07:42:11', channel: 'AUTH', level: 'info', msg: 'operator session opened' },
  { time: '07:44:19', channel: 'SCOPE', level: 'info', msg: 'probe channel A armed' },
  { time: '07:48:33', channel: 'SIGNAL', level: 'warn', msg: 'transient spike  2.1σ  ch-4' },
  { time: '07:49:01', channel: 'SIGNAL', level: 'info', msg: 'spike resolved  baseline ok' },
  { time: '07:55:44', channel: 'ORACLE', level: 'info', msg: 'lattice standby' },
  { time: '08:02:17', channel: 'MEM', level: 'info', msg: 'heap 348/512 MB' },
  { time: '08:11:06', channel: 'GHOST', level: 'info', msg: 'signature mask idle' },
  { time: '08:16:22', channel: 'UPLINK', level: 'warn', msg: 'retry window  14ms jitter' },
  { time: '08:16:23', channel: 'UPLINK', level: 'info', msg: 'link recovered  strength 84%' },
  { time: '08:21:50', channel: 'HASH', level: 'info', msg: 'digest cache warm' },
  { time: '08:27:04', channel: 'RESIDUE', level: 'info', msg: 'no leftover frames' },
  { time: '08:27:58', channel: 'SYS', level: 'info', msg: 'core temp 41.8C  nominal' },
  { time: '08:28:12', channel: 'LOGS', level: 'info', msg: 'viewport attached' },
]

export const SAMPLE_SYS = {
  bootOffsetMs: 13 * 3600_000 + 7 * 60_000 + 42_000,
  tempBaseC: 41.8,
  tempMaxC: 85,
  voltBase: 12.04,
  voltMax: 13.2,
  memUsedMb: 348,
  memTotalMb: 512,
  link: 0.84,
  linkBars: 5,
} as const

export const SAMPLE_SPECTRUM = {
  barCount: 28,
  labels: ['0', '2k', '4k', '6k', '8k'] as const,
} as const

export const SAMPLE_SCOPE = {
  channel: 'CH-A',
  window: '10ms',
} as const
