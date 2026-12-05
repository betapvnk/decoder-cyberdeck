/**
 * PLACEHOLDER geometric D logo.
 * Replace this SVG with the locked stylized D from the reference screens
 * before treating header chrome as final.
 */
export function DLogo({ size = 36 }: { size?: number }) {
  return (
    <svg
      className="d-logo"
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <title>Decoder D (placeholder)</title>
      <rect
        x="1.2"
        y="1.2"
        width="33.6"
        height="33.6"
        stroke="currentColor"
        strokeWidth="1.2"
      />
      <path
        d="M9 7.5h11.4L27 14.2v7.6L20.4 28.5H9V7.5zm3.3 3.2v14.6h6.7l4.7-4.7v-5.2l-4.7-4.7H12.3z"
        fill="currentColor"
      />
    </svg>
  )
}
