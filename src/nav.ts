export const SCREENS = [
  { id: 'terminal', label: 'TERM', title: 'TERMINAL' },
  { id: 'tools', label: 'TOOLS', title: 'TOOLS' },
  { id: 'oracle', label: 'ORCL', title: 'ORACLE' },
  { id: 'logs', label: 'LOGS', title: 'LOGS' },
  { id: 'sys', label: 'SYS', title: 'SYS' },
  { id: 'scope', label: 'SCOPE', title: 'SCOPE' },
  { id: 'spectrum', label: 'SPEC', title: 'SPECTRUM' },
] as const

export type ScreenId = (typeof SCREENS)[number]['id']

export const DEFAULT_SCREEN: ScreenId = 'terminal'

const IDS = new Set<string>(SCREENS.map((s) => s.id))

export function isScreenId(value: string): value is ScreenId {
  return IDS.has(value)
}
