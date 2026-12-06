import { useEffect, useState } from 'react'
import type { AwardedDrop } from '../lib/qrDrops'
import { unlockTitle } from '../hooks/useProgress'
import { Button } from './ui/Button'
import { useDeckRoute } from '../hooks/useDeckRoute'

const GLYPHS = '01░▒▓█/\\ΞΔ#*<>·ABCDEF'

function scramble(len: number, seed: number): string {
  let s = ''
  for (let i = 0; i < len; i += 1) s += GLYPHS[(seed * 31 + i * 17) % GLYPHS.length]!
  return s
}

type Phase = 'lock' | 'scramble' | 'done'

/** Short CRT decode: lock, glyph scramble, then the drop. Reduced motion skips to the result. */
export function DropReveal({ drop, reduced, source = 'qr' }: { drop: AwardedDrop; reduced: boolean; source?: 'qr' | 'uplink' }) {
  const { navigate } = useDeckRoute()
  const [phase, setPhase] = useState<Phase>(reduced ? 'done' : 'lock')
  const [tick, setTick] = useState(0)
  const key = `${drop.kind}:${drop.body}:${drop.unlocked.join(',')}`

  useEffect(() => {
    if (reduced) {
      setPhase('done')
      return
    }
    setPhase('lock')
    setTick(0)
    const t1 = window.setTimeout(() => setPhase('scramble'), 280)
    const t2 = window.setTimeout(() => setPhase('done'), 1100)
    return () => {
      window.clearTimeout(t1)
      window.clearTimeout(t2)
    }
  }, [key, reduced])

  useEffect(() => {
    if (phase !== 'scramble') return
    const id = window.setInterval(() => setTick((n) => n + 1), 50)
    return () => window.clearInterval(id)
  }, [phase])

  const shownTitle = phase === 'done' ? drop.title : phase === 'lock' ? 'CARRIER LOCK' : scramble(Math.max(8, drop.title.length), tick)
  const scanning = source === 'uplink' ? 'DECODING UPLINK…' : 'DECODING FIELD CODE…'
  const shownBody = phase === 'done' ? drop.body : phase === 'scramble' ? scramble(Math.min(32, Math.max(12, drop.body.length)), tick + 3) : scanning

  return (
    <section className={`drop-reveal is-${phase}`} aria-live="polite">
      <p className="drop-kicker">
        <span aria-hidden="true">&gt; </span>
        {phase === 'done' ? 'DROP DECODED' : phase === 'lock' ? 'LOCKING CARRIER' : 'DECODING'}
        {phase !== 'done' ? <span className="drop-cursor" aria-hidden="true" /> : null}
      </p>
      <p className="drop-title">{shownTitle}</p>
      <p className="drop-body">{shownBody}</p>
      {phase === 'done' && drop.progress ? (
        <div className="drop-bar" aria-label={`${drop.progress.have} of ${drop.progress.cost} shards`}>
          {Array.from({ length: drop.progress.cost }, (_, i) => (
            <span key={i} className={i < drop.progress!.have ? 'drop-tick is-on' : 'drop-tick'} />
          ))}
          <span className="drop-bar-label">
            {String(drop.progress.have).padStart(2, '0')}/{String(drop.progress.cost).padStart(2, '0')}
          </span>
        </div>
      ) : null}
      {phase === 'done' && drop.unlocked.length ? (
        <p className="drop-unlock">
          GATE OPEN · {drop.unlocked.map((id) => unlockTitle(id)).join(' · ')}
        </p>
      ) : null}
      {phase === 'done' && drop.unlocked.length ? (
        <Button compact onClick={() => navigate('tools', 'archive')}>
          VIEW ARCHIVE
        </Button>
      ) : null}
    </section>
  )
}
