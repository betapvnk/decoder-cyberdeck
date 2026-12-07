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

/** Every drop reads as one plain thing: a BONUS DROP. Kinds only change the headline. */
function dropHeadline(drop: AwardedDrop): string {
  if (drop.kind === 'fragment') return 'A LINE FROM THE ALBUM'
  if (drop.kind === 'whisper') return 'A WHISPER FROM THE ORACLE'
  if (drop.kind === 'shard') return drop.unlocked.length ? 'REWARD EARNED' : 'ONE STEP CLOSER TO'
  return 'RARE FIND'
}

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

  const headline = dropHeadline(drop)
  const shownTitle = phase === 'done' ? headline : phase === 'lock' ? 'CARRIER LOCK' : scramble(Math.max(8, headline.length), tick)
  const scanning = source === 'uplink' ? 'OPENING BONUS DROP…' : 'OPENING BONUS DROP…'
  const shownBody = phase === 'done' ? drop.body : phase === 'scramble' ? scramble(Math.min(32, Math.max(12, drop.body.length)), tick + 3) : scanning

  return (
    <section className={`drop-reveal is-${phase}`} aria-live="polite">
      <p className="drop-kicker">
        <span aria-hidden="true">&gt; </span>
        {phase === 'done' ? 'BONUS DROP' : phase === 'lock' ? 'LOCKING CARRIER' : 'DECODING'}
        {phase !== 'done' ? <span className="drop-cursor" aria-hidden="true" /> : null}
      </p>
      <p className="drop-title">{shownTitle}</p>
      <p className="drop-body">{shownBody}</p>
      {phase === 'done' && drop.unlocked.length ? (
        <p className="drop-unlock">
          UNLOCKED → {drop.unlocked.map((id) => unlockTitle(id)).join(' · ')}
        </p>
      ) : null}
      {phase === 'done' && drop.unlocked.length ? (
        <Button compact onClick={() => navigate('tools', 'archive')}>
          VIEW REWARDS
        </Button>
      ) : null}
    </section>
  )
}
