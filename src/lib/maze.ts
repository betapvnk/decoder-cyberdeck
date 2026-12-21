/**
 * UNDERGRID movement and sensing. Pure functions, no DOM, so tests can run them in node.
 * Grid: x grows east, y grows south. '#' is wall, '.' is floor. Off-grid counts as wall.
 */
import type { MiniGameId } from '../data/games.ts'

export type Dir = 'N' | 'E' | 'S' | 'W'
export const DIRS: readonly Dir[] = ['N', 'E', 'S', 'W']
export const VEC: Readonly<Record<Dir, readonly [number, number]>> = {
  N: [0, -1],
  E: [1, 0],
  S: [0, 1],
  W: [-1, 0],
}

export type MazePos = { x: number; y: number; facing: Dir }

type FaceRef = { x: number; y: number; side: Dir }
/** How a door opens: plain USE, a keycard, power on its circuit, or never (story). */
export type DoorLock = 'none' | 'key' | 'power' | 'sealed'
export type DoorDecal = FaceRef & {
  kind: 'door'
  label: string
  lit?: boolean
  u0?: number
  u1?: number
  message: string
  lock?: DoorLock
  /** Small status line under the plate, e.g. KEY RED or NO POWER. */
  note?: string
}
export type TerminalDecal = FaceRef & {
  kind: 'terminal'
  id: string
  name: string
  lines: readonly string[]
  game: MiniGameId
  u0?: number
  u1?: number
}
export type GlyphDecal = FaceRef & { kind: 'glyph'; text: string; u?: number; v?: number; size?: number }
export type PipesDecal = FaceRef & { kind: 'pipes'; style?: 'plain' | 'spine' }
/**
 * Biomechanical (slight Giger) accents, placed per wall face in the floor data:
 *  - rib: repeating curved rib / vertebrae segments along the face edges
 *  - spine: segmented spine tubes bundled along the top of the face
 *  - tendril: organic cable clusters drooping from the ceiling corners
 */
export type BioDecal = FaceRef & { kind: 'rib' | 'spine' | 'tendril' }
/** What a wall switch or breaker does when thrown. */
export type SwitchEffect = { power?: string; clear?: string }
export type SwitchDecal = FaceRef & {
  kind: 'switch'
  id: string
  label: string
  breaker?: boolean
  does: SwitchEffect
  message: string
  /** Filled in at render time from the world state. */
  on?: boolean
}
/**
 * A lift. With `to` it travels to that floor; `power` needs that circuit on, `requires` must hold
 * (else `locked` is shown). `sign` is the arrow plate on the doors, e.g. "▼ 8".
 */
export type LiftDecal = FaceRef & {
  kind: 'lift'
  label: string
  message: string
  to?: string
  power?: string
  requires?: GoalCond
  locked?: string
  sign?: string
  /** Filled in at render time: the lift has power. */
  lit?: boolean
}
/** A sealed display case (glass) with something inside, e.g. a prototype weapon. */
export type CaseDecal = FaceRef & { kind: 'case'; label: string; lines: readonly string[]; message: string }
/** Faces of a blocked cell, generated from the world state (debris, tendril tangle, jammed blast door). */
export type BlockDecal = FaceRef & { kind: 'debris' | 'tangle' | 'blast' | 'steam' | 'grate'; label?: string }
export type Decal =
  | DoorDecal
  | TerminalDecal
  | GlyphDecal
  | PipesDecal
  | BioDecal
  | SwitchDecal
  | LiftDecal
  | CaseDecal
  | BlockDecal

// ── floor content (all optional: a floor without these is a plain maze) ──
export type SectionDef = { id: string; name: string; powered: boolean }
/** A door that fills a floor cell. Closed doors block and render as a wall with a door on it. */
export type DoorDef = {
  id: string
  x: number
  y: number
  label: string
  lock: DoorLock
  /** Keycard id for lock 'key'. */
  key?: string
  /** Circuit (a section id or any switch circuit) for lock 'power'. */
  power?: string
  lit?: boolean
  message?: string
}
/**
 * debris: the laser burns it. tendrils: the chainsaw cuts them. blast: a switch opens it.
 * collapse: never clears, go around. vent: scalding steam until a valve switch shuts it.
 * grate: a vent grate; with `hidden` it is plain wall until SCAN shows it, then USE opens it.
 */
