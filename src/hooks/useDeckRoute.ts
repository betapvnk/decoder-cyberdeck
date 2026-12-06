import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { createElement } from 'react'
import { TOOL_REDIRECTS, TOOL_TABS } from '../data/features'
import { isToolId, type SampleToolId } from '../data/sample'
import { DEFAULT_SCREEN, isScreenId, type ScreenId } from '../nav'

export type DeckRoute = {
  screen: ScreenId
  tool: SampleToolId | null
  /** Tab inside a tool, e.g. cipher/key or tune/metronome. */
  sub: string | null
}

export type DeckRouteApi = DeckRoute & {
  navigate: (screen: ScreenId, tool?: SampleToolId | null, sub?: string | null) => void
}

function isTab(tool: string, sub: string): boolean {
  const tabs = (TOOL_TABS as Record<string, readonly string[]>)[tool]
  return !!tabs && tabs.includes(sub)
}

/** Resolve the hash. Old folded-tool ids (key, hash, tuner, metronome) map to their new home. */
function parseHash(): { route: DeckRoute; redirected: boolean } {
  const raw = window.location.hash.replace(/^#\/?/, '').trim()
  const parts = raw.split('/').filter(Boolean)
  const first = parts[0] ?? ''
  const screen = isScreenId(first) ? first : DEFAULT_SCREEN
  const second = parts[1] ?? ''
  const third = parts[2] ?? ''
  if (screen === 'tools') {
    const moved = TOOL_REDIRECTS[second]
    if (moved && isToolId(moved.tool)) {
      return { route: { screen, tool: moved.tool, sub: moved.sub }, redirected: true }
    }
    if (isToolId(second)) {
      return { route: { screen, tool: second, sub: isTab(second, third) ? third : null }, redirected: false }
    }
  }
  return { route: { screen, tool: null, sub: null }, redirected: false }
}

function readHash(): DeckRoute {
  return parseHash().route
}

function hashFor(screen: ScreenId, tool?: SampleToolId | null, sub?: string | null): string {
  if (screen === 'tools' && tool) return sub && isTab(tool, sub) ? `#/tools/${tool}/${sub}` : `#/tools/${tool}`
  return `#/${screen}`
}

export function useDeckRouteState(fallback: ScreenId = DEFAULT_SCREEN): DeckRouteApi {
  const [route, setRoute] = useState<DeckRoute>(readHash)

  useEffect(() => {
    const sync = () => {
      const { route: next, redirected } = parseHash()
      if (redirected) {
        // Rewrite the old URL in place so Back does not bounce through it.
        window.history.replaceState(null, '', hashFor(next.screen, next.tool, next.sub))
      }
      setRoute(next)
    }
    window.addEventListener('hashchange', sync)
    if (!window.location.hash) {
      window.location.replace(hashFor(fallback))
    } else {
      sync()
    }
    return () => window.removeEventListener('hashchange', sync)
  }, [fallback])

  const navigate = useCallback((screen: ScreenId, tool?: SampleToolId | null, sub?: string | null) => {
    const next = hashFor(screen, tool, sub)
    if (window.location.hash !== next) {
      window.location.hash = next
    }
  }, [])

  return useMemo(() => ({ ...route, navigate }), [route, navigate])
}

const DeckRouteContext = createContext<DeckRouteApi | null>(null)

export function DeckRouteProvider({ children }: { children: ReactNode }) {
  const api = useDeckRouteState()
  return createElement(DeckRouteContext.Provider, { value: api }, children)
}

export function useDeckRoute(): DeckRouteApi {
  const ctx = useContext(DeckRouteContext)
  if (!ctx) {
    throw new Error('useDeckRoute must be used within DeckRouteProvider')
  }
  return ctx
}
