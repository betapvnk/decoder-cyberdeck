import { useEffect, useMemo, useRef, useState } from 'react'
import { SAMPLE_RESIDUE } from '../../data/sample'
import { Button } from '../../components/ui/Button'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'

function makeGrid(seed: number): number[] {
  const { cols, rows } = SAMPLE_RESIDUE
  const cells = cols * rows
  const out = new Array<number>(cells)
  for (let i = 0; i < cells; i += 1) {
    const x = i % cols
    const y = Math.floor(i / cols)
    const cx = 3 + ((seed * 7) % 5)
    const cy = 2 + ((seed * 3) % 4)
    const d = Math.hypot(x - cx, y - cy)
    const blob = Math.exp(-((d / 2.6) ** 2))
    const noise = ((Math.sin(i * 12.9898 + seed) * 43758.5453) % 1 + 1) % 1
    out[i] = Math.min(1, blob * 0.85 + noise * 0.28)
  }
  return out
}

export function ResidueTool() {
  const reduced = usePrefersReducedMotion()
  const [seed, setSeed] = useState(1)
  const grid = useMemo(() => makeGrid(seed), [seed])
  const [revealed, setRevealed] = useState(SAMPLE_RESIDUE.cols * SAMPLE_RESIDUE.rows)
  const [scanning, setScanning] = useState(false)
  const scanRef = useRef(false)

  const peak = grid.reduce((a, b, i) => (b > (grid[a] ?? 0) ? i : a), 0)
  const peakVal = grid[peak] ?? 0
  const px = peak % SAMPLE_RESIDUE.cols
  const py = Math.floor(peak / SAMPLE_RESIDUE.cols)

  const startScan = () => {
    const next = seed + 1
    setSeed(next)
    if (reduced) {
      setRevealed(SAMPLE_RESIDUE.cols * SAMPLE_RESIDUE.rows)
      setScanning(false)
      return
    }
    setRevealed(0)
    setScanning(true)
  }

  useEffect(() => {
    if (!scanning) return
    scanRef.current = true
    let raf = 0
    let shown = 0
    let last = performance.now()
    const step = (now: number) => {
      if (!scanRef.current) return
      if (now - last >= 28) {
        last = now
        shown += SAMPLE_RESIDUE.cols
        if (shown >= grid.length) {
          setRevealed(grid.length)
          setScanning(false)
          return
        }
        setRevealed(shown)
      }
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => {
      scanRef.current = false
      cancelAnimationFrame(raf)
    }
  }, [scanning, grid.length])

  return (
    <div className="tool-body">
      <div
        className="residue-grid"
        style={{ gridTemplateColumns: `repeat(${SAMPLE_RESIDUE.cols}, 1fr)` }}
        role="img"
        aria-label="Residual energy heatmap"
      >
        {grid.map((v, i) => (
          <span
            key={`${seed}-${i}`}
            className={i === peak && revealed > i ? 'residue-cell is-peak' : 'residue-cell'}
            style={{
              opacity: i < revealed ? 0.2 + v * 0.8 : 0.06,
              background: i < revealed ? `rgba(57,255,20,${0.08 + v * 0.75})` : 'transparent',
            }}
          />
        ))}
      </div>
      <p className="tool-status">
        {scanning
          ? 'scanning residual field...'
          : `peak ${peakVal.toFixed(2)} at ${px},${py}  ·  ${SAMPLE_RESIDUE.cols}×${SAMPLE_RESIDUE.rows}`}
      </p>
      <Button onClick={startScan} disabled={scanning}>
        SCAN
      </Button>
    </div>
  )
}