export type ObstructionKind = 'debris' | 'tendrils' | 'blast' | 'collapse' | 'vent' | 'grate'
export type ObstructionDef = { id: string; x: number; y: number; kind: ObstructionKind; message: string; hidden?: boolean }
/**
 * Fires once when the player stands in `zone` (and the `seal` door cell is clear): seals that door
 * behind them for good and moves the checkpoint to `checkpoint` so a death can't strand them.
 * Sets the flag `id`.
 */
export type TriggerDef = { id: string; zone: string; seal?: string; checkpoint?: MazePos; message: string }
/** A song or ARCHIVE item a boss kill recovers (ids from src/data/album.ts UNLOCKS). */
/**
 * A moment when a boss kill recovers something. With `unlock` (an id from src/data/album.ts UNLOCKS)
 * the SIGNAL RECOVERED screen grants it and offers OPEN ARCHIVE. Without one it is a neutral
 * screen that shows only its own title (a hook for a future song).
 */
export type FloorReward = { foe: string; unlock?: string; title: string; text: string }
export type ItemKind =
  | 'medkit'
  | 'battery'
  | 'keycard'
  | 'cell'
  | 'bh'
  | 'pistol'
  | 'chainsaw'
  | 'laser'
  | 'beam'
  | 'blackhole'
  | 'overclock'
  | 'shield'
  | 'scan'
  | 'ram'
export type PickupDef = { id: string; x: number; y: number; item: ItemKind; key?: string; amount?: number }
export type EnemyKind = 'crawler' | 'sentry' | 'warden' | 'stalker' | 'drone' | 'archivist'
export type EnemyDef = { id: string; x: number; y: number; kind: EnemyKind }
export type GoalCond =
  | { opened: string }
  | { key: string }
  | { took: string }
  | { killed: string }
  | { cleared: string }
  | { powered: string }
  | { flag: string }
  | { never: true }
/** Tutorial objective: shown by the Oracle until `until` is true. `at` is a cell or a foe. */
export type GoalDef = { until: GoalCond; text: string; at: readonly [number, number] | { foe: string } }

export type MazeFloor = {
  id: string
  /** Short floor name, e.g. SUBLEVEL 7. */
  name: string
  /** HUD line 1, e.g. MAINTENANCE SUBLEVEL 7. */
  title: string
  /** HUD line 2, e.g. SECTOR 3C - GRID MAZE. */
  sector: string
  sectorCode: string
  depthM: number
  grid: readonly string[]
  start: MazePos
  /** POS readout = sectorCode.(x + posOffset.x),(y + posOffset.y) */
  posOffset: { x: number; y: number }
  decals: readonly Decal[]
  /** Flavour text per floor cell, keyed "x,y". */
  hints: Readonly<Record<string, string>>
  defaultHint: string
  /** Section letter per cell, same size as grid ('#' = none). */
  zones?: readonly string[]
  sections?: readonly SectionDef[]
  doors?: readonly DoorDef[]
  obstructions?: readonly ObstructionDef[]
  pickups?: readonly PickupDef[]
  enemies?: readonly EnemyDef[]
  goals?: readonly GoalDef[]
  /** One-time XP for story beats (doors, power, obstructions, pickups). */
  beats?: readonly XpBeat[]
  /** Enemy scaling tier. 1 = base stats (the tutorial); later floors raise it. */
  tier?: number
  /** XP award key (CharState.awarded) that unseals this floor, e.g. "kill:sublevel-7:warden". */
  unlock?: string
  triggers?: readonly TriggerDef[]
  reward?: FloorReward
}

