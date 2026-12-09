import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { BackBar } from '../../components/ui/BackBar'
import { gameName, type MiniGameId } from '../../data/games'
import { FLOORS, floorById } from '../../data/maze'
import { useDeckRoute } from '../../hooks/useDeckRoute'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'
import { readStored, writeStored } from '../../hooks/usePersistentState'
import type { MazeFloor } from '../../lib/maze'
import { formatPos, formatSig, hintFor, nearbyTerminal, opposite, signalStrength, terminalSpot, terminals, turnLeft, turnRight, type MoveAction } from '../../lib/maze'
import {
  HACKS,
  HACK_ORDER,
  XP_REWARD,
  aimMult,
  level as charLevel,
  maxHp,
  maxRam,
  sanitizeChar,
  unspentPoints,
  xpProgress,
  type HackId,
  type Stat,
} from '../../lib/mazeChar'
import {
  FOES,
  ITEM_NAMES,
  POWERUP_TURNS,
  WEAPONS,
  WEAPON_ORDER,
  aheadOf,
  act as worldAct,
  arriveWorld,
  floorOpen,
  foeSpec,
  kitOf,
  lurking,
  obstructionAt,
  obstructionShown,
  bonusXp,
  fireTarget,
  hackBlocked,
  restartFloor,
  grantAll,
  knownCells,
  sanitizeWorld,
  sectionName,
  worldOracle,
  worldView,
  zoneAt,
  type Kit,
  type WorldEvent,
  type WorldInput,
  type WorldState,
} from '../../lib/mazeWorld'
import { grantUnlocks, unlockTitle } from '../../hooks/useProgress'
import { MAZE_CHAR_KEY, MAZE_FLOOR_KEY, MAZE_WORLD_KEY, currentFloor, worldKey } from './mazeSave'
import { phosphorRgba } from '../../lib/skin'
import { ShardCounter } from '../../components/ShardCounter'
import { SHARD_CACHES, cacheId } from '../../data/shop'
import { payTerminalReward, takeCache, useWallet } from '../../hooks/useWallet'
import { aheadPoint, gunTip, projectCell, renderMaze, type Sprite } from './mazeRender'
import { MazeFx } from './mazeFx'
import { MINI_GAMES } from './registry'
import { ARCHIVE_FOCUS_KEY } from '../../lib/playlist'

export { MAZE_CHAR_KEY, MAZE_FLOOR_KEY, MAZE_WORLD_KEY }

const debugFlag = () => typeof window !== 'undefined' && /[?&]mazedbg\b/.test(window.location.search + window.location.hash)

type Pop = { id: number; text: string; tone?: 'warn' | 'power' }
type LevelUp = { id: number; level: number; unlocked: HackId[] }
type Signal = { id: number; unlock: string | null; title: string; text: string }
type Travel = (to: string, text: string, kit: Kit | null) => void

const HACK_GLYPH: Record<HackId, string> = { overload: 'ϟ', firewall: '▦', scan: '≋', leech: '∿', emp: '◎' }

/** Load floor + character; saves from before leveling earn their XP here. */
function loadWorld(floor: MazeFloor, arrival: Kit | null): { s: WorldState; ups: LevelUp | null } {
  const char = sanitizeChar(readStored<unknown>(MAZE_CHAR_KEY, null))
  const raw = readStored<unknown>(worldKey(floor.id), null)
  let s: WorldState
  if (raw) s = sanitizeWorld(floor, raw, char)
  else {
    // first visit: arrive with what you carried on the floor above
    const i = FLOORS.indexOf(floor)
    const above = i > 0 ? FLOORS[i - 1]! : null
    const kit = arrival ?? (above ? kitOf(sanitizeWorld(above, readStored<unknown>(worldKey(above.id), null), char)) : null)
    s = arriveWorld(floor, char, kit)
  }
  const r = bonusXp(floor, s)
  s = r.s
  if (debugFlag()) s = grantAll(s)
  const lv = r.ev.filter((e) => e.t === 'levelup')
  const last = lv[lv.length - 1]
  return {
    s,
    ups:
      last && last.t === 'levelup'
        ? { id: Date.now(), level: last.level, unlocked: lv.flatMap((e) => (e.t === 'levelup' ? e.unlocked : [])) }
        : null,
  }
}

type Transit = { id: number; from: MazeFloor; to: MazeFloor; text: string; kit: Kit | null }

/** UNDERGRID: first-person wireframe crawl. SUBLEVEL 7 is the tutorial; its lift leads down. */
export function Undergrid() {
  const [floor, setFloor] = useState<MazeFloor>(() => currentFloor())
  const [transit, setTransit] = useState<Transit | null>(null)
  const [arrival, setArrival] = useState<Kit | null>(null)
  const reduced = usePrefersReducedMotion()
  const travel = useCallback<Travel>(
    (to, text, kit) => {
      const dest = floorById(to)
      if (!dest || dest === floor) return
      writeStored(MAZE_FLOOR_KEY, dest.id)
      setTransit({ id: Date.now(), from: floor, to: dest, text, kit })
    },
    [floor],
  )
  const land = useCallback(() => {
    if (!transit) return
    setArrival(transit.kit)
    setFloor(transit.to)
    setTransit(null)
  }, [transit])
  useEffect(() => {
    if (!transit) return
    const t = window.setTimeout(land, reduced ? 700 : 3000)
    return () => window.clearTimeout(t)
  }, [transit, land, reduced])
  if (transit) return <Descent transit={transit} skip={land} />
  return <FloorView key={floor.id} floor={floor} arrival={arrival} onTravel={travel} />
}

