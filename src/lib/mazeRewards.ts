/**
 * UNDERGRID boss rewards that older saves already earned. Pure: it only looks at the raw saved
 * operator and floor saves and says which ARCHIVE unlocks they deserve. Called at boot, so a save
 * that beat a boss before its reward existed gets it without reopening UNDERGRID.
 */
type Raw = Record<string, unknown> | null | undefined

const obj = (v: unknown): Raw => (v && typeof v === 'object' ? (v as Record<string, unknown>) : null)

/** True when the saved operator has the one-time XP award for killing `foe` on `floorId`. */
export function charKilled(char: unknown, floorId: string, foe: string): boolean {
  const a = obj(char)?.awarded
  return Array.isArray(a) && a.includes(`kill:${floorId}:${foe}`)
}

/** True when `foe` lies dead in a saved floor. */
export function worldKilled(world: unknown, foe: string): boolean {
  const f = obj(obj(world)?.foes)?.[foe]
  const hp = obj(f)?.hp
  return typeof hp === 'number' && hp <= 0
}

/**
 * Unlock ids earned in UNDERGRID saves. ANXIECIDE (track-sl8) comes from beating the WARDEN
 * on SUBLEVEL 7. DEMON YOU DENY (signal-sl8, the old SIGNAL FRAGMENT slot's id) comes from beating the ARCHIVIST
 * on SUBLEVEL 8.
 */
export function savedGameUnlocks(char: unknown, sublevel7: unknown, sublevel8: unknown): string[] {
  const out: string[] = []
  if (charKilled(char, 'sublevel-7', 'warden') || worldKilled(sublevel7, 'warden')) out.push('track-sl8')
  if (charKilled(char, 'sublevel-8', 'archivist') || worldKilled(sublevel8, 'archivist')) out.push('signal-sl8')
  return out
}
