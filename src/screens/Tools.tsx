import type { ComponentType, ReactNode } from 'react'
import { GuideButton } from '../components/GuideButton'
import { GuidePanel } from '../components/GuidePanel'
import { BackBar } from '../components/ui/BackBar'
import { HUB_BAR, HUB_FEATURED, HUB_ORDER, isShelved } from '../data/features'
import { SAMPLE_TOOLS, type SampleToolId } from '../data/sample'
import { useDeckRoute } from '../hooks/useDeckRoute'
import { useGuide } from '../hooks/useGuide'
import { SignalTile } from '../components/SignalTile'
import { GAMES, MOVED_TO_GAMES } from '../data/games'
import { ArchiveTool } from './tools/ArchiveTool'
import { BlackboxTool } from './tools/BlackboxTool'
import { CalcTool } from './tools/CalcTool'
import { CipherTool } from './tools/CipherTool'
import { GhostTool } from './tools/GhostTool'
import { VitalsTool } from './tools/VitalsTool'
import { ResidueTool } from './tools/ResidueTool'
import { ScanTool } from './tools/ScanTool'
import { SignalTool } from './tools/SignalTool'
import { TuneTool } from './tools/TuneTool'
import { TransmissionsTool } from './tools/TransmissionsTool'
import { UplinkTool } from './tools/UplinkTool'
import { Scope } from './Scope'
import { Spectrum } from './Spectrum'

const PANELS: Record<SampleToolId, ComponentType<{ sub?: string | null }>> = {
  signal: SignalTool,
  vitals: VitalsTool,
  ghost: GhostTool,
  residue: ResidueTool,
  blackbox: BlackboxTool,
  cipher: CipherTool,
  uplink: UplinkTool,
  tune: TuneTool,
  scan: ScanTool,
  archive: ArchiveTool,
  transmissions: TransmissionsTool,
  calc: CalcTool,
  scope: Scope,
  spectrum: Spectrum,
}

function ToolScreen({
  id,
  name,
  onBack,
  children,
}: {
  id: SampleToolId
  name: string
  onBack: () => void
  children: ReactNode
}) {
  const guide = useGuide(id)
  return (
    <section className="screen screen-tools">
      <BackBar
        label={name}
        onBack={onBack}
        actions={
          <GuideButton id={id} open={guide.open} unseen={guide.unseen} onToggle={guide.toggle} />
        }
      />
      <GuidePanel id={id} open={guide.open} onClose={guide.close} />
      {children}
    </section>
  )
}

/** Tiles in the grid: everything not shelved for v2 and not shown as a featured tile, in HUB_ORDER. */
const HUB_HIDDEN = new Set<string>([...HUB_FEATURED, ...HUB_BAR, ...Object.keys(MOVED_TO_GAMES)])
const byId = new Map<string, (typeof SAMPLE_TOOLS)[number]>(SAMPLE_TOOLS.map((t) => [t.id, t]))
const HUB_TOOLS = [
  ...HUB_ORDER.map((id) => byId.get(id)).filter((t): t is (typeof SAMPLE_TOOLS)[number] => !!t && !isShelved(t.id) && !HUB_HIDDEN.has(t.id)),
  ...SAMPLE_TOOLS.filter((t) => !isShelved(t.id) && !HUB_HIDDEN.has(t.id) && !(HUB_ORDER as readonly string[]).includes(t.id)),
]
/** Modules on the hub: the grid plus INCOMING SIGNAL and any featured tiles. */
const HUB_COUNT = HUB_TOOLS.length + 1 + HUB_FEATURED.length

/** Featured GAMES entry at the top of the hub (the bottom bar is locked, so Games lives here). */
function GamesTile() {
  const { navigate } = useDeckRoute()
  return (
    <button type="button" className="games-tile" onClick={() => navigate('games')}>
      <span className="games-tile-head">
        <span className="games-tile-title">
          <span className="signal-dot" aria-hidden="true" /> GAMES
        </span>
        <span className="games-tile-tag">NEW · {GAMES.length}</span>
      </span>
      <span className="games-tile-list">{GAMES.map((g) => g.name).join(' · ')}</span>
      <span className="games-tile-cta">ENTER UNDERGRID ▶</span>
    </button>
  )
}

function ToolsHub({ onOpen }: { onOpen: (id: SampleToolId) => void }) {
  const guide = useGuide('tools')
  return (
    <section className="screen screen-tools">
      <header className="screen-title">
        <span>
          TOOLS <span className="tag">{HUB_COUNT} MODULES</span>
        </span>
        <div className="screen-title-actions">
          <GuideButton id="tools" open={guide.open} unseen={guide.unseen} onToggle={guide.toggle} />
        </div>
      </header>
      <GuidePanel id="tools" open={guide.open} onClose={guide.close} />
      <GamesTile />
      <SignalTile />
      <div className="tool-grid">
        {HUB_TOOLS.map((item, i) => (
          <button
            key={item.id}
            type="button"
            className="tool-tile"
            onClick={() => onOpen(item.id)}
          >
            <span className="tool-glyph">{String(i + 1).padStart(2, '0')}</span>
            <span className="tool-name">{item.name}</span>
            <span className="tool-blurb">{item.blurb}</span>
          </button>
        ))}
      </div>
    </section>
  )
}

export function Tools() {
  const { tool, sub, navigate } = useDeckRoute()
  const active = SAMPLE_TOOLS.find((t) => t.id === tool)
  const Panel = tool ? PANELS[tool] : null

  if (Panel && active) {
    return (
      <ToolScreen id={active.id} name={active.name} onBack={() => navigate('tools')}>
        <Panel key={`${active.id}:${sub ?? ''}`} sub={sub} />
      </ToolScreen>
    )
  }

  return <ToolsHub onOpen={(id) => navigate('tools', id)} />
}
