/** Standalone / PWA helpers. Does not affect locked chrome visuals in the browser. */

export function isStandaloneDisplay(): boolean {
  if (typeof window === 'undefined') return false
  const media =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches
  const ios = 'standalone' in navigator && Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
  return media || ios
}

export function applyStandaloneClass(): void {
  document.documentElement.classList.toggle('is-standalone', isStandaloneDisplay())
}

export function watchStandaloneClass(): () => void {
  applyStandaloneClass()
  const mq = window.matchMedia('(display-mode: standalone)')
  const onChange = () => applyStandaloneClass()
  mq.addEventListener('change', onChange)
  return () => mq.removeEventListener('change', onChange)
}
