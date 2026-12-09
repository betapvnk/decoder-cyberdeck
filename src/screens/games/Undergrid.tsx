import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { BackBar } from '../../components/ui/BackBar'
import { gameName, type MiniGameId } from '../../data/games'
import { FLOORS } from '../../data/maze'
import { useDeckRoute } from '../../hooks/useDeckRoute'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'
import { readStored, writeStored } from '../../hooks/usePersistentState'
import {
  facingDecals,
  formatPos,
  formatSig,
  hintFor,
  isMazePos,
  mazeOracle,
  nearbyTerminal,
  opposite,
  signalStrength,
  step,
  turnLeft,
  turnRight,
  type MazePos,
  type MoveAction,
} from '../../lib/maze'
import { phosphorRgba } from '../../lib/skin'
import { ShardCounter } from '../../components/ShardCounter'
import { SHARD_CACHES, cacheId } from '../../data/shop'
import { payTerminalReward, takeCache, useWallet } from '../../hooks/useWallet'
import { renderMaze } from './mazeRender'
import { MINI_GAMES } from './registry'

export const MAZE_POS_KEY = 'decoder:v1:maze-pos'

type Saved = MazePos & { floor: string }

function loadPos(floorId: string, start: MazePos): MazePos {
  const saved = readStored<Saved | null>(MAZE_POS_KEY, null, (v): v is Saved => isMazePos(v) && (v as Saved).floor === floorId)
  return saved ? { x: saved.x, y: saved.y, facing: saved.facing } : start
}

