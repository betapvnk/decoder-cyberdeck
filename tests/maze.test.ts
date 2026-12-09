import assert from 'node:assert/strict'
import { SUBLEVEL_7 as F } from '../src/data/maze.ts'
import {
  facingDecals,
  formatPos,
  formatSig,
  isWall,
  mazeOracle,
  nearbyTerminal,
  relCell,
  signalStrength,
  step,
  turnLeft,
  turnRight,
  type MazePos,
} from '../src/lib/maze.ts'

const at = (x: number, y: number, facing: MazePos['facing']): MazePos => ({ x, y, facing })

// turning
assert.equal(turnLeft('N'), 'W')
assert.equal(turnRight('N'), 'E')
assert.equal(turnRight('W'), 'N')
assert.equal(turnLeft(turnLeft(turnLeft(turnLeft('S')))), 'S')
assert.deepEqual(step(F, at(4, 9, 'N'), 'turnRight'), { pos: at(4, 9, 'E'), bumped: false })

// grid sanity
assert.ok(!isWall(F, F.start.x, F.start.y), 'start is open floor')
assert.ok(isWall(F, -1, 0) && isWall(F, 99, 99), 'off grid is wall')
const open = F.grid.join('').split('').filter((c) => c === '.').length
assert.ok(open >= 10, `starter floor has ${open} cells`)

// forward / back / collision
assert.deepEqual(step(F, at(4, 9, 'N'), 'forward'), { pos: at(4, 8, 'N'), bumped: false })
assert.deepEqual(step(F, at(4, 9, 'N'), 'back'), { pos: at(4, 9, 'N'), bumped: true }, 'wall behind start')
assert.deepEqual(step(F, at(4, 3, 'N'), 'forward'), { pos: at(4, 3, 'N'), bumped: true }, 'hatch B-07 blocks')
assert.deepEqual(step(F, at(4, 8, 'N'), 'back'), { pos: at(4, 9, 'N'), bumped: false })

// strafing
assert.deepEqual(step(F, at(4, 5, 'N'), 'strafeRight'), { pos: at(5, 5, 'N'), bumped: false })
assert.deepEqual(step(F, at(4, 5, 'N'), 'strafeLeft'), { pos: at(4, 5, 'N'), bumped: true })
assert.deepEqual(step(F, at(4, 7, 'N'), 'strafeLeft'), { pos: at(3, 7, 'N'), bumped: false })

// walk the corridor to the hatch
let p = at(4, 9, 'N')
for (let i = 0; i < 10; i++) p = step(F, p, 'forward').pos
assert.deepEqual(p, at(4, 3, 'N'))

// relative cells
assert.deepEqual(relCell(at(4, 9, 'N'), 2, 1), [5, 7])
assert.deepEqual(relCell(at(4, 5, 'E'), 1, 1), [5, 6])

// facing the A-17 wall: terminal + door on the same face
const b = at(8, 3, 'N')
const kinds = facingDecals(F, b).map((d) => d.kind).sort()
assert.deepEqual(kinds, ['door', 'terminal'])
assert.deepEqual(nearbyTerminal(F, b)?.terminal.id, 'node-42')
assert.equal(nearbyTerminal(F, b)?.facing, true)
assert.equal(nearbyTerminal(F, at(8, 3, 'E'))?.facing, false, 'next to it but not facing')
assert.equal(nearbyTerminal(F, at(4, 9, 'N')), null)
assert.equal(nearbyTerminal(F, at(6, 5, 'S'))?.terminal.game, 'ascent', 'side-wall terminal')

// signal strength climbs near terminals
assert.equal(signalStrength(F, at(8, 3, 'N')), 1)
assert.ok(signalStrength(F, at(8, 4, 'N')) > signalStrength(F, at(4, 5, 'N')))
assert.equal(signalStrength(F, at(4, 9, 'N')), 0)
assert.equal(formatSig(0), 'SIG: --.-- MV')
assert.equal(formatSig(1), 'SIG: 99.99 MV')

// HUD position matches the reference at the start cell
assert.equal(formatPos(F, F.start), '3C.17,-08')

// oracle stub points the right way
assert.match(mazeOracle(F, at(4, 5, 'N'), 'where now?'), /TO YOUR RIGHT, 2 steps to SHAFT 09/)
assert.match(mazeOracle(F, at(8, 3, 'N'), ''), /NODE 42 is right in front of you/)

console.log('maze tests passed')
