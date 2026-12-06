import { useState } from 'react'
import { Segmented } from '../../components/ui/Segmented'
import { MetronomeTool } from './MetronomeTool'
import { TunerTool } from './TunerTool'

const TABS = [
  { id: 'tuner' as const, label: 'TUNER' },
  { id: 'metronome' as const, label: 'METRONOME' },
]
type Tab = (typeof TABS)[number]['id']

/** TUNE: the mic tuner and the metronome as two tabs. Only the open tab is mounted, so the mic and the click stop when you switch. */
export function TuneTool({ sub }: { sub?: string | null }) {
  const [tab, setTab] = useState<Tab>(TABS.some((t) => t.id === sub) ? (sub as Tab) : 'tuner')
  return (
    <>
      <div className="tool-body tool-tabs">
        <Segmented label="TOOL" value={tab} options={TABS} onChange={setTab} />
      </div>
      {tab === 'tuner' ? <TunerTool /> : <MetronomeTool />}
    </>
  )
}
