import { useCallback, useEffect, useRef, useState } from 'react'
import { phosphorRgba } from '../../lib/skin'
import { readStored, writeStored } from '../../hooks/usePersistentState'
import { lastVitalsReading, useVitalsSync } from '../../hooks/useVitalsSync'
import {
  addBpm,
  clampSyncBpm,
  difficultyFor,
  gapFor,
  ecgY,
  pulseTuning,
  type Difficulty,
} from '../../lib/pulseGame'
import { defibThump, flatlineBeep, primeSfx } from '../../lib/pulseSfx'
import { beatPhase } from '../../lib/beat'
import { getAudioElement, getPlayerState } from '../../lib/player'
import { TRACKS } from '../../data/album'

/**
 * PULSE: side-scrolling Flappy Bird style. A cyberpunk wireframe heart flaps through
 * gaps in grid-lattice walls. Every tap flashes an ECG heartbeat line across the screen.
 * The heart-rate readout (BPM) is the score and drives difficulty. One free SHIELD per run.
 */

const BEST_KEY = 'decoder:v1:pulse-best-bpm'

type Phase = 'ready' | 'play' | 'dead'
type Wall = { x: number; gapY: number; gap: number; passed: boolean; index: number; edgeDist: number }

function rng(seed: number) {
  let a = seed
  return () => {
    a = (a * 1664525 + 1013904223) >>> 0
    return a / 4294967296
  }
}

/** Music beat envelope 0..1 while the Decoder player is playing, else 0. Read-only on the player. */
function musicPulse(): number {
  const p = getPlayerState()
  const a = getAudioElement()
  if (!p.playing || !a) return 0
  const track = TRACKS[p.index]
  if (!track || !track.bpm) return 0
  const phase = beatPhase(a.currentTime, track.bpm, track.beatOffset)
  return (1 - phase) ** 3
}

/** Unit heart outline, sampled as a polyline. */
function heartPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
  ctx.beginPath()
  for (let i = 0; i <= 60; i++) {
    const t = (i / 60) * Math.PI * 2
    const x = 16 * Math.pow(Math.sin(t), 3)
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)
    const px = cx + (x / 16) * s
    const py = cy - (y / 16) * s
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
}

