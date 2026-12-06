import { useEffect, useState } from 'react'
import { ALBUM_LINK, ALBUM_TITLE } from '../data/album'
import { useDeckRoute } from '../hooks/useDeckRoute'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { RELEASE_MS } from '../hooks/useProgress'
import { countdown, formatBannerClock } from '../lib/progress'

/** Sticky two-line album countdown, pinned under the Terminal title row. */
export function AlbumCountdownBanner({ onUnlockEarly }: { onUnlockEarly: () => void }) {
  const { navigate } = useDeckRoute()
  const reduced = usePrefersReducedMotion()
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const c = countdown(now, RELEASE_MS)
  const clock = formatBannerClock(c)

  const listen = () => {
    if (ALBUM_LINK) window.open(ALBUM_LINK, '_blank', 'noopener,noreferrer')
    else navigate('tools', 'transmissions')
  }

  return (
    <div className={`album-banner${c.live ? ' is-live' : ''}`} role="timer" aria-live="polite">
      <p className="album-banner-clock">
        {c.live ? `${ALBUM_TITLE} ALBUM // ${clock}` : `COUNTDOWN TO ${ALBUM_TITLE} ALBUM // ${clock}`}
      </p>
      {c.live ? (
        <button type="button" className="album-banner-link" onClick={listen}>
          LISTEN NOW ▸
          <span className={reduced ? 'album-banner-cursor is-still' : 'album-banner-cursor'} aria-hidden="true" />
        </button>
      ) : (
        <button type="button" className="album-banner-link" onClick={onUnlockEarly}>
          or click here to unlock it early ▸
          <span className={reduced ? 'album-banner-cursor is-still' : 'album-banner-cursor'} aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
