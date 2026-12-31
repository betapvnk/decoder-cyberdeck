import { useEffect, useRef, useState } from 'react'
import { CRISIS_NOTE, isCrisisQuestion } from '../lib/oracleCrisis'
import { GuideButton } from '../components/GuideButton'
import { GuidePanel } from '../components/GuidePanel'
import { OracleGlyph } from '../components/OracleGlyph'
import { Button } from '../components/ui/Button'
import { Field } from '../components/ui/Field'
import {
  CORE_FRAGMENTS,
  SAMPLE_ORACLE_ERAS,
  type FragmentId,
  type OracleEra,
} from '../data/fragments'
import { useGuide } from '../hooks/useGuide'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import {
  STORAGE_CAPS,
  STORAGE_KEYS,
  capStart,
  usePersistentState,
} from '../hooks/usePersistentState'
import { logOraclePull, unlockTitle, useProgress } from '../hooks/useProgress'
import { ORACLE_ECHOES, TRACKS } from '../data/album'
import { recordOracleRewards } from '../hooks/useOracleRewards'
import { SignalRecovered } from '../components/SignalRecovered'
import { useDeckRoute } from '../hooks/useDeckRoute'
import { ARCHIVE_FOCUS_KEY } from '../lib/playlist'
import { formatStreak, streakStatus } from '../lib/progress'
import {
  consultDuration,
  glyphStagger,
  pickConsultStatus,
  REDUCED_CONSULT_MS,
  TEXT_STAGGER_MS,
} from '../lib/oracleConsult'
import {
  formatVibeLine,
  formatVibeTip,
  getFragment,
  hashSpread,
  pullSpread,
  recoverTransmission,
  recoverVibe,
  type VibeCheck,
} from '../lib/oracleSpread'
import { formatClock } from '../lib/session'
import {
  composeAnswer,
  isStoredAnswer,
  shortWrap,
  storedAnswer,
  type StoredAnswer,
} from '../lib/oracleAnswer'

type Draw = {
  id: FragmentId
  name: string
  meaning: string
  vibe?: string
}

type Consult = {
  id: number
  t: string
  question: string
  draws: Record<OracleEra, Draw>
  readings: Record<OracleEra, string>
  transmission?: string
  vibe?: VibeCheck
  answer?: StoredAnswer
}

const FRAGMENT_IDS = new Set<string>(CORE_FRAGMENTS.map((s) => s.id))

function isDraw(value: unknown): value is Draw {
  if (value === null || typeof value !== 'object') return false
  const draw = value as Draw
  return (
    typeof draw.id === 'string' &&
    FRAGMENT_IDS.has(draw.id) &&
    typeof draw.name === 'string' &&
    typeof draw.meaning === 'string' &&
    (draw.vibe === undefined || typeof draw.vibe === 'string')
  )
}

function isVibeCheck(value: unknown): value is VibeCheck {
  if (value === null || typeof value !== 'object') return false
  const vibe = value as VibeCheck
  return (
    typeof vibe.number === 'number' &&
    typeof vibe.hour === 'string' &&
    typeof vibe.color === 'string' &&
    typeof vibe.do === 'string' &&
    typeof vibe.dont === 'string'
  )
}

function isConsult(value: unknown): value is Consult {
  if (value === null || typeof value !== 'object') return false
  const row = value as Consult
  if (typeof row.id !== 'number' || typeof row.t !== 'string' || typeof row.question !== 'string') {
    return false
  }
  if (!row.draws || !row.readings) return false
  if (row.transmission !== undefined && typeof row.transmission !== 'string') return false
  if (row.vibe !== undefined && !isVibeCheck(row.vibe)) return false
  if (row.answer !== undefined && !isStoredAnswer(row.answer)) return false
  return SAMPLE_ORACLE_ERAS.every(
    (era) => isDraw(row.draws[era]) && typeof row.readings[era] === 'string',
  )
}

function isConsultList(value: unknown): value is Consult[] {
  return Array.isArray(value) && value.every(isConsult)
}

function shownFrom(consult: Consult): Record<OracleEra, FragmentId> {
  return {
    PAST: consult.draws.PAST.id,
    PRESENT: consult.draws.PRESENT.id,
    FUTURE: consult.draws.FUTURE.id,
  }
}

