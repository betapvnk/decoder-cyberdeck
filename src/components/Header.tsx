import { DLogo } from './DLogo'

export function Header() {
  return (
    <header className="deck-header">
      <div className="deck-header-brand">
        <DLogo size={38} />
        <div className="deck-header-titles">
          <div className="deck-product">DECODER CYBERDECK</div>
          <div className="deck-version">v2.7.1</div>
        </div>
      </div>
      <div className="deck-header-status" aria-label="Node and uplink status">
        <div className="status-line">
          <span className="status-k">NODE</span>
          <span className="status-v">07</span>
        </div>
        <div className="status-line uplink">
          <span className="pulse-dot uplink-dot" aria-hidden="true" />
          <span className="status-k">UPLINK</span>
          <span className="status-v">OK</span>
        </div>
      </div>
    </header>
  )
}
