import { GuideButton } from '../components/GuideButton'
import { GuidePanel } from '../components/GuidePanel'
import { useGuide } from '../hooks/useGuide'
import { TransmissionsTool } from './tools/TransmissionsTool'

/** Top-level TRANSMISSIONS screen, opened from the TRNS toolbar button. */
export function Transmissions() {
  const guide = useGuide('transmissions')
  return (
    <section className="screen screen-tools screen-tx">
      <header className="screen-title">
        <span>TRANSMISSIONS</span>
        <div className="screen-title-actions">
          <GuideButton
            id="transmissions"
            open={guide.open}
            unseen={guide.unseen}
            onToggle={guide.toggle}
          />
        </div>
      </header>
      <GuidePanel id="transmissions" open={guide.open} onClose={guide.close} />
      <TransmissionsTool />
    </section>
  )
}
