import { useEffect, useState, type FormEvent } from 'react'
import { useDeckRoute } from '../hooks/useDeckRoute'
import { submitSignal, todaysSignal, unlockTitle, useProgress } from '../hooks/useProgress'
import { copyText } from '../lib/clipboard'
import { dayKey, formatStreak, streakStatus } from '../lib/progress'
import { CIPHER_PREFILL_KEY } from '../screens/tools/CipherTool'
import { Button } from './ui/Button'

/** INCOMING SIGNAL: today's coded message, cracked in CIPHER and answered here. */
export function SignalTile() {
  const progress = useProgress()
  const { navigate } = useDeckRoute()
  const [day, setDay] = useState(() => dayKey())
  const [answer, setAnswer] = useState('')
  const [note, setNote] = useState<{ tone: 'ok' | 'bad'; lines: string[] } | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    const id = window.setInterval(() => setDay(dayKey()), 30_000)
    return () => window.clearInterval(id)
  }, [])

  const signal = todaysSignal()
  const solved = progress.solved.includes(signal.day)
  const streak = streakStatus(progress)
  const [, mm, dd] = day.split('-')

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!answer.trim()) return
    const r = submitSignal(answer)
    if (r.correct) {
      setAnswer('')
      setNote({
        tone: 'ok',
        lines: [
          r.already ? 'ALREADY DECODED TODAY.' : `SIGNAL LOCKED ✓  SOLVED ${String(r.solved).padStart(2, '0')}`,
          ...r.newly.map((id) => `UNLOCKED → ${unlockTitle(id)} · SEE ARCHIVE`),
        ],
      })
    } else {
      setNote({ tone: 'bad', lines: ['NO LOCK. CHECK THE HINT AND TRY AGAIN.'] })
    }
  }

  const crack = () => {
    try {
      sessionStorage.setItem(
        CIPHER_PREFILL_KEY,
        JSON.stringify({ cipher: signal.cipher, mode: 'decode', shift: signal.shift, key: signal.key, input: signal.encoded }),
      )
    } catch {
      /* storage off: Cipher opens empty */
    }
    navigate('tools', 'cipher')
  }

  return (
    <section className={`signal-tile ${solved ? 'is-solved' : ''}`} aria-label="Signal of the day">
      <header className="signal-head">
        <span className="signal-title">
          <span className="signal-dot" aria-hidden="true" /> INCOMING SIGNAL
        </span>
        <span className="signal-meta">
          {mm}.{dd} · {formatStreak(streak.current)}
        </span>
      </header>
      {solved ? (
        <>
          <p className="signal-plain">✓ {signal.plain}</p>
          <p className="signal-hint">
            DECODED · SIGNALS SOLVED {String(progress.solved.length).padStart(2, '0')} · NEXT SIGNAL AT MIDNIGHT
          </p>
        </>
      ) : (
        <>
          <p className="signal-code">{signal.encoded}</p>
          <p className="signal-hint">HINT: {signal.hint}</p>
          <form className="signal-form" onSubmit={onSubmit}>
            <input
              className="ui-input"
              aria-label="Signal answer"
              placeholder="decoded message…"
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
            />
            <Button type="submit" compact>
              SOLVE
            </Button>
          </form>
          <div className="signal-actions">
            <Button variant="ghost" compact onClick={crack}>
              CRACK IN CIPHER
            </Button>
            <Button
              variant="ghost"
              compact
              onClick={() => {
                void copyText(signal.encoded).then((ok) => {
                  setCopied(ok)
                  window.setTimeout(() => setCopied(false), 1200)
                })
              }}
            >
              {copied ? 'COPIED' : 'COPY'}
            </Button>
          </div>
        </>
      )}
      {note ? (
        <div className={`signal-note is-${note.tone}`} role="status">
          {note.lines.map((l) => (
            <p key={l}>{l}</p>
          ))}
        </div>
      ) : null}
    </section>
  )
}