/** The lift ride between floors: a falling shaft and a depth counter. Tap to skip. */
function Descent({ transit, skip }: { transit: Transit; skip: () => void }) {
  const { from, to, text } = transit
  const down = to.depthM >= from.depthM
  const [depth, setDepth] = useState(from.depthM)
  useEffect(() => {
    const t0 = performance.now()
    const id = window.setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / 2400)
      setDepth(Math.round(from.depthM + (to.depthM - from.depthM) * k))
    }, 60)
    return () => window.clearInterval(id)
  }, [from.depthM, to.depthM])
  return (
    <section className="screen screen-games screen-maze">
      <BackBar label="UNDERGRID" backLabel="GAMES" onBack={skip} actions={<ShardCounter />} />
      <button type="button" className={`maze-descent ${down ? '' : 'is-up'}`} onClick={skip} aria-label={`${down ? 'Descending' : 'Ascending'} to ${to.name}. Tap to skip.`}>
        <span className="maze-descent-shaft" aria-hidden="true">
          {Array.from({ length: 9 }, (_, i) => (
            <i key={i} style={{ animationDelay: `${-i * 0.18}s` }} />
          ))}
        </span>
        <span className="maze-descent-dir" data-text={down ? 'DESCENDING' : 'ASCENDING'}>
          {down ? 'DESCENDING' : 'ASCENDING'}
        </span>
        <span className="maze-descent-floor">
          {from.name} {down ? '▼' : '▲'} {to.name}
        </span>
        <span className="maze-descent-depth">DEPTH {depth}M</span>
        <span className="maze-descent-sub">{text}</span>
        <span className="maze-levelup-tap">TAP TO SKIP</span>
      </button>
    </section>
  )
}

