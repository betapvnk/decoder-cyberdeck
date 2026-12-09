import { GAMES, type GameId } from '../../data/games'

/** Placeholder for games that are wired into the hub but not built yet. */
export function ComingOnline({ id }: { id: GameId }) {
  const g = GAMES.find((x) => x.id === id)
  return (
    <div className="coming-online" role="status">
      <p className="coming-online-tag">MODULE // {g?.name}</p>
      <p className="coming-online-title">
        COMING ONLINE<span className="coming-online-cursor" aria-hidden="true">_</span>
      </p>
      <div className="coming-online-bar" aria-hidden="true">
        <span />
      </div>
      <p className="coming-online-blurb">{g?.blurb}</p>
      <p className="coming-online-note">RESIDUE STILL SETTLING. CHECK BACK AFTER THE NEXT TRANSMISSION.</p>
    </div>
  )
}
