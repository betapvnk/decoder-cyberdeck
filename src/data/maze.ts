/**
 * UNDERGRID floors. Add a floor by appending to FLOORS.
 *
 * grid: '#' wall, '.' floor (x east, y south). zones: the section letter of each floor cell.
 * decals sit on a wall cell's face; `side` is the direction that face points (toward the
 * floor cell you stand in to see it). u runs 0..1 left to right as you face the wall,
 * v runs -0.5 (ceiling) .. 0.5 (floor).
 * doors and obstructions sit on floor cells and block them until opened / cleared.
 * Behaviour (locks, power, combat) lives in src/lib/mazeWorld.ts.
 */
import type { Decal, MazeFloor } from '../lib/maze.ts'

type Side = 'N' | 'E' | 'S' | 'W'
const pipes = (x: number, y: number, side: Side, style?: 'spine'): Decal => ({ kind: 'pipes', x, y, side, style })
const glyph = (x: number, y: number, side: Side, text: string, v = 0.05, size?: number): Decal => ({
  kind: 'glyph',
  x,
  y,
  side,
  text,
  v,
  size,
})

/**
 * SUBLEVEL 7: the tutorial floor.
 *   A ARRIVAL  pipe corridor, NODE 42 / A-17. Moving, turning, MAP, ORACLE.
 *   B SUPPLY   MEDKIT, KEYCARD, SCAN, a keycard door.
 *   C ARMORY   PISTOL, first CRAWLER, CHAINSAW, tendril blockage. Black hole gun behind glass.
 *   D DARK     unpowered. Flashlight, BREAKER, LASER RIFLE, debris shortcut, SENTRY.
 *   E WARDEN   OVERCLOCK, the WARDEN, a jammed blast door, the lift to SUBLEVEL 8.
 */