function FloorView({ floor, arrival, onTravel }: { floor: MazeFloor; arrival: Kit | null; onTravel: Travel }) {
  const { navigate } = useDeckRoute()
  const reduced = usePrefersReducedMotion()
  const [boot] = useState(() => loadWorld(floor, arrival))
  const [world, setWorld] = useState<WorldState>(boot.s)
  const [levelUp, setLevelUp] = useState<LevelUp | null>(boot.ups)
  const [sheet, setSheet] = useState(false)
  const [signal, setSignal] = useState<Signal | null>(null)
  const pos = world.pos
  const [note, setNote] = useState<string | null>(null)
  const [shake, setShake] = useState<'' | 'is-bump' | 'is-shake'>('')
  const [game, setGame] = useState<MiniGameId | null>(null)
  const [asking, setAsking] = useState(false)
  const [question, setQuestion] = useState('')
  const [oracle, setOracle] = useState<string | null>(null)
  const [panel, setPanel] = useState<'inv' | 'map' | 'hack' | null>(null)
  const [blink, setBlink] = useState(1)
  const [pop, setPop] = useState<Pop | null>(null)
  const [cachePop, setCachePop] = useState<{ id: number; n: number } | null>(null)
  const [jackBonus, setJackBonus] = useState(0)
  const [jackName, setJackName] = useState('TERMINAL')
  const wallet = useWallet()
  const caches = useMemo(() => SHARD_CACHES[floor.id] ?? [], [floor.id])
  const cachesLeft = caches.filter((c) => !wallet.caches.includes(cacheId(floor.id, c.x, c.y))).length
  const [size, setSize] = useState({ w: 0, h: 0 })
  const viewRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const fxCanvasRef = useRef<HTMLCanvasElement>(null)
  const fxRef = useRef<MazeFx | null>(null)
  const worldRef = useRef(world)
  worldRef.current = world
  const sizeRef = useRef(size)
  sizeRef.current = size

  useEffect(() => {
    const { char, ...floorState } = world
    writeStored(worldKey(floor.id), floorState)
    writeStored(MAZE_CHAR_KEY, char)
  }, [world, floor.id])

  // a boss song earned before (or in a save from another device) is always granted
  useEffect(() => {
    const r = floor.reward
    if (r?.unlock && (world.foes[r.foe]?.hp ?? 1) <= 0) grantUnlocks([r.unlock])
  }, [floor.reward, world.foes])

  const leave = useCallback(
    (to: string, text: string) => {
      const s = worldRef.current
      const { char, ...floorState } = s
      writeStored(worldKey(floor.id), floorState)
      writeStored(MAZE_CHAR_KEY, char)
      onTravel(to, text, kitOf(s))
    },
    [floor.id, onTravel],
  )

  useEffect(() => {
    // a SIGNAL RECOVERED moment goes first; the level-up waits behind it
    if (!levelUp || signal) return
    const t = window.setTimeout(() => setLevelUp((l) => (l?.id === levelUp.id ? null : l)), 3600)
    return () => window.clearTimeout(t)
  }, [levelUp, signal])

  // Walking onto a SHARD cache pays it out, one time only.
  useEffect(() => {
    const c = caches.find((k) => k.x === pos.x && k.y === pos.y)
    if (!c) return
    const gained = takeCache(cacheId(floor.id, c.x, c.y), c.amount)
    if (gained > 0) {
      const id = Date.now()
      setCachePop({ id, n: gained })
      const before = worldRef.current
      const r = bonusXp(floor, before, `cache:${cacheId(floor.id, c.x, c.y)}`, XP_REWARD.cache, 'SHARD CACHE')
      worldRef.current = r.s
      setWorld(r.s)
      playRef.current?.(r.ev, before, true)
      const t = window.setTimeout(() => setCachePop((p) => (p?.id === id ? null : p)), 1700)
      return () => window.clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pos.x, pos.y, floor.id])

  const view = worldView(floor, world)
  const near = nearbyTerminal(floor, pos)
  const sig = signalStrength(floor, pos)
  const ahead = aheadOf(floor, world)
  const target = fireTarget(floor, world)
  const combat = !!target.foe || !!target.clearable
  const canUse = !!ahead
  const zone = zoneAt(floor, pos.x, pos.y)
  const inDark = view.dark.has(`${pos.x},${pos.y}`)

  const showPop = useCallback((text: string, tone?: Pop['tone'], ms = 1900) => {
    const id = Date.now() + Math.random()
    setPop({ id, text, tone })
    window.setTimeout(() => setPop((p) => (p?.id === id ? null : p)), ms)
  }, [])

  const jolt = useCallback(
    (kind: 'is-bump' | 'is-shake') => {
      if (reduced) return
      setShake(kind)
      window.setTimeout(() => setShake(''), kind === 'is-shake' ? 260 : 180)
    },
    [reduced],
  )

  /** Turn engine events into effects, pops and notes. */
  const playEvents = useCallback(
    (ev: WorldEvent[], before: WorldState, keepNote = false) => {
      const fx = fxRef.current
      const { w, h } = sizeRef.current
      const at = (x: number, y: number, lift = 0.35): [number, number] | null => {
        const p = projectCell(w, h, before.pos, x, y)
        return p ? [p.x, p.y - p.s * lift] : null
      }
      const scaleAt = (x: number, y: number) => projectCell(w, h, before.pos, x, y)?.s ?? 60
      const notes: string[] = []
      const ups: LevelUp[] = []
      let xpGain = 0
      for (const e of ev) {
        switch (e.t) {
          case 'msg':
            notes.push(e.text)
            break
          case 'bump':
            notes.push(e.text)
            jolt('is-bump')
            break
          case 'pickup':
            showPop(e.text)
            break
          case 'fire': {
            if (!fx || !w) break
            const tip = gunTip(w, h, e.weapon)
            const end = aheadPoint(w, h, e.dist)
            if (e.weapon === 'pistol') fx.add({ kind: 'tracer', a: tip, b: end })
            else if (e.weapon === 'chainsaw') {
              fx.add({ kind: 'sparks', a: aheadPoint(w, h, 0.9) })
              jolt('is-shake')
            } else if (e.weapon === 'laser') fx.add({ kind: 'laser', a: tip, b: end })
            else if (e.weapon === 'beam') fx.add({ kind: 'beam', a: tip, b: end, width: 22 })
            else fx.add({ kind: 'orb', a: tip, b: end })
            break
          }
          case 'singularity': {
            const p = at(e.x, e.y, 0.4)
            if (fx && p) fx.add({ kind: 'vortex', a: p, r: Math.max(60, scaleAt(e.x, e.y) * 1.8) }, 200)
            jolt('is-shake')
            break
          }
          case 'hit': {
            const p = at(e.x, e.y, e.kind === 'crawler' ? 0.2 : e.kind === 'drone' ? 0.55 : 0.45)
            if (fx && p) {
              fx.add({ kind: 'ring', a: p, r: Math.max(8, scaleAt(e.x, e.y) * 0.18) }, 60)
              fx.add({ kind: 'num', a: [p[0] + 10, p[1] - 8], text: e.blocked ? `-${e.dmg} ⛨${e.blocked}` : `-${e.dmg}` }, 60)
            }
            break
          }
          case 'shieldDown':
            showPop('SHIELD DOWN', 'power', 1600)
            break
          case 'shieldUp': {
            const p = at(e.x, e.y, 0.5)
            if (fx && p) {
              fx.add({ kind: 'ring', a: p, r: Math.max(14, scaleAt(e.x, e.y) * 0.5) }, 40)
              fx.add({ kind: 'num', a: [p[0] - 10, p[1] - 14], text: `⛨+${e.amount}` }, 40)
            }
            notes.push(e.by ? `${FOES.drone.name} SHIELDS THE ${FOES[e.kind].name}. KILL THE DRONE.` : `${FOES[e.kind].name} REWRITES ITS SHIELD.`)
            if (!e.by) showPop('SHIELD REWRITTEN', 'warn', 2000)
            break
          }
          case 'ambush': {
            const p = at(e.x, e.y, 0.7)
            if (fx && p) fx.add({ kind: 'ring', a: p, r: Math.max(20, scaleAt(e.x, e.y) * 0.7) })
            fx?.add({ kind: 'hurt' })
            jolt('is-shake')
            showPop(`${FOES[e.kind].name} DROPS FROM THE CEILING`, 'warn', 1800)
            break
          }
          case 'seal':
            fx?.add({ kind: 'hurt' })
            jolt('is-shake')
            showPop(`${e.label} SEALED BEHIND YOU`, 'warn', 3000)
            notes.push(e.text)
            break
          case 'travel':
            leave(e.to, e.text)
            break
          case 'signal':
            if (e.unlock) grantUnlocks([e.unlock])
            fx?.add({ kind: 'sweep' })
            setSignal({ id: Date.now(), unlock: e.unlock, title: e.title, text: e.text })
            break
          case 'hack': {
            if (!fx || !w) break
            const p = e.x !== undefined && e.y !== undefined ? at(e.x, e.y, 0.4) : null
            fx.add({ kind: 'hack', hack: e.hack, a: p ?? [w / 2, h * 0.45], from: [w / 2, h], name: HACKS[e.hack].name })
            if (e.hack === 'emp') jolt('is-shake')
            break
          }
          case 'xp':
            xpGain += e.amount
            break
          case 'levelup':
            ups.push({ id: Date.now() + e.level, level: e.level, unlocked: e.unlocked })
            break
          case 'kill': {
            const p = at(e.x, e.y, 0)
            const boss = !!FOES[e.kind].boss
            if (fx && p) fx.add({ kind: 'dissolve', a: p, r: scaleAt(e.x, e.y) * (boss ? 0.9 : 0.5) }, 120)
            notes.push(`${FOES[e.kind].name} DISSOLVED.`)
            if (boss) showPop(`${FOES[e.kind].name} DELETED`, 'power', 2400)
            break
          }
          case 'hurt':
            fx?.add({ kind: 'hurt' })
            jolt('is-shake')
            notes.push(`${FOES[e.by].name} ${e.ranged ? 'FIRES' : 'STRIKES'}. -${e.dmg} HP.`)
            break
          case 'shielded':
            showPop('SHIELD ABSORBED HIT')
            break
          case 'clear': {
            const p = at(e.x, e.y, 0)
            if (fx && p) fx.add({ kind: 'clear', a: p, r: scaleAt(e.x, e.y) * 0.9 }, 80)
            break
          }
          case 'power':
            fx?.add({ kind: 'sweep' })
            showPop(`POWER RESTORED: ${e.name}`, 'power', 2600)
            break
          case 'door':
            notes.push(`${e.label} OPEN.`)
            break
          case 'heal':
            showPop(`+${e.amount} HP`)
            break
          case 'checkpoint':
            showPop(`CHECKPOINT // ${e.name}`)
            break
          case 'death':
            fx?.add({ kind: 'hurt' })
            showPop(`FLATLINE // RESTORED AT ${e.at}`, 'warn', 2800)
            break
          case 'terminal': {
            const t = terminals(floor).find((k) => k.id === e.id)
            if (t) {
              setJackBonus(payTerminalReward(t.id)) // once per terminal per day
              setJackName(t.name)
              setGame(t.game)
            }
            break
          }
          case 'lift':
            showPop(e.text, 'warn', 3200)
            notes.push(e.text)
            break
        }
      }
      if (xpGain && fx && w) fx.add({ kind: 'num', a: [64, h - 64], text: `+${xpGain} XP` })
      if (ups.length) {
        const last = ups[ups.length - 1]!
        const unlocked = ups.flatMap((u) => u.unlocked)
        setLevelUp({ ...last, unlocked })
        fx?.add({ kind: 'sweep' })
        // teach whatever just unlocked
        if (unlocked.length) notes.push(HACKS[unlocked[unlocked.length - 1]!].tip)
        else notes.push(`LEVEL ${last.level}. Spend your point: tap LV or CHAR.`)
      }
      if (!keepNote || notes.length) setNote(notes.length ? notes.slice(-2).join(' ') : null)
    },
    [floor, jolt, showPop, leave],
  )
  const playRef = useRef<typeof playEvents | null>(null)
  useEffect(() => {
    playRef.current = playEvents
  }, [playEvents])

  const send = useCallback(
    (input: WorldInput) => {
      const before = worldRef.current
      const r = worldAct(floor, before, input)
      setOracle(null)
      worldRef.current = r.s
      setWorld(r.s)
      playEvents(r.ev, before)
    },
    [floor, playEvents],
  )

  const move = useCallback((a: MoveAction) => send({ t: 'move', a }), [send])
  const primary = useCallback(() => {
    const s = worldRef.current
    const t = fireTarget(floor, s)
    if (t.foe || t.clearable) send({ t: 'fire' })
    else if (aheadOf(floor, s)) send({ t: 'use' })
    else setNote(nearbyTerminal(floor, s.pos) ? 'TURN TO FACE THE TERMINAL.' : 'NOTHING HERE ANSWERS.')
  }, [floor, send])

  // debug handle for screenshots and testing: only with ?mazedbg
  useEffect(() => {
    if (!debugFlag()) return
    const w = window as unknown as Record<string, unknown>
    w.__maze = {
      floor,
      get: () => worldRef.current,
      set: (s: WorldState) => {
        worldRef.current = s
        setWorld(s)
        setNote(null)
        setPop(null)
        setLevelUp(null)
        setSignal(null)
        fxRef.current?.clear()
      },
      levelUp: (level: number, unlocked: HackId[] = []) => setLevelUp({ id: Date.now(), level, unlocked }),
      sheet: setSheet,
      send,
      signal: () => {
        const r = floor.reward
        if (r) setSignal({ id: Date.now(), unlock: r.unlock ?? null, title: r.title, text: r.text })
      },
    }
    return () => {
      delete w.__maze
    }
  }, [floor, send])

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
    const c = fxCanvasRef.current
    if (!c || !size.w) return
    const fx = fxRef.current ?? new MazeFx(c, phosphorRgba)
    fxRef.current = fx
    fx.resize(size.w, size.h, Math.min(2, window.devicePixelRatio || 1))
  }, [size, game])
  useEffect(
    () => () => {
      fxRef.current?.dispose()
      fxRef.current = null
    },
    [game],
  )

  useEffect(() => {
    if (reduced) return
    const id = window.setInterval(() => setBlink((b) => 1 - b), 600)
    return () => window.clearInterval(id)
  }, [reduced])

  const [fontTick, setFontTick] = useState(0)
  useEffect(() => {
    void document.fonts?.ready.then(() => setFontTick((n) => n + 1))
  }, [])

  const sprites = useMemo(() => {
    const out: Sprite[] = []
    for (const e of floor.enemies ?? []) {
      const f = world.foes[e.id]
      if (f && f.hp > 0)
        out.push({
          id: e.id,
          x: f.x,
          y: f.y,
          kind: e.kind,
          hp: f.hp / foeSpec(floor, e.kind).hp,
          awake: f.awake,
          shield: (f.sh ?? 0) > 0,
          stun: (f.stun ?? 0) > 0,
          lurk: lurking(floor, e.kind, f),
        })
    }
    for (const p of floor.pickups ?? []) {
      if (!world.taken.includes(p.id)) out.push({ id: p.id, x: p.x, y: p.y, kind: 'item', item: p.item })
    }
    if (world.timers.scan > 0) {
      for (const c of caches) {
        if (!wallet.caches.includes(cacheId(floor.id, c.x, c.y))) out.push({ id: `cache-${c.x}-${c.y}`, x: c.x, y: c.y, kind: 'item', item: 'cache' })
      }
    }
    return out
  }, [floor, world.foes, world.taken, world.timers.scan, caches, wallet.caches])

  useEffect(() => {
    const c = canvasRef.current
    if (!c || !size.w || !size.h) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    // resizing reallocates the backing store, so only do it when the box changes
    const cw = Math.round(size.w * dpr)
    const ch = Math.round(size.h * dpr)
    if (c.width !== cw) c.width = cw
    if (c.height !== ch) c.height = ch
    const ctx = c.getContext('2d')
    if (!ctx) return
    const s = worldRef.current
    renderMaze(ctx, view.floor, pos, {
      w: size.w,
      h: size.h,
      dpr,
      blink,
      rgba: phosphorRgba,
      activeTerminal: near?.terminal.id ?? null,
      world: {
        dark: (x, y) => view.dark.has(`${x},${y}`),
        light: s.light / 100,
        sprites,
        weapon: s.equipped,
        hot: s.timers.overclock > 0,
      },
    })
  }, [view, pos, size, blink, near?.terminal.id, fontTick, game, sprites, world.light, world.equipped, world.timers.overclock])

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
      const n = Number(e.key)
      if (m) {
        e.preventDefault()
        move(m)
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        primary()
      } else if (e.key === 'f') send({ t: 'fire' })
      else if (e.key === 'x') send({ t: 'cycle' })
      else if (e.key === 'i') setPanel((p) => (p === 'inv' ? null : 'inv'))
      else if (e.key === 'm') setPanel((p) => (p === 'map' ? null : 'map'))
      else if (e.key === 'h') setPanel((p) => (p === 'hack' ? null : 'hack'))
      else if (e.key === 'c') setSheet((v) => !v)
      else if (e.key === 'Escape') {
        setPanel(null)
        setSheet(false)
      }
      else if (n >= 1 && n <= 5) {
        const w = WEAPON_ORDER[n - 1]!
        if (worldRef.current.weapons.includes(w)) send({ t: 'equip', w })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [move, primary, send, game])

  const ask = (e: FormEvent) => {
    e.preventDefault()
    setOracle(worldOracle(floor, worldRef.current, question))
    setQuestion('')
    setAsking(false)
  }

  if (game) {
    const Mini = MINI_GAMES[game]
    return (
      <section className="screen screen-games">
        <BackBar label={gameName(game)} backLabel="UNDERGRID" onBack={() => setGame(null)} />
        <p className="maze-jack">
          JACKED IN // {jackName}
          {jackBonus > 0 ? ` · +${jackBonus} SHARDS` : ''}
        </p>
        <Mini />
      </section>
    )
  }

  const f = pos.facing
  const flavor = oracle ? `ORACLE > ${oracle}` : (note ?? hintFor(floor, pos))
  const weapon = world.equipped ? WEAPONS[world.equipped] : null
  const ammo = !weapon ? '' : weapon.ammo === 'none' ? '∞' : weapon.ammo === 'cell' ? `${world.cells}c` : `${world.bh}◎`
  const ch = world.char
  const hpMax = maxHp(ch)
  const ramMax = maxRam(ch)
  const hpPct = Math.max(0, world.hp / hpMax)
  const lv = charLevel(ch)
  const pts = unspentPoints(ch)
  const xpP = xpProgress(ch)
  const castable = HACK_ORDER.some((k) => !hackBlocked(floor, world, k))
  const centre = combat ? 'FIRE' : canUse ? 'USE' : '◇'
  const timers = (Object.keys(POWERUP_TURNS) as (keyof typeof POWERUP_TURNS)[]).filter((k) => world.timers[k] > 0)

  return (
    <section className="screen screen-games screen-maze">
      <BackBar label="UNDERGRID" backLabel="GAMES" onBack={() => navigate('games')} actions={<ShardCounter />} />
      <div
        ref={viewRef}
        className={`maze-view ${shake} ${world.timers.shield > 0 ? 'has-shield' : ''}`}
        onClick={() => (panel ? undefined : combat || canUse ? primary() : undefined)}
        role="img"
        aria-label={`UNDERGRID view. Facing ${f}. HP ${world.hp}. ${hintFor(floor, pos)}`}
      >
        <canvas ref={canvasRef} className="maze-canvas" />
        <canvas ref={fxCanvasRef} className="maze-canvas maze-fx" aria-hidden="true" />
        {cachePop ? (
          <div key={cachePop.id} className="maze-cache-pop" role="status">
            SHARD CACHE +{cachePop.n}
          </div>
        ) : null}
        {pop ? (
          <div key={pop.id} className={`maze-cache-pop maze-pop ${pop.tone ? `is-${pop.tone}` : ''}`} role="status">
            {pop.text}
          </div>
        ) : null}
        <div className="maze-hud maze-hud-tl">
          <span>// {floor.title} //</span>
          <span>{zone ? sectionName(floor, zone) : floor.sector}</span>
        </div>
        <div className="maze-hud maze-hud-tr">
          <span>DEPTH: {floor.depthM}M</span>
          <span>
            POS: {formatPos(floor, pos)} {f}
          </span>
        </div>
        <div className="maze-hud maze-hud-bl">
          <button
            type="button"
            className={`maze-lv ${pts ? 'has-points' : ''}`}
            aria-label={`Level ${lv}. Open character sheet`}
            onClick={(e) => {
              e.stopPropagation()
              setSheet(true)
            }}
          >
            LV {lv}
            {pts ? <i>+{pts}</i> : null}
          </button>
          <span className="maze-bar" aria-label={`HP ${world.hp} of ${hpMax}`}>
            HP
            <i>
              <b style={{ width: `${hpPct * 100}%` }} className={hpPct <= 0.3 ? 'is-low' : ''} />
            </i>
            {world.hp}
          </span>
          <span className="maze-bar is-ram" aria-label={`RAM ${world.ram} of ${ramMax}`}>
            RAM
            <i>
              <b style={{ width: `${(world.ram / ramMax) * 100}%` }} />
            </i>
            {world.ram}
          </span>
          <span className="maze-bar is-xp" aria-label={`XP ${xpP.into} of ${xpP.need}`}>
            XP
            <i>
              <b style={{ width: `${xpP.frac * 100}%` }} />
            </i>
          </span>
        </div>
        <div className="maze-hud maze-hud-br">
          {world.fwT > 0 ? (
            <span className="maze-bar is-power">
              FWL
              <i>
                <b style={{ width: `${(world.fw / 30) * 100}%` }} />
              </i>
            </span>
          ) : null}
          {timers.map((k) => (
            <span key={k} className="maze-bar is-power">
              {k === 'overclock' ? 'OVR' : k === 'shield' ? 'SHD' : 'SCN'}
              <i>
                <b style={{ width: `${(world.timers[k] / POWERUP_TURNS[k]) * 100}%` }} />
              </i>
            </span>
          ))}
          {weapon ? (
            <span>
              {weapon.short} {ammo}
            </span>
          ) : (
            <span className="is-dim">UNARMED</span>
          )}
          {inDark || world.light < 100 ? <span className={inDark ? '' : 'is-dim'}>LIGHT {Math.round(world.light)}%</span> : null}
        </div>
        {panel === 'inv' ? <Inventory world={world} send={send} close={() => setPanel(null)} /> : null}
        {panel === 'map' ? <AutoMap floor={floor} world={world} close={() => setPanel(null)} /> : null}
        {panel === 'hack' ? (
          <HackPicker
            floor={floor}
            world={world}
            cast={(h) => {
              setPanel(null)
              send({ t: 'hack', h })
            }}
            close={() => setPanel(null)}
          />
        ) : null}
        {levelUp && !signal ? (
          <button
            type="button"
            key={levelUp.id}
            className="maze-levelup"
            onClick={(e) => {
              e.stopPropagation()
              setLevelUp(null)
              setSheet(true)
            }}
          >
            <span className="maze-levelup-title" data-text="LEVEL UP">
              LEVEL UP
            </span>
            <span className="maze-levelup-lv">LV {levelUp.level}</span>
            <span className="maze-levelup-sub">
              HP + RAM RESTORED · +1 POINT
              {levelUp.unlocked.length ? ` · ${levelUp.unlocked.map((h) => HACKS[h].name).join(' + ')} UNLOCKED` : ''}
            </span>
            <span className="maze-levelup-tap">TAP TO SPEND ▸</span>
          </button>
        ) : null}
        {signal ? (
          <div key={signal.id} className="maze-levelup maze-signalrec" role="dialog" aria-label={signal.title} onClick={(e) => e.stopPropagation()}>
            <span className="maze-signalrec-wave" aria-hidden="true">
              {Array.from({ length: 24 }, (_, i) => (
                <i key={i} style={{ animationDelay: `${-((i * 37) % 11) * 0.09}s` }} />
              ))}
            </span>
            <span className="maze-levelup-title" data-text={signal.title}>
              {signal.title}
            </span>
            {signal.unlock && unlockTitle(signal.unlock) !== signal.title ? <span className="maze-levelup-lv">{unlockTitle(signal.unlock)}</span> : null}
            <span className="maze-levelup-sub">{signal.text}</span>
            <span className="maze-signalrec-actions">
              {signal.unlock ? (
              <button
                type="button"
                onClick={() => {
                  try {
                    sessionStorage.setItem(ARCHIVE_FOCUS_KEY, signal.unlock ?? '')
                  } catch {
                    // storage blocked: ARCHIVE still opens, just without the scroll
                  }
                  navigate('tools', 'archive')
                }}
              >
                OPEN ARCHIVE ▸
              </button>
              ) : null}
              <button type="button" onClick={() => setSignal(null)}>
                KEEP GOING
              </button>
            </span>
          </div>
        ) : null}
      </div>

      <div className="maze-signal-row" aria-live="polite">
        {target.foe ? (
          <>
            <p className="maze-signal is-hostile">HOSTILE</p>
            <p className="maze-signal-sub">
              {FOES[target.foe.kind].name} · {target.foe.d} STEP{target.foe.d === 1 ? '' : 'S'}
              {target.inRange ? ' · IN RANGE' : weapon ? ` · RANGE ${weapon.range}` : ''}
            </p>
          </>
        ) : near ? (
          <>
            <p className="maze-signal">SIGNAL DETECTED</p>
            {near.facing ? (
              <button type="button" className="maze-access" onClick={() => send({ t: 'use' })}>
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
          <button type="button" className="dp dp-sl" aria-label="Strafe left" onClick={() => move('strafeLeft')}>
            «<small>{turnLeft(f)}</small>
          </button>
          <button type="button" className="dp dp-up is-lit" aria-label="Forward" onClick={() => move('forward')}>
            ▲<small>{f}</small>
          </button>
          <button type="button" className="dp dp-sr" aria-label="Strafe right" onClick={() => move('strafeRight')}>
            »<small>{turnRight(f)}</small>
          </button>
          <button type="button" className="dp dp-left" aria-label="Turn left" onClick={() => move('turnLeft')}>
            ◀<small>{turnLeft(f)}</small>
          </button>
          <button
            type="button"
            className={`dp dp-use ${combat ? 'is-fire' : canUse ? 'is-ready' : ''}`}
            aria-label={centre === 'FIRE' ? 'Fire' : 'Use'}
            onClick={primary}
          >
            {centre}
          </button>
          <button type="button" className="dp dp-right" aria-label="Turn right" onClick={() => move('turnRight')}>
            ▶<small>{turnRight(f)}</small>
          </button>
          <button
            type="button"
            className="dp dp-wpn"
            aria-label={`Switch weapon. Equipped: ${weapon?.name ?? 'none'}`}
            disabled={world.weapons.length < 2}
            onClick={() => send({ t: 'cycle' })}
          >
            ◆<small>{weapon?.short ?? '—'}</small>
          </button>
          <button type="button" className="dp dp-down" aria-label="Back" onClick={() => move('back')}>
            ▼<small>{opposite(f)}</small>
          </button>
          <button
            type="button"
            className={`dp dp-inv ${panel === 'inv' ? 'is-lit' : ''}`}
            aria-label="Inventory"
            onClick={() => setPanel((p) => (p === 'inv' ? null : 'inv'))}
          >
            ▤<small>INV</small>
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
          <button
            type="button"
            className={`maze-hackbtn ${castable ? 'is-ready' : ''} ${panel === 'hack' ? 'is-on' : ''}`}
            aria-label="Hacks"
            onClick={() => setPanel((p) => (p === 'hack' ? null : 'hack'))}
          >
            <span>⌁ HACK</span>
            <small>
              RAM {world.ram}/{ramMax}
            </small>
          </button>
          <div className="maze-siderow">
            <button type="button" className={`maze-mapbtn ${panel === 'map' ? 'is-on' : ''}`} onClick={() => setPanel((p) => (p === 'map' ? null : 'map'))}>
              ▦ MAP
            </button>
            <button type="button" className={`maze-mapbtn ${pts ? 'has-points' : ''}`} onClick={() => setSheet(true)}>
              ◉ CHAR{pts ? ` +${pts}` : ''}
            </button>
          </div>
          <p className="maze-sig">{formatSig(sig)}</p>
          <div className="maze-meter" aria-hidden="true">
            {Array.from({ length: 10 }, (_, i) => (
              <span key={i} className={i < Math.round(sig * 10) ? 'is-on' : ''} />
            ))}
          </div>
        </div>
      </div>
      {sheet ? (
        <CharSheet
          floor={floor}
          world={world}
          go={(id) => {
            setSheet(false)
            leave(id, id === floor.id ? '' : 'SERVICE LIFT. THE FLOOR KEEPS WHERE YOU LEFT IT.')
          }}
          spend={(stat) => send({ t: 'spend', stat })}
          restart={() => {
            const s = restartFloor(floor, worldRef.current)
            fxRef.current?.clear()
            worldRef.current = s
            setWorld(s)
            setSheet(false)
            showPop('FLOOR RESET // OPERATOR KEPT', 'power')
          }}
          close={() => setSheet(false)}
        />
      ) : null}
    </section>
  )
}

function HackPicker({ floor, world, cast, close }: { floor: MazeFloor; world: WorldState; cast: (h: HackId) => void; close: () => void }) {
  const lv = charLevel(world.char)
  return (
    <div className="maze-overlay maze-hacks" role="dialog" aria-label="Hacks" onClick={(e) => e.stopPropagation()}>
      <div className="maze-overlay-head">
        <span>
          // HACK · RAM {world.ram}/{maxRam(world.char)}
        </span>
        <button type="button" onClick={close} aria-label="Close hacks">
          ✕
        </button>
      </div>
      {HACK_ORDER.map((h) => {
        const spec = HACKS[h]
        const locked = lv < spec.level
        const why = hackBlocked(floor, world, h)
        return (
          <button key={h} type="button" className={`maze-hack ${locked ? 'is-locked' : ''}`} disabled={!!why} onClick={() => cast(h)}>
            <b>
              {HACK_GLYPH[h]} {locked ? '???' : spec.name}
            </b>
            <em>{locked ? `LV ${spec.level}` : `${spec.cost} RAM`}</em>
            <span>{locked ? 'LOCKED' : why && !/^NOT ENOUGH/.test(why) && spec.range ? why : spec.blurb}</span>
          </button>
        )
      })}
    </div>
  )
}

function CharSheet({
  floor,
  world,
  go,
  spend,
  restart,
  close,
}: {
  floor: MazeFloor
  world: WorldState
  go: (id: string) => void
  spend: (s: Stat) => void
  restart: () => void
  close: () => void
}) {
  const c = world.char
  const lv = charLevel(c)
  const pts = unspentPoints(c)
  const p = xpProgress(c)
  const [confirm, setConfirm] = useState(false)
  const stats: { id: Stat; name: string; val: number; eff: string; gain: string }[] = [
    { id: 'core', name: 'CORE', val: c.core, eff: `MAX HP ${maxHp(c)}`, gain: '+15 MAX HP' },
    { id: 'ram', name: 'RAM', val: c.ram, eff: `MAX RAM ${maxRam(c)}`, gain: '+8 MAX RAM' },
    { id: 'aim', name: 'AIM', val: c.aim, eff: `DMG +${Math.round((aimMult(c) - 1) * 100)}%`, gain: '+10% DAMAGE' },
  ]
  return (
    <div className="maze-sheet" role="dialog" aria-label="Character sheet">
      <div className="maze-overlay-head">
        <span>// OPERATOR · LV {lv}</span>
        <button type="button" onClick={close} aria-label="Close character sheet">
          ✕
        </button>
      </div>
      <div className="maze-sheet-xp">
        <span>
          XP {c.xp}
          {p.need ? ` · ${p.need - p.into} TO LV ${lv + 1}` : ' · MAX'}
        </span>
        <span className="maze-bar is-wide">
          <i>
            <b style={{ width: `${p.frac * 100}%` }} />
          </i>
        </span>
        <span>
          HP {world.hp}/{maxHp(c)} · RAM {world.ram}/{maxRam(c)}
        </span>
      </div>
      <p className={`maze-inv-label ${pts ? 'is-hot' : ''}`}>{pts ? `${pts} POINT${pts === 1 ? '' : 'S'} TO SPEND` : 'STATS'}</p>
      <div className="maze-sheet-stats">
        {stats.map((s) => (
          <button key={s.id} type="button" className="maze-stat" disabled={!pts} onClick={() => spend(s.id)} aria-label={`Spend a point on ${s.name}`}>
            <b>
              {s.name} {s.val}
            </b>
            <span>{s.eff}</span>
            <em>{pts ? `TAP ${s.gain}` : s.gain}</em>
          </button>
        ))}
      </div>
      <p className="maze-inv-label">HACKS</p>
      <ul className="maze-sheet-list">
        {HACK_ORDER.map((h) => {
          const spec = HACKS[h]
          const on = lv >= spec.level
          return (
            <li key={h} className={on ? '' : 'is-off'}>
              <b>
                {HACK_GLYPH[h]} {spec.name}
              </b>
              <em>{on ? `${spec.cost} RAM` : `LV ${spec.level}`}</em>
              <span>{spec.blurb}</span>
            </li>
          )
        })}
      </ul>
      <p className="maze-inv-label">WEAPONS</p>
      <ul className="maze-sheet-list">
        {WEAPON_ORDER.map((w) => {
          const spec = WEAPONS[w]
          const have = world.weapons.includes(w)
          return (
            <li key={w} className={have ? '' : 'is-off'}>
              <b>{have ? spec.name : '???'}</b>
              <em>{have ? `DMG ${Math.round(spec.dmg * aimMult(c))} · R${spec.range}` : 'NOT FOUND'}</em>
              <span>{have ? spec.blurb : 'Somewhere below.'}</span>
            </li>
          )
        })}
      </ul>
      <p className="maze-inv-label">FLOORS</p>
      <div className="maze-floors">
        {FLOORS.map((f) => {
          const open = floorOpen(f, c)
          const here = f.id === floor.id
          return (
            <button key={f.id} type="button" className={`maze-floor ${here ? 'is-here' : ''}`} disabled={here || !open} onClick={() => go(f.id)}>
              <b>{f.name}</b>
              <span>{here ? 'YOU ARE HERE' : open ? `${f.depthM}M · TAKE THE LIFT ▸` : 'SEALED // SIGNAL PENDING'}</span>
            </button>
          )
        })}
      </div>
      <button type="button" className={`maze-restart ${confirm ? 'is-armed' : ''}`} onClick={() => (confirm ? restart() : setConfirm(true))}>
        {confirm ? 'TAP AGAIN: RESET THIS FLOOR (YOU KEEP YOUR LEVEL)' : '↺ RESTART FLOOR'}
      </button>
    </div>
  )
}

function Inventory({ world, send, close }: { world: WorldState; send: (i: WorldInput) => void; close: () => void }) {
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation()
  return (
    <div className="maze-overlay" role="dialog" aria-label="Inventory" onClick={stop}>
      <div className="maze-overlay-head">
        <span>// INVENTORY</span>
        <button type="button" onClick={close} aria-label="Close inventory">
          ✕
        </button>
      </div>
      <div className="maze-inv-grid">
        <button type="button" className="maze-inv-item" disabled={!world.medkit || world.hp >= maxHp(world.char)} onClick={() => send({ t: 'item', item: 'medkit' })}>
          <b>✚ {ITEM_NAMES.medkit}</b>
          <span>×{world.medkit} · TAP TO HEAL</span>
        </button>
        <button type="button" className="maze-inv-item" disabled={!world.battery || world.light >= 100} onClick={() => send({ t: 'item', item: 'battery' })}>
          <b>▮ {ITEM_NAMES.battery}</b>
          <span>
            ×{world.battery} · LIGHT {Math.round(world.light)}%
          </span>
        </button>
        <div className="maze-inv-item">
          <b>⚡ {ITEM_NAMES.cell}</b>
          <span>×{world.cells}</span>
        </div>
        <div className="maze-inv-item">
          <b>▭ {ITEM_NAMES.keycard}</b>
          <span>{world.keys.length ? world.keys.join(' · ') : 'NONE'}</span>
        </div>
        {world.bh > 0 || world.weapons.includes('blackhole') ? (
          <div className="maze-inv-item">
            <b>◎ {ITEM_NAMES.bh}</b>
            <span>×{world.bh}</span>
          </div>
        ) : null}
      </div>
      <p className="maze-inv-label">WEAPONS</p>
      <div className="maze-inv-weapons">
        {WEAPON_ORDER.map((w, i) => {
          const have = world.weapons.includes(w)
          const spec = WEAPONS[w]
          return (
            <button
              key={w}
              type="button"
              className={`maze-inv-wpn ${world.equipped === w ? 'is-on' : ''}`}
              disabled={!have}
              onClick={() => send({ t: 'equip', w })}
              title={spec.blurb}
            >
              <b>
                {i + 1} {have ? spec.short : '???'}
              </b>
              <span>{have ? `DMG ${spec.dmg} · R${spec.range}` : 'LOCKED'}</span>
            </button>
          )
        })}
      </div>
      {world.equipped ? <p className="maze-inv-blurb">{WEAPONS[world.equipped].name}: {WEAPONS[world.equipped].blurb}</p> : null}
    </div>
  )
}

function AutoMap({ floor, world, close }: { floor: MazeFloor; world: WorldState; close: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const view = worldView(floor, world)
    const known = knownCells(floor, world)
    const rows = floor.grid.length
    const cols = floor.grid[0]!.length
    const cell = 13
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    c.width = cols * cell * dpr
    c.height = rows * cell * dpr
    c.style.width = `${cols * cell}px`
    c.style.height = `${rows * cell}px`
    const ctx = c.getContext('2d')!
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const rgba = phosphorRgba
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const k = `${x},${y}`
        if (!known.has(k) || floor.grid[y]![x] === '#') continue
        const ob = obstructionAt(floor, x, y)
        if (ob && !world.cleared.includes(ob.id) && !obstructionShown(world, ob)) continue // a secret stays wall
        const solid = view.floor.grid[y]![x] === '#'
        ctx.fillStyle = rgba(solid ? 0.55 : view.dark.has(k) ? 0.12 : 0.28)
        ctx.fillRect(x * cell + 1, y * cell + 1, cell - 2, cell - 2)
        if (solid) {
          ctx.strokeStyle = rgba(1)
          ctx.strokeRect(x * cell + 1.5, y * cell + 1.5, cell - 3, cell - 3)
        }
      }
    }
    ctx.font = '9px "Share Tech Mono", ui-monospace, monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    // terminals
    for (const t of terminals(floor)) {
      const [sx, sy] = terminalSpot(t)
      if (!known.has(`${sx},${sy}`)) continue
      ctx.fillStyle = rgba(1)
      ctx.fillText('▣', sx * cell + cell / 2, sy * cell + cell / 2)
    }
    if (world.timers.scan > 0 || world.scanned) {
      for (const e of floor.enemies ?? []) {
        const f = world.foes[e.id]
        if (!f || f.hp <= 0) continue
        ctx.fillStyle = rgba(1)
        ctx.fillText(foeSpec(floor, e.kind).boss ? FOES[e.kind].name[0]! : '×', f.x * cell + cell / 2, f.y * cell + cell / 2)
      }
    }
    // player arrow
    const { x, y, facing } = world.pos
    const ang = { N: -Math.PI / 2, E: 0, S: Math.PI / 2, W: Math.PI }[facing]
    const cx = x * cell + cell / 2
    const cy = y * cell + cell / 2
    ctx.fillStyle = rgba(1)
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(ang) * 6, cy + Math.sin(ang) * 6)
    ctx.lineTo(cx + Math.cos(ang + 2.4) * 5, cy + Math.sin(ang + 2.4) * 5)
    ctx.lineTo(cx + Math.cos(ang - 2.4) * 5, cy + Math.sin(ang - 2.4) * 5)
    ctx.fill()
  }, [floor, world])
  return (
    <div className="maze-overlay maze-map" role="dialog" aria-label="Auto-map" onClick={close}>
      <div className="maze-overlay-head">
        <span>// AUTO-MAP {world.scanned ? '· SCANNED' : ''}</span>
        <button type="button" onClick={close} aria-label="Close map">
          ✕
        </button>
      </div>
      <canvas ref={ref} />
      <p className="maze-inv-blurb">▣ TERMINAL · ▢ DOOR/BLOCK · DIM = NO POWER</p>
    </div>
  )
}
