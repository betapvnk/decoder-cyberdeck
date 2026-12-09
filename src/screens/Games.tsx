import { BackBar } from '../components/ui/BackBar'
import { GuideButton } from '../components/GuideButton'
import { GuidePanel } from '../components/GuidePanel'
import { GAMES, gameName, isGameId, type GameId } from '../data/games'
import { currentFloor } from './games/mazeSave'
import { useDeckRoute } from '../hooks/useDeckRoute'
import { useGuide } from '../hooks/useGuide'
import { MINI_GAMES } from './games/registry'
import { Undergrid } from './games/Undergrid'
import { Shop } from './games/Shop'
import { ShardCounter } from '../components/ShardCounter'

const STATUS: Record<(typeof GAMES)[number]['status'], string> = {
  playable: 'PLAYABLE',
  soon: 'COMING ONLINE',
  module: 'MODULE',
}

function MiniCorridor() {
  // tiny static wireframe for the featured tile
  return (
    <svg className="game-feature-art" viewBox="0 0 120 84" aria-hidden="true">
      <rect x="1" y="1" width="118" height="82" fill="none" stroke="currentColor" strokeOpacity="0.5" />
      <path d="M1 1L44 30M119 1L76 30M1 83L44 54M119 83L76 54" stroke="currentColor" fill="none" />
      <rect x="44" y="30" width="32" height="24" fill="none" stroke="currentColor" />
      <rect x="54" y="36" width="12" height="18" fill="currentColor" fillOpacity="0.35" stroke="currentColor" />
      <path d="M10 76L48 52M28 83L52 54M60 83V54M92 83L68 54M110 76L72 52M14 70H106M30 60H90" stroke="currentColor" strokeOpacity="0.55" fill="none" />
      <path d="M8 12L40 33M8 16L40 36" stroke="currentColor" strokeOpacity="0.7" fill="none" />
      <path d="M96 22l4 5-3 4 5 6" stroke="currentColor" strokeOpacity="0.6" fill="none" />
    </svg>
  )
}

function GamesHub() {
  const { navigate } = useDeckRoute()
  const open = (id: GameId) => navigate('games', null, id)
  const [featured, ...rest] = GAMES
  return (
    <section className="screen screen-games">
      <BackBar label={`GAMES · ${GAMES.length}`} onBack={() => navigate('tools')} actions={<ShardCounter />} />
      <button type="button" className="game-feature" onClick={() => open(featured.id)}>
        <MiniCorridor />
        <span className="game-feature-text">
          <span className="tool-glyph">01 // FEATURED</span>
          <span className="game-feature-name">{featured.name}</span>
          <span className="tool-blurb">{featured.blurb}</span>
          <span className="game-feature-cta">ENTER {currentFloor().name} ▶</span>
        </span>
      </button>
      <div className="tool-grid">
        {rest.map((g, i) => (
          <button key={g.id} type="button" className={`tool-tile game-tile is-${g.status}`} onClick={() => open(g.id)}>
            <span className="tool-glyph">
              {String(i + 2).padStart(2, '0')} // {STATUS[g.status]}
            </span>
            <span className="tool-name">{g.name}</span>
            <span className="tool-blurb">{g.blurb}</span>
          </button>
        ))}
      </div>
      <button type="button" className="games-shop" onClick={() => navigate('games', null, 'shop')}>
        <span className="games-shop-text">
          <span className="games-shop-name">SHOP</span>
          <span className="games-shop-blurb">SPEND SHARDS ON DECK COLORS AND PULSE HEARTS</span>
        </span>
        <span className="games-shop-cta">OPEN ▶</span>
      </button>
      <p className="games-note">SMALLER GAMES ALSO HIDE IN UNDERGRID AS WALL TERMINALS. FOLLOW THE SIG METER.</p>
    </section>
  )
}

function GameScreen({ id }: { id: Exclude<GameId, 'maze'> }) {
  const { navigate } = useDeckRoute()
  const Mini = MINI_GAMES[id]
  return (
    <section className="screen screen-games screen-tools">
      <BackBar label={gameName(id)} backLabel="GAMES" onBack={() => navigate('games')} />
      <Mini key={id} />
    </section>
  )
}

/** SPECTRUM moved here from Tools; it keeps its own ? guide. */
function SpectrumScreen() {
  const { navigate } = useDeckRoute()
  const guide = useGuide('spectrum')
  const Mini = MINI_GAMES.spectrum
  return (
    <section className="screen screen-games screen-tools">
      <BackBar
        label="SPECTRUM"
        backLabel="GAMES"
        onBack={() => navigate('games')}
        actions={<GuideButton id="spectrum" open={guide.open} unseen={guide.unseen} onToggle={guide.toggle} />}
      />
      <GuidePanel id="spectrum" open={guide.open} onClose={guide.close} />
      <Mini />
    </section>
  )
}

export function Games() {
  const { sub } = useDeckRoute()
  if (sub === 'shop') return <Shop />
  if (!isGameId(sub)) return <GamesHub />
  if (sub === 'maze') return <Undergrid />
  if (sub === 'spectrum') return <SpectrumScreen />
  return <GameScreen key={sub} id={sub} />
}
