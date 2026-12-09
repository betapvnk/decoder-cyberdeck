import type { ComponentType } from 'react'
import type { MiniGameId } from '../../data/games'
import { Spectrum } from '../Spectrum'
import { PulseGame } from './PulseGame'
import { ComingOnline } from './ComingOnline'

/**
 * Mini-games, shared by the Games hub and UNDERGRID's wall terminals.
 * UNDERGRID itself is wired in Games.tsx, so this module never imports it (no cycle).
 */
export const MINI_GAMES: Record<MiniGameId, ComponentType> = {
  pulse: PulseGame,
  match: () => <ComingOnline id="match" />,
  lock: () => <ComingOnline id="lock" />,
  spectrum: Spectrum,
}