export const SUBLEVEL_7: MazeFloor = {
  id: 'sublevel-7',
  name: 'SUBLEVEL 7',
  title: 'MAINTENANCE SUBLEVEL 7',
  sector: 'SECTOR 3C - GRID MAZE',
  sectorCode: '3C',
  depthM: 42,
  //      012345678901234567
  grid: [
    '##################', // 0
    '##################', // 1
    '##################', // 2  (10,2) prototype case
    '#########...######', // 3  C armory
    '#########...######', // 4
    '###.........######', // 5  B supply, red door (6,5), C entry
    '###...####.#######', // 6  (10,6) tendrils
    '####.#####.#######', // 7
    '####.#####.#######', // 8  (4,8) hatch B-07, (8,8) NODE 42 + A-17
    '####.###.#.#######', // 9
    '####.###.#....####', // 10 D dark ring
    '####.......##.####', // 11 A east branch, (9,11) debris
    '####.#####.##.####', // 12
    '#....#####....####', // 13 A west branch, D ring, (14,13) breaker
    '####.#######.#####', // 14 (12,14) door E-01
    '####.######...####', // 15 start (4,15); E arena
    '###########.....##', // 16 (14,16) blast door, (15,16) lift
    '###########...####', // 17 (12,18) blast switch
    '##################', // 18
    '##################', // 19
  ],
  zones: [
    '##################',
    '##################',
    '##################',
    '#########CCC######',
    '#########CCC######',
    '###BBBBCCCCC######',
    '###BBB####C#######',
    '####B#####D#######',
    '####A#####D#######',
    '####A###A#D#######',
    '####A###A#DDDD####',
    '####AAAAADD##D####',
    '####A#####D##D####',
    '#AAAA#####DDDD####',
    '####A#######D#####',
    '####A######EEE####',
    '###########EEEEE##',
    '###########EEE####',
    '##################',
    '##################',
  ],
  sections: [
    { id: 'A', name: 'SECTION A // ARRIVAL', powered: true },
    { id: 'B', name: 'SECTION B // SUPPLY', powered: true },
    { id: 'C', name: 'SECTION C // ARMORY', powered: true },
    { id: 'D', name: 'SECTION D', powered: false },
    { id: 'E', name: 'SECTION E // WARDEN', powered: true },
  ],
  start: { x: 4, y: 15, facing: 'N' },
  posOffset: { x: 13, y: -23 },
  doors: [
    {
      id: 'b07',
      x: 4,
      y: 8,
      label: 'B-07',
      lock: 'none',
      lit: true,
      message: 'B-07 // SUPPLY HATCH.',
    },
    { id: 'c-red', x: 6, y: 5, label: 'C-RED', lock: 'key', key: 'RED', message: 'C-RED // ARMORY.' },
    { id: 'e01', x: 12, y: 14, label: 'E-01', lock: 'power', power: 'D', message: 'E-01 // DEEP ACCESS.' },
  ],
  obstructions: [
    { id: 'tangle-c', x: 10, y: 6, kind: 'tendrils', message: 'TENDRILS CHOKE THE PASSAGE. A BLADE WOULD CUT THEM.' },
    { id: 'debris-d', x: 9, y: 11, kind: 'debris', message: 'COLLAPSED DEBRIS. TOO HEAVY TO MOVE. A LASER COULD BURN IT.' },
    { id: 'blast-e', x: 14, y: 16, kind: 'blast', message: 'BLAST DOOR, JAMMED SHUT. A SWITCH NEARBY RUNS IT.' },
  ],
  pickups: [
    { id: 'b-medkit', x: 3, y: 6, item: 'medkit' },
    { id: 'b-key', x: 3, y: 5, item: 'keycard', key: 'RED' },
    { id: 'b-scan', x: 5, y: 6, item: 'scan' },
    { id: 'c-pistol', x: 7, y: 5, item: 'pistol' },
    { id: 'c-saw', x: 9, y: 3, item: 'chainsaw' },
    { id: 'c-battery', x: 11, y: 5, item: 'battery' },
    { id: 'd-laser', x: 10, y: 12, item: 'laser' },
    { id: 'd-cell-1', x: 11, y: 10, item: 'cell', amount: 4 },
    { id: 'd-cell-2', x: 13, y: 11, item: 'cell', amount: 4 },
    { id: 'd-shield', x: 12, y: 10, item: 'shield' },
    { id: 'e-overclock', x: 11, y: 15, item: 'overclock' },
    { id: 'e-medkit', x: 11, y: 17, item: 'medkit' },
    { id: 'e-cell', x: 13, y: 15, item: 'cell', amount: 4 },
    // RAM cells feed hacks
    { id: 'a-ram', x: 4, y: 11, item: 'ram' },
    { id: 'c-ram', x: 10, y: 4, item: 'ram' },
    { id: 'd-ram', x: 10, y: 9, item: 'ram' },
    { id: 'e-ram', x: 12, y: 16, item: 'ram' },
  ],
  tier: 1,
  // one-time XP. Tuned with the kills (crawler 40, sentry 70, warden 220) so a straight
  // run hits LV2 at the first crawler, LV3 in the dark, LV4 at the sentry, LV5 at E-01.
  beats: [
    { id: 'b07', when: { opened: 'b07' }, xp: 15, label: 'HATCH OPENED' },
    { id: 'red', when: { opened: 'c-red' }, xp: 25, label: 'ARMORY UNLOCKED' },
    { id: 'pistol', when: { took: 'c-pistol' }, xp: 10, label: 'ARMED' },
    { id: 'saw', when: { took: 'c-saw' }, xp: 10, label: 'CHAINSAW' },
    { id: 'tangle', when: { cleared: 'tangle-c' }, xp: 25, label: 'TENDRILS CUT' },
    { id: 'laser', when: { took: 'd-laser' }, xp: 10, label: 'LASER RIFLE' },
    { id: 'debris', when: { cleared: 'debris-d' }, xp: 25, label: 'SHORTCUT BURNED' },
    { id: 'power', when: { powered: 'D' }, xp: 60, label: 'POWER RESTORED' },
    { id: 'e01', when: { opened: 'e01' }, xp: 35, label: 'DEEP ACCESS' },
    { id: 'blast', when: { cleared: 'blast-e' }, xp: 30, label: 'BLAST DOOR' },
    { id: 'lift', when: { flag: 'lift' }, xp: 40, label: 'LIFT REACHED' },
  ],
  enemies: [
    { id: 'crawler-c', x: 11, y: 3, kind: 'crawler' },
    { id: 'crawler-d', x: 13, y: 10, kind: 'crawler' },
    { id: 'sentry-d', x: 13, y: 13, kind: 'sentry' },
    { id: 'warden', x: 13, y: 17, kind: 'warden' },
  ],
  goals: [
    { until: { opened: 'b07' }, text: 'Walk north to hatch B-07. Face it and tap USE.', at: [4, 9] },
    { until: { key: 'RED' }, text: 'Supply room: pick up the RED KEYCARD.', at: [3, 5] },
    { until: { opened: 'c-red' }, text: 'Open the red door with your keycard.', at: [5, 5] },
    { until: { took: 'c-pistol' }, text: 'Grab the PISTOL in the armory.', at: [7, 5] },
    { until: { killed: 'crawler-c' }, text: 'A CRAWLER. Face it and tap FIRE. Or HACK → OVERLOAD to freeze it first.', at: { foe: 'crawler-c' } },
    { until: { took: 'c-saw' }, text: 'Find the CHAINSAW.', at: [9, 3] },
    { until: { cleared: 'tangle-c' }, text: 'Equip the CHAINSAW, face the tendrils, tap FIRE.', at: [10, 5] },
    { until: { took: 'd-laser' }, text: 'Into the dark. Find the LASER RIFLE.', at: [10, 12] },
    { until: { powered: 'D' }, text: 'A SENTRY guards the BREAKER. FIREWALL eats its shots. Kill it, restore power.', at: [13, 13] },
    { until: { killed: 'warden' }, text: 'Through E-01. The WARDEN wears a shield: EMP strips it, LEECH keeps you standing.', at: { foe: 'warden' } },
    { until: { cleared: 'blast-e' }, text: 'Pull the switch to open the blast door.', at: [12, 17] },
    { until: { never: true }, text: 'Ride the lift. Face it and tap USE.', at: [15, 16] },
  ],
  decals: [
    // ── A: arrival corridor, pipes down both walls, hatch B-07 glowing at the end
    ...[9, 10, 12, 15].map((y) => pipes(3, y, 'E')),
    ...[11, 14].map((y) => pipes(3, y, 'E', 'spine')),
    ...[9, 10, 12, 13, 14, 15].map((y) => pipes(5, y, 'W')),
    { kind: 'rib', x: 5, y: 12, side: 'W' },
    { kind: 'rib', x: 5, y: 14, side: 'W' },
    { kind: 'tendril', x: 3, y: 12, side: 'E' },
    glyph(3, 10, 'E', 'X7-A', 0.02),
    glyph(5, 13, 'W', '88.1', 0.06),
    glyph(3, 14, 'E', '/|-??', 0.1),
    glyph(5, 9, 'W', 'RSD//7', 0.12, 0.07),
    // dead end: NODE 42 beside door A-17
    {
      kind: 'terminal',
      x: 8,
      y: 8,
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
      y: 8,
      side: 'S',
      label: 'A-17',
      lock: 'sealed',
      u0: 0.53,
      u1: 0.93,
      message: 'A-17 // SEALED. IT WILL OPEN WHEN THE SIGNAL DOES.',
    },
    glyph(7, 10, 'E', 'Ξ-17'),
    { kind: 'rib', x: 7, y: 10, side: 'E' },
    { kind: 'spine', x: 7, y: 10, side: 'E' },
    pipes(9, 9, 'W'),
    pipes(9, 10, 'W'),
    { kind: 'tendril', x: 9, y: 10, side: 'W' },
    glyph(6, 10, 'S', '0x2F'),
    glyph(2, 12, 'S', 'Δ3 ::', 0.08),
    glyph(2, 14, 'N', 'ELARA?', 0.05, 0.07),
    { kind: 'tendril', x: 2, y: 14, side: 'N' },
    // ── B: supply
    glyph(4, 4, 'S', 'SUPPLY', -0.05, 0.08),
    pipes(2, 5, 'E'),
    pipes(2, 6, 'E'),
    glyph(3, 7, 'N', 'C9', 0.1),
    // ── C: armory
    glyph(8, 4, 'S', 'ARMORY', -0.05, 0.08),
    {
      kind: 'case',
      x: 10,
      y: 2,
      side: 'S',
      label: 'PROTOTYPE',
      lines: ['PROTOTYPE', 'DEPTH CLEARANCE', 'REQUIRED'],
      message: 'PROTOTYPE // DEPTH CLEARANCE REQUIRED. A BLACK HOLE GUN SLEEPS BEHIND THE GLASS.',
    },
    {
      kind: 'terminal',
      x: 12,
      y: 4,
      side: 'W',
      id: 'shaft-09',
      name: 'SHAFT 09',
      lines: ['SHAFT 09', 'PULSE: LIVE', '> TAP'],
      game: 'pulse',
      u0: 0.2,
      u1: 0.8,
    },
    pipes(8, 6, 'N'),
    glyph(11, 6, 'N', '%M?', 0.1),
    // ── D: dark section, the most biomechanical part of the floor
    pipes(9, 12, 'E', 'spine'),
    pipes(9, 10, 'E', 'spine'),
    { kind: 'tendril', x: 11, y: 9, side: 'S' },
    { kind: 'rib', x: 12, y: 11, side: 'E' },
    { kind: 'rib', x: 11, y: 11, side: 'N' },
    { kind: 'tendril', x: 14, y: 11, side: 'W' },
    glyph(11, 14, 'N', 'NO POWER', 0.05, 0.07),
    {
      kind: 'switch',
      x: 14,
      y: 13,
      side: 'W',
      id: 'breaker-d',
      label: 'BREAKER D',
      breaker: true,
      does: { power: 'D' },
      message: 'BREAKER THROWN. THE GRID HUMS AWAKE.',
    },
    {
      kind: 'terminal',
      x: 11,
      y: 12,
      side: 'S',
      id: 'vault-3c',
      name: 'VAULT 3C',
      lines: ['VAULT 3C', 'PINS: 0/4', '> PICK'],
      game: 'lock',
      u0: 0.15,
      u1: 0.85,
    },
    // ── E: warden arena and the lift
    { kind: 'rib', x: 10, y: 16, side: 'E' },
    { kind: 'rib', x: 14, y: 15, side: 'W' },
    { kind: 'tendril', x: 11, y: 18, side: 'N' },
    { kind: 'spine', x: 13, y: 18, side: 'N' },
    {
      kind: 'switch',
      x: 12,
      y: 18,
      side: 'N',
      id: 'blast-switch',
      label: 'BLAST CTRL',
      does: { clear: 'blast-e' },
      message: 'HYDRAULICS GROAN. THE BLAST DOOR GRINDS OPEN.',
    },
    {
      kind: 'lift',
      x: 16,
      y: 16,
      side: 'W',
      label: 'LIFT',
      message: 'SUBLEVEL 8 — SEALED // SIGNAL PENDING',
    },
    glyph(15, 15, 'S', '↓ SUBLEVEL 8', 0.05, 0.07),
  ],
  hints: {
    // A
    '4,15': '▲ walks. ◀ ▶ turn. « » sidestep. Follow the pipes north.',
    '4,14': 'Lost? Tap MAP. It draws what you have seen.',
    '4,13': 'A side passage WEST. Dead ends hide SHARDS.',
    '4,12': 'Stuck? Tap ORACLE. It knows the next step.',
    '4,11': 'Passage EAST to NODE 42. Standing at a terminal saves your spot.',
    '4,10': 'Hatch B-07 glows ahead.',
    '4,9': 'Face hatch B-07 and tap USE.',
    '5,11': 'The pipes sweat. 88.1 is painted over a fracture line.',
    '8,10': 'A door plate catches the light: A-17.',
    '8,9': 'NODE 42 saves your spot. A-17 stays sealed.',
    '8,11': 'Something heavy collapsed EAST. It smells burnt.',
    '2,13': 'ELARA? is written in residue. Nobody signed it.',
    '1,13': 'Dead end. The residue is thick here.',
    // B
    '4,7': 'SUPPLY. Walk over items to take them.',
    '3,6': 'Items go to INV. Tap INV to see them.',
    '5,6': 'Power-ups are timed. Watch the bar in the corner.',
    '3,5': 'Keycards open doors with the same colour.',
    '5,5': 'Red door EAST. Face it and tap USE.',
    '4,5': 'Shelves stripped bare. Someone left in a hurry.',
    // C
    '7,5': 'ARMORY. Hostiles ahead. When one is in sight, the centre button turns to FIRE.',
    '8,5': 'Something skitters in the dark ahead.',
    '9,5': 'Weapons on the racks. ◆ switches between the ones you carry.',
    '9,3': 'Something sleeps behind the glass to the NORTH.',
    '10,3': 'PROTOTYPE behind glass. Not for this floor.',
    '10,4': 'Racks of empty mounts. One mount still hums.',
    '11,4': 'SHAFT 09 saves your spot. Jack in for PULSE.',
    '10,5': 'Tendrils block the way SOUTH. Equip the CHAINSAW, face them, FIRE.',
    '11,5': 'The dark section eats light. Batteries charge it.',
    // D
    '10,7': 'No power past here. Your light drains with every step.',
    '10,8': 'Your light is the only light. Tap INV to use a BATTERY.',
    '10,9': 'Somewhere down here is a BREAKER.',
    '10,10': 'The walls breathe. Do not stop moving.',
    '10,11': 'Debris WEST. The LASER burns it: a shortcut home.',
    '10,12': 'Energy weapons eat ENERGY CELLS. Count them.',
    '11,13': 'VAULT 3C saves your spot. Jack in for LOCK.',
    '12,13': 'A door SOUTH. Dead without power.',
    '13,13': 'BREAKER D. Face EAST and tap USE.',
    '13,10': 'Ribs in the walls. Something grew here.',
    // E
    '12,15': 'Something big is waiting. Grab OVERCLOCK first.',
    '11,15': 'Double damage. Spend it on the big one.',
    '12,16': 'The WARDEN is slow. Keep it in front of you.',
    '12,17': 'The blast switch is on the SOUTH wall.',
    '13,16': 'A blast door EAST, jammed shut.',
    '14,16': 'The lift is past this door.',
    '15,16': 'The lift. Face EAST and tap USE.',
  },
  defaultHint: 'Static. The grid goes on.',
}

export const FLOORS: readonly MazeFloor[] = [SUBLEVEL_7]
