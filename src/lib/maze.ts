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
export type DoorDecal = FaceRef & { kind: 'door'; label: string; lit?: boolean; u0?: number; u1?: number; message: string }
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
export type Decal = DoorDecal | TerminalDecal | GlyphDecal | PipesDecal | BioDecal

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
}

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

export function decalsOn(floor: MazeFloor, x: number, y: number, side: Dir): Decal[] {
  return floor.decals.filter((d) => d.x === x && d.y === y && d.side === side)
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
