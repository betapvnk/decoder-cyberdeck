/**
 * Games registry (data only). The Games hub, the router and UNDERGRID's wall terminals
 * all read this list, so a game added here shows up everywhere.
 */
export const GAMES = [
  {
    id: 'maze',
    name: 'UNDERGRID',
    blurb: 'First-person crawl through the grid under the deck. SUBLEVEL 7 teaches you; SUBLEVEL 8 waits below.',
    status: 'playable',
  },
  {
    id: 'pulse',
    name: 'PULSE',
    blurb: 'Flap a wireframe heart through gaps in the grid walls. Every tap sends a heartbeat across the screen.',
    status: 'playable',
  },
  {
    id: 'match',
    name: 'SIGNAL MATCH',
    blurb: 'Pair the glyphs before the signal fades.',
    status: 'soon',
  },
  {
    id: 'lock',
    name: 'LOCK',
    blurb: 'Crack a residue lock, pin by pin.',
    status: 'soon',
  },
  {
    id: 'spectrum',
    name: 'SPECTRUM',
    blurb: 'Spectrum analyzer. Sample bars or your mic.',
    status: 'module',
  },
] as const

export type GameId = (typeof GAMES)[number]['id']
/** Games that can be opened from a wall terminal inside UNDERGRID. */
export type MiniGameId = Exclude<GameId, 'maze'>

export const FEATURED_GAME: GameId = 'maze'

/** Extra names for #/games/<alias>; they redirect to the real id. */
export const GAME_ALIASES: Readonly<Record<string, GameId>> = {
  undergrid: 'maze',
  ascent: 'pulse',
  spec: 'spectrum',
}

const IDS = new Set<string>(GAMES.map((g) => g.id))

export function isGameId(value: string | null | undefined): value is GameId {
  return !!value && IDS.has(value)
}

export function gameName(id: GameId): string {
  return GAMES.find((g) => g.id === id)?.name ?? id.toUpperCase()
}

/** Tools-hub modules that moved to Games. #/tools/<id> redirects to #/games/<id>. */
export const MOVED_TO_GAMES: Readonly<Record<string, GameId>> = {
  spectrum: 'spectrum',
}
