import type { ComponentType, ReactNode } from 'react'
import { GuideButton } from '../components/GuideButton'
import { GuidePanel } from '../components/GuidePanel'
import { BackBar } from '../components/ui/BackBar'
import { SAMPLE_TOOLS, type SampleToolId } from '../data/sample'
import { useDeckRoute } from '../hooks/useDeckRoute'
import { useGuide } from '../hooks/useGuide'
import { SignalTile } from '../components/SignalTile'
import { TransmissionsTile } from '../components/TransmissionsTile'
import { TransmissionsTool } from './tools/TransmissionsTool'
import { ArchiveTool } from './tools/ArchiveTool'
import { BlackboxTool } from './tools/BlackboxTool'
import { CalcTool } from './tools/CalcTool'
import { CipherTool } from './tools/CipherTool'
import { GhostTool } from './tools/GhostTool'
import { HashTool } from './tools/HashTool'
import { KeyTool } from './tools/KeyTool'
import { MetronomeTool } from './tools/MetronomeTool'
import { PulseTool } from './tools/PulseTool'
import { ResidueTool } from './tools/ResidueTool'
import { ScanTool } from './tools/ScanTool'
import { SignalTool } from './tools/SignalTool'
import { UplinkTool } from './tools/UplinkTool'
import { TunerTool } from './tools/TunerTool'

const PANELS: Record<SampleToolId, ComponentType> = {
  signal: SignalTool,
  key: KeyTool,
  pulse: PulseTool,
  ghost: GhostTool,
  residue: ResidueTool,
  blackbox: BlackboxTool,
  cipher: CipherTool,
  hash: HashTool,
  uplink: UplinkTool,
  tuner: TunerTool,
  metronome: MetronomeTool,
  scan: ScanTool,
  archive: ArchiveTool,
  transmissions: TransmissionsTool,
  calc: CalcTool,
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

function ToolsHub({ onOpen }: { onOpen: (id: SampleToolId) => void }) {
  const guide = useGuide('tools')
  return (
    <section className="screen screen-tools">
      <header className="screen-title">
        <span>
          TOOLS <span className="tag">{SAMPLE_TOOLS.length} MODULES</span>
        </span>
        <div className="screen-title-actions">
          <GuideButton id="tools" open={guide.open} unseen={guide.unseen} onToggle={guide.toggle} />
        </div>
      </header>
      <GuidePanel id="tools" open={guide.open} onClose={guide.close} />
      <SignalTile />
      <TransmissionsTile />
      <div className="tool-grid">
        {SAMPLE_TOOLS.map((item, i) => (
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
  const { tool, navigate } = useDeckRoute()
  const active = SAMPLE_TOOLS.find((t) => t.id === tool)
  const Panel = tool ? PANELS[tool] : null

  if (Panel && active) {
    return (
      <ToolScreen id={active.id} name={active.name} onBack={() => navigate('tools')}>
        <Panel />
      </ToolScreen>
    )
  }

  return <ToolsHub onOpen={(id) => navigate('tools', id)} />
}
