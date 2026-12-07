/**
 * Sample / placeholder data for screen interiors: readings, logs, terminal
 * output, oracle draws, tool blurbs, and synthetic analyzer traces.
 *
 * Replace this module (or the per-screen modules under src/data/) with live
 * telemetry and content as each screen is wired up. The shared header and
 * toolbar are locked chrome and are not defined here.
 */

export const SAMPLE_TERMINAL_BOOT_LINES = [
  'DECODER BIOS 2.7.1  —  NODE 07',
  'phosphor matrix ............. OK',
  'uplink handshake ............. OK',
  'oracle lattice ............... STANDBY',
  'ready.',
] as const

export const SAMPLE_TOOLS = [
  {
    id: 'pulse',
    name: 'PULSE',
    blurb: 'Heartbeat trace with tap-to-sync BPM.',
  },
  {
    id: 'residue',
    name: 'RESIDUE',
    blurb: 'Residual-energy heatmap over the last drop.',
  },
  {
    id: 'cipher',
    name: 'CIPHER',
    blurb: 'Ciphers, random keys and SHA hashes.',
  },
  {
    id: 'calc',
    name: 'CALC',
    blurb: 'Everyday calculator: tip split, units, FX, dates, BPM.',
  },
  {
    id: 'tune',
    name: 'TUNE',
    blurb: 'Mic tuner and metronome, in one tool.',
  },
  {
    id: 'scope',
    name: 'SCOPE',
    blurb: 'Oscilloscope. Sample wave or your mic.',
  },
  {
    id: 'spectrum',
    name: 'SPECTRUM',
    blurb: 'Frequency bars. Sample animation or your mic.',
  },
  {
    id: 'uplink',
    name: 'UPLINK',
    blurb: 'Hold an uplink. Finish sessions to raise the signal.',
  },
  {
    id: 'scan',
    name: 'SCAN',
    blurb: 'Read QR codes. Everyday codes drop loot. DECODER: codes open the archive.',
  },
  {
    id: 'archive',
    name: 'ARCHIVE',
    blurb: 'Unlocked tracks, skins and messages.',
  },
  {
    id: 'transmissions',
    name: 'TRANSMISSIONS',
    blurb: 'Album tracks. More open as you play.',
  },
  // Shelved for v2 (see src/data/features.ts). Code and routes are kept.
  {
    id: 'signal',
    name: 'SIGNAL',
    blurb: 'Sweep RF / link channels and flag a lock.',
  },
  {
    id: 'ghost',
    name: 'GHOST',
    blurb: 'EMF / anomaly detector with spike log.',
  },
  {
    id: 'blackbox',
    name: 'BLACKBOX',
    blurb: 'Event recorder with timestamped playback.',
  },
] as const

export type SampleToolId = (typeof SAMPLE_TOOLS)[number]['id']

export const TOOL_IDS = new Set<string>(SAMPLE_TOOLS.map((t) => t.id))

export function isToolId(value: string): value is SampleToolId {
  return TOOL_IDS.has(value)
}

/** SAMPLE: hidden lock used by the Signal tuner simulation. */
export const SAMPLE_SIGNAL = {
  lockMhz: 440.0,
  bandMin: 80,
  bandMax: 980,
  noiseFloor: 18,
} as const

/** SAMPLE: short word list for passphrase-format keys. */
export const SAMPLE_KEY_WORDS = [
  'amber', 'axiom', 'brine', 'cable', 'cipher', 'coil', 'delta', 'ember',
  'field', 'flux', 'gate', 'glyph', 'helix', 'iron', 'jade', 'knot',
  'lattice', 'lumen', 'mica', 'node', 'onyx', 'orbit', 'prism', 'pulse',
  'quartz', 'rift', 'sable', 'shard', 'spire', 'trace', 'umbra', 'vector',
  'volt', 'wave', 'xenon', 'yield', 'zenith', 'arc', 'bolt', 'core',
  'drift', 'echo', 'forge', 'grid', 'haze', 'ion', 'jolt', 'keel',
  'loom', 'mesa', 'nova', 'opal', 'pike', 'quill', 'ridge', 'sol',
  'tide', 'urn', 'veil', 'wisp', 'yarn', 'zinc', 'ash', 'bay',
] as const

export const SAMPLE_GHOST_EVENTS = [
  'spike on north coil',
  'transient at 7.2 kHz',
  'phase slip, bus B',
  'cold spot, aft bay',
  'harmonic bloom',
  'null in sector 3',
  'packet afterimage',
  'stray carrier',
] as const

export const SAMPLE_RESIDUE = {
  cols: 10,
  rows: 8,
} as const

export const SAMPLE_BLACKBOX_NOTES = [
  'bus idle',
  'link ack',
  'fan step +1',
  'buffer flush',
  'watchdog pat',
  'temp tick',
  'crc ok',
  'node ping',
] as const

export {
  SAMPLE_ORACLE_ERAS,
  CORE_FRAGMENTS,
  CORE_FRAGMENTS as SAMPLE_ORACLE_SYMBOLS,
  type OracleEra,
  type CoreFragment,
  type CoreFragment as OracleGlyphBook,
  type Fragment as OracleSymbol,
  type FragmentId,
  type FragmentId as OracleSymbolId,
} from './fragments'

export const SAMPLE_SPECTRUM = {
  bands: 24,
  minBands: 12,
  maxBands: 48,
  decay: 0.86,
} as const

export const SAMPLE_SCOPE = {
  freqHz: 4.2,
  amp: 0.72,
  timebaseMs: 20,
} as const

export const SAMPLE_MIC_FFT_SIZE = 2048
