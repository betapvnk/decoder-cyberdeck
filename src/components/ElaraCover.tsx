import { useEffect, useRef } from 'react'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { beatIndex, beatPhase, beatScale } from '../lib/beat'
import { getAudioElement } from '../lib/player'

function artUrl(path: string): string {
  return `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`
}

function jpgFallback(path: string): string {
  return path.replace(/\.webp$/i, '.jpg')
}

type Props = {
  art: string
  bpm: number
  beatOffset?: number
  playing: boolean
  locked: boolean
  title: string
}

/**
 * Elara cover for TRANSMISSIONS. The bounce is a rAF loop reading
 * HTMLAudioElement.currentTime against the track BPM, so it stays locked
 * through pause and seek. No AudioContext / MediaElementSource.
 */
export function ElaraCover({ art, bpm, beatOffset = 0, playing, locked, title }: Props) {
  const bounceRef = useRef<HTMLDivElement>(null)
  const coverRef = useRef<HTMLDivElement>(null)
  const reduced = usePrefersReducedMotion()
  const live = useRef({ bpm, beatOffset, playing, locked, reduced })
  live.current = { bpm, beatOffset, playing, locked, reduced }

  useEffect(() => {
    const bounce = bounceRef.current
    const cover = coverRef.current
    if (!bounce || !cover) return
    let raf = 0
    let lastKick = -1

    const rest = () => {
      bounce.style.transform = 'scale(1)'
      cover.classList.remove('is-kick')
    }

    const frame = () => {
      raf = requestAnimationFrame(frame)
      if (document.hidden) return
      const { bpm: bpmNow, beatOffset: off, playing: isPlaying, locked: isLocked, reduced: noMotion } = live.current
      const audio = getAudioElement()
      const t = audio?.currentTime ?? 0
      const paused = !isPlaying || !audio || audio.paused

      if (isLocked || paused) {
        rest()
        cover.classList.remove('is-glow')
        return
      }
      if (noMotion) {
        rest()
        cover.classList.add('is-glow')
        return
      }

      cover.classList.remove('is-glow')
      const phase = beatPhase(t, bpmNow, off)
      bounce.style.transform = `scale(${beatScale(phase, 0.05)})`
      const idx = beatIndex(t, bpmNow, off)
      const onDownbeat = idx >= 0 && idx % 4 === 0 && phase < 0.12
      if (onDownbeat && idx !== lastKick) {
        lastKick = idx
        cover.classList.add('is-kick')
      } else if (!onDownbeat) {
        cover.classList.remove('is-kick')
      }
    }

    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      rest()
      cover.classList.remove('is-glow')
    }
  }, [])

  const webp = artUrl(art)
  const jpg = artUrl(jpgFallback(art))
  const alt = locked ? 'Locked transmission artwork' : `Elara — ${title}`

  return (
    <div ref={coverRef} className={`tx-cover${locked ? ' is-locked' : ''}${playing && !locked ? ' is-playing' : ''}`}>
      <div className="tx-cover-stage">
        <div className="tx-cover-bounce" ref={bounceRef}>
          <picture>
            <source type="image/webp" srcSet={webp} />
            <img className="tx-cover-img" src={jpg} alt={alt} draggable={false} decoding="async" />
          </picture>
        </div>
        <div className="tx-cover-crt" aria-hidden="true">
          <div className="tx-cover-scanlines" />
          <div className="tx-cover-rgb" />
          <div className="tx-cover-bloom" />
          <div className="tx-cover-vignette" />
          <div className="tx-cover-curve" />
          <div className="tx-cover-flicker" />
        </div>
        {locked ? (
          <div className="tx-cover-lock" aria-hidden="true">
            [LOCKED]
          </div>
        ) : null}
      </div>
    </div>
  )
}
