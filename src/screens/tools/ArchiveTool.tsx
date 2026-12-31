import { useEffect, useState } from 'react'
import { ARCHIVE_FOCUS_KEY } from '../../lib/playlist'
import { SKINS, TRACKS, UNLOCKS, type SkinId, type UnlockItem, type UnlockKind } from '../../data/album'
import { SHOP_ITEMS } from '../../data/shop'
import { useWallet } from '../../hooks/useWallet'
import { useDeckRoute } from '../../hooks/useDeckRoute'
import { pause, playIndex, usePlayer } from '../../lib/player'
import { setSkin, useProgress } from '../../hooks/useProgress'
import { Button } from '../../components/ui/Button'
import { formatStreak, requirementLabel, streakStatus, type Progress } from '../../lib/progress'
import { trackLabel } from '../../lib/playlist'
import { dualUnlockHint } from '../../lib/oracleRewards'

const SECTIONS: { kind: UnlockKind; label: string }[] = [
  { kind: 'track', label: 'TRACKS' },
  { kind: 'skin', label: 'DECK SKINS' },
  { kind: 'oracle', label: 'ORACLE' },
  { kind: 'message', label: 'MESSAGES' },
]

function progressHint(item: UnlockItem, p: Progress): string | null {
  const r = item.requirement
  if (r.type === 'streak') return `${Math.min(p.streak.best, r.days)}/${r.days} DAYS`
  if (r.type === 'signals') return `${Math.min(p.solved.length, r.count)}/${r.count} SIGNALS`
  return null
}

export function ArchiveTool() {
  const p = useProgress()
  const player = usePlayer()
  const { navigate } = useDeckRoute()
  const wallet = useWallet()
  // OPEN ARCHIVE on the UNDERGRID's SIGNAL RECOVERED screen asks for one item to scroll to.
  const [focus] = useState<string | null>(() => {
    try {
      const id = sessionStorage.getItem(ARCHIVE_FOCUS_KEY)
      sessionStorage.removeItem(ARCHIVE_FOCUS_KEY)
      return id
    } catch {
      return null
    }
  })
  useEffect(() => {
    if (!focus) return
    const t = window.setTimeout(() => document.getElementById(`archive-${focus}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 80)
    return () => window.clearTimeout(t)
  }, [focus])
  // earned skins, plus any colour skins bought in the SHOP
  const skinChoices: { id: SkinId; name: string; open: boolean }[] = [
    ...SKINS.map((s) => ({ id: s.id, name: s.name, open: s.unlock == null || p.unlocked.includes(s.unlock) })),
    ...SHOP_ITEMS.filter((i) => i.kind === 'crt' && wallet.owned.includes(i.id)).map((i) => ({ id: i.skin as SkinId, name: i.name, open: true })),
  ]
  const streak = streakStatus(p)
  const total = UNLOCKS.length
  const have = UNLOCKS.filter((u) => p.unlocked.includes(u.id)).length

  return (
    <div className="tool-body archive">
      <div className="archive-summary">
        <span>
          REWARDS <strong>{have}/{total}</strong>
        </span>
        <span>{formatStreak(streak.current)}</span>
        <span>
          SIGNALS DECODED <strong>{String(p.solved.length).padStart(2, '0')}</strong>
        </span>
      </div>

      <section className="archive-field" aria-label="Bonus drops">
        <p className="ui-label">BONUS DROPS</p>
        <p className="archive-text">
          Scan any QR code for a bonus drop. Some drops move you closer to a locked reward.
        </p>
      </section>

      <section className="archive-skins" aria-label="Deck skin">
        <p className="ui-label">ACTIVE SKIN</p>
        <div className="ui-seg-row" role="radiogroup" aria-label="Deck skin">
          {skinChoices.map((s) => (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={p.skin === s.id}
              disabled={!s.open}
              className={p.skin === s.id ? 'ui-seg-btn is-on' : 'ui-seg-btn'}
              onClick={() => setSkin(s.id)}
            >
              {s.open ? s.name : '???'}
            </button>
          ))}
        </div>
        <Button variant="ghost" compact onClick={() => navigate('games', null, 'shop')}>
          BUY MORE COLORS IN THE SHOP
        </Button>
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
                const hint = progressHint(item, p)
                return (
                  <li
                    key={item.id}
                    id={`archive-${item.id}`}
                    className={`${open ? 'archive-item is-open' : 'archive-item'}${focus === item.id ? ' is-focus' : ''}`}
                  >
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
                            <Button variant="ghost" compact onClick={() => navigate('transmissions')}>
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
                          [LOCKED] {TRACKS.some((t) => t.id === item.id)
                              ? `TRANSMISSION ${trackLabel(TRACKS, TRACKS.findIndex((t) => t.id === item.id))}`
                              : '???'}
                        </p>
                        <p className="archive-text">
                          {(item.requirement.type === 'streak' && dualUnlockHint(item.id, item.requirement.days)) || requirementLabel(item)}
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
