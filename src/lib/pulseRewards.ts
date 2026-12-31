/** PULSE-only song rewards. Pure helpers shared by the game, boot migration and tests. */
import type { UnlockItem } from '../data/album'

export const PULSE_BEST_KEY = 'decoder:v1:pulse-best-bpm'

/** Locked PULSE rewards earned at this BPM. */
export function pulseUnlocks(bpm: unknown, items: readonly UnlockItem[], unlocked: readonly string[]): string[] {
  if (typeof bpm !== 'number' || !Number.isFinite(bpm)) return []
  return items
    .filter((it) => it.requirement.type === 'pulse-bpm' && bpm >= it.requirement.bpm && !unlocked.includes(it.id))
    .map((it) => it.id)
}

/** Codes, QR drops, UNDERGRID and the Oracle use the generic grant paths; they never open PULSE rewards. */
export function isPulseOnly(id: string, items: readonly UnlockItem[]): boolean {
  return items.some((it) => it.id === id && it.requirement.type === 'pulse-bpm')
}
