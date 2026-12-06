import { useEffect, useRef } from 'react'
import { ALBUM_LINK, ALBUM_TITLE, UNLOCKS } from '../data/album'
import { Button } from './ui/Button'
import { useDeckRoute } from '../hooks/useDeckRoute'
import { RELEASE_MS, todaysSignal, useProgress } from '../hooks/useProgress'
import { countdown, formatStreak, nextStreakMilestone, streakStatus } from '../lib/progress'

type Props = { open: boolean; onClose: () => void }

export function EarlyAccessPanel({ open, onClose }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const { navigate } = useDeckRoute()
  const p = useProgress()
  const st = streakStatus(p)
  const next = nextStreakMilestone(p.streak.best, UNLOCKS)
  const have = UNLOCKS.filter((u) => p.unlocked.includes(u.id)).length
  const live = countdown(Date.now(), RELEASE_MS).live
  const today = todaysSignal()
  const todayDone = p.solved.includes(today.day)
  const albumLink = ALBUM_LINK

  useEffect(() => {
    if (open) closeRef.current?.focus()
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const go = (screen: 'oracle' | 'tools', tool?: 'cipher' | 'scan' | 'archive') => {
    onClose()
    navigate(screen, tool ?? null)
  }

  const streakCopy = (() => {
    const head = `${formatStreak(st.current)} · best ${String(st.best).padStart(2, '0')}`
    if (st.current === 0 && st.best === 0) {
      return `${head}. Start today with an Oracle pull. The first gift lands at 3 days.`
    }
    if (next) {
      const keep = st.pulledToday
        ? 'Today is already counted.'
        : st.atRisk
          ? "Today's pull is still open — don't let the streak drop."
          : "Pull today's Oracle to keep it lit."
      return `${head}. Next unlock: ${next.title} at ${next.days} days. ${keep}`
    }
    return `${head}. Every streak unlock is yours. Keep the ritual going.`
  })()

  const signalCopy = todayDone
    ? `You've cracked ${p.solved.length} signal${p.solved.length === 1 ? '' : 's'}. Today's line is already locked in. Come back tomorrow for the next one.`
    : `You've cracked ${p.solved.length} signal${p.solved.length === 1 ? '' : 's'}. A new coded line is waiting right now — break it in CIPHER and a transmission can open.`

  return (
    <div className="guide-layer early-access-layer" role="dialog" aria-modal="true" aria-labelledby="early-access-title">
      <div className="guide-panel">
        <header className="guide-panel-head">
          <h2 id="early-access-title" className="guide-panel-title">
            EARLY ACCESS <span className="tag">{ALBUM_TITLE}</span>
          </h2>
          <button ref={closeRef} type="button" className="ui-btn is-ghost is-compact guide-close" onClick={onClose}>
            CLOSE
          </button>
        </header>
        <div className="guide-panel-body">
          <section>
            <h3 className="ui-label">{live ? 'THE ALBUM IS LIVE' : 'UNLOCK IT EARLY'}</h3>
            <p>
              {live
                ? `${ALBUM_TITLE} is transmitting. The paths below still open locked tracks, skins and messages — keep playing.`
                : `${ALBUM_TITLE} is still compiling, but you don't have to wait in the dark. Play the deck every day and the album opens for you, piece by piece, before release.`}
            </p>
          </section>

          <section>
            <h3 className="ui-label">DAILY ORACLE STREAK</h3>
            <p>{streakCopy}</p>
            <div className="early-actions">
              <Button compact onClick={() => go('oracle')}>
                OPEN ORACLE
              </Button>
            </div>
          </section>

          <section>
            <h3 className="ui-label">SIGNAL OF THE DAY</h3>
            <p>{signalCopy}</p>
            <div className="early-actions">
              <Button compact onClick={() => go('tools')}>
                TODAY&apos;S SIGNAL
              </Button>
              <Button variant="ghost" compact onClick={() => go('tools', 'cipher')}>
                CRACK IN CIPHER
              </Button>
            </div>
          </section>

          <section>
            <h3 className="ui-label">QR CODES IN THE WILD</h3>
            <p>
              Codes hidden on posters, merch and places we leave them. Scan a DECODER: payload and a locked transmission can drop straight into your archive.
            </p>
            <div className="early-actions">
              <Button compact onClick={() => go('tools', 'scan')}>
                OPEN SCAN
              </Button>
            </div>
          </section>

          <section>
            <h3 className="ui-label">ARCHIVE</h3>
            <p>
              {have}/{UNLOCKS.length} unlocked. Everything you&apos;ve earned — tracks, skins, messages — lives in the vault.
            </p>
            <div className="early-actions">
              <Button compact onClick={() => go('tools', 'archive')}>
                OPEN ARCHIVE  {have}/{UNLOCKS.length}
              </Button>
            </div>
          </section>

          <section className="early-soon">
            <h3 className="ui-label">SUPPORTER UNLOCK — COMING SOON</h3>
            <p>
              A short thank-you path for people who want tomorrow&apos;s transmission a little early — a supporter unlock, or a 15-second ad as a trade. Not live yet. The daily game stays free.
            </p>
            <div className="early-actions">
              <Button compact disabled>
                SUPPORTER UNLOCK — COMING SOON
              </Button>
            </div>
          </section>

          {albumLink ? (
            <section>
              <h3 className="ui-label">{live ? 'LISTEN NOW' : 'PRE-SAVE ON STREAMING'}</h3>
              <p>
                {live
                  ? 'The mastered album is on every service. Open the official page and press play.'
                  : 'Pre-save the mastered album so it lands in your library the minute it goes live.'}
              </p>
              <div className="early-actions">
                <Button compact onClick={() => window.open(albumLink, '_blank', 'noopener,noreferrer')}>
                  {live ? 'LISTEN NOW ▸' : 'PRE-SAVE ON STREAMING ▸'}
                </Button>
              </div>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  )
}
