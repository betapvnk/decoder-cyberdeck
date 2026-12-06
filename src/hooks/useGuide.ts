import { useCallback, useEffect, useState } from 'react'
import { type GuideId } from '../data/guides'
import { onGuideRequest, takePendingGuide } from '../lib/guideBus'
import {
  STORAGE_KEYS,
  isStringArray,
  usePersistentState,
} from './usePersistentState'

export function useGuide(id: GuideId) {
  const [open, setOpen] = useState(false)
  const [seen, setSeen] = usePersistentState<string[]>(STORAGE_KEYS.guidesSeen, [], {
    validate: isStringArray,
  })
  const unseen = !seen.includes(id)

  const close = useCallback(() => setOpen(false), [])

  const show = useCallback(() => {
    setOpen(true)
    setSeen((prev) => (prev.includes(id) ? prev : [...prev, id]))
  }, [id, setSeen])

  const toggle = useCallback(() => {
    setOpen((was) => {
      if (!was) {
        setSeen((prev) => (prev.includes(id) ? prev : [...prev, id]))
      }
      return !was
    })
  }, [id, setSeen])

  useEffect(() => {
    if (takePendingGuide(id)) show()
    return onGuideRequest((requested) => {
      if (requested === id) show()
    })
  }, [id, show])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        close()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, close])

  return { open, unseen, show, close, toggle }
}
