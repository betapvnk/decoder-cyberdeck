import { TRACKS } from '../data/album'
import { useDeckRoute } from '../hooks/useDeckRoute'
import { useProgress } from '../hooks/useProgress'
import { toggle, usePlayer } from '../lib/player'
import { unlockedIndexes } from '../lib/playlist'
import { Button } from './ui/Button'

/** Featured TRANSMISSIONS tile for the Tools hub, under INCOMING SIGNAL. */
export function TransmissionsTile() {
  const p = usePlayer()
  const progress = useProgress()
  const { navigate } = useDeckRoute()
  const open = unlockedIndexes(TRACKS, progress.unlocked)
  const track = TRACKS[p.index]
  const showing = track && open.includes(p.index) ? track.title : 'NEW TRANSMISSION'
  return (
    <section className={`tx-tile${p.playing ? ' is-on' : ''}`} aria-label="Transmissions music player">
      <header className="signal-head">
        <span className="signal-title">
          <span className="signal-dot" aria-hidden="true" /> TRANSMISSIONS
        </span>
        <span className="signal-meta">
          ALBUM: DECODER · {open.length}/{TRACKS.length}
        </span>
      </header>
      <p className="tx-tile-track">{p.playing ? `▶ ${showing}` : showing}</p>
      <div className="signal-actions">
        <Button compact onClick={() => void toggle()}>
          {p.playing ? 'PAUSE' : 'PLAY'}
        </Button>
        <Button variant="ghost" compact onClick={() => navigate('tools', 'transmissions')}>
          OPEN PLAYER
        </Button>
      </div>
    </section>
  )
}
