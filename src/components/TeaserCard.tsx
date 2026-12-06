import { useEffect, useRef, useState } from 'react'
import { pause, usePlayer } from '../lib/player'

const teaserUrl = `${import.meta.env.BASE_URL}video/elara-teaser.mp4`
const posterUrl = `${import.meta.env.BASE_URL}video/elara-teaser.jpg`

/**
 * Compact TRANSMISSION 00 teaser at the top of the music player.
 * Tap to expand and play inline with sound. Pauses the album HTMLAudioElement
 * while the teaser plays, and pauses itself if album playback starts.
 * Does not touch Media Session or create an AudioContext.
 */
export function TeaserCard() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const music = usePlayer()
  const [open, setOpen] = useState(false)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    if (!music.playing) return
    const v = videoRef.current
    if (v && !v.paused) v.pause()
  }, [music.playing])

  useEffect(() => {
    const v = videoRef.current
    if (v) {
      v.setAttribute('playsinline', '')
      v.setAttribute('webkit-playsinline', '')
    }
    return () => {
      v?.pause()
    }
  }, [])

  const playTeaser = async () => {
    const v = videoRef.current
    if (!v) return
    pause()
    v.muted = false
    v.defaultMuted = false
    setOpen(true)
    try {
      await v.play()
    } catch {
      setPlaying(false)
    }
  }

  const onToggle = () => {
    const v = videoRef.current
    if (!v) return
    if (!v.paused) v.pause()
    else void playTeaser()
  }

  return (
    <section className={`tx-teaser${open ? ' is-open' : ''}${playing ? ' is-playing' : ''}`}>
      <p className="tx-teaser-kicker">TRANSMISSION 00 // TEASER</p>
      <div className="tx-teaser-stage">
        <video
          ref={videoRef}
          className="tx-teaser-video"
          src={teaserUrl}
          poster={posterUrl}
          playsInline
          preload="metadata"
          controls={false}
          disablePictureInPicture
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => {
            setPlaying(false)
            setOpen(false)
          }}
        />
        <button
          type="button"
          className="tx-teaser-hit"
          onClick={onToggle}
          aria-label={playing ? 'Pause teaser' : 'Play teaser'}
        >
          {playing ? (
            <span className="tx-teaser-glyph is-pause" aria-hidden>
              <span />
              <span />
            </span>
          ) : (
            <span className="tx-teaser-glyph is-play" aria-hidden>
              ▶
            </span>
          )}
        </button>
      </div>
    </section>
  )
}
