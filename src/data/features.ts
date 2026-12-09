/**
 * Feature flags for the v2 simplification pass.
 *
 * V2_SHELVED tools keep their code and their #/tools/<id> routes, but are hidden from the
 * Tools hub, the Terminal `open` / `guide` lists and the guide topics. To bring one back,
 * delete its id from this list. Nothing else needs to change.
 */
export const V2_SHELVED = ['signal', 'ghost', 'blackbox', 'uplink'] as const

export type ShelvedId = (typeof V2_SHELVED)[number]

export function isShelved(id: string): boolean {
  return (V2_SHELVED as readonly string[]).includes(id)
}

/**
 * Tools that were folded into another tool. Old routes (#/tools/key, #/tools/tuner, ...)
 * redirect to the new home and open the matching tab.
 */
export const TOOL_REDIRECTS: Readonly<Record<string, { tool: string; sub: string | null }>> = {
  // PULSE (camera heart-rate) was renamed VITALS so PULSE can be the game in GAMES.
  pulse: { tool: 'vitals', sub: null },
  key: { tool: 'cipher', sub: 'key' },
  hash: { tool: 'cipher', sub: 'hash' },
  tuner: { tool: 'tune', sub: 'tuner' },
  metronome: { tool: 'tune', sub: 'metronome' },
}

/** Tool tabs, in display order. The first tab is the default. */
export const TOOL_TABS = {
  cipher: ['cipher', 'key', 'hash'],
  tune: ['tuner', 'metronome'],
} as const

/** Tools shown as a featured tile above the grid instead of in it. */
export const HUB_FEATURED: readonly string[] = []

/**
 * Tools hub grid, in display order, after the featured INCOMING SIGNAL tile.
 * Anything unshelved and not listed here is appended at the end.
 */
export const HUB_ORDER: readonly string[] = [
  'scan',
  'archive',
  'calc',
  'tune',
  'cipher',
  'vitals',
  'spectrum',
  'scope',
  'residue',
]

/** Shelved tools whose #/tools/<id> route bounces back to the Tools hub. */
export const HUB_BOUNCE: readonly string[] = ['uplink']

export function isHubBounce(id: string): boolean {
  return (HUB_BOUNCE as readonly string[]).includes(id)
}


/**
 * Still in SAMPLE_TOOLS (routes and types stay valid) but not listed in the hub,
 * because TRANSMISSIONS now lives on the bottom bar as TRNS.
 */
export const HUB_BAR = ['transmissions'] as const
