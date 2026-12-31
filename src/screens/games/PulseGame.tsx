import { useCallback, useEffect, useRef, useState } from 'react'
import { phosphorRgba } from '../../lib/skin'
import { readStored, writeStored } from '../../hooks/usePersistentState'
import { lastVitalsReading, useVitalsSync } from '../../hooks/useVitalsSync'
import {
  addBpm,
  clampSyncBpm,
  difficultyFor,
  ecgY,
  pulseTuning,
} from '../../lib/pulseGame'
import { defibThump, flatlineBeep, powerChime, primeSfx, shardBlip, shieldBreak } from '../../lib/pulseSfx'
import {
  absorbHit, applyPickup, freshPower, magnetPull, planWall, POWER_LABEL, powerTuning, scrollScale, tickPower, timerFrac,
  type PowerKind, type PowerState,
} from '../../lib/pulsePowerups'
import { ECONOMY, type HeartStyle } from '../../data/shop'
import { earnShards, payRunBonus, useWallet } from '../../hooks/useWallet'
import { useDeckRoute } from '../../hooks/useDeckRoute'
import { ShardCounter, ShardGlyph } from '../../components/ShardCounter'
import { drawHeart, drawPowerGlyph, drawPowerPickup, drawShard, drawShieldRing } from './pulseDraw'
import { beatPhase } from '../../lib/beat'
import { getAudioElement, getPlayerState } from '../../lib/player'
import { TRACKS } from '../../data/album'
import { grantPulseUnlocks, resetPulseUnlocksForDebug, unlockTitle } from '../../hooks/useProgress'
import { PULSE_BEST_KEY } from '../../lib/pulseRewards'
import { ARCHIVE_FOCUS_KEY } from '../../lib/playlist'

/**
 * PULSE: side-scrolling Flappy Bird style. A cyberpunk wireframe heart flaps through
 * gaps in grid-lattice walls. Every tap flashes an ECG heartbeat line across the screen.
 * The heart-rate readout (BPM) is the score and drives difficulty. Three lives per run; a crash respawns just before the wall you hit.
 */

const BEST_KEY = PULSE_BEST_KEY
const REWARD_GUARD_MS = 900


type Phase = 'ready' | 'play' | 'down' | 'over'
type Wall = { x: number; gapY: number; gap: number; passed: boolean; index: number; edgeDist: number }
type Pickup = { kind: 'shard' | PowerKind; x: number; y: number }
type RunInfo = { picked: number; bonus: number; walls: number }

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

