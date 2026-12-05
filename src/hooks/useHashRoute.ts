import { useCallback, useEffect, useState } from 'react'
import { DEFAULT_SCREEN, isScreenId, type ScreenId } from '../nav'

function readHash(): ScreenId {
  const raw = window.location.hash.replace(/^#\/?/, '').trim()
  return isScreenId(raw) ? raw : DEFAULT_SCREEN
}

export function useHashRoute(
  fallback: ScreenId = DEFAULT_SCREEN,
): [ScreenId, (id: ScreenId) => void] {
  const [screen, setScreen] = useState<ScreenId>(readHash)

  useEffect(() => {
    const sync = () => setScreen(readHash())
    window.addEventListener('hashchange', sync)
    if (!window.location.hash) {
      window.location.replace(`#/${fallback}`)
    } else {
      sync()
    }
    return () => window.removeEventListener('hashchange', sync)
  }, [fallback])

  const navigate = useCallback((id: ScreenId) => {
    if (window.location.hash !== `#/${id}`) {
      window.location.hash = `#/${id}`
    }
  }, [])

  return [screen, navigate]
}
