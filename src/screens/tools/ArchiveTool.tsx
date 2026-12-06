import { ORACLE_ECHOES, QR_RELICS, SIGNALS, SKINS, TRACKS, UNLOCKS, type UnlockItem, type UnlockKind } from '../../data/album'
import { useDeckRoute } from '../../hooks/useDeckRoute'
import { pause, playIndex, usePlayer } from '../../lib/player'
import { setSkin, useProgress } from '../../hooks/useProgress'
import { Button } from '../../components/ui/Button'
import { formatStreak, requirementLabel, streakStatus, type Progress } from '../../lib/progress'
import { useQrDrops } from '../../hooks/useQrDrops'
import { nextShardTarget, shardCost } from '../../lib/qrDrops'

const SECTIONS: { kind: UnlockKind; label: string }[] = [
  { kind: 'track', label: 'TRACKS' },
  { kind: 'skin', label: 'DECK SKINS' },
  { kind: 'oracle', label: 'ORACLE' },
  { kind: 'message', label: 'MESSAGES' },
]

function progressHint(item: UnlockItem, p: Progress, shards: Record<string, number>, drops: number): string | null {
  const r = item.requirement
  const parts: string[] = []
  if (r.type === 'streak') parts.push(`${Math.min(p.streak.best, r.days)}/${r.days} STREAK`)
  if (r.type === 'signals') parts.push(`${Math.min(p.solved.length, r.count)}/${r.count} SIGNALS`)
  if (r.type === 'drops') parts.push(`${Math.min(drops, r.count)}/${r.count}`)
  const cost = shardCost(item)
  if (cost != null) parts.push(`${Math.min(cost, shards[item.id] ?? 0)}/${cost} QR SHARDS`)
  return parts.length ? parts.join(' · ') : null
}

export function ArchiveTool() {
  const p = useProgress()
  const qr = useQrDrops()
  const player = usePlayer()
  const { navigate } = useDeckRoute()
  const streak = streakStatus(p)
  const shard = nextShardTarget(p, qr)
  const total = UNLOCKS.length
  const have = UNLOCKS.filter((u) => p.unlocked.includes(u.id)).length

  return (
    <div className="tool-body archive">
      <div className="archive-summary">
        <span>
          UNLOCKED <strong>{have}/{total}</strong>
        </span>
        <span>{formatStreak(streak.current)}</span>
        <span>
          SIGNALS <strong>{String(p.solved.length).padStart(2, '0')}</strong>
        </span>
      </div>

      <section className="archive-field" aria-label="Field finds">
        <p className="ui-label">FIELD FINDS</p>
        <p className="archive-text">
          FRAGMENTS {String(qr.fragments.length).padStart(2, '0')}/{String(SIGNALS.length).padStart(2, '0')}
          {' · '}
          WHISPERS {String(qr.whispers.length).padStart(2, '0')}/{String(ORACLE_ECHOES.length).padStart(2, '0')}
          {' · '}
          RELICS {String(qr.relics.length).padStart(2, '0')}/{String(QR_RELICS.length).padStart(2, '0')}
          {shard ? ` · SHARDS ON ${shard.title} ${String(shard.have).padStart(2, '0')}/${String(shard.cost).padStart(2, '0')}` : ''}
        </p>
      </section>

      <section className="archive-skins" aria-label="Deck skin">
        <p className="ui-label">ACTIVE SKIN</p>
        <div className="ui-seg-row" role="radiogroup" aria-label="Deck skin">
          {SKINS.map((s) => {
            const open = s.unlock == null || p.unlocked.includes(s.unlock)
            return (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={p.skin === s.id}
                disabled={!open}
                className={p.skin === s.id ? 'ui-seg-btn is-on' : 'ui-seg-btn'}
                onClick={() => setSkin(s.id)}
              >
                {open ? s.name : '???'}
              </button>
            )
          })}
        </div>
      </section>

      {SECTIONS.map((sec) => {
        const items = UNLOCKS.filter((u) => u.kind === sec.kind)
        if (!items.length) return null
        return (
          <section key={sec.kind} className="archive-section">
            <p className="ui-label">{sec.label}</p>
            <ul className="archive-list">
              {items.map((item) => {
                const open = p.unlocked.includes(item.id)
                const hint = progressHint(item, p, qr.shards, qr.total)
                return (
                  <li key={item.id} className={open ? 'archive-item is-open' : 'archive-item'}>
                    {open ? (
                      <>
                        <p className="archive-name">{item.title}</p>
                        <p className="archive-text">{item.text}</p>
                        {item.imageUrl ? <img className="archive-img" src={item.imageUrl} alt="" /> : null}
                        {TRACKS.some((t) => t.id === item.id) ? (
                          <div className="signal-actions">
                            <Button
                              compact
                              onClick={() => {
                                const i = TRACKS.findIndex((t) => t.id === item.id)
                                if (player.playing && player.index === i) pause()
                                else void playIndex(i)
                              }}
                            >
                              {player.playing && player.index === TRACKS.findIndex((t) => t.id === item.id) ? 'PAUSE' : 'PLAY'}
                            </Button>
                            <Button variant="ghost" compact onClick={() => navigate('tools', 'transmissions')}>
                              OPEN IN TRANSMISSIONS
                            </Button>
                          </div>
                        ) : item.audioUrl ? (
                          <audio className="archive-audio" controls preload="none" src={item.audioUrl} />
                        ) : null}
                        {item.href ? (
                          <a className="archive-link" href={item.href} target="_blank" rel="noopener noreferrer">
                            OPEN ↗
                          </a>
                        ) : null}
                      </>
                    ) : (
                      <>
                        <p className="archive-name">
                          [LOCKED] {TRACKS.some((t) => t.id === item.id) ? `TRANSMISSION ${String(TRACKS.findIndex((t) => t.id === item.id) + 1).padStart(2, '0')}` : '???'}
                        </p>
                        <p className="archive-text">
                          {requirementLabel(item)}
                          {hint ? <span className="archive-prog"> · {hint}</span> : null}
                        </p>
                      </>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
      <p className="ui-hint">Progress lives on this device only. Clearing site data resets it.</p>
    </div>
  )
}