/** Three wireframe hearts for lives. */
function Lives({ left, big = false }: { left: number; big?: boolean }) {
  return (
    <span className={`pulse-game-lives ${big ? 'is-big' : ''}`} aria-label={`${left} lives left`}>
      {Array.from({ length: pulseTuning.lives }, (_, i) => (
        <svg key={i} viewBox="0 0 24 22" className={i < left ? 'is-on' : 'is-off'} aria-hidden="true">
          <path
            d="M12 20.5C6 16.2 1.5 12.6 1.5 7.6 1.5 4.2 4 1.8 7.1 1.8c2 0 3.8 1 4.9 2.7 1.1-1.7 2.9-2.7 4.9-2.7 3.1 0 5.6 2.4 5.6 5.8 0 5-4.5 8.6-10.5 12.9z"
            fill={i < left ? 'currentColor' : 'none'}
            fillOpacity={i < left ? 0.35 : 0}
            stroke="currentColor"
            strokeWidth={1.6}
          />
        </svg>
      ))}
    </span>
  )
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
  const [livesState, setLivesState] = useState(pulseTuning.lives)
  const [syncBpm, setSyncBpm] = useState<number | null>(null)
  const [syncSource, setSyncSource] = useState<'last' | 'scan' | null>(null)
  const [lastReading] = useState(lastVitalsReading)
  const wallet = useWallet()
  const { navigate } = useDeckRoute()
  const heartRef = useRef<HeartStyle>('default')
  heartRef.current = wallet.heart as HeartStyle
  const [runPicked, setRunPicked] = useState(0)
  const [runInfo, setRunInfo] = useState<RunInfo | null>(null)
  const [reward, setReward] = useState<string | null>(null)
  const [debug] = useState(() => window.location.search.includes('pulsedbg'))
  const rewardShownAt = useRef(0)
  const resumeRef = useRef<() => void>(() => {})
  const debugRef = useRef<{ arm: () => void; trigger: () => boolean; reset: () => void } | null>(null)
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
    let lives = pulseTuning.lives
    let invulnUntil = 0 // respawn grace: invulnerable and blinking until this time
    let frozenUntil = 0 // respawn: world frozen (heart still floats) until this time
    let crashWall: Wall | null = null
    let crashFloor = false
    let walls: Wall[] = []
    let spawned = 0
    let ecgAt = -1e9
    let adrenalineAt = -1e9
    let joltAt = -1e9
    let deadAt = 0
    let rewardPausedAt: number | null = null
    let rand = rng(1)
    // power-ups and SHARDS
    let power: PowerState = freshPower(true)
    let pickups: Pickup[] = []
    let lastPower = -Infinity
    let picked = 0
    let bonusPaid = false
    let gapScale = 1
    let shieldBreakAt = -1e9
    let pickupFx: { kind: 'shard' | PowerKind; at: number; x: number; y: number } | null = null
    const pops: { at: number; x: number; y: number }[] = []
    const flashes: { text: string; at: number }[] = []

    const setBpm = (v: number) => {
      bpmNow = v
      setBpmState(Math.round(v))
    }

    const addWall = () => {
      const d = difficultyFor(spawned, H)
      const last = walls[walls.length - 1]
      const x = last ? last.x + d.spacing : W * 0.9 + d.spacing * 0.4
      const gap = d.gap
      const margin = 28 + gap / 2
      // keep gaps around the heart's cruising band early, wander more later
      const centre = H * 0.48
      const spread = Math.max(0, H - 2 * margin)
      const wander = 0.15 + 0.85 * d.level
      const gapY = Math.min(H - margin, Math.max(margin, centre + (rand() - 0.5) * spread * wander))
      walls.push({ x, gapY, gap, passed: false, index: spawned, edgeDist: Infinity })
      // something floating in the gap: usually nothing, sometimes a SHARD, now and then a power-up
      const plan = planWall(spawned, lastPower, rand)
      if (plan.power) {
        lastPower = spawned
        pickups.push({ kind: plan.power, x, y: gapY + (rand() - 0.5) * gap * 0.3 })
      } else if (plan.shard) {
        pickups.push({ kind: 'shard', x, y: gapY + (rand() - 0.5) * gap * 0.5 })
      }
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
      lives = pulseTuning.lives
      invulnUntil = 0
      frozenUntil = 0
      crashWall = null
      walls = []
      pickups = []
      lastPower = -Infinity
      power = freshPower(true) // one free shield at the start of every run
      gapScale = 1
      picked = 0
      bonusPaid = false
      setRunPicked(0)
      setRunInfo(null)
      for (let i = 0; i < 3; i++) addWall()
      setWallsPassed(0)
      setLivesState(pulseTuning.lives)
      setBpm(startBpmRef.current)
    }
    reset()
    grantPulseUnlocks(readStored<unknown>(BEST_KEY, null))

    /** Pay the per-run SHARDS bonus once (game over, or leaving mid-run). */
    const finishRun = () => {
      if (bonusPaid) return
      bonusPaid = true
      const bonus = payRunBonus(passed)
      setRunInfo({ picked, bonus, walls: passed })
    }

    const die = (wall: Wall | null, floor = false) => {
      lives -= 1
      crashWall = wall
      crashFloor = floor
      setLivesState(Math.max(0, lives))
      st = lives > 0 ? 'down' : 'over'
      deadAt = performance.now()
      setPhase(st)
      if (st === 'over') finishRun()
      flatlineBeep()
      setBest((b) => {
        const nb = Math.max(b, Math.round(bpmNow))
        if (nb !== b) writeStored(BEST_KEY, nb)
        return nb
      })
    }

    /** Save a newly reached PULSE reward at once and pause the run to show it. */
    const checkReward = () => {
      if (st !== 'play' || rewardPausedAt != null) return
      const newly = grantPulseUnlocks(bpmNow)
      if (!newly.length) return
      const saved = readStored<number>(BEST_KEY, 0, (v): v is number => typeof v === 'number' && Number.isFinite(v))
      const value = Math.max(Math.round(bpmNow), saved)
      writeStored(BEST_KEY, value)
      setBest((b) => Math.max(b, value))
      const now = performance.now()
      rewardPausedAt = now
      rewardShownAt.current = now
      setReward(newly[0]!)
      powerChime()
    }

    resumeRef.current = () => {
      if (rewardPausedAt == null) return
      const now = performance.now()
      if (now - rewardPausedAt < REWARD_GUARD_MS) return
      const elapsed = now - rewardPausedAt
      if (invulnUntil > rewardPausedAt) invulnUntil += elapsed
      ecgAt += elapsed
      adrenalineAt += elapsed
      joltAt += elapsed
      shieldBreakAt += elapsed
      if (pickupFx) pickupFx.at += elapsed
      for (const f of flashes) f.at += elapsed
      for (const pp of pops) pp.at += elapsed
      rewardPausedAt = null
      last = now
      // Give the player a moment to get their thumb back on the field.
      vy = -pulseTuning.flapVelocity * 0.5
      frozenUntil = now + 700
      invulnUntil = Math.max(invulnUntil, now + 1400)
      setReward(null)
    }

    /** Crash. Returns true if the heart was invulnerable (respawn grace). */
    const hit = (wall: Wall | null, floor = false): boolean => {
      const now = performance.now()
      if (now < invulnUntil) return true
      const r = absorbHit(power)
      if (r.absorbed) {
        // the shield eats the hit and breaks; a short ghost window lets the heart slip past the wall
        power = r.power
        shieldBreakAt = now
        invulnUntil = now + 1500
        flashes.push({ text: 'SHIELD BREAK', at: now })
        shieldBreak()
        return true
      }
      die(wall, floor)
      return false
    }

    /** Respawn just before the wall we crashed into, keeping BPM, walls and difficulty. */
    const respawn = (now: number) => {
      const halfW = pulseTuning.wallWidth / 2
      // the wall to face: the one we hit, else the next one ahead (or overlapping)
      let target = crashWall && walls.includes(crashWall) ? crashWall : null
      if (!target && !crashFloor) {
        target = walls.filter((w) => w.x + halfW >= hx() - pulseTuning.heartRadius).sort((a, b) => a.x - b.x)[0] ?? null
      }
      // drop walls already behind us
      walls = walls.filter((w) => w.x + halfW >= hx() - pulseTuning.heartRadius || w === target)
      if (target) {
        const want = hx() + pulseTuning.wallWidth / 2 + pulseTuning.heartRadius + 150
        const shift = want - target.x
        if (shift > 0) for (const w of walls) w.x += shift
        y = Math.min(H - pulseTuning.heartRadius - 4, Math.max(pulseTuning.heartRadius + 4, target.gapY))
      } else {
        y = H * 0.6
      }
      vy = 0
      rot = 0
      crashWall = null
      crashFloor = false
      frozenUntil = now + 700
      invulnUntil = now + 1700
    }

    tapRef.current = () => {
      if (syncingRef.current || rewardPausedAt != null) return
      const now = performance.now()
      primeSfx()
      if (st === 'down') {
        if (now - deadAt < 600) return
        respawn(now)
        st = 'play'
        setPhase('play')
        joltAt = now
        defibThump()
        ecgAt = now
        return
      }
      if (st === 'over') {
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
      if (rewardPausedAt != null) {
        // Resize clears the canvas; drawing at the paused time keeps the frozen frame.
        draw(rewardPausedAt)
        raf = requestAnimationFrame(loop)
        return
      }

      if (st === 'play') {
        const d = difficultyFor(passed, H)
        const frozen = now < frozenUntil
        if (!frozen) {
          vy = Math.min(pulseTuning.maxFall, vy + pulseTuning.gravity * dt)
          y += vy * dt
          power = tickPower(power, dt)
        }
        // SLOW-MO eases the scroll; WIDE GAP eases every gap open
        const dx = frozen ? 0 : d.speed * scrollScale(power) * dt
        gapScale += ((power.wide > 0 ? powerTuning.wideScale : 1) - gapScale) * Math.min(1, dt * 6)
        scroll += dx
        for (const w of walls) {
          w.x -= dx
          const halfW = pulseTuning.wallWidth / 2
          const top = w.gapY - (w.gap * gapScale) / 2
          const bot = w.gapY + (w.gap * gapScale) / 2
          const overlapX = Math.abs(hx() - w.x) < halfW + R
          if (overlapX) {
            const dTop = y - R - top
            const dBot = bot - (y + R)
            w.edgeDist = Math.min(w.edgeDist, dTop, dBot)
            if (dTop < 0 || dBot < 0) {
              if (!hit(w)) break
            }
          }
          if (!w.passed && w.x + halfW < hx() - R) {
            w.passed = true
            passed += 1
            setWallsPassed(passed)
            let next = addBpm(bpmNow, pulseTuning.bpmPerWall)
            const near = w.gap * pulseTuning.adrenalineFrac
            if (w.edgeDist < near) {
              next = addBpm(next, pulseTuning.adrenalineBonus)
              adrenalineAt = now
            }
            setBpm(next)
            checkReward()
            if (rewardPausedAt != null) break
          }
        }
        if (rewardPausedAt != null) {
          draw(rewardPausedAt)
          raf = requestAnimationFrame(loop)
          return
        }
        // SHARDS and power-ups
        for (const p of pickups) {
          p.x -= dx
          if (p.kind === 'shard' && power.magnet > 0) {
            const m = magnetPull(p.x, p.y, hx(), y, dt)
            p.x = m.x
            p.y = m.y
          }
        }
        for (let i = pickups.length - 1; i >= 0; i--) {
          const p = pickups[i]!
          if (p.x < -40) {
            pickups.splice(i, 1)
            continue
          }
          if (Math.hypot(p.x - hx(), p.y - y) > R + (p.kind === 'shard' ? 11 : 20)) continue
          pickups.splice(i, 1)
          pickupFx = { kind: p.kind, at: now, x: p.x, y: p.y }
          if (p.kind === 'shard') {
            picked += 1
            setRunPicked(picked)
            earnShards(ECONOMY.pulsePickup)
            pops.push({ at: now, x: hx(), y })
            shardBlip()
          } else {
            power = applyPickup(power, p.kind)
            flashes.push({ text: POWER_LABEL[p.kind], at: now })
            powerChime()
          }
        }
        if (y + R > H) {
          y = H - R
          if (hit(null, true)) vy = -pulseTuning.flapVelocity * 0.8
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
        const top = w.gapY - (w.gap * gapScale) / 2
        const bot = w.gapY + (w.gap * gapScale) / 2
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

      // SHARDS and power-ups floating in the gaps
      for (const p of pickups) {
        if (p.x < -30 || p.x > W + 30) continue
        if (p.kind === 'shard') drawShard(ctx, p.x, p.y + Math.sin(now / 300 + p.x * 0.05) * 2, 9, 0.95, now / 380 + p.x * 0.03)
        else drawPowerPickup(ctx, p.kind, p.x, p.y, now)
      }

      // the heart (and the shield ring round it)
      const beat = Math.max(Math.max(0, 1 - (now - ecgAt) / 260), music)
      drawHeart(ctx, hx(), y, 21, rot, beat, now < invulnUntil && st === 'play', now, heartRef.current)
      if (power.shield && (st === 'play' || st === 'ready')) drawShieldRing(ctx, hx(), y, 21 * 0.85, now)
      const sb = (now - shieldBreakAt) / 450
      if (sb >= 0 && sb < 1) drawShieldRing(ctx, hx(), y, 21 * 0.85, now, sb)
      if (power.magnet > 0 && st === 'play') {
        ctx.save()
        ctx.strokeStyle = g(0.18 + 0.12 * Math.sin(now / 120))
        ctx.lineWidth = 1
        ctx.setLineDash([3, 6])
        ctx.beginPath()
        ctx.arc(hx(), y, powerTuning.magnetRadius, 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()
      }

      // ECG line across the whole screen on every tap (and a jolt on restart)
      const age = (now - ecgAt) / 1000
      const dur = 0.65
      const baseY = H * 0.5
      const amp = H * 0.17
      if (st === 'play' && age < dur) {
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
      if (st === 'down' || st === 'over') {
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

      // pickup flash: an expanding ring where it was grabbed, a faint screen flash, and a label
      if (pickupFx) {
        const ft = (now - pickupFx.at) / 1000
        if (ft >= 0 && ft < 0.4) {
          ctx.save()
          ctx.strokeStyle = g(1 - ft / 0.4)
          ctx.lineWidth = 2
          ctx.shadowColor = g(1)
          ctx.shadowBlur = 14
          ctx.beginPath()
          ctx.arc(hx(), y, 14 + ft * 110, 0, Math.PI * 2)
          ctx.stroke()
          if (pickupFx.kind !== 'shard') {
            ctx.fillStyle = g(0.16 * (1 - ft / 0.4))
            ctx.fillRect(0, 0, W, H)
          }
          ctx.restore()
        }
      }
      for (let i = flashes.length - 1; i >= 0; i--) {
        if ((now - flashes[i]!.at) / 1000 > 1.3) flashes.splice(i, 1)
      }
      flashes.forEach((f, i) => callout(f.text, f.at, 1.3, H * 0.2 + i * 30, 24))
      for (let i = pops.length - 1; i >= 0; i--) {
        const pp = pops[i]!
        const pt = (now - pp.at) / 1000
        if (pt > 0.7) {
          pops.splice(i, 1)
          continue
        }
        ctx.save()
        ctx.font = '14px "Share Tech Mono", ui-monospace, monospace'
        ctx.textAlign = 'center'
        ctx.fillStyle = g(1 - pt / 0.7)
        ctx.shadowColor = g(1)
        ctx.shadowBlur = 8
        ctx.fillText(`+${ECONOMY.pulsePickup}`, pp.x + 4, pp.y - 24 - pt * 30)
        ctx.restore()
      }

      // HUD timer bars (top-left of the field): one row per power-up that is up
      {
        let row = 0
        const rowH = 20
        const bar = (kind: PowerKind, frac: number, text: string) => {
          const by = 12 + row * rowH
          drawPowerGlyph(ctx, kind, 18, by + 7, 8, 1)
          ctx.save()
          ctx.font = '9px "Share Tech Mono", ui-monospace, monospace'
          ctx.textAlign = 'left'
          ctx.fillStyle = g(0.95)
          ctx.shadowColor = g(0.8)
          ctx.shadowBlur = 6
          ctx.fillText(text, 34, by + 5)
          ctx.shadowBlur = 0
          ctx.strokeStyle = g(0.7)
          ctx.lineWidth = 1
          ctx.strokeRect(34.5, by + 8.5, 84, 5)
          ctx.fillStyle = g(0.95)
          ctx.fillRect(36, by + 10, 81 * frac, 2)
          ctx.restore()
          row += 1
        }
        if (st !== 'ready') {
          if (power.shield) bar('shield', 1, 'SHIELD ARMED')
          if (power.slow > 0) bar('slow', timerFrac(power, 'slow'), `SLOW-MO ${power.slow.toFixed(1)}S`)
          if (power.magnet > 0) bar('magnet', timerFrac(power, 'magnet'), `MAGNET ${power.magnet.toFixed(1)}S`)
          if (power.wide > 0) bar('wide', timerFrac(power, 'wide'), `WIDE GAP ${power.wide.toFixed(1)}S`)
        }
      }
      const jt = (now - joltAt) / 1000
      if (jt >= 0 && jt < 0.45) {
        ctx.fillStyle = g(0.35 * (1 - jt / 0.45))
        ctx.fillRect(0, 0, W, H)
        callout('CLEAR', joltAt, 0.9, H * 0.3, 28)
      }
    }
    raf = requestAnimationFrame(loop)

    const onKey = (e: KeyboardEvent) => {
      if (rewardPausedAt != null) return
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'Enter') {
        e.preventDefault()
        if (!e.repeat) tapRef.current()
      }
    }
    window.addEventListener('keydown', onKey)

    // Debug hook for headless checks: open the page with ?pulsedbg
    if (window.location.search.includes('pulsedbg')) {
      const debugStart = () => {
        if (st !== 'play') {
          reset()
          st = 'play'
          setPhase('play')
          vy = -pulseTuning.flapVelocity
        }
      }
      debugRef.current = {
        arm: () => {
          if (rewardPausedAt != null) return
          debugStart()
          setBpm(pulseTuning.bpmCap - pulseTuning.bpmPerWall)
        },
        trigger: () => {
          if (rewardPausedAt != null) return false
          debugStart()
          setBpm(pulseTuning.bpmCap)
          checkReward()
          return rewardPausedAt != null
        },
        reset: () => {
          if (rewardPausedAt != null) return
          resetPulseUnlocksForDebug()
          setBest(pulseTuning.baseBpm)
          if (st === 'play') setBpm(startBpmRef.current)
        },
      }
      ;(window as unknown as { __pulse: unknown }).__pulse = {
        get s() {
          return {
            st, W, H, y, vy, hx: hx(), passed, lives, bpm: bpmNow, picked, power,
            walls: walls.map((w) => ({ x: w.x, gapY: w.gapY, gap: w.gap * gapScale, i: w.index })),
            pickups: pickups.map((p) => ({ ...p })),
          }
        },
        give: (k: PowerKind) => {
          const now = performance.now()
          power = applyPickup(power, k)
          flashes.push({ text: POWER_LABEL[k], at: now })
          pickupFx = { kind: k, at: now, x: hx(), y }
        },
        armReward: () => debugRef.current?.arm(),
        triggerReward: () => debugRef.current?.trigger(),
        resetReward: () => debugRef.current?.reset(),
        crash: () => {
          if (rewardPausedAt != null) return
          invulnUntil = 0
          power = { ...power, shield: false }
          hit(null, true)
        },
      }
    }
    return () => {
      // leaving mid-run still pays the run bonus
      if (!bonusPaid && passed > 0 && (st === 'play' || st === 'down')) payRunBonus(passed)
      cancelAnimationFrame(raf)
      ro.disconnect()
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  const syncing = sync.status === 'starting' || sync.status === 'scanning'

  return (
    <div className="pulse-game">
      <div className="pulse-game-hud">
        <span className="pulse-game-hud-main">
          <span className="pulse-game-bpm-big">
            {bpm} <small>BPM</small>
          </span>
          <span className="pulse-game-shards">
            <ShardCounter label />
            {runPicked > 0 ? <em>+{runPicked} RUN</em> : null}
          </span>
        </span>
        <span className="pulse-game-hud-side">
          <span>WALLS {String(wallsPassed).padStart(2, '0')}</span>
          <span>BEST {best} BPM</span>
          <Lives left={livesState} />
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
            <p>TAP ANYWHERE TO FLAP · 3 LIVES · FREE SHIELD</p>
            <p className="pulse-game-sub">
              GRAB <ShardGlyph size={9} /> SHARDS AND POWER-UPS IN THE GAPS ·{' '}
              <button
                type="button"
                className="pulse-game-link"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => navigate('games', null, 'shop')}
              >
                [SHOP]
              </button>
            </p>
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
        {phase === 'down' || phase === 'over' ? (
          <div className="pulse-game-overlay is-dead">
            <p>
              {bpm} BPM · BEST {best} BPM · WALLS {wallsPassed}
            </p>
            <Lives left={livesState} big />
            {phase === 'over' && runInfo ? (
              <div className="pulse-game-earned" data-testid="pulse-earned">
                <p className="pulse-game-earned-line">
                  <ShardGlyph size={13} /> SHARDS +{runInfo.picked * ECONOMY.pulsePickup + runInfo.bonus}
                </p>
                <p className="pulse-game-sub">
                  PICKED {runInfo.picked} · RUN BONUS {runInfo.bonus} ({runInfo.walls} WALLS)
                </p>
                <p className="pulse-game-sub">
                  BALANCE <ShardCounter />{' '}
                  <button
                    type="button"
                    className="pulse-game-link"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => navigate('games', null, 'shop')}
                  >
                    [SHOP]
                  </button>
                </p>
              </div>
            ) : phase === 'down' && runPicked > 0 ? (
              <p className="pulse-game-sub">
                <ShardGlyph size={10} /> SHARDS THIS RUN +{runPicked}
              </p>
            ) : null}
            <p className="pulse-game-blink">
              {phase === 'down'
                ? `TAP FOR A DEFIB JOLT · CONTINUE AT THIS WALL · ${livesState} ${livesState === 1 ? 'LIFE' : 'LIVES'} LEFT`
                : 'GAME OVER · TAP FOR A DEFIB JOLT TO START OVER'}
            </p>
          </div>
        ) : null}
        {reward ? (
          <div
            className="pulse-reward-backdrop"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pulse-reward" role="dialog" aria-modal="true" aria-labelledby="pulse-reward-title" data-testid="pulse-reward">
              <p className="pulse-reward-kicker">PULSE // MAX HEART RATE · PAUSED</p>
              <svg className="pulse-reward-ecg" viewBox="0 0 280 40" aria-hidden="true">
                <path d="M0 22 H62 L70 22 L77 14 L84 22 H105 L113 28 L122 3 L133 37 L143 17 L151 22 H192 L201 14 L210 22 H230 L237 28 L245 5 L253 35 L261 22 H280" />
              </svg>
              <p className="pulse-reward-title" id="pulse-reward-title" aria-label={`200 BPM // SIGNAL RECOVERED: ${TRACKS.find((t) => t.id === reward)?.title.toUpperCase()}`}>
                200 BPM // SIGNAL RECOVERED:
                <strong>{TRACKS.find((t) => t.id === reward)?.title.toUpperCase()}</strong>
              </p>
              <p className="pulse-reward-label">{unlockTitle(reward).split(' // ')[0]} · mXm</p>
              <p className="pulse-reward-text">Saved to your ARCHIVE. Your run continues where you left it.</p>
              <div className="pulse-reward-actions">
                <button
                  type="button"
                  className="pulse-game-btn"
                  onClick={() => {
                    if (performance.now() - rewardShownAt.current < REWARD_GUARD_MS) return
                    try {
                      sessionStorage.setItem(ARCHIVE_FOCUS_KEY, reward)
                    } catch {
                      // storage blocked: ARCHIVE still opens, just without the scroll
                    }
                    navigate('tools', 'archive')
                  }}
                >
                  OPEN ARCHIVE ▸
                </button>
                <button type="button" className="pulse-game-btn is-ghost" onClick={() => resumeRef.current()}>
                  KEEP GOING ▸
                </button>
              </div>
            </div>
          </div>
        ) : null}
        <video ref={sync.videoRef} className="pulse-game-video" muted playsInline aria-hidden="true" />
      </div>
      {debug ? (
        <div className="pulse-game-debug" aria-label="PULSE debug controls">
          <button type="button" className="pulse-game-btn is-ghost" disabled={reward != null} onClick={() => debugRef.current?.arm()}>
            DBG // ARM NEXT WALL (195 BPM)
          </button>
          <button type="button" className="pulse-game-btn is-ghost" disabled={reward != null} onClick={() => debugRef.current?.trigger()}>
            DBG // UNLOCK 200 BPM
          </button>
          <button type="button" className="pulse-game-btn is-ghost" disabled={reward != null} onClick={() => debugRef.current?.reset()}>
            DBG // RESET REWARD
          </button>
        </div>
      ) : null}
    </div>
  )
}
