/** UNDERGRID saves: the operator, the floor you are on, and one world save per floor. */
import { FLOORS, floorById } from '../../data/maze'
import type { MazeFloor } from '../../lib/maze'
import { sanitizeChar } from '../../lib/mazeChar'
import { floorOpen } from '../../lib/mazeWorld'
import { readStored } from '../../hooks/usePersistentState'

/** SUBLEVEL 7's world save (kept at its original key so tutorial saves carry on). */
export const MAZE_WORLD_KEY = 'decoder:v1:maze-world'
/** The operator (level, XP, stats) lives apart from the floors and carries between them. */
export const MAZE_CHAR_KEY = 'decoder:v1:maze-char'
/** The floor you were last on. */
export const MAZE_FLOOR_KEY = 'decoder:v1:maze-floor'

export function worldKey(floorId: string): string {
  return floorId === FLOORS[0]!.id ? MAZE_WORLD_KEY : `${MAZE_WORLD_KEY}:${floorId}`
}

/** The floor to resume on: the saved one if it still exists and is unsealed for this operator. */
export function currentFloor(): MazeFloor {
  const id = readStored<unknown>(MAZE_FLOOR_KEY, null)
  const f = typeof id === 'string' ? floorById(id) : undefined
  if (!f) return FLOORS[0]!
  return floorOpen(f, sanitizeChar(readStored<unknown>(MAZE_CHAR_KEY, null))) ? f : FLOORS[0]!
}
