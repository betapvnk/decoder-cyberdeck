import { isHubBounce, TOOL_REDIRECTS, TOOL_TABS } from '../data/features.ts'
import type { SampleToolId } from '../data/sample.ts'
import { GAME_ALIASES, MOVED_TO_GAMES, isGameId } from '../data/games.ts'
import { DEFAULT_SCREEN, isScreenId, type ScreenId } from '../nav.ts'

export type DeckRoute = {
  screen: ScreenId
  tool: SampleToolId | null
  /** Tab inside a tool (cipher/key, tune/metronome), or the game id on #/games/<id>. */
  sub: string | null
}

/** Old top-level hashes that now open a Tools module. */
export const LEGACY_SCREEN_TOOLS: Readonly<Record<string, SampleToolId>> = {
  scope: 'scope',
}

/** Old top-level hashes that now open a game. */
const LEGACY_SCREEN_GAMES: Readonly<Record<string, string>> = {
  spectrum: 'spectrum',
  spec: 'spectrum',
  maze: 'maze',
  undergrid: 'maze',
}

function gamesRoute(sub: string | null, redirected: boolean): { route: DeckRoute; redirected: boolean } {
  return { route: { screen: 'games', tool: null, sub }, redirected }
}

function isTab(tool: string, sub: string): boolean {
  const tabs = (TOOL_TABS as Record<string, readonly string[]>)[tool]
  return !!tabs && tabs.includes(sub)
}

function asTool(id: string): SampleToolId | null {
  return id ? (id as SampleToolId) : null
}

/**
 * Resolve a location hash to a deck route.
 * Legacy #/scope, #/spectrum, #/spec and #/tools/transmissions are marked redirected
 * so the caller can rewrite the URL in place.
 */
export function parseDeckHash(hash: string): { route: DeckRoute; redirected: boolean } {
  const raw = hash.replace(/^#\/?/, '').trim()
  const parts = raw.split('/').filter(Boolean)
  const first = parts[0] ?? ''
  const second = parts[1] ?? ''
  const third = parts[2] ?? ''

  const legacyTool = LEGACY_SCREEN_TOOLS[first]
  if (legacyTool) {
    return { route: { screen: 'tools', tool: legacyTool, sub: null }, redirected: true }
  }

  const legacyGame = LEGACY_SCREEN_GAMES[first]
  if (legacyGame) return gamesRoute(legacyGame, true)

  if (first === 'games') {
    if (!second) return gamesRoute(null, false)
    if (isGameId(second)) return gamesRoute(second, false)
    if (second === 'shop') return gamesRoute('shop', false)
    if (second === 'skins') return gamesRoute('shop', true)
    const alias = GAME_ALIASES[second]
    return alias ? gamesRoute(alias, true) : gamesRoute(null, true)
  }

  if (first === 'transmissions' || first === 'trns') {
    return {
      route: { screen: 'transmissions', tool: null, sub: null },
      redirected: first === 'trns',
    }
  }

  const screen = isScreenId(first) ? first : DEFAULT_SCREEN
  if (screen === 'tools') {
    if (second === 'transmissions') {
      return { route: { screen: 'transmissions', tool: null, sub: null }, redirected: true }
    }
    const toGames = MOVED_TO_GAMES[second]
    if (toGames) return gamesRoute(toGames, true)
    const moved = TOOL_REDIRECTS[second]
    if (moved) {
      return { route: { screen, tool: asTool(moved.tool), sub: moved.sub }, redirected: true }
    }
    if (isHubBounce(second)) {
      return { route: { screen: 'tools', tool: null, sub: null }, redirected: true }
    }
    const tool = asTool(second)
    if (tool) {
      return { route: { screen, tool, sub: isTab(second, third) ? third : null }, redirected: false }
    }
  }
  return { route: { screen, tool: null, sub: null }, redirected: false }
}

export function hashFor(screen: ScreenId, tool?: SampleToolId | null, sub?: string | null): string {
  if (screen === 'transmissions' || (screen === 'tools' && tool === 'transmissions')) {
    return '#/transmissions'
  }
  if (screen === 'games') {
    return isGameId(sub) || sub === 'shop' ? `#/games/${sub}` : '#/games'
  }
  if (screen === 'tools' && tool && MOVED_TO_GAMES[tool]) {
    return `#/games/${MOVED_TO_GAMES[tool]}`
  }
  if (screen === 'tools' && tool) {
    return sub && isTab(tool, sub) ? `#/tools/${tool}/${sub}` : `#/tools/${tool}`
  }
  return `#/${screen}`
}