function drawHeart(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  angle: number,
  beat: number,
  shield: boolean,
  ghost: boolean,
  now: number,
) {
  const g = phosphorRgba
  ctx.save()
  if (ghost && Math.floor(now / 90) % 2 === 0) ctx.globalAlpha = 0.35
  ctx.translate(x, y)
  ctx.rotate(angle)
  const k = 1 + beat * 0.16
  ctx.scale(k, k)
  ctx.shadowColor = g(0.9)
  ctx.shadowBlur = 8 + beat * 16
  ctx.lineWidth = 1.8
  ctx.strokeStyle = g(1)
  heartPath(ctx, 0, 0, s)
  ctx.fillStyle = g(0.08 + beat * 0.18)
  ctx.fill()
  ctx.save()
  ctx.clip()
  ctx.lineWidth = 1
  ctx.strokeStyle = g(0.75)
  ctx.beginPath()
  ctx.moveTo(-s * 0.05, -s * 0.55)
  ctx.lineTo(-s * 0.05, -s * 0.15)
  ctx.lineTo(-s * 0.42, -s * 0.15)
  ctx.lineTo(-s * 0.42, s * 0.2)
  ctx.lineTo(-s * 0.12, s * 0.5)
  ctx.moveTo(s * 0.1, -s * 0.45)
  ctx.lineTo(s * 0.38, -s * 0.17)
  ctx.lineTo(s * 0.38, s * 0.05)
  ctx.lineTo(s * 0.05, s * 0.38)
  ctx.lineTo(s * 0.05, s * 0.8)
  ctx.stroke()
  for (const [nx, ny] of [
    [-0.42, -0.15],
    [0.38, 0.05],
    [0.05, 0.38],
  ] as const) {
    ctx.fillStyle = g(0.95)
    ctx.fillRect(nx * s - 1.6, ny * s - 1.6, 3.2, 3.2)
  }
  ctx.strokeStyle = g(1)
  ctx.lineWidth = 1.3
  ctx.beginPath()
  const pts: [number, number][] = [
    [-0.6, 0.05],
    [-0.3, 0.05],
    [-0.2, -0.1],
    [-0.08, 0.25],
    [0.05, -0.4],
    [0.18, 0.1],
    [0.3, 0.05],
    [0.6, 0.05],
  ]
  pts.forEach(([px, py], i) => (i ? ctx.lineTo(px * s, py * s) : ctx.moveTo(px * s, py * s)))
  ctx.stroke()
  ctx.restore()
  ctx.lineWidth = 0.8
  ctx.strokeStyle = g(0.5)
  heartPath(ctx, 0, 0, s * 0.86)
  ctx.stroke()
  ctx.restore()

  if (shield) {
    ctx.save()
    ctx.strokeStyle = g(0.55)
    ctx.lineWidth = 1
    ctx.setLineDash([4, 4])
    ctx.beginPath()
    ctx.arc(x, y, s * 1.55, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }
}

export function PulseGame() {
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [phase, setPhase] = useState<Phase>('ready')
  const [wallsPassed, setWallsPassed] = useState(0)
  const [bpm, setBpmState] = useState(pulseTuning.baseBpm)
  const [best, setBest] = useState(() =>
    Math.max(pulseTuning.baseBpm, readStored<number>(BEST_KEY, 0, (v): v is number => typeof v === 'number' && Number.isFinite(v))),
  )
  const [shieldOn, setShieldOn] = useState(true)
  const [syncBpm, setSyncBpm] = useState<number | null>(null)
  const [syncSource, setSyncSource] = useState<'last' | 'scan' | null>(null)
  const [lastReading] = useState(lastVitalsReading)
  const tapRef = useRef<() => void>(() => {})
  const startBpmRef = useRef(pulseTuning.baseBpm)
  const syncingRef = useRef(false)

  const onLocked = useCallback((b: number) => {
    const v = clampSyncBpm(b)
    setSyncBpm(v)
    setSyncSource('scan')
    startBpmRef.current = v
    setBpmState(v)
  }, [])
  const sync = useVitalsSync(onLocked)
  syncingRef.current = sync.status === 'starting' || sync.status === 'scanning'

  useEffect(() => {
    if (syncSource === 'scan') sync.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncSource])

  const useLast = () => {
    if (lastReading == null) return
    const v = clampSyncBpm(lastReading)
    setSyncBpm(v)
    setSyncSource('last')
    startBpmRef.current = v
    setBpmState(v)
  }
  const clearSync = () => {
    setSyncBpm(null)
    setSyncSource(null)
    startBpmRef.current = pulseTuning.baseBpm
    setBpmState(pulseTuning.baseBpm)
  }

  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    let W = 0
    let H = 0
    let dpr = 1
    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1)
      W = wrap.clientWidth
      H = wrap.clientHeight
      canvas.width = Math.round(W * dpr)
      canvas.height = Math.round(H * dpr)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(wrap)

    let st: Phase = 'ready'
    const hx = () => W * 0.28
    let y = 0
    let vy = 0
    let rot = 0
    let scroll = 0
    let passed = 0
    let bpmNow = startBpmRef.current
    let shield = true
    let ghost = false // invulnerable after the free shield hit, until that wall is passed
    let walls: Wall[] = []
    let spawned = 0
    let ecgAt = -1e9
    let adrenalineAt = -1e9
    let shieldAt = -1e9
    let joltAt = -1e9
    let deadAt = 0
    let rand = rng(1)

    const setBpm = (v: number) => {
      bpmNow = v
      setBpmState(Math.round(v))
    }

    const diff = (): Difficulty => difficultyFor(bpmNow, spawned)

    const addWall = () => {
      const d = diff()
      const last = walls[walls.length - 1]
      const x = last ? last.x + d.spacing : W * 0.9 + d.spacing * 0.4
      const gap = gapFor(bpmNow, spawned, H)
      const margin = 28 + gap / 2
      let gapY: number
      if (spawned < pulseTuning.easyWalls) {
        // early walls: huge gap centred around the heart's cruising band
        const lo = gap / 2 + 6
        const hi = H - gap / 2 - 6
        gapY = Math.min(Math.max(H * 0.48 + (rand() - 0.5) * 30, lo), Math.max(lo, hi))
      } else {
        gapY = margin + rand() * Math.max(1, H - 2 * margin)
      }
      walls.push({ x, gapY, gap, passed: false, index: spawned, edgeDist: Infinity })
      spawned += 1
    }

    const reset = () => {
      rand = rng((Date.now() & 0xffff) + 3)
      // The first layout pass can run before the field has a size; use the DOM size.
      if (!W || !H) {
        W = wrap.clientWidth
        H = wrap.clientHeight
      }
      y = H * 0.45
      vy = 0
      rot = 0
      passed = 0
      spawned = 0
      shield = true
      ghost = false
      walls = []
      for (let i = 0; i < 3; i++) addWall()
      setWallsPassed(0)
      setShieldOn(true)
      setBpm(startBpmRef.current)
    }
    reset()

    const die = () => {
      st = 'dead'
      deadAt = performance.now()
      setPhase('dead')
      flatlineBeep()
      setBest((b) => {
        const nb = Math.max(b, Math.round(bpmNow))
        if (nb !== b) writeStored(BEST_KEY, nb)
        return nb
      })
    }

    /** Returns true if the hit was absorbed by the free shield. */
    const hit = (_why: string): boolean => {
      if (ghost) return true
      if (shield) {
        shield = false
        ghost = true
        shieldAt = performance.now()
        setShieldOn(false)
        return true
      }
      die()
      return false
    }

    tapRef.current = () => {
      if (syncingRef.current) return
      const now = performance.now()
      primeSfx()
      if (st === 'dead') {
        if (now - deadAt < 700) return
        reset()
        st = 'ready'
        setPhase('ready')
        joltAt = now
        defibThump()
        ecgAt = now
        return
      }
      ecgAt = now
      if (st === 'ready') {
        st = 'play'
        setPhase('play')
        reset()
      }
      vy = -pulseTuning.flapVelocity
    }

    let raf = 0
    let last = performance.now()
    const R = pulseTuning.heartRadius
    const loop = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000)
      last = now
      
      if (st === 'play') {
        const d = difficultyFor(bpmNow, 99)
        vy = Math.min(pulseTuning.maxFall, vy + pulseTuning.gravity * dt)
        y += vy * dt
        scroll += d.speed * dt
        for (const w of walls) {
          w.x -= d.speed * dt
          const halfW = pulseTuning.wallWidth / 2
          const top = w.gapY - w.gap / 2
          const bot = w.gapY + w.gap / 2
          const overlapX = Math.abs(hx() - w.x) < halfW + R
          if (overlapX) {
            const dTop = y - R - top
            const dBot = bot - (y + R)
            w.edgeDist = Math.min(w.edgeDist, dTop, dBot)
            if (dTop < 0 || dBot < 0) {
              if (!hit('wall')) break
              // shield absorbed it: nudge back into the gap
              y = Math.min(bot - R - 2, Math.max(top + R + 2, y))
              vy = 0
            }
          }
          if (!w.passed && w.x + halfW < hx() - R) {
            w.passed = true
            ghost = false
            passed += 1
            setWallsPassed(passed)
            let next = addBpm(bpmNow, pulseTuning.bpmPerWall)
            const near = w.gap * pulseTuning.adrenalineFrac
            if (w.edgeDist < near) {
              next = addBpm(next, pulseTuning.adrenalineBonus)
              adrenalineAt = now
            }
            setBpm(next)
          }
        }
        if (y + R > H) {
          y = H - R
          if (!hit('floor')) {
            /* dead */
          } else {
            vy = -pulseTuning.flapVelocity * 0.8
          }
        }
        if (y - R < 0) {
          y = R
          vy = Math.max(vy, 0)
        }
        while (walls.length && walls[0]!.x < -pulseTuning.wallWidth) walls.shift()
        while (walls.length < 4) addWall()
        const target = Math.max(-0.5, Math.min(1.2, vy / 600))
        rot += (target - rot) * Math.min(1, dt * 10)
      } else if (st === 'ready') {
        y = H * 0.45 + Math.sin(now / 320) * 7
        scroll += 30 * dt
      }
      draw(now)
      raf = requestAnimationFrame(loop)
    }

    const draw = (now: number) => {
      const g = phosphorRgba
      const music = musicPulse()
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.fillStyle = '#000'
      ctx.fillRect(0, 0, W, H)
      ctx.shadowColor = g(0.9)
      ctx.lineCap = 'butt'

      // background grid drifting left
      const cell = 36
      ctx.lineWidth = 1
      ctx.strokeStyle = g(0.08 + music * 0.1)
      ctx.beginPath()
      const off = scroll % cell
      for (let x = -off; x < W + cell; x += cell) {
        ctx.moveTo(x, 0)
        ctx.lineTo(x, H)
      }
      for (let yy = 0; yy < H + cell; yy += cell) {
        ctx.moveTo(0, yy)
        ctx.lineTo(W, yy)
      }
      ctx.stroke()

      // grid-lattice walls
      const colW = pulseTuning.wallWidth
      for (const w of walls) {
        const x0 = w.x - colW / 2
        if (x0 > W + 10 || x0 + colW < -10) continue
        const top = w.gapY - w.gap / 2
        const bot = w.gapY + w.gap / 2
        for (const [y0, y1] of [
          [0, top],
          [bot, H],
        ] as const) {
          if (y1 <= y0) continue
          ctx.fillStyle = '#000'
          ctx.fillRect(x0, y0, colW, y1 - y0)
          ctx.save()
          ctx.beginPath()
          ctx.rect(x0, y0, colW, y1 - y0)
          ctx.clip()
          ctx.lineWidth = 1
          for (let yy = 0; yy < H + cell; yy += cell / 2) {
            ctx.strokeStyle = g(0.45 + music * 0.3)
            ctx.beginPath()
            ctx.moveTo(x0, yy)
            ctx.lineTo(x0 + colW, yy)
            ctx.stroke()
          }
          for (let c = 0; c <= 3; c++) {
            const xx = x0 + (colW * c) / 3
            ctx.strokeStyle = g((c === 0 || c === 3 ? 1 : 0.55) * (0.85 + music * 0.15))
            ctx.lineWidth = c === 0 || c === 3 ? 1.6 : 1
            ctx.beginPath()
            ctx.moveTo(xx, y0)
            ctx.lineTo(xx, y1)
            ctx.stroke()
          }
          // fracture cracks
          ctx.strokeStyle = g(0.6)
          ctx.lineWidth = 1
          const seed = Math.round(w.gapY) + (y0 === 0 ? 1 : 2)
          let cxp = x0 + 6 + ((seed * 37) % Math.max(1, colW - 12))
          let cyp = y0 + 8
          ctx.beginPath()
          ctx.moveTo(cxp, cyp)
          for (let k = 0; k < 6 && cyp < y1; k++) {
            cxp += (((seed * (k + 3)) % 13) - 6) * 0.8
            cyp += 14 + ((seed * (k + 1)) % 9)
            ctx.lineTo(Math.max(x0 + 2, Math.min(x0 + colW - 2, cxp)), Math.min(y1, cyp))
          }
          ctx.stroke()
          ctx.restore()
          // rim where the wall meets the gap: bright, pulses with the music
          const edge = y0 === 0 ? y1 : y0
          ctx.shadowBlur = 10 + music * 14
          ctx.fillStyle = g(0.95)
          ctx.fillRect(x0 - 4, edge - 3, colW + 8, 6)
          ctx.shadowBlur = 0
        }
      }

      // the heart
      const beat = Math.max(Math.max(0, 1 - (now - ecgAt) / 260), music)
      drawHeart(ctx, hx(), y, 21, rot, beat, shield && st !== 'dead', ghost, now)

      // ECG line across the whole screen on every tap (and a jolt on restart)
      const age = (now - ecgAt) / 1000
      const dur = 0.65
      const baseY = H * 0.5
      const amp = H * 0.17
      if (st !== 'dead' && age < dur) {
        const a = Math.pow(1 - age / dur, 1.2)
        ctx.save()
        ctx.strokeStyle = g(Math.min(1, a + music * 0.3))
        ctx.lineWidth = 2.6
        ctx.shadowColor = g(a)
        ctx.shadowBlur = 22 + music * 10
        ctx.beginPath()
        for (let x = 0; x <= W; x += 2) {
          const yy = baseY + ecgY(x / W) * amp
          if (x === 0) ctx.moveTo(x, yy)
          else ctx.lineTo(x, yy)
        }
        ctx.stroke()
        ctx.restore()
      }

      // FLATLINE
      if (st === 'dead') {
        const a = Math.min(1, (now - deadAt) / 250)
        ctx.save()
        ctx.strokeStyle = g(0.9 * a)
        ctx.lineWidth = 2.4
        ctx.shadowColor = g(0.8)
        ctx.shadowBlur = 14
        ctx.beginPath()
        ctx.moveTo(0, baseY)
        ctx.lineTo(W, baseY)
        ctx.stroke()
        ctx.restore()
        ctx.save()
        ctx.textAlign = 'center'
        ctx.fillStyle = g(a)
        ctx.shadowColor = g(a)
        ctx.shadowBlur = 18
        ctx.font = '34px "Share Tech Mono", ui-monospace, monospace'
        ctx.fillText('FLATLINE', W / 2, baseY - 26)
        ctx.restore()
      }

      // callouts
      const callout = (text: string, at: number, life: number, yy: number, size = 22) => {
        const t = (now - at) / 1000
        if (t < 0 || t > life) return
        const a = 1 - t / life
        ctx.save()
        ctx.textAlign = 'center'
        ctx.font = `${size}px "Share Tech Mono", ui-monospace, monospace`
        ctx.fillStyle = g(a)
        ctx.shadowColor = g(a)
        ctx.shadowBlur = 16
        ctx.fillText(text, W / 2, yy - t * 18)
        ctx.restore()
      }
      callout('ADRENALINE', adrenalineAt, 1.1, H * 0.3)
      callout('SHIELD USED', shieldAt, 1.1, H * 0.22, 16)
      const jt = (now - joltAt) / 1000
      if (jt >= 0 && jt < 0.45) {
        ctx.fillStyle = g(0.35 * (1 - jt / 0.45))
        ctx.fillRect(0, 0, W, H)
        callout('CLEAR', joltAt, 0.9, H * 0.3, 28)
      }
    }
    raf = requestAnimationFrame(loop)

    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'Enter') {
        e.preventDefault()
        if (!e.repeat) tapRef.current()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  const syncing = sync.status === 'starting' || sync.status === 'scanning'

  return (
    <div className="pulse-game">
      <div className="pulse-game-hud">
        <span className="pulse-game-bpm-big">
          <span aria-hidden="true">♥</span> {bpm} <small>BPM</small>
        </span>
        <span className="pulse-game-hud-side">
          <span>WALLS {String(wallsPassed).padStart(2, '0')}</span>
          <span>BEST {best} BPM</span>
          <span className={shieldOn ? 'pulse-game-shield' : 'pulse-game-shield is-used'}>
            {shieldOn ? 'SHIELD ●' : 'SHIELD ○'}
          </span>
        </span>
      </div>
      <div
        ref={wrapRef}
        className="pulse-game-field"
        role="button"
        tabIndex={0}
        aria-label="PULSE. Tap anywhere to flap."
        onPointerDown={(e) => {
          e.preventDefault()
          tapRef.current()
        }}
      >
        <canvas ref={canvasRef} className="pulse-game-canvas" />
        {phase === 'ready' ? (
          <div className="pulse-game-overlay">
            <p className="pulse-game-title">PULSE</p>
            <p>TAP ANYWHERE TO FLAP · 1 FREE SHIELD</p>
            {syncBpm != null ? (
              <p className="pulse-game-sync-ok">
                SYNCED {syncSource === 'scan' ? 'FROM VITALS' : 'FROM LAST VITALS READING'} · START {syncBpm} BPM{' '}
                <button type="button" className="pulse-game-link" onClick={clearSync}>
                  [RESET 60]
                </button>
              </p>
            ) : (
              <div className="pulse-game-sync">
                {!syncing ? (
                  <button
                    type="button"
                    className="pulse-game-btn"
                    onClick={() => {
                      void sync.start()
                    }}
                  >
                    ♥ SYNC VITALS
                  </button>
                ) : null}
                {lastReading != null && !syncing ? (
                  <button type="button" className="pulse-game-btn is-ghost" onClick={useLast}>
                    USE LAST READING {lastReading} BPM
                  </button>
                ) : null}
                {syncing ? (
                  <div className="pulse-game-scanning">
                    <p>
                      {sync.status === 'starting'
                        ? 'OPENING CAMERA…'
                        : sync.view.phase === 'nofinger'
                          ? 'COVER THE BACK CAMERA WITH YOUR FINGERTIP'
                          : `READING… ${Math.round(sync.view.progress * 100)}%`}
                    </p>
                    <button type="button" className="pulse-game-link" onClick={sync.stop}>
                      [CANCEL]
                    </button>
                  </div>
                ) : null}
                {sync.status === 'error' && sync.error ? <p className="pulse-game-err">{sync.error}</p> : null}
              </div>
            )}
            <p className="pulse-game-blink">TAP THE GRID TO START</p>
          </div>
        ) : null}
        {phase === 'dead' ? (
          <div className="pulse-game-overlay is-dead">
            <p>
              {bpm} BPM · BEST {best} BPM · WALLS {wallsPassed}
            </p>
            <p className="pulse-game-blink">TAP FOR A DEFIB JOLT TO RESTART</p>
          </div>
        ) : null}
        <video ref={sync.videoRef} className="pulse-game-video" muted playsInline aria-hidden="true" />
      </div>
    </div>
  )
}
