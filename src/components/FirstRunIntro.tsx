import { useRef, useState } from 'react'
import { ROAD } from '../data/album'
import { closeIntro, useIntroOpen } from '../hooks/useIntro'
import { Button } from './ui/Button'
import { LockIcon } from './UnlockRoad'

const STEPS = [
  {
    kicker: '1/3 · EVERY DAY',
    title: 'A NEW SIGNAL EVERY DAY',
    body: 'Each day the deck picks up a coded message from the album. Decode it and the story opens up.',
  },
  {
    kicker: '2/3 · KEEP IT GOING',
    title: 'DO 3 TASKS, KEEP YOUR STREAK',
    body: 'Finish all three tasks to count the day. Miss a day? You get 1 free pass every 7 days, so one slip will not break it.',
  },
  {
    kicker: '3/3 · THE REWARD',
    title: 'STREAKS UNLOCK THE ALBUM',
    body: 'Keep your streak going to unlock demo tracks, hidden messages, color skins and more, all before the album drops.',
  },
] as const

const TASKS = ["Decode today's signal", 'Ask the Oracle', 'Run one Uplink']

/** Three CRT-style screens, shown once. Swipe or tap NEXT; SKIP any time. */
export function FirstRunIntro() {
  const open = useIntroOpen()
  const [i, setI] = useState(0)
  const startX = useRef<number | null>(null)

  if (!open) return null
  const step = STEPS[i]!
  const last = i === STEPS.length - 1
  const finish = () => {
    closeIntro()
    setI(0)
  }
  const next = () => (last ? finish() : setI((v) => v + 1))
  const prev = () => setI((v) => Math.max(0, v - 1))

  return (
    <div
      className="intro-layer"
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to Decoder"
      onPointerDown={(e) => {
        startX.current = e.clientX
      }}
      onPointerUp={(e) => {
        if (startX.current == null) return
        const dx = e.clientX - startX.current
        startX.current = null
        if (dx < -50) next()
        else if (dx > 50) prev()
      }}
    >
      <header className="intro-top">
        <span className="intro-kicker">{step.kicker}</span>
        <button type="button" className="intro-skip" onClick={finish}>
          SKIP
        </button>
      </header>
      <div className="intro-stage" key={i}>
        <div className="intro-art" aria-hidden="true">
          {i === 0 ? (
            <p className="intro-signal">
              <span>V GBYQ LBH</span>
              <span className="intro-arrow">▼</span>
              <span>I TOLD YOU</span>
            </p>
          ) : i === 1 ? (
            <ul className="intro-tasks">
              {TASKS.map((t) => (
                <li key={t}>
                  <span className="today-box is-demo">✓</span> {t}
                </li>
              ))}
            </ul>
          ) : (
            <ol className="intro-road">
              {ROAD.map((s) => (
                <li key={s.id}>
                  <span className="intro-road-day">DAY {s.days}</span>
                  <span className="intro-road-reward">
                    <LockIcon size={11} /> {s.reward}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
        <h2 className="intro-title">{step.title}</h2>
        <p className="intro-body">{step.body}</p>
      </div>
      <footer className="intro-foot">
        <span className="intro-dots" aria-label={`Screen ${i + 1} of ${STEPS.length}`}>
          {STEPS.map((_, k) => (
            <span key={k} className={k === i ? 'intro-pip is-on' : 'intro-pip'} />
          ))}
        </span>
        <Button onClick={next}>{last ? 'START DECODING' : 'NEXT ▸'}</Button>
      </footer>
    </div>
  )
}
