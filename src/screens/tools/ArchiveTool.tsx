import { SKINS, UNLOCKS, type UnlockItem, type UnlockKind } from '../../data/album'
import { setSkin, useProgress } from '../../hooks/useProgress'
import { formatStreak, requirementLabel, streakStatus, type Progress } from '../../lib/progress'

const SECTIONS: { kind: UnlockKind; label: string }[] = [
  { kind: 'track', label: 'TRACKS' },
  { kind: 'skin', label: 'DECK SKINS' },
  { kind: 'oracle', label: 'ORACLE' },
  { kind: 'message', label: 'MESSAGES' },
]

function progressHint(item: UnlockItem, p: Progress): string | null {
  const r = item.requirement
  if (r.type === 'streak') return `${Math.min(p.streak.best, r.days)}/${r.days}`
  if (r.type === 'signals') return `${Math.min(p.solved.length, r.count)}/${r.count}`
  return null
}

export function ArchiveTool() {
  const p = useProgress()
  const streak = streakStatus(p)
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
                const hint = progressHint(item, p)
                return (
                  <li key={item.id} className={open ? 'archive-item is-open' : 'archive-item'}>
                    {open ? (
                      <>
                        <p className="archive-name">{item.title}</p>
                        <p className="archive-text">{item.text}</p>
                        {item.imageUrl ? <img className="archive-img" src={item.imageUrl} alt="" /> : null}
                        {item.audioUrl ? <audio className="archive-audio" controls preload="none" src={item.audioUrl} /> : null}
                        {item.href ? (
                          <a className="archive-link" href={item.href} target="_blank" rel="noopener noreferrer">
                            OPEN ↗
                          </a>
                        ) : null}
                      </>
                    ) : (
                      <>
                        <p className="archive-name">[LOCKED] ???</p>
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
