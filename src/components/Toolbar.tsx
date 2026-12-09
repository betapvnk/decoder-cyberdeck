import type { ReactNode, SVGProps } from 'react'
import { SCREENS, type ToolbarId } from '../nav'

/**
 * Locked bottom toolbar icons, shared across every screen.
 */

function Icon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden="true"
      focusable="false"
      {...props}
    />
  )
}

const ICONS: Record<ToolbarId, ReactNode> = {
  terminal: (
    <Icon>
      <path d="M4 6h16v12H4z" />
      <path d="M7 10l3 2-3 2M12 14h5" />
    </Icon>
  ),
  tools: (
    <Icon>
      <path d="M5 5h6v6H5zM13 5h6v6h-6zM5 13h6v6H5zM13 13h6v6h-6z" />
    </Icon>
  ),
  oracle: (
    <Icon>
      <circle cx="12" cy="12" r="7" />
      <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
      <path d="M12 5v2M12 17v2M5 12h2M17 12h2" />
    </Icon>
  ),
  logs: (
    <Icon>
      <path d="M6 6h12M6 10h12M6 14h8M6 18h5" />
    </Icon>
  ),
  sys: (
    <Icon>
      <rect x="6" y="6" width="12" height="12" />
      <path d="M10 6V4M14 6V4M10 20v-2M14 20v-2M6 10H4M6 14H4M20 10h-2M20 14h-2" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
    </Icon>
  ),
  transmissions: (
    <Icon>
      <path d="M8.5 18.5V6.2L20 4.5v12.5" />
      <circle cx="5.8" cy="18.5" r="2.7" fill="currentColor" stroke="none" />
      <circle cx="17.3" cy="17" r="2.7" fill="currentColor" stroke="none" />
    </Icon>
  ),
}

type ToolbarProps = {
  active: ToolbarId
  onNavigate: (id: ToolbarId) => void
}

export function Toolbar({ active, onNavigate }: ToolbarProps) {
  return (
    <nav className="deck-toolbar" aria-label="Deck screens">
      {SCREENS.map((screen) => {
        const isActive = screen.id === active
        return (
          <button
            key={screen.id}
            type="button"
            className={isActive ? 'tb-btn is-active' : 'tb-btn'}
            aria-current={isActive ? 'page' : undefined}
            aria-label={screen.title}
            onClick={() => onNavigate(screen.id)}
          >
            <span className="tb-icon">{ICONS[screen.id]}</span>
            <span className="tb-label">{screen.label}</span>
          </button>
        )
      })}
    </nav>
  )
}
