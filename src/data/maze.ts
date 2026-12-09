/**
 * UNDERGRID floors. Add a floor by appending to FLOORS.
 *
 * grid: '#' wall, '.' floor (x east, y south).
 * decals sit on a wall cell's face; `side` is the direction that face points (toward the
 * floor cell you stand in to see it). u runs 0..1 left to right as you face the wall,
 * v runs -0.5 (ceiling) .. 0.5 (floor).
 */
import type { MazeFloor } from '../lib/maze.ts'

const pipes = (x: number, y: number, side: 'N' | 'E' | 'S' | 'W') => ({ kind: 'pipes' as const, x, y, side })

export const SUBLEVEL_7: MazeFloor = {
  id: 'sublevel-7',
  name: 'SUBLEVEL 7',
  title: 'MAINTENANCE SUBLEVEL 7',
  sector: 'SECTOR 3C - GRID MAZE',
  sectorCode: '3C',
  depthM: 42,
  //      0123456789
  grid: [
    '##########', // 0
    '##########', // 1
    '##########', // 2  (4,2) B-07 hatch at the end of the long corridor; (8,2) NODE 42 + A-17
    '####.###.#', // 3
    '####.###.#', // 4
    '####.....#', // 5  east branch, (6,6) SHAFT 09 terminal on its south wall
    '####.#####', // 6
    '#....#####', // 7  west branch, VAULT 3C terminal at (0,7)
    '####.#####', // 8
    '####.#####', // 9  start
    '##########', // 10
  ],
  start: { x: 4, y: 9, facing: 'N' },
  posOffset: { x: 13, y: -17 },
  decals: [
    // (a) long corridor: pipes down both walls, a lit hatch far away
    // left wall of the corridor: segmented spine tubes; right wall: plain pipes with ribs
    ...[3, 4, 6, 9].map((y) => pipes(3, y, 'E')),
    ...[5, 8].map((y) => ({ ...pipes(3, y, 'E' as const), style: 'spine' as const })),
    ...[3, 4, 6, 7, 8, 9].map((y) => pipes(5, y, 'W')),
    ...[6, 8].map((y) => ({ kind: 'rib' as const, x: 5, y, side: 'W' as const })),
    { kind: 'tendril', x: 3, y: 6, side: 'E' },
    { kind: 'glyph', x: 3, y: 4, side: 'E', text: 'X7-A', u: 0.55, v: 0.02 },
    { kind: 'glyph', x: 5, y: 7, side: 'W', text: '88.1', u: 0.45, v: 0.06 },
    { kind: 'glyph', x: 3, y: 8, side: 'E', text: '/|-??', u: 0.5, v: 0.1 },
    { kind: 'glyph', x: 5, y: 3, side: 'W', text: 'RSD//7', u: 0.5, v: 0.12, size: 0.07 },
    {
      kind: 'door',
      x: 4,
      y: 2,
      side: 'S',
      label: 'B-07',
      lit: true,
      message: 'B-07 // DESCENT HATCH. SEALED UNTIL THE NEXT TRANSMISSION.',
    },
    // (b) dead end with a wall terminal beside door A-17
    {
      kind: 'terminal',
      x: 8,
      y: 2,
      side: 'S',
      id: 'node-42',
      name: 'NODE 42',
      lines: ['NODE 42', 'LINK: STABLE', '> ACCESS'],
      game: 'match',
      u0: 0.03,
      u1: 0.45,
    },
    {
      kind: 'door',
      x: 8,
      y: 2,
      side: 'S',
      label: 'A-17',
      u0: 0.53,
      u1: 0.93,
      message: 'A-17 // LOCKED. THE NODE BESIDE IT HUMS.',
    },
    { kind: 'glyph', x: 7, y: 4, side: 'E', text: 'Ξ-17', u: 0.5, v: 0.05 },
    // biomechanical accent cell on the east branch (clear Giger detail)
    { kind: 'rib', x: 7, y: 4, side: 'E' },
    { kind: 'spine', x: 7, y: 4, side: 'E' },
    { kind: 'tendril', x: 9, y: 5, side: 'W' },
    { kind: 'rib', x: 7, y: 5, side: 'W' },
    // west branch
    { kind: 'rib', x: 3, y: 7, side: 'N' },
    { kind: 'tendril', x: 2, y: 8, side: 'N' },
    pipes(9, 3, 'W'),
    pipes(9, 4, 'W'),
    // side-wall terminal on the east branch
    {
      kind: 'terminal',
      x: 6,
      y: 6,
      side: 'N',
      id: 'shaft-09',
      name: 'SHAFT 09',
      lines: ['SHAFT 09', 'PULSE: LIVE', '> TAP'],
      game: 'pulse',
      u0: 0.2,
      u1: 0.8,
    },
    { kind: 'glyph', x: 6, y: 4, side: 'S', text: '0x2F', u: 0.5, v: 0.05 },
    // west branch dead end
    {
      kind: 'terminal',
      x: 0,
      y: 7,
      side: 'E',
      id: 'vault-3c',
      name: 'VAULT 3C',
      lines: ['VAULT 3C', 'PINS: 0/4', '> PICK'],
      game: 'lock',
      u0: 0.25,
      u1: 0.75,
    },
    { kind: 'glyph', x: 2, y: 6, side: 'S', text: 'Δ3 ::', u: 0.5, v: 0.08 },
    { kind: 'glyph', x: 2, y: 8, side: 'N', text: 'ELARA?', u: 0.5, v: 0.05, size: 0.07 },
  ],
  hints: {
    '4,9': 'Cold air. The floor grid hums under your boots. Pipes run north into the dark.',
    '4,8': 'Someone scratched /|-?? into the panel. The residue is still warm.',
    '4,7': 'A side passage opens WEST. Something clicks behind the wall.',
    '4,6': 'The pipes sweat. 88.1 is painted over a fracture line.',
    '4,5': 'A passage opens EAST. Faint signal on the meter.',
    '4,4': 'X7-A. A maintenance tag, or a warning.',
    '4,3': 'Hatch B-07 glows ahead. It does not open from this side.',
    '5,5': 'The east passage narrows. The SIG meter climbs.',
    '6,5': 'A wall terminal blinks on the south wall: SHAFT 09.',
    '7,5': 'The corridor bends north. A low hum.',
    '8,5': 'The pipes turn north toward a door you cannot see yet.',
    '8,4': 'A door plate catches the light: A-17.',
    '8,3': 'NODE 42 sits beside door A-17. The link is stable.',
    '3,7': 'The west passage is cracked end to end.',
    '2,7': 'ELARA? is written in residue. Nobody signed it.',
    '1,7': 'VAULT 3C. Four pins. The lock wants patience.',
  },
  defaultHint: 'Static. The grid goes on.',
}

export const FLOORS: readonly MazeFloor[] = [SUBLEVEL_7]
