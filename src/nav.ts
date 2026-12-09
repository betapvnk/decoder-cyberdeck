export const SCREENS = [
  { id: 'terminal', label: 'TERM', title: 'TERMINAL' },
  { id: 'tools', label: 'TOOLS', title: 'TOOLS' },
  { id: 'oracle', label: 'ORCL', title: 'ORACLE' },
  { id: 'logs', label: 'LOGS', title: 'LOGS' },
  { id: 'sys', label: 'SYS', title: 'SYS' },
  { id: 'transmissions', label: 'TRNS', title: 'TRANSMISSIONS' },
] as const

/** Screens on the locked bottom bar. */
export type ToolbarId = (typeof SCREENS)[number]['id']

/** Screens reached from inside another screen, not from the bottom bar. */
export const SUB_SCREENS = [{ id: 'games', title: 'GAMES', parent: 'tools' }] as const

export type ScreenId = ToolbarId | (typeof SUB_SCREENS)[number]['id']

/** Which bottom-bar button lights up for a screen. */
export function toolbarFor(screen: ScreenId): ToolbarId {
  const sub = SUB_SCREENS.find((s) => s.id === screen)
  return sub ? sub.parent : (screen as ToolbarId)
}

export const DEFAULT_SCREEN: ScreenId = 'terminal'

const IDS = new Set<string>([...SCREENS.map((s) => s.id), ...SUB_SCREENS.map((s) => s.id)])

export function isScreenId(value: string): value is ScreenId {
  return IDS.has(value)
}