/** UNDERGRID: first-person wireframe crawl. Floor 1 is SUBLEVEL 7. */
export function Undergrid() {
  const floor = FLOORS[0]!
  const { navigate } = useDeckRoute()
  const reduced = usePrefersReducedMotion()
  const [pos, setPos] = useState<MazePos>(() => {
    const p = loadPos(floor.id, floor.start)
    return p
  })
  const [note, setNote] = useState<string | null>(null)
  const [bump, setBump] = useState(false)
  const [game, setGame] = useState<MiniGameId | null>(null)
  const [asking, setAsking] = useState(false)
  const [question, setQuestion] = useState('')
  const [oracle, setOracle] = useState<string | null>(null)
  const [blink, setBlink] = useState(1)
  const [cachePop, setCachePop] = useState<{ id: number; n: number } | null>(null)
  const [jackBonus, setJackBonus] = useState(0)
  const wallet = useWallet()
  const caches = SHARD_CACHES[floor.id] ?? []
  const cachesLeft = caches.filter((c) => !wallet.caches.includes(cacheId(floor.id, c.x, c.y))).length
  const [size, setSize] = useState({ w: 0, h: 0 })
  const viewRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const posRef = useRef(pos)
  posRef.current = pos

  useEffect(() => {
    writeStored(MAZE_POS_KEY, { ...pos, floor: floor.id })
  }, [pos, floor.id])

  // Walking onto a SHARD cache pays it out, one time only.
  useEffect(() => {
    const c = caches.find((k) => k.x === pos.x && k.y === pos.y)
    if (!c) return
    const gained = takeCache(cacheId(floor.id, c.x, c.y), c.amount)
    if (gained > 0) {
      const id = Date.now()
      setCachePop({ id, n: gained })
      const t = window.setTimeout(() => setCachePop((p) => (p?.id === id ? null : p)), 1700)
      return () => window.clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pos.x, pos.y, floor.id])

  const near = nearbyTerminal(floor, pos)
  const ahead = facingDecals(floor, pos)
  const aheadTerminal = ahead.find((d) => d.kind === 'terminal')
  const aheadDoor = ahead.find((d) => d.kind === 'door')
  const sig = signalStrength(floor, pos)
  const canUse = !!aheadTerminal || !!aheadDoor

  const act = useCallback(
    (a: MoveAction) => {
      const r = step(floor, posRef.current, a)
      setOracle(null)
      if (r.bumped) {
        setNote('// FRACTURE WALL. NO PASSAGE.')
        if (!reduced) {
          setBump(true)
          window.setTimeout(() => setBump(false), 180)
        }
        return
      }
      setNote(null)
      setPos(r.pos)
    },
    [floor, reduced],
  )

  const interact = useCallback(() => {
    const p = posRef.current
    const front = facingDecals(floor, p)
    const t = front.find((d) => d.kind === 'terminal')
    const door = front.find((d) => d.kind === 'door')
    if (t && t.kind === 'terminal') {
      setJackBonus(payTerminalReward(t.id)) // once per terminal per day
      setGame(t.game)
      return
    }
    if (door && door.kind === 'door') {
      setNote(door.message)
      return
    }
    setNote(nearbyTerminal(floor, p) ? 'TURN TO FACE THE TERMINAL.' : 'NOTHING HERE ANSWERS.')
  }, [floor])

  // canvas size follows the view box
  useEffect(() => {
    const el = viewRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    setSize({ w: el.clientWidth, h: el.clientHeight })
    return () => ro.disconnect()
  }, [game])

  useEffect(() => {
    if (reduced) return
    const id = window.setInterval(() => setBlink((b) => 1 - b), 600)
    return () => window.clearInterval(id)
  }, [reduced])

  const [fontTick, setFontTick] = useState(0)
  useEffect(() => {
    void document.fonts?.ready.then(() => setFontTick((n) => n + 1))
  }, [])

  useEffect(() => {
    const c = canvasRef.current
    if (!c || !size.w || !size.h) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    c.width = Math.round(size.w * dpr)
    c.height = Math.round(size.h * dpr)
    const ctx = c.getContext('2d')
    if (!ctx) return
    renderMaze(ctx, floor, pos, {
      w: size.w,
      h: size.h,
      dpr,
      blink,
      rgba: phosphorRgba,
      activeTerminal: near?.terminal.id ?? null,
    })
  }, [floor, pos, size, blink, near?.terminal.id, fontTick, game])

  // desktop keys
  useEffect(() => {
    if (game) return
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      const map: Record<string, MoveAction> = {
        ArrowUp: 'forward',
        w: 'forward',
        ArrowDown: 'back',
        s: 'back',
        ArrowLeft: 'turnLeft',
        ArrowRight: 'turnRight',
        q: 'strafeLeft',
        a: 'strafeLeft',
        e: 'strafeRight',
        d: 'strafeRight',
      }
      const m = map[e.key]
      if (m) {
        e.preventDefault()
        act(m)
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        interact()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [act, interact, game])

  const ask = (e: FormEvent) => {
    e.preventDefault()
    setOracle(mazeOracle(floor, posRef.current, question))
    setQuestion('')
    setAsking(false)
  }

  if (game) {
    const Mini = MINI_GAMES[game]
    return (
      <section className="screen screen-games">
        <BackBar label={gameName(game)} backLabel="UNDERGRID" onBack={() => setGame(null)} />
        <p className="maze-jack">
          JACKED IN // {near?.terminal.name ?? 'TERMINAL'}
          {jackBonus > 0 ? ` · +${jackBonus} SHARDS` : ''}
        </p>
        <Mini />
      </section>
    )
  }

  const f = pos.facing
  const flavor = oracle ? `ORACLE > ${oracle}` : note ?? hintFor(floor, pos)

  return (
    <section className="screen screen-games screen-maze">
      <BackBar label="UNDERGRID" backLabel="GAMES" onBack={() => navigate('games')} actions={<ShardCounter />} />
      <div
        ref={viewRef}
        className={`maze-view ${bump ? 'is-bump' : ''}`}
        onClick={() => (canUse ? interact() : undefined)}
        role="img"
        aria-label={`UNDERGRID view. Facing ${f}. ${hintFor(floor, pos)}`}
      >
        <canvas ref={canvasRef} className="maze-canvas" />
        {cachePop ? (
          <div key={cachePop.id} className="maze-cache-pop" role="status">
            SHARD CACHE +{cachePop.n}
          </div>
        ) : null}
        <div className="maze-hud maze-hud-tl">
          <span>// {floor.title} //</span>
          <span>{floor.sector}</span>
        </div>
        <div className="maze-hud maze-hud-tr">
          <span>DEPTH: {floor.depthM}M</span>
          <span>
            POS: {formatPos(floor, pos)} {f}
          </span>
        </div>
      </div>

      <div className="maze-signal-row" aria-live="polite">
        {near ? (
          <>
            <p className="maze-signal">SIGNAL DETECTED</p>
            {near.facing ? (
              <button type="button" className="maze-access" onClick={interact}>
                &gt; ACCESS {near.terminal.name} ■ {gameName(near.terminal.game)}
              </button>
            ) : (
              <p className="maze-signal-sub">TURN TO FACE {near.terminal.name}</p>
            )}
          </>
        ) : (
          <p className="maze-signal is-idle">{sig > 0 ? 'SIGNAL FAINT' : 'NO SIGNAL'}</p>
        )}
      </div>

      <p className="maze-flavor">
        {flavor}
        {cachesLeft > 0 && !oracle && !note ? <span className="maze-cache-left"> ◇ {cachesLeft} CACHE{cachesLeft === 1 ? '' : 'S'} HIDDEN</span> : null}
      </p>

      <div className="maze-panel">
        <div className="maze-dpad" role="group" aria-label="Move">
          <button type="button" className="dp dp-sl" aria-label="Strafe left" onClick={() => act('strafeLeft')}>
            «<small>{turnLeft(f)}</small>
          </button>
          <button type="button" className="dp dp-up is-lit" aria-label="Forward" onClick={() => act('forward')}>
            ▲<small>{f}</small>
          </button>
          <button type="button" className="dp dp-sr" aria-label="Strafe right" onClick={() => act('strafeRight')}>
            »<small>{turnRight(f)}</small>
          </button>
          <button type="button" className="dp dp-left" aria-label="Turn left" onClick={() => act('turnLeft')}>
            ◀<small>{turnLeft(f)}</small>
          </button>
          <button
            type="button"
            className={`dp dp-use ${canUse ? 'is-ready' : ''}`}
            aria-label="Use"
            onClick={interact}
          >
            {canUse ? 'USE' : '◇'}
          </button>
          <button type="button" className="dp dp-right" aria-label="Turn right" onClick={() => act('turnRight')}>
            ▶<small>{turnRight(f)}</small>
          </button>
          <button type="button" className="dp dp-down" aria-label="Back" onClick={() => act('back')}>
            ▼<small>{opposite(f)}</small>
          </button>
        </div>
        <div className="maze-side">
          {asking ? (
            <form className="maze-oracle is-asking" onSubmit={ask}>
              <span aria-hidden="true">&gt;</span>
              <input
                autoFocus
                className="maze-oracle-input"
                aria-label="Ask the Oracle"
                placeholder="ask…"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onBlur={() => !question && setAsking(false)}
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="send"
              />
            </form>
          ) : (
            <button type="button" className="maze-oracle" onClick={() => setAsking(true)}>
              &gt; ORACLE <span className={blink ? 'maze-caret' : 'maze-caret is-off'}>_</span>
            </button>
          )}
          <p className="maze-sys">SYS: ONLINE</p>
          <p className="maze-sig">{formatSig(sig)}</p>
          <div className="maze-meter" aria-hidden="true">
            {Array.from({ length: 10 }, (_, i) => (
              <span key={i} className={i < Math.round(sig * 10) ? 'is-on' : ''} />
            ))}
          </div>
        </div>
      </div>

      <div className="maze-compass" aria-label={`Facing ${f}`}>
        <span className="maze-compass-line" />
        <span className="maze-compass-box">{f}</span>
        <span className="maze-compass-line" />
      </div>
    </section>
  )
}
