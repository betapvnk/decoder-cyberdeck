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
    id: 'signal',
    name: 'SIGNAL',
    blurb: 'Sweep RF / link channels and flag a lock.',
  },
  {
    id: 'key',
    name: 'KEY',
    blurb: 'Generate session keys from the entropy pool.',
  },
  {
    id: 'pulse',
    name: 'PULSE',
    blurb: 'Heartbeat trace with tap-to-sync BPM.',
  },
  {
    id: 'ghost',
    name: 'GHOST',
    blurb: 'EMF / anomaly detector with spike log.',
  },
  {
    id: 'residue',
    name: 'RESIDUE',
    blurb: 'Residual-energy heatmap over the last drop.',
  },
  {
    id: 'blackbox',
    name: 'BLACKBOX',
    blurb: 'Event recorder with timestamped playback.',
  },
  {
    id: 'cipher',
    name: 'CIPHER',
    blurb: 'Encode / decode payloads with deck ciphers.',
  },
  {
    id: 'hash',
    name: 'HASH',
    blurb: 'Live SHA digests of typed text.',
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

export const SAMPLE_ORACLE_ERAS = ['PAST', 'PRESENT', 'FUTURE'] as const
export type OracleEra = (typeof SAMPLE_ORACLE_ERAS)[number]

/**
 * SAMPLE: sixteen geometric glyphs with a short meaning.
 * Shapes are drawn in src/components/OracleGlyph.tsx, not as unicode.
 */
export const SAMPLE_ORACLE_SYMBOLS = [
  { id: 'sol', name: 'SOL', meaning: 'A source that still burns after the cut.' },
  { id: 'triad', name: 'TRIAD', meaning: 'Three paths, one of them already taken.' },
  { id: 'hex', name: 'HEX', meaning: 'A sealed pattern waiting to be broken.' },
  { id: 'gate', name: 'GATE', meaning: 'A threshold that opens only once.' },
  { id: 'void', name: 'VOID', meaning: 'What was removed is still the shape of it.' },
  { id: 'spire', name: 'SPIRE', meaning: 'A signal aimed higher than the receiver.' },
  { id: 'coil', name: 'COIL', meaning: 'Energy stored, not yet spent.' },
  { id: 'node', name: 'NODE', meaning: 'A junction that will reroute the rest.' },
  { id: 'prism', name: 'PRISM', meaning: 'One beam split into its true colors.' },
  { id: 'rift', name: 'RIFT', meaning: 'A break that cannot be patched cleanly.' },
  { id: 'occlude', name: 'OCCLUDE', meaning: 'Something is in the way of the reading.' },
  { id: 'vector', name: 'VECTOR', meaning: 'Direction is clearer than destination.' },
  { id: 'axiom', name: 'AXIOM', meaning: 'A rule that holds even if it is unkind.' },
  { id: 'lumen', name: 'LUMEN', meaning: 'A brief clear look through the noise.' },
  { id: 'shard', name: 'SHARD', meaning: 'A fragment that still remembers the whole.' },
  { id: 'helix', name: 'HELIX', meaning: 'The pattern repeats, but never quite the same.' },
] as const

export type OracleSymbolId = (typeof SAMPLE_ORACLE_SYMBOLS)[number]['id']

export const SAMPLE_ORACLE_READINGS: Record<OracleEra, string[]> = {
  PAST: [
    'The lattice still holds the imprint of this mark.',
    'This was the last clean handshake before the drop.',
    'You already paid this cost; the residue is only proof.',
    'A closed cycle. Do not reopen it unless you must.',
  ],
  PRESENT: [
    'The deck is listening. Do not rush the lock.',
    'Stand in the interference and read through it.',
    'This is the active channel. Stay until it settles.',
    'The question is already inside the waveform.',
  ],
  FUTURE: [
    'A later sweep will confirm what you only suspect.',
    'Leave a key for the operator who comes after.',
    'The next packet arrives under a different name.',
    'Hold the line; the pattern completes off-screen.',
  ],
}

export const SAMPLE_LOG_CHANNELS = ['SYS', 'RF', 'ORCL', 'NET', 'BUS'] as const
export type SampleLogChannel = (typeof SAMPLE_LOG_CHANNELS)[number]

export const SAMPLE_LOG_LEVELS = ['INFO', 'WARN', 'ALERT'] as const
export type SampleLogLevel = (typeof SAMPLE_LOG_LEVELS)[number]

/** SAMPLE: templates for the live log stream. */
export const SAMPLE_LOG_TEMPLATES: { ch: SampleLogChannel; level: SampleLogLevel; msg: string }[] = [
  { ch: 'SYS', level: 'INFO', msg: 'watchdog pat — core nominal' },
  { ch: 'SYS', level: 'INFO', msg: 'memory scrub pass complete' },
  { ch: 'SYS', level: 'WARN', msg: 'core temp approaching warm band' },
  { ch: 'RF', level: 'INFO', msg: 'sweep 118–132 MHz clean' },
  { ch: 'RF', level: 'INFO', msg: 'carrier lock attempted, no hold' },
  { ch: 'RF', level: 'WARN', msg: 'spurious peak at 440.2' },
  { ch: 'RF', level: 'ALERT', msg: 'burst faded before decode' },
  { ch: 'ORCL', level: 'INFO', msg: 'lattice idle, awaiting consult' },
  { ch: 'ORCL', level: 'INFO', msg: 'glyph buffer flushed' },
  { ch: 'NET', level: 'INFO', msg: 'uplink keepalive rtt 19ms' },
  { ch: 'NET', level: 'WARN', msg: 'retry on frame 0x1C4' },
  { ch: 'NET', level: 'ALERT', msg: 'handshake timeout, recovered' },
  { ch: 'BUS', level: 'INFO', msg: 'operator input on TERM' },
  { ch: 'BUS', level: 'INFO', msg: 'buffer watermark 41%' },
  { ch: 'BUS', level: 'WARN', msg: 'CRC mismatch, packet dropped' },
]

/** SAMPLE: seed entries shown before the live stream appends. */
export const SAMPLE_LOGS = [
  { t: '00:00:04', ch: 'SYS', level: 'INFO', msg: 'deck boot, node 07 online' },
  { t: '00:00:09', ch: 'NET', level: 'INFO', msg: 'uplink handshake complete' },
  { t: '00:00:13', ch: 'RF', level: 'INFO', msg: 'spectrum idle, noise floor -41 dB' },
  { t: '00:00:18', ch: 'ORCL', level: 'INFO', msg: 'oracle lattice standby' },
  { t: '00:00:22', ch: 'BUS', level: 'INFO', msg: 'operator shell attached' },
] as const

export const SAMPLE_SYS = {
  tempBaseC: 41.8,
  tempWarn: 55,
  tempAlert: 70,
  voltBase: 5.02,
  voltWarnLow: 4.82,
  voltAlertLow: 4.7,
  memUsedPct: 37,
  memWarn: 75,
  memAlert: 90,
  linkPct: 88,
  linkWarn: 50,
  linkAlert: 25,
  cpuBasePct: 24,
  cpuWarn: 70,
  cpuAlert: 88,
  fanBaseRpm: 2140,
  fanWarn: 3200,
  fanAlert: 3800,
  snrBaseDb: 21.4,
  snrWarn: 12,
  snrAlert: 8,
  sparkPoints: 36,
} as const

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
