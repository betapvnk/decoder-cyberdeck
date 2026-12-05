import { useEffect, useState } from 'react'
import { SAMPLE_SPECTRUM } from '../data/sample'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'

const BAR_COUNT = SAMPLE_SPECTRUM.barCount

function band(i: number, t: number): number {
  const u = i / (BAR_COUNT - 1)
  const envelope = Math.exp(-Math.pow((u - 0.28) * 2.2, 2)) * 0.75 + 0.12
  const motion =
    0.55 +
    0.25 * Math.sin(t * 2.1 + i * 0.45) +
    0.18 * Math.sin(t * 3.7 + i * 0.9) +
    0.1 * Math.sin(t * 5.5 + i * 1.7)
  return Math.max(0.06, Math.min(1, envelope * motion))
}

export function Spectrum() {
  const reduced = usePrefersReducedMotion()
  const [levels, setLevels] = useState(() =>
    Array.from({ length: BAR_COUNT }, (_, i) => band(i, 0)),
  )

  useEffect(() => {
    if (reduced) return
    let raf = 0
    const started = performance.now()
    const tick = (time: number) => {
      const t = (time - started) / 1000
      setLevels(Array.from({ length: BAR_COUNT }, (_, i) => band(i, t)))
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [reduced])

  return (
    <section className="screen">
      <h1 className="screen-title">
        SPECTRUM <span className="tag">0–8 kHz</span>
      </h1>
      <div className="spec-frame">
        <div className="spec-bars" aria-label="Frequency spectrum analyzer">
          {levels.map((level, i) => (
            <span
              key={i}
              className="spec-bar"
              style={{ height: `${Math.round(level * 100)}%` }}
            />
          ))}
        </div>
        <div className="spec-labels">
          {SAMPLE_SPECTRUM.labels.map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
      </div>
      <p className="todo-note">
        TODO: drive bars from a real FFT / analyzer node. Heights are animated
        sample energy, frozen when reduced motion is requested.
      </p>
    </section>
  )
}
