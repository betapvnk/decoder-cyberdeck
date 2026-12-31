import { useEffect, useRef, useState } from 'react'
import { TeaserCard } from '../../components/TeaserCard'
import { SeekBar } from '../../components/SeekBar'
import { Visualizer } from '../../components/Visualizer'
import { Button } from '../../components/ui/Button'
import { Segmented } from '../../components/ui/Segmented'
import { TRACKS, UNLOCKS } from '../../data/album'
import { useDeckRoute } from '../../hooks/useDeckRoute'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'
import { useProgress } from '../../hooks/useProgress'
import { cycleRepeat, next, pause, playIndex, prev, seek, seekBy, toggle, usePlayer } from '../../lib/player'
import { activeLine, formatClock, trackLabel, transmissionName, unlockedIndexes } from '../../lib/playlist'

const VIEWS = [
  { id: 'viz' as const, label: 'VISUAL' },
  { id: 'lyrics' as const, label: 'LYRICS' },
]


function artJpg(path: string): string {
  return `${import.meta.env.BASE_URL}${path.replace(/^\//, '').replace(/\.webp$/i, '.jpg')}`
}

export function TransmissionsTool() {
  const p = usePlayer()
  const progress = useProgress()
  const { navigate } = useDeckRoute()
  const reduced = usePrefersReducedMotion()
  const [view, setView] = useState<'viz' | 'lyrics'>('viz')
  const [note, setNote] = useState<string | null>(null)
  const [peek, setPeek] = useState<number | null>(null)
  const open = unlockedIndexes(TRACKS, progress.unlocked)
  const displayIndex = peek != null ? peek : p.index
  const track = TRACKS[displayIndex]!
  const trackOpen = open.includes(displayIndex)
  const duration = (peek == null ? p.duration : 0) || track.durationSec
  const line = activeLine(track.lyrics, peek == null ? p.time : 0)
  const hasLyrics = trackOpen && track.lyrics.some((l) => l.text.trim().length > 0)

  const lyricsRef = useRef<HTMLDivElement>(null)
  const lastUserScroll = useRef(0)
  useEffect(() => {
    if (view !== 'lyrics' || line < 0 || peek != null) return
    const box = lyricsRef.current
    const el = box?.querySelector<HTMLElement>(`[data-line="${line}"]`)
    if (!box || !el || performance.now() - lastUserScroll.current < 4000) return
    const top = el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop
    box.scrollTo({ top: top - box.clientHeight / 2 + el.clientHeight / 2, behavior: reduced ? 'auto' : 'smooth' })
  }, [line, view, reduced, p.index, peek])

  useEffect(() => {
    if (!hasLyrics && view === 'lyrics') setView('viz')
  }, [hasLyrics, view])

  const run = async (fn: () => Promise<{ ok: boolean; reason?: string }>) => {
    const r = await fn()
    setNote(r.ok ? null : (r.reason ?? null))
    if (r.ok) setPeek(null)
  }

  return (
    <div className="tool-body tx">
      <div className="tx-player">
        <TeaserCard />

        <div className="tx-now">
          <p className="tx-kicker">
            {trackOpen ? `${transmissionName(TRACKS, displayIndex)} · ${track.album}` : `[LOCKED] ${transmissionName(TRACKS, displayIndex)}`}
          </p>
          <p className="tx-title">{trackOpen ? track.title : '???'}</p>
          <p className="tx-status" role="status">
            {peek != null
              ? 'LOCKED SIGNAL'
              : p.playing
                ? '▶ TRANSMITTING'
                : p.time > 1
                  ? '❚❚ PAUSED'
                  : 'STANDBY'}
          </p>
        </div>

        {hasLyrics ? (
          <Segmented label="VIEW" value={view} options={VIEWS} onChange={setView} />
        ) : null}

        {view === 'lyrics' && hasLyrics ? (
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
                className={`tx-line${l.stanza ? ' is-stanza' : ''}${l.text.startsWith('[') ? ' is-label' : ''}${i === line ? ' is-now' : ''}`}
              >
                {l.text}
              </p>
            ))}
          </div>
        ) : null}

        <SeekBar
          time={peek == null ? p.time : 0}
          duration={duration}
          ready={peek == null && p.durationReady}
          disabled={peek != null || !trackOpen}
          onSeek={seek}
        />

        <div className="tx-controls">
          <Button variant="ghost" onClick={() => void run(prev)} aria-label="Previous track">
            ◀◀
          </Button>
          <Button className="tx-play" onClick={() => void run(toggle)} aria-label={p.playing && peek == null ? 'Pause' : 'Play'}>
            {p.playing && peek == null ? 'PAUSE' : 'PLAY'}
          </Button>
          <Button variant="ghost" onClick={() => void run(next)} aria-label="Next track">
            ▶▶
          </Button>
        </div>
        <div className="tx-skip">
          <Button variant="ghost" onClick={() => { if (peek == null) seekBy(-10) }} aria-label="Back 10 seconds">
            −10
          </Button>
          <Button variant="ghost" onClick={cycleRepeat} aria-label={`Repeat ${p.repeat}`}>
            REPEAT {p.repeat.toUpperCase()}
          </Button>
          <Button variant="ghost" onClick={() => { if (peek == null) seekBy(10) }} aria-label="Forward 10 seconds">
            +10
          </Button>
        </div>
        {note || p.error ? (
          <p className="pulse-error" role="alert">
            {note ?? p.error}
          </p>
        ) : null}
      </div>

      <div className="tx-rest">
        {view === 'lyrics' && hasLyrics ? null : (
          <Visualizer
            playing={peek == null && p.playing}
            lyrics={TRACKS[p.index]!.lyrics}
            bpm={TRACKS[p.index]!.bpm}
            beatOffset={TRACKS[p.index]!.beatOffset}
          />
        )}

        <ol className="tx-list" aria-label="Tracks">
          {TRACKS.map((t, i) => {
            const isOpen = open.includes(i)
            const current = i === displayIndex
            return (
              <li key={t.id} className={`tx-row${current ? ' is-current' : ''}${isOpen ? '' : ' is-locked'}`}>
                {isOpen ? (
                  <button
                    type="button"
                    className="tx-row-btn"
                    onClick={() => {
                      setPeek(null)
                      if (i === p.index && p.playing) pause()
                      else void run(() => playIndex(i))
                    }}
                    aria-label={`${i === p.index && p.playing ? 'Pause' : 'Play'} ${t.title}`}
                  >
                    <img className="tx-thumb" src={artJpg(t.art)} alt="" />
                    <span className="tx-num">{trackLabel(TRACKS, i)}</span>
                    <span className="tx-row-name">
                      {t.title}
                      <small>{t.hint.startsWith('FIRST') ? t.hint : `UNLOCKED · ${t.artist}`}</small>
                    </span>
                    <span className="tx-row-dur">{i === p.index && p.playing ? '▶' : formatClock(t.durationSec)}</span>
                  </button>
                ) : (
                  <div className="tx-row-btn">
                    <button
                      type="button"
                      className="tx-row-preview"
                      onClick={() => setPeek(i)}
                      aria-label={`Locked transmission ${trackLabel(TRACKS, i)}, preview the cover`}
                    >
                      <img className="tx-thumb is-locked" src={artJpg(t.art)} alt="" />
                      <span className="tx-num">{trackLabel(TRACKS, i)}</span>
                      <span className="tx-row-name">
                        [LOCKED] <span className="tx-nowrap">{transmissionName(TRACKS, i)}</span>
                        <small>{t.hint}</small>
                      </span>
                    </button>
                    <span className="tx-row-dur">
                      {UNLOCKS.some((u) => u.id === t.id && u.requirement.type === 'pulse-bpm') ? (
                        <Button variant="ghost" compact onClick={() => navigate('games', null, 'pulse')}>
                          PULSE
                        </Button>
                      ) : UNLOCKS.some((u) => u.id === t.id && u.requirement.type === 'streak') ? (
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
    </div>
  )
}
