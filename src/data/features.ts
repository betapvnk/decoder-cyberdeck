/**
 * Feature flags for the v2 simplification pass.
 *
 * V2_SHELVED tools keep their code and their #/tools/<id> routes, but are hidden from the
 * Tools hub, the Terminal `open` / `guide` lists and the guide topics. To bring one back,
 * delete its id from this list. Nothing else needs to change.
 */
export const V2_SHELVED = ['signal', 'ghost', 'blackbox'] as const

export type ShelvedId = (typeof V2_SHELVED)[number]

export function isShelved(id: string): boolean {
  return (V2_SHELVED as readonly string[]).includes(id)
}

/**
 * Tools that were folded into another tool. Old routes (#/tools/key, #/tools/tuner, ...)
 * redirect to the new home and open the matching tab.
 */
export const TOOL_REDIRECTS: Readonly<Record<string, { tool: string; sub: string }>> = {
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
 * Still in SAMPLE_TOOLS (routes and types stay valid) but not listed in the hub,
 * because TRANSMISSIONS now lives on the bottom bar as TRNS.
 */
export const HUB_BAR = ['transmissions'] as const
