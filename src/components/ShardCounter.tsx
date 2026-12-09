import { useWallet } from '../hooks/useWallet'

/** A small wireframe shard (diamond with a facet line). Inherits the phosphor colour. */
export function ShardGlyph({ size = 12 }: { size?: number }) {
  return (
    <svg className="shard-glyph" width={size} height={size} viewBox="0 0 12 12" aria-hidden="true">
      <path d="M6 .8 10.4 5 6 11.2 1.6 5Z" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1" />
      <path d="M1.6 5H10.4M6 .8 4.4 5 6 11.2 7.6 5Z" fill="none" stroke="currentColor" strokeWidth="0.7" strokeOpacity="0.8" />
    </svg>
  )
}

type Props = {
  /** Override the wallet balance (e.g. a price tag). */
  value?: number
  label?: boolean
  className?: string
}

/** Glyph icon plus the SHARDS balance. */
export function ShardCounter({ value, label = false, className = '' }: Props) {
  const wallet = useWallet()
  const n = value ?? wallet.shards
  return (
    <span className={`shard-counter ${className}`} role="status" aria-label={`${n} shards`}>
      <ShardGlyph />
      <b>{n}</b>
      {label ? <small>SHARDS</small> : null}
    </span>
  )
}
