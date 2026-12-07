import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { createElement } from 'react'
import { hashFor, parseDeckHash, type DeckRoute } from '../lib/deckRoute'
import { DEFAULT_SCREEN, type ScreenId } from '../nav'
import type { SampleToolId } from '../data/sample'

export type { DeckRoute }

export type DeckRouteApi = DeckRoute & {
  navigate: (screen: ScreenId, tool?: SampleToolId | null, sub?: string | null) => void
}

function readHash(): DeckRoute {
  return parseDeckHash(window.location.hash).route
}

export function useDeckRouteState(fallback: ScreenId = DEFAULT_SCREEN): DeckRouteApi {
  const [route, setRoute] = useState<DeckRoute>(readHash)

  useEffect(() => {
    const sync = () => {
      const { route: next, redirected } = parseDeckHash(window.location.hash)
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
