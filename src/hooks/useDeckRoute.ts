import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { createElement } from 'react'
import { isToolId, type SampleToolId } from '../data/sample'
import { DEFAULT_SCREEN, isScreenId, type ScreenId } from '../nav'

export type DeckRoute = {
  screen: ScreenId
  tool: SampleToolId | null
}

export type DeckRouteApi = DeckRoute & {
  navigate: (screen: ScreenId, tool?: SampleToolId | null) => void
}

function readHash(): DeckRoute {
  const raw = window.location.hash.replace(/^#\/?/, '').trim()
  const parts = raw.split('/').filter(Boolean)
  const first = parts[0] ?? ''
  const screen = isScreenId(first) ? first : DEFAULT_SCREEN
  const second = parts[1] ?? ''
  const tool = screen === 'tools' && isToolId(second) ? second : null
  return { screen, tool }
}

function hashFor(screen: ScreenId, tool?: SampleToolId | null): string {
  if (screen === 'tools' && tool) return `#/tools/${tool}`
  return `#/${screen}`
}

export function useDeckRouteState(fallback: ScreenId = DEFAULT_SCREEN): DeckRouteApi {
  const [route, setRoute] = useState<DeckRoute>(readHash)

  useEffect(() => {
    const sync = () => setRoute(readHash())
    window.addEventListener('hashchange', sync)
    if (!window.location.hash) {
      window.location.replace(hashFor(fallback))
    } else {
      sync()
    }
    return () => window.removeEventListener('hashchange', sync)
  }, [fallback])

  const navigate = useCallback((screen: ScreenId, tool?: SampleToolId | null) => {
    const next = hashFor(screen, tool)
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