function idsFrom(consult: Consult): Record<OracleEra, string> {
  return shownFrom(consult)
}

function bumpConsultSeq(rows: Consult[]) {
  const maxId = rows.reduce((max, row) => Math.max(max, row.id), 0)
  if (maxId >= consultSeq) consultSeq = maxId + 1
}

let consultSeq = 1

function cardVibe(draw: Draw): string | undefined {
  return draw.vibe ?? getFragment(draw.id)?.vibe
}

function consultTransmission(consult: Consult): string | null {
  if (consult.transmission) return consult.transmission
  return recoverTransmission(idsFrom(consult), consult.question)
}

/** Old entries have no stored answer: rebuild one the same way every time from the saved cards. */
function consultAnswer(consult: Consult): StoredAnswer {
  if (consult.answer) return consult.answer
  const seed = hashSpread([...SAMPLE_ORACLE_ERAS.map((era) => consult.draws[era].id), consult.question])
  return storedAnswer(composeAnswer(consult.question, { seed }))
}

function consultVibe(consult: Consult): VibeCheck | null {
  return consult.vibe ?? recoverVibe(idsFrom(consult), consult.question)
}

const EMPTY_RESOLVED: Record<OracleEra, boolean> = {
  PAST: false,
  PRESENT: false,
  FUTURE: false,
}

