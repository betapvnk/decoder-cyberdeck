/**
 * Locked geometric D logo used in the shared deck header.
 * Hand-built from the reference mark: a nested inner D, mid-height
 * gaps on both outer verticals, 45° chamfers, a dashed baseline,
 * and a center right-triangle.
 */
export function DLogo({ size = 36 }: { size?: number }) {
  return (
    <svg
      className="d-logo"
      width={size}
      height={size}
      viewBox="0 0 837 924"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <title>Decoder D</title>
      <g
        stroke="currentColor"
        strokeWidth={40}
        strokeLinecap="butt"
        strokeLinejoin="miter"
        strokeMiterlimit={8}
        fill="none"
      >
        {/* Outer upper: left post, top bar, TR chamfer, right post */}
        <path d="M102 374V78H596L744 226V374" />
        {/* Outer lower-left L: left post + inner bottom bar */}
        <path d="M102 452V688H436" />
        {/* Outer lower-right: right post, BR chamfer, right baseline dash */}
        <path d="M744 452V712L594 862H421" />
        {/* Mid baseline dash */}
        <path d="M209 862H358" />
        {/* Inner D: left post (open bottom), top bar, small TR chamfer, right post */}
        <path d="M246 532V260H552L592 300V603" />
      </g>
      {/* Inner D bottom-right chamfer, square (flat) end */}
      <polygon
        points="465,710 521,710 612,619 612,603 572,603"
        fill="currentColor"
      />
      {/* Center triangle: right angle at bottom-right */}
      <polygon points="370,524 458,524 458,446" fill="currentColor" />
      {/* Far-left baseline stub, lightly chamfered on the top-right */}
      <polygon
        points="72,888 122,888 122,838 116,832 72,832"
        fill="currentColor"
      />
    </svg>
  )
}
