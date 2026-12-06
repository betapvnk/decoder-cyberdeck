import type { GuideId } from '../data/guides'

const EVENT = 'decoder:open-guide'

let pending: GuideId | null = null

/** Remember a guide to open once its screen mounts, and notify listeners. */
export function requestGuide(id: GuideId): void {
  pending = id
  window.dispatchEvent(new CustomEvent(EVENT, { detail: id }))
}

export function takePendingGuide(id: GuideId): boolean {
  if (pending !== id) return false
  pending = null
  return true
}

export function onGuideRequest(handler: (id: GuideId) => void): () => void {
  const listener = (event: Event) => {
    const detail = (event as CustomEvent<GuideId>).detail
    if (detail) handler(detail)
  }
  window.addEventListener(EVENT, listener)
  return () => window.removeEventListener(EVENT, listener)
}