export function Oracle() {
  const reduced = usePrefersReducedMotion()
  const guide = useGuide('oracle')
  const [question, setQuestion] = useState('')
  const [busy, setBusy] = useState(false)
  const [showIndex, setShowIndex] = useState(false)
  const [focused, setFocused] = useState<FragmentId | null>(null)
  const progress = useProgress()
  const streak = streakStatus(progress)
  const [streakNote, setStreakNote] = useState<string[]>([])
  const [history, setHistory] = usePersistentState<Consult[]>(
    STORAGE_KEYS.oracleHistory,
    [],
    { validate: isConsultList, cap: capStart(STORAGE_CAPS.oracleHistory) },
  )
  bumpConsultSeq(history)
  const [current, setCurrent] = useState<Consult | null>(() => history[0] ?? null)
  const [shown, setShown] = useState<Record<OracleEra, FragmentId> | null>(() =>
    history[0] ? shownFrom(history[0]) : null,
  )
  const [resolved, setResolved] = useState<Record<OracleEra, boolean>>(() =>
    history[0] ? { PAST: true, PRESENT: true, FUTURE: true } : { ...EMPTY_RESOLVED },
  )
  const [flickerEra, setFlickerEra] = useState<OracleEra | null>(null)
  const [statusLines, setStatusLines] = useState<string[]>([])
  const [statusPartial, setStatusPartial] = useState('')
  const [textReveal, setTextReveal] = useState(history[0] ? 5 : 0)
  const [pending, setPending] = useState<Consult | null>(null)
  const [showSpread, setShowSpread] = useState(false)
  const [support, setSupport] = useState<string | null>(null)
  const timersRef = useRef<number[]>([])
  const busyRef = useRef(false)
  const finishedRef = useRef(new WeakSet<Consult>())
  const [recovered, setRecovered] = useState<string[]>([])
  const recoveredRef = useRef<HTMLDivElement>(null)
  const { navigate } = useDeckRoute()

  useEffect(() => {
    if (!recovered.length) return
    recoveredRef.current?.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' })
  }, [recovered, reduced])
  const aliveRef = useRef(true)
  const focusedFragment = focused ? getFragment(focused) : null

  const clearTimers = () => {
    for (const id of timersRef.current) window.clearTimeout(id)
    timersRef.current = []
  }

  const later = (ms: number, fn: () => void) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((item) => item !== id)
      if (!aliveRef.current) return
      fn()
    }, ms)
    timersRef.current.push(id)
  }

  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
      clearTimers()
    }
  }, [])

  const makeConsult = (): Consult => {
    const dailyAnswer = composeAnswer(question.trim())
    const spread = pullSpread(question, Math.random, dailyAnswer)
    return {
      id: consultSeq++,
      t: formatClock(),
      question: spread.question,
      draws: {
        PAST: {
          id: spread.cards.PAST.id,
          name: spread.cards.PAST.name,
          meaning: spread.cards.PAST.meaning,
          vibe: spread.cards.PAST.vibe,
        },
        PRESENT: {
          id: spread.cards.PRESENT.id,
          name: spread.cards.PRESENT.name,
          meaning: spread.cards.PRESENT.meaning,
          vibe: spread.cards.PRESENT.vibe,
        },
        FUTURE: {
          id: spread.cards.FUTURE.id,
          name: spread.cards.FUTURE.name,
          meaning: spread.cards.FUTURE.meaning,
          vibe: spread.cards.FUTURE.vibe,
        },
      },
      readings: {
        PAST: spread.cards.PAST.reading,
        PRESENT: spread.cards.PRESENT.reading,
        FUTURE: spread.cards.FUTURE.reading,
      },
      transmission: spread.transmission,
      vibe: spread.vibe,
      answer: storedAnswer(dailyAnswer),
    }
  }

  const finishConsult = (result: Consult) => {
    if (finishedRef.current.has(result)) return
    setCurrent(result)
    setShown(shownFrom(result))
    setResolved({ PAST: true, PRESENT: true, FUTURE: true })
    setFlickerEra(null)
    setTextReveal(5)
    setStatusLines([])
    setStatusPartial('')
    setPending(null)
    setHistory((prev) => {
      if (prev.some((row) => row.id === result.id)) return prev
      return [result, ...prev].slice(0, STORAGE_CAPS.oracleHistory)
    })
    if (finishedRef.current.has(result)) return
    finishedRef.current.add(result)
    const logged = logOraclePull()
    const songs = recordOracleRewards(result.question)
    if (songs.length) setRecovered((prev) => [...prev, ...songs.filter((id) => !prev.includes(id))])
    setStreakNote(
      logged.checked || logged.completed
        ? [
            logged.completed
              ? `DAY COMPLETE · ${formatStreak(logged.streak)}${logged.passUsed ? ' · FREE PASS USED' : ''}`
              : 'TODAY: ASK THE ORACLE ✓ · FINISH THE OTHER TASKS TO COUNT THE DAY',
            ...logged.newly.map((id) => `UNLOCKED → ${unlockTitle(id)} · SEE REWARDS`),
          ]
        : [],
    )
    busyRef.current = false
    setBusy(false)
  }

  const revealText = (result: Consult) => {
    setCurrent(result)
    setShown(shownFrom(result))
    SAMPLE_ORACLE_ERAS.forEach((_, index) => {
      later(TEXT_STAGGER_MS * (index + 1), () => setTextReveal(index + 1))
    })
    later(TEXT_STAGGER_MS * 4, () => setTextReveal(4))
    later(TEXT_STAGGER_MS * 5, () => finishConsult(result))
  }

  const typeStatus = (lines: string[], budgetMs: number) => {
    const chars = lines.reduce((sum, line) => sum + line.length, 0)
    const pauses = lines.length * 70
    const charMs = Math.max(10, Math.min(20, Math.floor((Math.max(400, budgetMs - 180) - pauses) / Math.max(1, chars))))
    let t = 0
    lines.forEach((line) => {
      for (let i = 1; i <= line.length; i += 1) {
        const slice = line.slice(0, i)
        later(t, () => setStatusPartial(slice))
        t += charMs
      }
      later(t, () => {
        setStatusLines((prev) => [...prev, line])
        setStatusPartial('')
      })
      t += 70
    })
  }

  const consult = () => {
    if (busy || busyRef.current) return
    if (isCrisisQuestion(question)) {
      // Support is immediate and is not saved, logged, or counted as a reading.
      clearTimers()
      setSupport(question.trim())
      setRecovered([])
      setStreakNote([])
      setShowSpread(false)
      setCurrent(null)
      setPending(null)
      setShown(null)
      setResolved({ ...EMPTY_RESOLVED })
      setFlickerEra(null)
      setStatusLines([])
      setStatusPartial('')
      setTextReveal(0)
      setQuestion('')
      return
    }
    setSupport(null)
    busyRef.current = true
    setRecovered([])
    clearTimers()
    setShowSpread(false)
    const result = makeConsult()
    const seed = hashSpread([
      result.draws.PAST.id,
      result.draws.PRESENT.id,
      result.draws.FUTURE.id,
      result.question,
    ])
    const lines = pickConsultStatus(seed)

    setBusy(true)
    setPending(result)
    setCurrent(null)
    setShown(null)
    setResolved({ ...EMPTY_RESOLVED })
    setFlickerEra(null)
    setStatusLines(reduced ? lines : [])
    setStatusPartial('')
    setTextReveal(0)

    if (reduced) {
      later(REDUCED_CONSULT_MS, () => finishConsult(result))
      return
    }

    const delay = consultDuration()
    typeStatus(lines, delay)
    later(delay, () => {
      const gap = glyphStagger()
      const reveal = (era: OracleEra) => {
        setFlickerEra(era)
        setResolved((prev) => ({ ...prev, [era]: true }))
        setShown((prev) => ({
          PAST: prev?.PAST ?? result.draws.PAST.id,
          PRESENT: prev?.PRESENT ?? result.draws.PRESENT.id,
          FUTURE: prev?.FUTURE ?? result.draws.FUTURE.id,
          [era]: result.draws[era].id,
        }))
        later(280, () => setFlickerEra((cur) => (cur === era ? null : cur)))
      }
      reveal('PAST')
      later(gap, () => reveal('PRESENT'))
      later(gap * 2, () => {
        reveal('FUTURE')
        later(280, () => revealText(result))
      })
    })
  }

  const savedLive = current ?? pending
  const oldCrisis = !!savedLive && isCrisisQuestion(savedLive.question)
  const showSupport = support !== null || oldCrisis
  const supportAnswer = support !== null ? composeAnswer(support) : oldCrisis && savedLive ? composeAnswer(savedLive.question) : null
  const live = showSupport ? null : savedLive
  const transmission = live && textReveal >= 4 ? consultTransmission(live) : null
  const vibe = live && textReveal >= 5 ? consultVibe(live) : null
  const answer = live ? consultAnswer(live) : null
  const consulting = busy && textReveal === 0

  return (
    <section className="screen screen-oracle">
      <header className="screen-title">
        <span>
          ORACLE <span className="tag">DAILY ASK</span>
        </span>
        <div className="screen-title-actions">
          <Button
            variant="ghost"
            compact
            className="oracle-index-toggle"
            aria-pressed={showIndex}
            onClick={() => setShowIndex((open) => !open)}
          >
            {showIndex ? 'PULL' : 'FRAGMENTS'}
          </Button>
          <GuideButton id="oracle" open={guide.open} unseen={guide.unseen} onToggle={guide.toggle} />
        </div>
      </header>
      <GuidePanel id="oracle" open={guide.open} onClose={guide.close} />
      <p className={`oracle-streak ${streak.current > 0 ? 'is-on' : ''}`}>
        <span className="oracle-streak-count">{formatStreak(streak.current)}</span>
        <span>
          BEST {String(streak.best).padStart(2, '0')} ·{' '}
          {streak.doneToday ? 'TODAY COMPLETE' : streak.atRisk ? 'FINISH TODAY\'S 3 TASKS TO KEEP IT' : 'ASKING THE ORACLE IS 1 OF YOUR 3 DAILY TASKS'}
        </span>
      </p>

      {showIndex ? (
        <div className="oracle-index">
          <p className="oracle-index-lead">12 CORE FRAGMENTS</p>
          <div className="oracle-index-grid">
            {CORE_FRAGMENTS.map((fragment) => (
              <button
                key={fragment.id}
                type="button"
                className={focused === fragment.id ? 'oracle-index-cell is-on' : 'oracle-index-cell'}
                onClick={() => setFocused((id) => (id === fragment.id ? null : fragment.id))}
              >
                <OracleGlyph id={fragment.id} size={44} />
                <span className="oracle-index-num">{String(fragment.number).padStart(2, '0')}</span>
                <span className="oracle-name">{fragment.name}</span>
              </button>
            ))}
          </div>
          {focusedFragment ? (
            <article className="oracle-index-detail">
              <header>
                {focusedFragment.name} <span className="oracle-vibe">{focusedFragment.vibe}</span>
              </header>
              <p className="oracle-index-visual">{focusedFragment.visual}</p>
              <p>{focusedFragment.essence}</p>
            </article>
          ) : (
            <p className="oracle-index-hint">Tap a fragment to read its essence.</p>
          )}
        </div>
      ) : (
        <>
          <Field
            label="QUESTION  ·  optional"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="love, work, energy… what's on your heart?"
            autoComplete="off"
            maxLength={120}
          />
          {!showSupport && <div className="oracle-slots">
            {SAMPLE_ORACLE_ERAS.map((era) => {
              const scanning = consulting && !resolved[era]
              const id = resolved[era] ? shown?.[era] : undefined
              const fragment = id ? getFragment(id) : null
              const settled = resolved[era] && live ? live.draws[era] : null
              const vibeTag = settled ? cardVibe(settled) : null
              const slotClass = [
                'oracle-slot',
                scanning ? 'is-consulting' : '',
                flickerEra === era ? 'is-resolving' : '',
              ]
                .filter(Boolean)
                .join(' ')
              return (
                <article key={era} className={slotClass}>
                  <span className="oracle-era">{era}</span>
                  <div className="oracle-symbol">
                    {fragment ? (
                      <OracleGlyph id={fragment.id} size={48} />
                    ) : scanning ? (
                      <span className="oracle-scan" aria-hidden="true" />
                    ) : (
                      <span className="oracle-empty">—</span>
                    )}
                  </div>
                  <span className="oracle-name">{settled?.name ?? (scanning ? '····' : 'READY')}</span>
                  {vibeTag ? <span className="oracle-vibe">{vibeTag}</span> : null}
                </article>
              )
            })}
          </div>}
          <Button className="oracle-consult" onClick={consult} disabled={busy}>
            {busy ? 'ASKING…' : 'ASK THE ORACLE'}
          </Button>
          {consulting ? (
            <div className="oracle-reading oracle-status" aria-live="polite">
              {statusLines.map((line) => (
                <p key={line} className="oracle-status-line">
                  {line}
                </p>
              ))}
              {statusPartial ? (
                <p className="oracle-status-line">
                  {statusPartial}
                  <span className="term-cursor blink" aria-hidden="true" />
                </p>
              ) : null}
            </div>
          ) : null}
          {showSupport ? (
            <div className="oracle-reading oracle-support" role="status" aria-live="polite">
              {supportAnswer ? (
                <section className="oracle-answer is-in">
                  <p className="oracle-answer-echo">{supportAnswer.echo}</p>
                  <p className="oracle-answer-restate">{supportAnswer.restate}</p>
                  <p className="oracle-answer-line">{supportAnswer.line}</p>
                  <p className="oracle-answer-wrap">{supportAnswer.wrap}</p>
                  <p className="oracle-atmosphere">
                    {CRISIS_NOTE}{' '}
                    <a className="oracle-support-link" href="tel:988">Call 988</a>
                    {' · '}
                    <a className="oracle-support-link" href="sms:988">Text 988</a>
                  </p>
                </section>
              ) : null}
            </div>
          ) : null}
          {live && textReveal > 0 ? (
            <div className="oracle-reading">
              {answer ? (
                <section className="oracle-answer is-in" aria-live="polite">
                  <p className="oracle-answer-echo">{answer.echo}</p>
                  <p className="oracle-answer-restate">{answer.restate}</p>
                  <p className="oracle-answer-line">{answer.line}</p>
                  <p className="oracle-answer-wrap">{answer.wrap}</p>
                  {textReveal >= 2 && live ? (
                    <p className="oracle-atmosphere">{live.draws.PRESENT.meaning || getFragment(live.draws.PRESENT.id)?.meaning}</p>
                  ) : null}
                </section>
              ) : null}
              {textReveal >= 5 && !busy && recovered[0] ? (
                <div ref={recoveredRef} className="oracle-recovered">
                  <SignalRecovered
                    className="is-oracle"
                    title={`THE ORACLE WAS HOLDING ${(TRACKS.find((t) => t.id === recovered[0])?.title ?? unlockTitle(recovered[0]!)).toUpperCase()}`}
                    label={unlockTitle(recovered[0])}
                    text="It is yours now. Play it in ARCHIVE or TRANSMISSIONS."
                    actions={
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            try {
                              sessionStorage.setItem(ARCHIVE_FOCUS_KEY, recovered[0]!)
                            } catch {
                              /* ARCHIVE still opens without scrolling */
                            }
                            navigate('tools', 'archive')
                          }}
                        >
                          OPEN ARCHIVE ▸
                        </button>
                        <button type="button" onClick={() => navigate('transmissions')}>
                          OPEN TRANSMISSIONS
                        </button>
                        <button type="button" onClick={() => setRecovered((prev) => prev.slice(1))}>
                          {recovered.length > 1 ? 'NEXT SONG' : 'KEEP READING'}
                        </button>
                      </>
                    }
                  />
                </div>
              ) : null}
              {textReveal >= 4 ? (
                <Button
                  variant="ghost"
                  compact
                  className="oracle-spread-toggle"
                  aria-expanded={showSpread}
                  onClick={() => setShowSpread((open) => !open)}
                >
                  {showSpread ? 'HIDE FULL SPREAD' : 'FULL SPREAD'}
                </Button>
              ) : null}
              {showSpread ? SAMPLE_ORACLE_ERAS.map((era, index) => {
                if (textReveal < index + 1) return null
                const draw = live.draws[era]
                const tag = cardVibe(draw)
                return (
                  <article key={era} className="oracle-read-block is-in">
                    <header className="oracle-read-head">
                      <span className="oracle-era">{era}</span>
                      <span className="oracle-name">{draw.name}</span>
                      {tag ? <span className="oracle-vibe">{tag}</span> : null}
                    </header>
                    <p>{live.readings[era]}</p>
                  </article>
                )
              }) : null}
              {showSpread && transmission ? (
                <section className="oracle-transmission is-in">
                  <h2 className="ui-label">TRANSMISSION</h2>
                  <p>{transmission}</p>
                </section>
              ) : null}
              {showSpread && vibe ? (
                <section className="oracle-vibecheck is-in">
                  <h2 className="ui-label">VIBE CHECK</h2>
                  <p>{formatVibeLine(vibe)}</p>
                  <p>{formatVibeTip(vibe)}</p>
                </section>
              ) : null}
              {progress.unlocked.includes('oracle-echo') && textReveal >= 5 ? (
                <p className="oracle-echo">
                  ECHO // {ORACLE_ECHOES[Math.abs(Math.floor(Number(live.id))) % ORACLE_ECHOES.length]}
                </p>
              ) : null}
              {streakNote.length && textReveal >= 5 ? (
                <div className="oracle-streak-note" role="status">
                  {streakNote.map((l) => (
                    <p key={l}>{l}</p>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
          {history.length > 0 ? (
            <div className="oracle-history">
              <div className="ui-output-head">
                <h2 className="ui-label">HISTORY</h2>
                <Button
                  variant="ghost"
                  compact
                  onClick={() => {
                    clearTimers()
                    setHistory([])
                    setCurrent(null)
                    setShown(null)
                    setResolved({ ...EMPTY_RESOLVED })
                    setFlickerEra(null)
                    setStatusLines([])
                    setStatusPartial('')
                    setTextReveal(0)
                    setPending(null)
                    setBusy(false)
                    busyRef.current = false
                    setRecovered([])
                  }}
                >
                  CLEAR
                </Button>
              </div>
              <ul>
                {history.map((h) => (
                  <li key={h.id}>
                    <span className="log-time">{h.t}</span>
                    <span>
                      {isCrisisQuestion(h.question) ? (h.question + ' → ' + shortWrap(composeAnswer(h.question).wrap) + ' · ' + CRISIS_NOTE) : h.question ? `${h.question} → ${shortWrap(consultAnswer(h).wrap)}` : `General reading → ${shortWrap(consultAnswer(h).wrap)}`}
                      {!isCrisisQuestion(h.question) && <span className="oracle-history-cards">
                        {SAMPLE_ORACLE_ERAS.map((era) => h.draws[era].name).join(' · ')}
                      </span>}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </>
      )}
    </section>
  )
}
