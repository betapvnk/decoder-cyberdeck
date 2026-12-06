import { useEffect, useRef, useState } from 'react'
import { Visualizer } from '../../components/Visualizer'
import { Button } from '../../components/ui/Button'
import { Segmented } from '../../components/ui/Segmented'
import { TRACKS } from '../../data/album'
import { useDeckRoute } from '../../hooks/useDeckRoute'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'
import { useProgress } from '../../hooks/useProgress'
import { cycleRepeat, next, pause, playIndex, prev, seek, toggle, usePlayer } from '../../lib/player'
import { activeLine, formatClock, unlockedIndexes } from '../../lib/playlist'

const VIEWS = [
  { id: 'viz' as const, label: 'VISUAL' },
  { id: 'lyrics' as const, label: 'LYRICS' },
]

const pad = (n: number) => String(n + 1).padStart(2, '0')

export function TransmissionsTool() {
  const p = usePlayer()
  const progress = useProgress()
  const { navigate } = useDeckRoute()
  const reduced = usePrefersReducedMotion()
  const [view, setView] = useState<'viz' | 'lyrics'>('viz')
  const [note, setNote] = useState<string | null>(null)
  const track = TRACKS[p.index]!
  const open = unlockedIndexes(TRACKS, progress.unlocked)
  const trackOpen = open.includes(p.index)
  const duration = p.duration || track.durationSec
  const line = activeLine(track.lyrics, p.time)

  const lyricsRef = useRef<HTMLDivElement>(null)
  const lastUserScroll = useRef(0)
  useEffect(() => {
    if (view !== 'lyrics' || line < 0) return
    const box = lyricsRef.current
    const el = box?.querySelector<HTMLElement>(`[data-line="${line}"]`)
    if (!box || !el || performance.now() - lastUserScroll.current < 4000) return
    box.scrollTo({ top: el.offsetTop - box.clientHeight / 2 + el.clientHeight / 2, behavior: reduced ? 'auto' : 'smooth' })
  }, [line, view, reduced, p.index])

  const run = async (fn: () => Promise<{ ok: boolean; reason?: string }>) => {
    const r = await fn()
    setNote(r.ok ? null : (r.reason ?? null))
  }

  return (
    <div className="tool-body tx">
      <div className="tx-now">
        <p className="tx-kicker">
          {trackOpen ? `TRANSMISSION ${pad(p.index)} · ${track.album}` : `[LOCKED] TRANSMISSION ${pad(p.index)}`}
        </p>
        <p className="tx-title">{trackOpen ? track.title : '???'}</p>
        <p className="tx-status" role="status">
          {p.playing ? '▶ TRANSMITTING' : p.time > 1 ? '❚❚ PAUSED' : 'STANDBY'}
        </p>
      </div>

      <Segmented label="VIEW" compact value={view} options={VIEWS} onChange={setView} />
      {view === 'viz' ? (
        <Visualizer playing={p.playing} lyrics={track.lyrics} />
      ) : (
        <div
          className="tx-lyrics"
          ref={lyricsRef}
          tabIndex={0}
          aria-label={`Lyrics for ${track.title}`}
          onWheel={() => (lastUserScroll.current = performance.now())}
          onTouchMove={() => (lastUserScroll.current = performance.now())}
        >
          {track.lyrics.map((l, i) => (
            <p
              key={i}
              data-line={i}
              className={`tx-line${l.text.startsWith('[') ? ' is-label' : ''}${i === line ? ' is-now' : ''}`}
            >
              {l.text}
            </p>
          ))}
        </div>
      )}

      <div className="tx-seek">
        <span className="tx-time">{formatClock(p.time)}</span>
        <input
          className="ui-slider"
          type="range"
          min={0}
          max={Math.max(1, Math.floor(duration))}
          step={1}
          value={Math.min(Math.floor(p.time), Math.floor(duration))}
          aria-label="Seek"
          onChange={(e) => seek(Number(e.target.value))}
        />
        <span className="tx-time">-{formatClock(Math.max(0, duration - p.time))}</span>
      </div>

      <div className="tx-controls">
        <Button variant="ghost" onClick={() => void run(prev)} aria-label="Previous track">
          ◀◀
        </Button>
        <Button onClick={() => void run(toggle)} aria-label={p.playing ? 'Pause' : 'Play'}>
          {p.playing ? 'PAUSE' : 'PLAY'}
        </Button>
        <Button variant="ghost" onClick={() => void run(next)} aria-label="Next track">
          ▶▶
        </Button>
        <Button variant="ghost" onClick={cycleRepeat} aria-label={`Repeat ${p.repeat}`}>
          REPEAT {p.repeat.toUpperCase()}
        </Button>
      </div>
      {note || p.error ? (
        <p className="pulse-error" role="alert">
          {note ?? p.error}
        </p>
      ) : null}

      <ol className="tx-list" aria-label="Tracks">
        {TRACKS.map((t, i) => {
          const isOpen = open.includes(i)
          const current = i === p.index
          return (
            <li key={t.id} className={`tx-row${current ? ' is-current' : ''}${isOpen ? '' : ' is-locked'}`}>
              {isOpen ? (
                <button
                  type="button"
                  className="tx-row-btn"
                  onClick={() => {
                    if (current && p.playing) pause()
                    else void run(() => playIndex(i))
                  }}
                  aria-label={`${current && p.playing ? 'Pause' : 'Play'} ${t.title}`}
                >
                  <span className="tx-num">{pad(i)}</span>
                  <span className="tx-row-name">
                    {t.title}
                    <small>{t.hint.startsWith('FIRST') ? t.hint : `UNLOCKED · ${t.artist}`}</small>
                  </span>
                  <span className="tx-row-dur">{current && p.playing ? '▶' : formatClock(t.durationSec)}</span>
                </button>
              ) : (
                <div className="tx-row-btn" aria-label={`Locked transmission ${pad(i)}`}>
                  <span className="tx-num">{pad(i)}</span>
                  <span className="tx-row-name">
                    [LOCKED] TRANSMISSION {pad(i)}
                    <small>{t.hint}</small>
                  </span>
                  <span className="tx-row-dur">
                    {t.id === 'track-02' ? (
                      <Button variant="ghost" compact onClick={() => navigate('tools')}>
                        SIGNAL
                      </Button>
                    ) : (
                      <Button variant="ghost" compact onClick={() => navigate('tools', 'scan')}>
                        SCAN
                      </Button>
                    )}
                  </span>
                </div>
              )}
            </li>
          )
        })}
      </ol>
      <p className="ui-hint">
        Keeps playing when you switch screens or lock your phone. REPEAT only cycles through tracks you have unlocked.
      </p>
    </div>
  )
}