/** A story beat worth XP the first time its condition holds. */
export type XpBeat = { id: string; when: GoalCond; xp: number; label: string }

export type MoveAction = 'forward' | 'back' | 'turnLeft' | 'turnRight' | 'strafeLeft' | 'strafeRight'

export function turnLeft(d: Dir): Dir {
  return DIRS[(DIRS.indexOf(d) + 3) % 4]!
}
export function turnRight(d: Dir): Dir {
  return DIRS[(DIRS.indexOf(d) + 1) % 4]!
}
export function opposite(d: Dir): Dir {
  return DIRS[(DIRS.indexOf(d) + 2) % 4]!
}

export function isWall(floor: MazeFloor, x: number, y: number): boolean {
  const row = floor.grid[y]
  if (!row || x < 0 || x >= row.length) return true
  return row[x] !== '.'
}

/** World cell at `d` cells ahead and `lo` cells to the right (negative = left) of pos. */
export function relCell(pos: MazePos, d: number, lo: number): [number, number] {
  const [fx, fy] = VEC[pos.facing]
  const [rx, ry] = VEC[turnRight(pos.facing)]
  return [pos.x + fx * d + rx * lo, pos.y + fy * d + ry * lo]
}

export function step(floor: MazeFloor, pos: MazePos, action: MoveAction): { pos: MazePos; bumped: boolean } {
  if (action === 'turnLeft') return { pos: { ...pos, facing: turnLeft(pos.facing) }, bumped: false }
  if (action === 'turnRight') return { pos: { ...pos, facing: turnRight(pos.facing) }, bumped: false }
  const dir =
    action === 'forward'
      ? pos.facing
      : action === 'back'
        ? opposite(pos.facing)
        : action === 'strafeLeft'
          ? turnLeft(pos.facing)
          : turnRight(pos.facing)
  const [dx, dy] = VEC[dir]
  const nx = pos.x + dx
  const ny = pos.y + dy
  if (isWall(floor, nx, ny)) return { pos, bumped: true }
  return { pos: { ...pos, x: nx, y: ny }, bumped: false }
}

const decalIndex = new WeakMap<readonly Decal[], Map<string, Decal[]>>()
const NO_DECALS: Decal[] = []

export function decalsOn(floor: MazeFloor, x: number, y: number, side: Dir): Decal[] {
  let idx = decalIndex.get(floor.decals)
  if (!idx) {
    idx = new Map()
    for (const d of floor.decals) {
      const k = `${d.x},${d.y},${d.side}`
      const list = idx.get(k)
      if (list) list.push(d)
      else idx.set(k, [d])
    }
    decalIndex.set(floor.decals, idx)
  }
  return idx.get(`${x},${y},${side}`) ?? NO_DECALS
}

/** Decals on the wall face directly in front of the player (empty if the way ahead is open). */
export function facingDecals(floor: MazeFloor, pos: MazePos): Decal[] {
  const [x, y] = relCell(pos, 1, 0)
  if (!isWall(floor, x, y)) return []
  return decalsOn(floor, x, y, opposite(pos.facing))
}

/** The floor cell a terminal faces into (where you stand to use it). */
export function terminalSpot(t: TerminalDecal): [number, number] {
  const [dx, dy] = VEC[t.side]
  return [t.x + dx, t.y + dy]
}

export function terminals(floor: MazeFloor): TerminalDecal[] {
  return floor.decals.filter((d): d is TerminalDecal => d.kind === 'terminal')
}

/** A terminal on one of the four walls of the player's cell, and whether the player faces it. */
export function nearbyTerminal(floor: MazeFloor, pos: MazePos): { terminal: TerminalDecal; facing: boolean } | null {
  for (const t of terminals(floor)) {
    const [sx, sy] = terminalSpot(t)
    if (sx === pos.x && sy === pos.y) {
      return { terminal: t, facing: opposite(t.side) === pos.facing }
    }
  }
  return null
}

