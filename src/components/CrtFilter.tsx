import { useEffect, useRef, useState } from 'react'
import {
  CRT_MOTION,
  createGrainDataUrl,
  isForcedGlitch,
  makeGlitch,
  randomBetween,
  type CrtGlitch,
} from '../crt'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'

/**
 * Subtle CRT layer over the whole deck: fine scanlines, faint grain,
 * a slow hum bar, and rare brief glitches. pointer-events: none.
 * Visual tunables are `--crt-*` CSS variables in theme.css.
 */
export function CrtFilter() {
  const reduced = usePrefersReducedMotion()
  const forced = isForcedGlitch()
  const grainRef = useRef<HTMLDivElement>(null)
  const [grainUrl, setGrainUrl] = useState('')
  const [glitch, setGlitch] = useState<CrtGlitch | null>(() =>
    forced ? makeGlitch(true) : null,
  )

  useEffect(() => {
    setGrainUrl(createGrainDataUrl(128))
  }, [])

  useEffect(() => {
    if (reduced || forced) return

    let delayTimer = 0
    let holdTimer = 0
    let cancelled = false

    const schedule = () => {
      const wait = randomBetween(
        CRT_MOTION.glitchMinDelayMs,
        CRT_MOTION.glitchMaxDelayMs,
      )
      delayTimer = window.setTimeout(() => {
        if (cancelled) return
        setGlitch(makeGlitch())
        holdTimer = window.setTimeout(() => {
          if (!cancelled) setGlitch(null)
          schedule()
        }, CRT_MOTION.glitchHoldMs)
      }, wait)
    }

    const onManual = () => {
      window.clearTimeout(delayTimer)
      window.clearTimeout(holdTimer)
      setGlitch(makeGlitch())
      holdTimer = window.setTimeout(() => {
        if (!cancelled) setGlitch(null)
        schedule()
      }, CRT_MOTION.glitchHoldMs)
    }

    window.addEventListener('decoder-crt-glitch', onManual)
    schedule()
    return () => {
      cancelled = true
      window.clearTimeout(delayTimer)
      window.clearTimeout(holdTimer)
      window.removeEventListener('decoder-crt-glitch', onManual)
    }
  }, [reduced, forced])

  useEffect(() => {
    if (reduced || !grainUrl) return
    const el = grainRef.current
    if (!el) return
    const id = window.setInterval(() => {
      const x = Math.floor(Math.random() * 128)
      const y = Math.floor(Math.random() * 128)
      el.style.backgroundPosition = `${x}px ${y}px`
    }, CRT_MOTION.grainIntervalMs)
    return () => window.clearInterval(id)
  }, [reduced, grainUrl])

  const sliceStyle = glitch
    ? ({
        top: `${glitch.y * 100}%`,
        height: `${glitch.height}px`,
        transform: `translateX(${glitch.shift}px)`,
      } as const)
    : undefined

  return (
    <div
      className={glitch ? 'crt is-glitching' : 'crt'}
      aria-hidden="true"
    >
      <div className="crt-scanlines" />
      <div className="crt-vignette" />
      <div className="crt-hum" />
      <div
        ref={grainRef}
        className="crt-grain"
        style={grainUrl ? { backgroundImage: `url(${grainUrl})` } : undefined}
      />
      {glitch ? (
        <div className="crt-glitch">
          <div className="crt-glitch-slice" style={sliceStyle} />
        </div>
      ) : null}
    </div>
  )
}
