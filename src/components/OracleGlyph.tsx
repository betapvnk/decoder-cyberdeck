import type { OracleSymbolId } from '../data/sample'

type Props = {
  id: OracleSymbolId
  size?: number
}

/**
 * Sixteen custom geometric glyphs. Stroke-only, no unicode, phosphor-ready.
 */
export function OracleGlyph({ id, size = 48 }: Props) {
  return (
    <svg
      className="oracle-glyph"
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <GlyphPath id={id} />
    </svg>
  )
}

function GlyphPath({ id }: { id: OracleSymbolId }) {
  const s = {
    stroke: 'currentColor',
    strokeWidth: 1.75,
    strokeLinecap: 'square' as const,
    strokeLinejoin: 'miter' as const,
  }
  switch (id) {
    case 'sol':
      return (
        <g {...s}>
          <circle cx="24" cy="24" r="8" />
          <path d="M24 4v8M24 36v8M4 24h8M36 24h8M9 9l6 6M33 33l6 6M9 39l6-6M33 15l6-6" />
        </g>
      )
    case 'triad':
      return (
        <g {...s}>
          <path d="M24 8L40 38H8Z" />
          <path d="M24 20L32 34H16Z" />
        </g>
      )
    case 'hex':
      return (
        <g {...s}>
          <path d="M24 6L40 16V32L24 42L8 32V16Z" />
          <path d="M24 16L32 21V29L24 34L16 29V21Z" />
        </g>
      )
    case 'gate':
      return (
        <g {...s}>
          <path d="M10 40V14L24 6L38 14V40" />
          <path d="M18 40V24H30V40" />
          <path d="M10 40H38" />
        </g>
      )
    case 'void':
      return (
        <g {...s}>
          <circle cx="24" cy="24" r="14" />
          <circle cx="24" cy="24" r="5" fill="currentColor" stroke="none" />
        </g>
      )
    case 'spire':
      return (
        <g {...s}>
          <path d="M24 5L28 22H20Z" fill="currentColor" stroke="none" />
          <path d="M16 42V26H32V42" />
          <path d="M12 42H36" />
        </g>
      )
    case 'coil':
      return (
        <g {...s}>
          <path d="M12 10C20 10 20 18 28 18C36 18 36 10 36 10" />
          <path d="M12 20C20 20 20 28 28 28C36 28 36 20 36 20" />
          <path d="M12 30C20 30 20 38 28 38C36 38 36 30 36 30" />
        </g>
      )
    case 'node':
      return (
        <g {...s}>
          <circle cx="24" cy="24" r="5" />
          <circle cx="8" cy="12" r="3" />
          <circle cx="40" cy="12" r="3" />
          <circle cx="8" cy="36" r="3" />
          <circle cx="40" cy="36" r="3" />
          <path d="M12 14L20 21M36 14L28 21M12 34L20 27M36 34L28 27" />
        </g>
      )
    case 'prism':
      return (
        <g {...s}>
          <path d="M24 6L40 40H8Z" />
          <path d="M24 6V40" />
          <path d="M14 26H34" />
        </g>
      )
    case 'rift':
      return (
        <g {...s}>
          <path d="M8 8H22L18 24H28L14 40H8Z" />
          <path d="M26 8H40V40H30L34 24H24Z" />
        </g>
      )
    case 'occlude':
      return (
        <g {...s}>
          <rect x="8" y="8" width="32" height="32" />
          <path d="M8 8L40 40M40 8L8 40" />
        </g>
      )
    case 'vector':
      return (
        <g {...s}>
          <path d="M8 40L40 8" />
          <path d="M22 8H40V26" />
          <path d="M8 24V40H24" />
        </g>
      )
    case 'axiom':
      return (
        <g {...s}>
          <path d="M8 36L24 8L40 36Z" />
          <path d="M16 36V42H32V36" />
          <path d="M18 26H30" />
        </g>
      )
    case 'lumen':
      return (
        <g {...s}>
          <path d="M24 6L28 20H20Z" fill="currentColor" stroke="none" />
          <rect x="16" y="20" width="16" height="18" />
          <path d="M16 38H32V42H16Z" fill="currentColor" stroke="none" />
        </g>
      )
    case 'shard':
      return (
        <g {...s}>
          <path d="M24 5L36 20L28 43H20L12 20Z" />
          <path d="M24 5L20 20H28L24 43" />
        </g>
      )
    case 'helix':
      return (
        <g {...s}>
          <path d="M16 6C28 10 20 18 32 22C20 26 28 34 16 42" />
          <path d="M32 6C20 10 28 18 16 22C28 26 20 34 32 42" />
        </g>
      )
  }
}
