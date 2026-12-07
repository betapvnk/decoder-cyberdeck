import { useEffect, useRef } from 'react'
import { ALBUM_LINK, ALBUM_TITLE, ROAD, UNLOCKS } from '../data/album'
import { Button } from './ui/Button'
import { useDeckRoute } from '../hooks/useDeckRoute'
import { RELEASE_MS, todaysSignal, useProgress } from '../hooks/useProgress'
import { countdown, formatStreak, roadStatus, streakStatus, tasksCount, tasksDone } from '../lib/progress'

type Props = { open: boolean; onClose: () => void }

export function EarlyAccessPanel({ open, onClose }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const { navigate } = useDeckRoute()
  const p = useProgress()
  const st = streakStatus(p)
  const road = roadStatus(p, ROAD)
  const next = road.next
  const doneCount = tasksCount(tasksDone(p))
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
    const head = `${formatStreak(st.current)} · best ${st.best}`
    if (st.current === 0 && st.best === 0) {
      return `${head}. Do your 3 tasks on TODAY (decode the signal, ask the Oracle, run one Uplink) and the first reward lands on day 1.`
    }
    const keep = st.doneToday
      ? 'Today is complete.'
      : `Today: ${doneCount}/3 tasks done.${st.atRisk ? " Finish them so the streak doesn't drop." : ''}`
    if (next) {
      return `${head}. Next reward: ${next.stop.reward} (${next.stop.title}) in ${next.inDays} ${next.inDays === 1 ? 'day' : 'days'}. ${keep}`
    }
    return `${head}. Every streak reward is yours. Keep it going.`
  })()

  const signalCopy = todayDone
    ? `You've cracked ${p.solved.length} signal${p.solved.length === 1 ? '' : 's'}. Today's line is already locked in. Come back tomorrow for the next one.`
    : `You've cracked ${p.solved.length} signal${p.solved.length === 1 ? '' : 's'}. A new coded line is waiting right now. Decode it to tick off task 1 for today.`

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
                : `${ALBUM_TITLE} is still compiling, but you don't have to wait in the dark. Do your 3 daily tasks and the album opens for you, piece by piece, before release.`}
            </p>
          </section>

          <section>
            <h3 className="ui-label">YOUR STREAK</h3>
            <p>{streakCopy}</p>
            <div className="early-actions">
              <Button compact onClick={() => go('oracle')}>
                ASK THE ORACLE
              </Button>
            </div>
          </section>

          <section>
            <h3 className="ui-label">TODAY&apos;S SIGNAL</h3>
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
            <h3 className="ui-label">BONUS DROPS</h3>
            <p>
              Scan any QR code for a bonus drop (3 a day). Secret DECODER: codes on posters and merch open special rewards.
            </p>
            <div className="early-actions">
              <Button compact onClick={() => go('tools', 'scan')}>
                OPEN SCAN
              </Button>
            </div>
          </section>

          <section>
            <h3 className="ui-label">REWARDS</h3>
            <p>
              {have}/{UNLOCKS.length} unlocked. Everything you&apos;ve earned (songs, skins, messages) lives here.
            </p>
            <div className="early-actions">
              <Button compact onClick={() => go('tools', 'archive')}>
                OPEN REWARDS  {have}/{UNLOCKS.length}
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
