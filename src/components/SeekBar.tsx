import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { getAudioElement } from '../lib/player'
import { formatClock, timeAtClientX } from '../lib/playlist'

type Props = {
  time: number
  duration: number
  ready: boolean
  disabled?: boolean
  onSeek: (sec: number) => void
}

function bufferedEnd(audio: HTMLAudioElement | null): number {
  if (!audio || audio.buffered.length === 0) return 0
  try {
    return audio.buffered.end(audio.buffered.length - 1)
  } catch {
    return 0
  }
}

/**
 * Custom seek bar: a 44px hit target with pointer events, a filled played
 * portion, a buffered portion, and a thumb that grows while dragging.
 * Native input[type=range] is skipped on purpose — iOS often hides or
 * ignores a styled range, which is why the old bar felt missing.
 */
export function SeekBar({ time, duration, ready, disabled, onSeek }: Props) {
  const hitRef = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)
  const pointerId = useRef<number | null>(null)
  const [draft, setDraft] = useState<number | null>(null)
  const [buf, setBuf] = useState(0)

  useEffect(() => {
    const sync = () => setBuf(bufferedEnd(getAudioElement()))
    const audio = getAudioElement()
    if (!audio) {
      sync()
      return
    }
    audio.addEventListener('progress', sync)
    audio.addEventListener('timeupdate', sync)
    audio.addEventListener('loadedmetadata', sync)
    sync()
    return () => {
      audio.removeEventListener('progress', sync)
      audio.removeEventListener('timeupdate', sync)
      audio.removeEventListener('loadedmetadata', sync)
    }
  }, [duration, ready])

  const shown = draft != null ? draft : time
  const dur = ready && duration > 0 ? duration : 0
  const playPct = dur > 0 ? Math.min(100, Math.max(0, (shown / dur) * 100)) : 0
  const bufPct = dur > 0 ? Math.min(100, Math.max(0, (buf / dur) * 100)) : 0

  const timeFromEvent = (clientX: number) => {
    const el = hitRef.current
    if (!el || !dur) return 0
    const rect = el.getBoundingClientRect()
    return timeAtClientX(clientX, rect.left, rect.width, dur)
  }

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled || !ready || !dur) return
    e.preventDefault()
    dragging.current = true
    pointerId.current = e.pointerId
    e.currentTarget.setPointerCapture(e.pointerId)
    const next = timeFromEvent(e.clientX)
    setDraft(next)
    onSeek(next)
  }

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging.current || pointerId.current !== e.pointerId) return
    const next = timeFromEvent(e.clientX)
    setDraft(next)
    onSeek(next)
  }

  const endDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging.current || (pointerId.current != null && pointerId.current !== e.pointerId)) return
    const next = timeFromEvent(e.clientX)
    dragging.current = false
    pointerId.current = null
    setDraft(null)
    onSeek(next)
    try {
      e.currentTarget.releasePointerCapture(e.pointerId)
    } catch {
      /* already released */
    }
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (disabled || !ready || !dur) return
    const jump =
      e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -5
      : e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 5
      : e.key === 'PageDown' ? -10
      : e.key === 'PageUp' ? 10
      : e.key === 'Home' ? -dur
      : e.key === 'End' ? dur
      : null
    if (jump == null) return
    e.preventDefault()
    onSeek(Math.min(dur, Math.max(0, shown + jump)))
  }

  const label = ready ? formatClock(shown) : '--:--'
  const total = ready ? formatClock(duration) : '--:--'

  return (
    <div className={`tx-seek${disabled ? ' is-disabled' : ''}${draft != null ? ' is-drag' : ''}`}>
      <span className="tx-time">{label}</span>
      <div
        ref={hitRef}
        className="tx-seek-hit"
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label="Seek"
        aria-valuemin={0}
        aria-valuemax={dur || 0}
        aria-valuenow={Math.round(shown)}
        aria-valuetext={`${label} of ${total}`}
        aria-disabled={disabled || !ready}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={onKeyDown}
      >
        <div className="tx-seek-track">
          <div className="tx-seek-buf" style={{ width: `${bufPct}%` }} />
          <div className="tx-seek-play" style={{ width: `${playPct}%` }} />
          <div className="tx-seek-thumb" style={{ left: `${playPct}%` }} />
        </div>
      </div>
      <span className="tx-time">{total}</span>
    </div>
  )
}
