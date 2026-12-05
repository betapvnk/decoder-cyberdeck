import type { FragmentId } from '../data/fragments'

type Props = {
  id: FragmentId
  size?: number
}

const stroke = {
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'square' as const,
  strokeLinejoin: 'miter' as const,
}

/**
 * Twelve Core Fragment glyphs. Stroke-only phosphor line work.
 * Vein and Fracture use --oracle-accent (red) only on the specified marks.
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

function GlyphPath({ id }: { id: FragmentId }) {
  switch (id) {
    case 'staff':
      // Clean vertical metal column with a simple capital and base.
      return (
        <g {...stroke}>
          <path d="M16 6H32" />
          <path d="M18 6V42" />
          <path d="M30 6V42" />
          <path d="M16 42H32" />
          <path d="M20 6V42M28 6V42" strokeWidth={1.25} />
        </g>
      )
    case 'wing':
      // Single sharp industrial wing, one side only, trailing edge cut.
      return (
        <g {...stroke}>
          <path d="M8 22V28H16" />
          <path d="M8 22H16L42 12L30 25L42 36H16L8 28" />
          <path d="M16 22V28" />
        </g>
      )
    case 'vein':
      // Organic line cutting through a metal plate (accent on the vein only).
      return (
        <g {...stroke}>
          <rect x="8" y="10" width="32" height="28" />
          <path
            className="oracle-glyph-hot"
            d="M11 32C15 26 16 22 20 26C24 30 26 14 31 18C35 21 36 16 37 14"
            strokeWidth={2}
          />
        </g>
      )
    case 'circle':
      // Closed geometric ring, seamless.
      return (
        <g {...stroke}>
          <circle cx="24" cy="24" r="14" />
        </g>
      )
    case 'fracture':
      // Metal plate cracked, accent showing through the break.
      return (
        <g {...stroke}>
          <path d="M8 8H22L18 18L24 28L17 42H8Z" />
          <path d="M28 8H40V42H31L26 28L30 18L28 8Z" />
          <path className="oracle-glyph-hot" d="M23 8L19 18L25 28L18 42" strokeWidth={2} />
        </g>
      )
    case 'triangle':
      // Upward geometric frame.
      return (
        <g {...stroke}>
          <path d="M24 7L42 41H6Z" />
        </g>
      )
    case 'hum':
      // Faint vibration lines, almost invisible against the metal.
      return (
        <g {...stroke}>
          <path d="M10 24H38" opacity={0.28} />
          <path d="M8 14C14 10 20 10 24 14C28 18 34 18 40 14" opacity={0.5} />
          <path d="M8 19C14 15 20 15 24 19C28 23 34 23 40 19" opacity={0.42} />
          <path d="M8 29C14 25 20 25 24 29C28 33 34 33 40 29" opacity={0.42} />
          <path d="M8 34C14 30 20 30 24 34C28 38 34 38 40 34" opacity={0.5} />
        </g>
      )
    case 'coil':
      // Twisted metal under tension — a tight spring.
      return (
        <g {...stroke}>
          <path d="M16 8C28 8 32 12 32 16C32 20 16 20 16 24C16 28 32 28 32 32C32 36 28 40 16 40" />
          <path d="M16 8C20 10 16 14 24 16" strokeWidth={1.25} />
          <path d="M32 16C24 18 32 22 24 24" strokeWidth={1.25} />
          <path d="M16 24C24 26 16 30 24 32" strokeWidth={1.25} />
          <path d="M32 32C24 34 28 38 16 40" strokeWidth={1.25} />
        </g>
      )
    case 'gate':
      // Open rectangular frame (doorway, no threshold bar).
      return (
        <g {...stroke}>
          <path d="M8 42V6H40V42" />
          <path d="M14 42V14H34V42" />
        </g>
      )
    case 'residue':
      // Leftover metal dust, oxidation, faint marks.
      return (
        <g {...stroke}>
          <path d="M10 14H18" opacity={0.55} />
          <path d="M28 12L34 16" opacity={0.4} />
          <path d="M14 34L20 38" opacity={0.45} />
          <path d="M32 30H40" opacity={0.35} />
          <circle cx="12" cy="22" r="1.2" fill="currentColor" stroke="none" />
          <circle cx="18" cy="18" r="0.9" fill="currentColor" stroke="none" opacity={0.7} />
          <circle cx="22" cy="28" r="1.1" fill="currentColor" stroke="none" opacity={0.8} />
          <circle cx="30" cy="20" r="0.8" fill="currentColor" stroke="none" opacity={0.55} />
          <circle cx="36" cy="24" r="1.2" fill="currentColor" stroke="none" />
          <circle cx="34" cy="36" r="0.9" fill="currentColor" stroke="none" opacity={0.65} />
          <circle cx="16" cy="32" r="0.7" fill="currentColor" stroke="none" opacity={0.5} />
          <circle cx="26" cy="14" r="0.7" fill="currentColor" stroke="none" opacity={0.45} />
          <circle cx="24" cy="36" r="1" fill="currentColor" stroke="none" opacity={0.7} />
          <circle cx="8" cy="30" r="0.6" fill="currentColor" stroke="none" opacity={0.4} />
          <circle cx="40" cy="16" r="0.6" fill="currentColor" stroke="none" opacity={0.4} />
        </g>
      )
    case 'mirror':
      // Reflective plate with slightly distorted reflection lines.
      return (
        <g {...stroke}>
          <rect x="11" y="7" width="26" height="34" />
          <path d="M18 11C20 18 16 24 19 31C21 36 17 39 18 41" strokeWidth={1.35} />
          <path d="M24 11C26 17 22 25 25 32C27 37 23 39 24 41" strokeWidth={1.35} />
          <path d="M30 11C31 16 28 24 31 30C33 35 29 39 30 41" strokeWidth={1.35} />
        </g>
      )
    case 'mark':
      // Small, precise mXm monogram.
      return (
        <g {...stroke} strokeWidth={1.6}>
          <path d="M4 31V19L10 28L16 19V31" />
          <path d="M20 19L30 31M30 19L20 31" />
          <path d="M34 31V19L40 28L46 19V31" />
        </g>
      )
    default: {
      const _exhaustive: never = id
      return _exhaustive
    }
  }
}
