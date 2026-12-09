import assert from 'node:assert/strict'
import { SUBLEVEL_7 as F } from '../src/data/maze.ts'
import {
  DIRS,
  VEC,
  decalsOn,
  facingDecals,
  formatPos,
  formatSig,
  isWall,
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
assert.deepEqual(step(F, at(4, 15, 'N'), 'turnRight'), { pos: at(4, 15, 'E'), bumped: false })

// grid sanity
assert.ok(!isWall(F, F.start.x, F.start.y), 'start is open floor')
assert.ok(isWall(F, -1, 0) && isWall(F, 99, 99), 'off grid is wall')
const open = F.grid.join('').split('').filter((c) => c === '.').length
assert.ok(open >= 45 && open <= 70, `tutorial floor has ${open} cells`)
assert.equal(F.zones!.length, F.grid.length)
F.grid.forEach((row, y) => {
  assert.equal(row.length, F.grid[0]!.length, `row ${y} width`)
  for (let x = 0; x < row.length; x++) {
    const z = F.zones![y]![x]!
    assert.equal(row[x] === '.', z !== '#', `zone matches grid at ${x},${y}`)
  }
})

// every decal sits on a wall and faces open floor
for (const d of F.decals) {
  assert.ok(isWall(F, d.x, d.y), `decal ${d.kind} at ${d.x},${d.y} is on a wall`)
  const [dx, dy] = VEC[d.side]
  assert.ok(!isWall(F, d.x + dx, d.y + dy), `decal ${d.kind} at ${d.x},${d.y},${d.side} faces floor`)
}
assert.ok(DIRS.length === 4)

// forward / back / collision (base grid, doors not applied)
assert.deepEqual(step(F, at(4, 15, 'N'), 'forward'), { pos: at(4, 14, 'N'), bumped: false })
assert.deepEqual(step(F, at(4, 15, 'N'), 'back'), { pos: at(4, 15, 'N'), bumped: true }, 'wall behind start')
assert.deepEqual(step(F, at(4, 11, 'N'), 'strafeRight'), { pos: at(5, 11, 'N'), bumped: false })
assert.deepEqual(step(F, at(4, 11, 'N'), 'strafeLeft'), { pos: at(4, 11, 'N'), bumped: true })
assert.deepEqual(step(F, at(4, 13, 'N'), 'strafeLeft'), { pos: at(3, 13, 'N'), bumped: false })

// relative cells
assert.deepEqual(relCell(at(4, 15, 'N'), 2, 1), [5, 13])
assert.deepEqual(relCell(at(4, 11, 'E'), 1, 1), [5, 12])

// facing the A-17 wall: terminal + door on the same face
const b = at(8, 9, 'N')
assert.deepEqual(facingDecals(F, b).map((d) => d.kind).sort(), ['door', 'terminal'])
assert.equal(nearbyTerminal(F, b)?.terminal.id, 'node-42')
assert.equal(nearbyTerminal(F, b)?.facing, true)
assert.equal(nearbyTerminal(F, at(8, 9, 'E'))?.facing, false, 'next to it but not facing')
assert.equal(nearbyTerminal(F, at(4, 15, 'N')), null)
assert.equal(nearbyTerminal(F, at(11, 4, 'E'))?.terminal.game, 'pulse', 'SHAFT 09 in the armory')
assert.equal(nearbyTerminal(F, at(11, 13, 'N'))?.terminal.game, 'lock', 'VAULT 3C in the dark section')
assert.equal(decalsOn(F, 8, 8, 'S').length, 2, 'indexed decal lookup')

// signal strength climbs near terminals
assert.equal(signalStrength(F, at(8, 9, 'N')), 1)
assert.ok(signalStrength(F, at(8, 10, 'N')) > signalStrength(F, at(5, 11, 'N')))
assert.equal(signalStrength(F, at(4, 15, 'N')), 0)
assert.equal(formatSig(0), 'SIG: --.-- MV')
assert.equal(formatSig(1), 'SIG: 99.99 MV')

// HUD position still reads like the reference at the start cell
assert.equal(formatPos(F, F.start), '3C.17,-08')

console.log('maze tests passed')