/** Shortest walking distance between two floor cells (BFS), or Infinity. */
export function walkDistance(floor: MazeFloor, from: [number, number], to: [number, number]): number {
  return bfs(floor, from, to)?.dist ?? Infinity
}

function bfs(floor: MazeFloor, from: [number, number], to: [number, number]): { dist: number; first: Dir | null } | null {
  const key = (x: number, y: number) => `${x},${y}`
  const seen = new Map<string, { dist: number; first: Dir | null }>()
  seen.set(key(from[0], from[1]), { dist: 0, first: null })
  const queue: [number, number][] = [from]
  while (queue.length) {
    const [x, y] = queue.shift()!
    const cur = seen.get(key(x, y))!
    if (x === to[0] && y === to[1]) return cur
    for (const d of DIRS) {
      const [dx, dy] = VEC[d]
      const nx = x + dx
      const ny = y + dy
      if (isWall(floor, nx, ny) || seen.has(key(nx, ny))) continue
      seen.set(key(nx, ny), { dist: cur.dist + 1, first: cur.first ?? d })
      queue.push([nx, ny])
    }
  }
  return null
}

/** 0..1 signal strength: full when standing at a terminal, falling off over ~5 steps. */
export function signalStrength(floor: MazeFloor, pos: MazePos): number {
  let best = Infinity
  for (const t of terminals(floor)) {
    best = Math.min(best, walkDistance(floor, [pos.x, pos.y], terminalSpot(t)))
  }
  if (!Number.isFinite(best)) return 0
  return Math.max(0, 1 - best / 5)
}

export function formatSig(sig: number): string {
  if (sig <= 0) return 'SIG: --.-- MV'
  return `SIG: ${(sig * 99.99).toFixed(2).padStart(5, '0')} MV`
}

function signedPad(n: number): string {
  const s = String(Math.abs(n)).padStart(2, '0')
  return n < 0 ? `-${s}` : s
}

export function formatPos(floor: MazeFloor, pos: MazePos): string {
  return `${floor.sectorCode}.${signedPad(pos.x + floor.posOffset.x)},${signedPad(pos.y + floor.posOffset.y)}`
}

export function hintFor(floor: MazeFloor, pos: MazePos): string {
  return floor.hints[`${pos.x},${pos.y}`] ?? floor.defaultHint
}

const REL_WORDS = ['STRAIGHT AHEAD', 'TO YOUR RIGHT', 'BEHIND YOU', 'TO YOUR LEFT'] as const

/**
 * ORACLE stub inside the maze: points toward the nearest terminal in the player's own frame.
 * Kept local so it never touches the real Oracle's history or the daily task.
 */
export function mazeOracle(floor: MazeFloor, pos: MazePos, question: string): string {
  const q = question.trim().replace(/\s+/g, ' ')
  const lead = q ? `You asked "${q.length > 48 ? q.slice(0, 47) + '…' : q}". ` : ''
  let best: { t: TerminalDecal; dist: number; first: Dir | null } | null = null
  for (const t of terminals(floor)) {
    const r = bfs(floor, [pos.x, pos.y], terminalSpot(t))
    if (r && (!best || r.dist < best.dist)) best = { t, ...r }
  }
  if (!best) return `${lead}The grid is quiet. No signal answers.`
  if (best.dist === 0) {
    const n = nearbyTerminal(floor, pos)
    return n?.facing
      ? `${lead}${best.t.name} is right in front of you. Tap USE to jack in.`
      : `${lead}${best.t.name} hums beside you. Turn to face it.`
  }
  const rel = (DIRS.indexOf(best.first!) - DIRS.indexOf(pos.facing) + 4) % 4
  return `${lead}The residue pulls ${REL_WORDS[rel]}, ${best.dist} step${best.dist === 1 ? '' : 's'} to ${best.t.name}.`
}

export function isMazePos(v: unknown): v is MazePos {
  if (!v || typeof v !== 'object') return false
  const p = v as MazePos
  return Number.isInteger(p.x) && Number.isInteger(p.y) && DIRS.includes(p.facing)
}
