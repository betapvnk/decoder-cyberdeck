import { useEffect, useRef } from 'react'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { beatIndex } from '../lib/beat'
import { activeLine, vizBars } from '../lib/playlist'
import { getAudioElement } from '../lib/player'
import { phosphorRgba } from '../lib/skin'
import type { LyricLine } from '../data/album'

/**
 * Phosphor bars driven by currentTime and the lyric cues. It is procedural on purpose
 * (no AnalyserNode), so it never sits in the output path and lock-screen playback is safe.
 * Rendering stops while the page is hidden; the audio is never touched.
 */
export function Visualizer({
  playing,
  lyrics,
  bpm,
  beatOffset = 0,
}: {
  playing: boolean
  lyrics: readonly LyricLine[]
  bpm?: number
  beatOffset?: number
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const reduced = usePrefersReducedMotion()
  const live = useRef({ playing, lyrics, bpm, beatOffset })
  live.current = { playing, lyrics, bpm, beatOffset }

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const N = 32
    const shown = new Array<number>(N).fill(0)
    let raf = 0
    let last = 0
    let energy = 0
    let pulse = 0
    let lastLine = -2
    let lastTime = 0
    let lastBeat = -1

    const frame = (ts: number) => {
      raf = requestAnimationFrame(frame)
      if (document.hidden) return
      if (reduced && ts - last < 100) return
      const dt = Math.min(0.1, (ts - last) / 1000 || 0.016)
      last = ts
      const a = getAudioElement()
      const { playing: isPlaying, lyrics: lines, bpm: trackBpm, beatOffset: off } = live.current
      const t = a?.currentTime ?? 0
      const line = activeLine(lines, t)
      if (line !== lastLine && isPlaying && line >= 0 && Math.abs(t - lastTime) < 2) pulse = 1
      lastLine = line
      lastTime = t
      if (isPlaying && trackBpm && !reduced) {
        const idx = beatIndex(t, trackBpm, off)
        if (idx !== lastBeat) {
          if (lastBeat >= 0) pulse = Math.max(pulse, 0.85)
          lastBeat = idx
        }
      }
      pulse = Math.max(0, pulse - dt * 1.8)
      energy += ((isPlaying ? 1 : 0.08) - energy) * Math.min(1, dt * 4)
      const target = vizBars(N, t, pulse, energy)
      for (let i = 0; i < N; i += 1) {
        const k = target[i]! > shown[i]! ? 0.5 : 0.14
        shown[i] = shown[i]! + (target[i]! - shown[i]!) * k
      }

      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr)
        canvas.height = Math.round(h * dpr)
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      ctx.strokeStyle = phosphorRgba(0.18)
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(0, h - 0.5)
      ctx.lineTo(w, h - 0.5)
      ctx.stroke()
      const gap = 3
      const bw = (w - gap * (N - 1)) / N
      const seg = 4
      for (let i = 0; i < N; i += 1) {
        const bh = Math.max(2, shown[i]! * (h - 6))
        const x = i * (bw + gap)
        ctx.fillStyle = phosphorRgba(0.88)
        for (let y = h; y > h - bh; y -= seg + 1) {
          ctx.fillRect(x, y - seg, bw, seg)
        }
        ctx.fillStyle = phosphorRgba(1)
        ctx.fillRect(x, h - bh - 1, bw, 2)
      }
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [reduced])

  return <canvas ref={ref} className="tx-viz" aria-label={playing ? 'Visualizer, playing' : 'Visualizer, paused'} role="img" />
}
