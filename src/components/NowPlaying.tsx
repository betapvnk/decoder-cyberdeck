import { TRACKS } from '../data/album'
import { useDeckRoute } from '../hooks/useDeckRoute'
import { toggle, usePlayer } from '../lib/player'
import { formatClock } from '../lib/playlist'

/** Slim strip at the bottom of the screen content (never in the locked header or toolbar). */
export function NowPlaying() {
  const p = usePlayer()
  const { screen, tool, navigate } = useDeckRoute()
  if (!p.started || (screen === 'tools' && tool === 'transmissions')) return null
  const track = TRACKS[p.index]
  if (!track) return null
  const dur = p.durationReady && p.duration > 0 ? p.duration : 0
  const pct = dur > 0 ? Math.min(100, Math.max(0, (p.time / dur) * 100)) : 0
  return (
    <div className={`now-playing${p.playing ? ' is-on' : ''}`} role="region" aria-label="Now playing">
      <div className="np-progress" style={{ width: `${pct}%` }} aria-hidden="true" />
      <button type="button" className="np-open" onClick={() => navigate('tools', 'transmissions')}>
        <span className="np-eq" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="np-label">NOW PLAYING</span>
        <span className="np-title">{track.title}</span>
        <span className="np-time">{formatClock(p.time)}</span>
      </button>
      <button type="button" className="np-toggle" onClick={() => void toggle()} aria-label={p.playing ? 'Pause' : 'Play'}>
        {p.playing ? 'PAUSE' : 'PLAY'}
      </button>
    </div>
  )
}
