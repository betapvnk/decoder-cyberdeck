/**
 * UNDERGRID first-person wireframe renderer (canvas 2D).
 * Painter's algorithm: floor/ceiling grid first, then wall cells far to near, outer to inner,
 * each face filled black and stroked in phosphor so nearer walls hide farther ones.
 */
import { VEC, decalsOn, isWall, opposite, relCell, turnLeft, turnRight, type Decal, type MazeFloor, type MazePos } from '../../lib/maze'

type Pt = [number, number]
type FaceMap = (u: number, v: number) => Pt

export type RenderOpts = {
  w: number
  h: number
  dpr: number
  /** Blink phase for cursors (0 or 1). */
  blink: number
  rgba: (a: number) => string
  /** Id of the terminal the player stands at, drawn brighter. */
  activeTerminal: string | null
  /** World layer: darkness, enemies, pickups, the weapon in your hands. */
  world?: RenderWorld
}

export type SpriteKind = 'crawler' | 'sentry' | 'warden' | 'stalker' | 'drone' | 'archivist' | 'item'
export type Sprite = {
  id: string
  x: number
  y: number
  kind: SpriteKind
  /** Item kind for pickups (medkit, keycard, pistol, overclock, cache ...). */
  item?: string
  /** 0..1 health, shown as a bar once damaged. */
  hp?: number
  awake?: boolean
  /** Boss shield still up. */
  shield?: boolean
  /** Frozen by OVERLOAD / EMP. */
  stun?: boolean
  /** A STALKER still curled up on the ceiling. */
  lurk?: boolean
}
export type RenderWorld = {
  /** Cell sits in an unpowered section. */
  dark: (x: number, y: number) => boolean
  /** Flashlight charge 0..1. */
  light: number
  sprites: readonly Sprite[]
  weapon: string | null
  /** Overclock active: the weapon glows. */
  hot?: boolean
}

const EYE = 0.75 // eye sits behind the centre of its cell
const DEPTH = 8
const GLYPH_POOL = ['X7-A', '88.1', '/|-??', '%M?', 'C9', 'Δ3', '::/', '0x2F', 'RSD', 'Ξ', '7Λ', '--?', '◊', '#0', 'Λ/', '01', 'Ψ-4', '::', 'K/2', '..-']

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function rng(seed: number): () => number {
  let a = seed || 1
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function renderMaze(ctx: CanvasRenderingContext2D, floor: MazeFloor, pos: MazePos, o: RenderOpts): void {
  const { w, h, dpr, rgba } = o
  const cx = w / 2
  const cy = h * 0.5
  const F = 0.75 * w
  const FY = 0.75 * h
  const P = (l: number, z: number, hh: number): Pt => [cx + (l * F) / z, cy + (hh * FY) / z]
  const fade = (z: number) => Math.max(0.1, Math.min(1, 1.2 - z / 8))
  const world = o.world
  // flashlight falloff in unpowered sections: bright up close, black a few cells out
  const flash = (z: number) =>
    world && world.light > 0
      ? Math.max(0.03, Math.min(1, (1.3 - 0.34 * z) * (0.5 + 0.5 * world.light)))
      : Math.max(0.02, Math.min(0.35, 0.42 - 0.2 * z))
  const vis = (x: number, y: number, z: number) => (world && world.dark(x, y) ? flash(z) : 1)

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, w, h)
  ctx.lineCap = 'square'
  ctx.lineJoin = 'miter'

  const line = (a: Pt, b: Pt, alpha: number, width = 1) => {
    ctx.strokeStyle = rgba(alpha)
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(a[0], a[1])
    ctx.lineTo(b[0], b[1])
    ctx.stroke()
  }

  // ── floor and ceiling grid ───────────────────────────────────────
  // Dense tiles (4 per cell) with a brighter major line on every cell edge.
  // Lines are batched into a few paths per brightness level: one stroke each.
  const zNear = 0.2
  const zFar = DEPTH + EYE + 0.5
  const T = 0.25
  type Bucket = { a: number; w: number; glow: number; pts: [Pt, Pt][] }
  const buckets: Record<string, Bucket> = {
    floorMajor: { a: 1, w: 1.5, glow: 9, pts: [] },
    floorMinor: { a: 0.42, w: 1, glow: 3, pts: [] },
    ceilMajor: { a: 0.42, w: 1, glow: 3, pts: [] },
    ceilMinor: { a: 0.16, w: 1, glow: 0, pts: [] },
  }
  const isMajor = (v: number) => Math.abs(v - Math.round(v)) < 1e-6
  // lines running away from the eye, split into depth chunks so they can fade
  for (let l = -8; l <= 8 + 1e-9; l += T) {
    const major = isMajor(l)
    for (let z = zNear; z < zFar; z += 0.5) {
      const z2 = Math.min(zFar, z + 0.5)
      const fb = buckets[major ? 'floorMajor' : 'floorMinor']!
      fb.pts.push([P(l, z, 0.5), P(l, z2, 0.5)])
      if (Math.abs(l) <= 2) {
        const cb = buckets[major ? 'ceilMajor' : 'ceilMinor']!
        cb.pts.push([P(l, z, -0.5), P(l, z2, -0.5)])
      }
    }
  }
  // cross lines: anchored to cell edges (z = EYE - 0.5 + k)
  for (let z = EYE - 0.5; z <= zFar; z += T) {
    if (z < zNear) continue
    const major = isMajor(z - (EYE - 0.5))
    buckets[major ? 'floorMajor' : 'floorMinor']!.pts.push([P(-8, z, 0.5), P(8, z, 0.5)])
    if (major) buckets.ceilMajor!.pts.push([P(-2, z, -0.5), P(2, z, -0.5)])
  }
  // fade with depth by splitting: simplest is to stroke each bucket once with its base
  // alpha scaled by a vertical gradient (near = bright, far = dim).
  for (const [name, b] of Object.entries(buckets)) {
    if (!b.pts.length) continue
    // near = bright, far (horizon) = dim; ceiling is the top half, so flip it there
    const grad = name.startsWith('ceil') ? ctx.createLinearGradient(0, 0, 0, cy) : ctx.createLinearGradient(0, h, 0, cy)
    grad.addColorStop(0, rgba(b.a))
    grad.addColorStop(0.55, rgba(b.a * 0.75))
    grad.addColorStop(1, rgba(b.a * 0.25))
    ctx.strokeStyle = grad
    ctx.lineWidth = b.w
    ctx.beginPath()
    for (const [p, q] of b.pts) {
      ctx.moveTo(p[0], p[1])
      ctx.lineTo(q[0], q[1])
    }
    if (b.glow) {
      // cheap glow: a wide faint halo stroke instead of shadowBlur (shadowBlur is slow on phones)
      ctx.save()
      ctx.globalAlpha = 0.22
      ctx.lineWidth = b.w + b.glow * 0.6
      ctx.stroke()
      ctx.restore()
    }
    ctx.stroke()
  }
  // horizon haze line
  line([0, cy], [w, cy], 0.1)

  // unpowered floor and ceiling fall to black away from your light
  if (world) {
    for (let d = 0; d <= DEPTH; d++) {
      const zn = Math.max(0.2, d - 0.5 + EYE)
      const zf = d + 0.5 + EYE
      const lmax = Math.min(8, Math.ceil((cx / F) * zf + 1))
      for (let lo = -lmax; lo <= lmax; lo++) {
        const [x, y] = relCell(pos, d, lo)
        if (isWall(floor, x, y) || !world.dark(x, y)) continue
        const a = 1 - flash((zn + zf) / 2)
        if (a <= 0.02) continue
        ctx.fillStyle = `rgba(0,0,0,${(a * 0.97).toFixed(3)})`
        for (const hh of [0.5, -0.5]) {
          poly(ctx, [P(lo - 0.5, zn, hh), P(lo + 0.5, zn, hh), P(lo + 0.5, zf, hh), P(lo - 0.5, zf, hh)])
          ctx.fill()
        }
      }
    }
  }

  // bloom on the floor in front of lit doorways
  for (const dcl of floor.decals) {
    if (dcl.kind !== 'door' || !dcl.lit) continue
    drawDoorBloom(ctx, pos, dcl, P, o)
  }

  // ── walls ────────────────────────────────────────────────────────
  const frontSide = opposite(pos.facing)
  const rightWallSide = turnLeft(pos.facing) // faces of cells on the right point left
  const leftWallSide = turnRight(pos.facing)

  // sprites (enemies, pickups) bucketed by depth so walls nearer than them cover them
  const byDepth = new Map<number, { lo: number; sp: Sprite }[]>()
  if (world) {
    const [fx, fy] = VEC[pos.facing]
    const [rx, ry] = VEC[turnRight(pos.facing)]
    for (const sp of world.sprites) {
      const dx = sp.x - pos.x
      const dy = sp.y - pos.y
      const d = dx * fx + dy * fy
      const lo = dx * rx + dy * ry
      if (d < 1 || d > DEPTH || Math.abs(lo) > d + 1) continue
      const list = byDepth.get(d) ?? []
      list.push({ lo, sp })
      byDepth.set(d, list)
    }
  }

  for (let d = DEPTH; d >= 0; d--) {
    const zn = d - 0.5 + EYE
    const zf = zn + 1
    const lmax = Math.min(8, Math.ceil((cx / F) * zf + 1))
    const order: number[] = []
    for (let k = lmax; k >= 1; k--) order.push(-k, k)
    order.push(0)
    for (const lo of order) {
      const [x, y] = relCell(pos, d, lo)
      if (!isWall(floor, x, y)) continue
      if (d === 0 && lo === 0) continue
      const alpha = fade(zn) * vis(x, y, zn)
      if (lo !== 0) {
        const [ix, iy] = relCell(pos, d, lo - Math.sign(lo))
        if (!isWall(floor, ix, iy)) {
          const l = lo > 0 ? lo - 0.5 : lo + 0.5
          const map: FaceMap =
            lo > 0
              ? (u, v) => P(l, zf - u * (zf - zn), v) // as you'd face it: left edge is the far end
              : (u, v) => P(l, zn + u * (zf - zn), v)
          const side = lo > 0 ? rightWallSide : leftWallSide
          drawFace(ctx, map, `${x},${y},${side}`, decalsOn(floor, x, y, side), alpha, false, o)
        }
      }
      if (d >= 1) {
        const map: FaceMap = (u, v) => P(lo - 0.5 + u, zn, v)
        drawFace(ctx, map, `${x},${y},${frontSide}`, decalsOn(floor, x, y, frontSide), alpha, true, o)
      }
    }
    const sprites = byDepth.get(d)
    if (sprites) {
      sprites.sort((a, b) => Math.abs(b.lo) - Math.abs(a.lo))
      const z = d + EYE
      for (const { lo, sp } of sprites) drawSprite(ctx, sp, P(lo, z, 0.5), (0.75 * h) / z, fade(z) * vis(sp.x, sp.y, z), o)
    }
  }
  ctx.shadowBlur = 0
  if (world?.weapon) drawViewmodel(ctx, world.weapon, o, !!world.hot)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
}

/**
 * Screen position of a cell's floor centre seen from `pos`: x, ground y and pixels per
 * world unit (vertical). Null when the cell is behind you. Used by the effects layer.
 */
export function projectCell(w: number, h: number, pos: MazePos, x: number, y: number): { x: number; y: number; s: number; z: number } | null {
  const [fx, fy] = VEC[pos.facing]
  const [rx, ry] = VEC[turnRight(pos.facing)]
  const dx = x - pos.x
  const dy = y - pos.y
  const z = dx * fx + dy * fy + EYE
  if (z < 0.3) return null
  const lo = dx * rx + dy * ry
  return { x: w / 2 + (lo * 0.75 * w) / z, y: h * 0.5 + (0.5 * 0.75 * h) / z, s: (0.75 * h) / z, z }
}

/** Screen point at distance `d` straight ahead, at chest height. */
export function aheadPoint(w: number, h: number, d: number): [number, number] {
  const z = Math.max(0.4, d + EYE)
  return [w / 2, h * 0.5 + (0.12 * 0.75 * h) / z]
}

/** Muzzle of the weapon in your hands, in screen space. */
export function gunTip(w: number, h: number, weapon: string | null): [number, number] {
  const u = Math.min(w, h * 1.25) / 330
  const [tx, ty] = TIPS[weapon ?? 'pistol'] ?? TIPS.pistol!
  return [w * 0.5 + VM_X * u + tx * u, h + ty * u]
}

/** Viewmodel anchor offset from screen centre, and each weapon's muzzle in local units. */
const VM_X = 26
const TIPS: Record<string, [number, number]> = {
  pistol: [1, -92],
  chainsaw: [-20, -118],
  laser: [0, -104],
  beam: [2, -94],
  blackhole: [6, -90],
}

function poly(ctx: CanvasRenderingContext2D, pts: Pt[]) {
  ctx.beginPath()
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  ctx.closePath()
}

function faceRect(map: FaceMap, u0: number, v0: number, u1: number, v1: number): Pt[] {
  return [map(u0, v0), map(u1, v0), map(u1, v1), map(u0, v1)]
}

function drawFace(
  ctx: CanvasRenderingContext2D,
  map: FaceMap,
  key: string,
  decals: Decal[],
  alpha: number,
  front: boolean,
  o: RenderOpts,
) {
  const { rgba } = o
  const corners = faceRect(map, 0, -0.5, 1, 0.5)
  // cull faces that are off screen or degenerate
  const xs = corners.map((p) => p[0])
  if (Math.max(...xs) < -2 || Math.min(...xs) > o.w + 2) return
  const scale = Math.abs(corners[3]![1] - corners[0]![1]) // face height in px
  if (scale < 2) return

  ctx.shadowBlur = scale > 40 ? 4 : 2
  poly(ctx, corners)
  ctx.fillStyle = '#000'
  ctx.fill()
  ctx.strokeStyle = rgba(alpha * 0.95)
  ctx.lineWidth = scale > 120 ? 1.6 : 1.1
  ctx.stroke()

  const seg = (u0: number, v0: number, u1: number, v1: number, a: number, width = 1) => {
    const p = map(u0, v0)
    const q = map(u1, v1)
    ctx.strokeStyle = rgba(a)
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(p[0], p[1])
    ctx.lineTo(q[0], q[1])
    ctx.stroke()
  }

  const hasDoor = decals.some((d) => d.kind === 'door')
  const hasTerminal = decals.some((d) => d.kind === 'terminal')

  // panel seams
  if (scale > 14) {
    seg(0, -0.22, 1, -0.22, alpha * 0.4)
    seg(0, 0.3, 1, 0.3, alpha * 0.4)
    if (!hasDoor && !hasTerminal) seg(0.5, -0.5, 0.5, 0.5, alpha * 0.25)
    // rivets
    if (scale > 60) {
      for (const [u, v] of [
        [0.06, -0.44],
        [0.94, -0.44],
        [0.06, 0.44],
        [0.94, 0.44],
      ] as const) {
        const p = map(u, v)
        ctx.fillStyle = rgba(alpha * 0.5)
        ctx.fillRect(p[0] - 1, p[1] - 1, 2, 2)
      }
    }
  }

  // residual fracture lines: circuit-like cracks, seeded per face
  if (scale > 10) {
    const r = rng(hash(key))
    const cracks = 1 + Math.floor(r() * 2)
    for (let c = 0; c < cracks; c++) {
      let u = r() < 0.5 ? 0 : 1
      let v = -0.45 + r() * 0.9
      if (r() < 0.4) {
        u = 0.1 + r() * 0.8
        v = r() < 0.5 ? -0.5 : 0.5
      }
      const steps = 4 + Math.floor(r() * 4)
      for (let s = 0; s < steps; s++) {
        const len = 0.06 + r() * 0.14
        const kind = r()
        let du = 0
        let dv = 0
        if (kind < 0.4) du = (u > 0.5 ? -1 : 1) * len
        else if (kind < 0.7) dv = (v > 0 ? -1 : 1) * len
        else {
          du = (u > 0.5 ? -1 : 1) * len * 0.7
          dv = (r() < 0.5 ? -1 : 1) * len * 0.7
        }
        const nu = Math.max(0, Math.min(1, u + du))
        const nv = Math.max(-0.5, Math.min(0.5, v + dv))
        seg(u, v, nu, nv, alpha * 0.55)
        if (scale > 50 && r() < 0.35) {
          const p = map(nu, nv)
          ctx.fillStyle = rgba(alpha * 0.7)
          ctx.fillRect(p[0] - 1.5, p[1] - 1.5, 3, 3)
        }
        // hairline branch
        if (r() < 0.3) seg(nu, nv, nu + (r() - 0.5) * 0.1, nv + (r() - 0.5) * 0.1, alpha * 0.35)
        u = nu
        v = nv
      }
    }
  }
  drawWallTexture(ctx, map, key, alpha, scale, front, o, hasDoor || hasTerminal)

  const bios = new Set(decals.map((d) => d.kind))
  if (bios.has('rib')) drawRibs(ctx, map, alpha, scale, o)
  if (scale > 10 && hash(key + 'vein') % 10 < 3 && !bios.has('rib')) drawVeins(ctx, map, key, alpha, o)
  const pipeDecals = decals.filter((d) => d.kind === 'pipes')
  const wantSpine = bios.has('spine')
  if (pipeDecals.length) {
    const piped = pipeDecals.some((d) => d.kind === 'pipes' && d.style === 'spine')
    if (piped || wantSpine) drawSpineTubes(ctx, map, alpha, scale, o, seg)
    else drawPipes(seg, map, ctx, alpha, rgba)
  } else if (wantSpine) drawSpineTubes(ctx, map, alpha, scale, o, seg)
  for (const d of decals) {
    if (d.kind === 'tendril') drawTendrils(ctx, map, key, alpha, scale, o)
  }
  for (const d of decals) {
    if (d.kind === 'glyph') faceText(ctx, map, d.u ?? 0.5, d.v ?? 0.05, d.text, d.size ?? 0.09, Math.min(1, alpha * 1.1), front, o)
    if (d.kind === 'door') drawDoor(ctx, map, d, alpha, scale, front, o, seg)
    if (d.kind === 'terminal') drawTerminal(ctx, map, d, alpha, scale, front, o, seg)
    if (d.kind === 'switch') drawSwitch(ctx, map, d, alpha, scale, front, o, seg)
    if (d.kind === 'lift') drawLift(ctx, map, d, alpha, scale, front, o, seg)
    if (d.kind === 'case') drawCase(ctx, map, d, alpha, scale, front, o, seg)
    if (d.kind === 'debris') drawDebris(ctx, map, key, alpha, scale, o)
    if (d.kind === 'tangle') drawTangle(ctx, map, key, alpha, scale, o)
    if (d.kind === 'blast') drawBlast(ctx, map, alpha, scale, front, o, seg)
    if (d.kind === 'steam') drawSteam(ctx, map, key, alpha, scale, front, o, seg)
    if (d.kind === 'grate') drawGrate(ctx, map, alpha, scale, front, o, seg)
  }
}

type Seg = (u0: number, v0: number, u1: number, v1: number, a: number, width?: number) => void

function drawPipes(seg: Seg, map: FaceMap, ctx: CanvasRenderingContext2D, alpha: number, rgba: (a: number) => string) {
  seg(0, -0.41, 1, -0.41, alpha * 0.9, 1.2)
  seg(0, -0.36, 1, -0.36, alpha * 0.9, 1.2)
  seg(0, -0.31, 1, -0.31, alpha * 0.55)
  seg(0, 0.4, 1, 0.4, alpha * 0.75, 1.2)
  seg(0, 0.44, 1, 0.44, alpha * 0.75, 1.2)
  for (const u of [0.18, 0.62]) {
    seg(u, -0.44, u, -0.29, alpha * 0.7)
    seg(u + 0.03, -0.44, u + 0.03, -0.29, alpha * 0.45)
    seg(u, 0.37, u, 0.47, alpha * 0.6)
  }
  // valve wheel
  const p = map(0.82, -0.385)
  const q = map(0.82, -0.335)
  const r = Math.abs(q[1] - p[1]) * 0.9
  if (r > 1.5) {
    ctx.strokeStyle = rgba(alpha * 0.8)
    ctx.beginPath()
    ctx.arc(p[0], (p[1] + q[1]) / 2, r, 0, Math.PI * 2)
    ctx.stroke()
  }
}

/** Text drawn into face space with a local affine fit, so it leans with side walls. */
function faceText(
  ctx: CanvasRenderingContext2D,
  map: FaceMap,
  u: number,
  v: number,
  text: string,
  sizeV: number,
  alpha: number,
  front: boolean,
  o: RenderOpts,
  align: CanvasTextAlign = 'center',
  minPx = 3,
) {
  const e = 0.01
  const p = map(u, v)
  const pu = map(u + e, v)
  const pv = map(u, v + e)
  const exx = (pu[0] - p[0]) / e
  const exy = (pu[1] - p[1]) / e
  const eyx = (pv[0] - p[0]) / e
  const eyy = (pv[1] - p[1]) / e
  const px = Math.abs(eyy) * sizeV
  if (px < 1.6) return
  let k = sizeV / 10
  if (px < minPx) k *= minPx / px // far details: keep a minimum on-screen size
  // walls render wider than tall; squash front-face text back to a mono look
  const fix = front ? Math.min(1, Math.abs(eyy) / Math.max(1, Math.abs(exx))) * 1.25 : 1
  ctx.save()
  const d = o.dpr
  ctx.setTransform(d * exx * k * fix, d * exy * k * fix, d * eyx * k, d * eyy * k, d * p[0], d * p[1])
  ctx.font = '10px "Share Tech Mono", ui-monospace, monospace'
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.fillStyle = o.rgba(alpha)
  ctx.shadowBlur = 0
  ctx.fillText(text, 0, 0)
  ctx.restore()
}

function drawDoor(
  ctx: CanvasRenderingContext2D,
  map: FaceMap,
  d: Extract<Decal, { kind: 'door' }>,
  alpha: number,
  scale: number,
  front: boolean,
  o: RenderOpts,
  seg: Seg,
) {
  const u0 = d.u0 ?? 0.28
  const u1 = d.u1 ?? 0.72
  const top = -0.3
  const a = d.lit ? 1 : Math.min(1, alpha * 1.15)
  const arch = Math.min(0.07, (u1 - u0) * 0.16) // subtle bone-like elongated arch at the top
  // frame
  facePath(ctx, map, archedRect(u0, top, u1, 0.5, arch), true)
  if (d.lit) {
    // bright doorway: glowing core fading toward the top
    const pb = map(0.5, 0.5)
    const pt = map(0.5, top)
    const g = ctx.createLinearGradient(pb[0], pb[1], pt[0], pt[1])
    g.addColorStop(0, o.rgba(0.95))
    g.addColorStop(0.35, o.rgba(0.55))
    g.addColorStop(1, o.rgba(0.28))
    ctx.fillStyle = g
    ctx.shadowBlur = Math.max(16, scale * 0.9)
    ctx.shadowColor = o.rgba(1)
  } else ctx.fillStyle = '#000'
  ctx.fill()
  ctx.strokeStyle = o.rgba(a)
  ctx.lineWidth = scale > 100 ? 2 : 1.2
  ctx.stroke()
  ctx.shadowBlur = 3
  ctx.shadowColor = o.rgba(0.9)
  const iu = (u1 - u0) * 0.08
  facePath(ctx, map, archedRect(u0 + iu, top + 0.04, u1 - iu, 0.5, arch * 0.8), true)
  ctx.strokeStyle = o.rgba(a * 0.7)
  ctx.lineWidth = 1
  ctx.stroke()
  if (d.lit) {
    // light spill on the threshold
    poly(ctx, faceRect(map, u0 + iu, 0.44, u1 - iu, 0.5))
    ctx.fillStyle = o.rgba(0.9)
    ctx.fill()
  }
  // horizontal door bands
  if (scale > 30) {
    seg(u0 + iu, 0.08, u1 - iu, 0.08, a * 0.45)
    seg(u0 + iu, 0.12, u1 - iu, 0.12, a * 0.3)
  }
  // plate (kept readable at a distance)
  const mid = (u0 + u1) / 2
  const pw = Math.min(0.15, (u1 - u0) * 0.36)
  facePath(ctx, map, archedRect(mid - pw, top + 0.06, mid + pw, top + 0.19, 0.025, true), true)
  ctx.fillStyle = '#000'
  ctx.fill()
  ctx.strokeStyle = o.rgba(a)
  ctx.stroke()
  faceText(ctx, map, mid, top + 0.125, d.label, 0.085, a, front, o, 'center', 4.5)
  if (d.note) faceText(ctx, map, mid, top + 0.255, d.note, 0.05, a * (d.note === 'NO POWER' ? 0.6 : 0.85), front, o, 'center', 3.5)
  if (d.lock === 'key' && scale > 30) {
    // card reader beside the door
    const ru = u1 + 0.04
    poly(ctx, faceRect(map, ru, -0.06, ru + 0.05, 0.08))
    ctx.strokeStyle = o.rgba(a * 0.8)
    ctx.stroke()
    seg(ru + 0.01, -0.02, ru + 0.04, -0.02, a * 0.9, 1.5)
  }
  // handle
  const hu = u1 - iu - (u1 - u0) * 0.1
  poly(ctx, faceRect(map, hu - 0.015, 0.14, hu + 0.015, 0.24))
  ctx.strokeStyle = o.rgba(a)
  ctx.stroke()
}

function drawTerminal(
  ctx: CanvasRenderingContext2D,
  map: FaceMap,
  t: Extract<Decal, { kind: 'terminal' }>,
  alpha: number,
  scale: number,
  front: boolean,
  o: RenderOpts,
  seg: Seg,
) {
  const active = o.activeTerminal === t.id
  const u0 = t.u0 ?? 0.2
  const u1 = t.u1 ?? 0.8
  const top = -0.27
  const bottom = 0.1
  const a = Math.min(1, alpha * (active ? 1.4 : 1.15))
  facePath(ctx, map, archedRect(u0, top, u1, bottom, Math.min(0.045, (u1 - u0) * 0.1)), true)
  ctx.fillStyle = '#000'
  ctx.fill()
  ctx.strokeStyle = o.rgba(a)
  ctx.lineWidth = scale > 100 ? 1.8 : 1.1
  if (active) ctx.shadowBlur = 12
  ctx.stroke()
  ctx.shadowBlur = 3
  const iu = (u1 - u0) * 0.06
  poly(ctx, faceRect(map, u0 + iu, top + 0.03, u1 - iu, bottom - 0.05))
  ctx.fillStyle = o.rgba(active ? 0.14 : 0.07)
  ctx.fill()
  ctx.strokeStyle = o.rgba(a * 0.6)
  ctx.lineWidth = 1
  ctx.stroke()
  // keyboard ledge
  seg(u0 - 0.02, bottom + 0.02, u1 + 0.02, bottom + 0.02, a * 0.7)
  seg(u0, bottom + 0.06, u1, bottom + 0.06, a * 0.45)
  for (let k = 1; k < 6; k++) {
    const u = u0 + ((u1 - u0) * k) / 6
    seg(u, bottom + 0.02, u, bottom + 0.06, a * 0.35)
  }
  // cable down to the floor
  seg(u0 + (u1 - u0) * 0.15, bottom + 0.06, u0 + (u1 - u0) * 0.15, 0.5, a * 0.4)
  // screen text
  const tu = u0 + iu + 0.03
  t.lines.forEach((text, i) => {
    const last = i === t.lines.length - 1
    const s = last && o.blink ? `${text} ■` : last ? `${text}` : text
    faceText(ctx, map, tu, top + 0.085 + i * 0.075, s, 0.05, a, front, o, 'left', 4.5)
  })
}

/** Soft pool of light on the floor just in front of a lit doorway. */
function drawDoorBloom(
  ctx: CanvasRenderingContext2D,
  pos: MazePos,
  d: Extract<Decal, { kind: 'door' }>,
  P: (l: number, z: number, hh: number) => Pt,
  o: RenderOpts,
) {
  const [fx, fy] = VEC[pos.facing]
  const [rx, ry] = VEC[turnRight(pos.facing)]
  const [sx, sy] = VEC[d.side] // points from the door wall into the floor in front of it
  const [ax, ay] = [sy, -sx] // turnLeft(side): left→right as you face the door
  const uc = ((d.u0 ?? 0.28) + (d.u1 ?? 0.72)) / 2 - 0.5
  const half = ((d.u1 ?? 0.72) - (d.u0 ?? 0.28)) / 2
  // doorway centre at the base of the face (on the wall/floor boundary)
  const bx = d.x + 0.5 + sx * 0.5 + ax * uc
  const by = d.y + 0.5 + sy * 0.5 + ay * uc
  const rel = (wx: number, wy: number): [number, number] => {
    const dx = wx - pos.x
    const dy = wy - pos.y
    return [dx * rx + dy * ry, dx * fx + dy * fy + EYE]
  }
  const [l0, z0] = rel(bx, by)
  if (z0 < 0.35 || z0 > DEPTH + 2) return
  // the floor cell right in front of the door must be open and facing us
  const [l1, z1] = rel(bx + sx * 1.6, by + sy * 1.6)
  if (z1 >= z0) return
  ctx.save()
  // trapezoid of light spilling out of the doorway toward the viewer
  const spread = 1.9
  const corners: Pt[] = [
    P(l0 - half, z0 - 0.01, 0.5),
    P(l0 + half, z0 - 0.01, 0.5),
    P(l1 + half * spread, z1, 0.5),
    P(l1 - half * spread, z1, 0.5),
  ]
  const near = P(l0, z0, 0.5)
  const far = P(l1, z1, 0.5)
  const g = ctx.createLinearGradient(near[0], near[1], far[0], far[1])
  g.addColorStop(0, o.rgba(0.7))
  g.addColorStop(0.45, o.rgba(0.26))
  g.addColorStop(1, o.rgba(0))
  poly(ctx, corners)
  ctx.fillStyle = g
  ctx.fill()
  // round halo centred on the threshold
  const rad = (0.75 * o.w * 0.9) / z0
  const rg = ctx.createRadialGradient(near[0], near[1], 0, near[0], near[1], rad)
  rg.addColorStop(0, o.rgba(0.6))
  rg.addColorStop(0.4, o.rgba(0.2))
  rg.addColorStop(1, o.rgba(0))
  ctx.translate(near[0], near[1])
  ctx.scale(1, 0.45)
  ctx.translate(-near[0], -near[1])
  ctx.fillStyle = rg
  ctx.beginPath()
  ctx.arc(near[0], near[1], rad, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/** Rectangle in face space with a gently arched top (optionally bottom too): bone-like bezel. */
function archedRect(u0: number, v0: number, u1: number, v1: number, arch: number, both = false): [number, number][] {
  const mid = (u0 + u1) / 2
  const top = faceCurve(u0, v0 + arch, mid, v0 - arch * 0.9, u1, v0 + arch, 10)
  const pts: [number, number][] = [[u0, v1], ...top, [u1, v1]]
  if (both) {
    const bot = faceCurve(u1, v1 - arch * 0.6, mid, v1 + arch * 0.6, u0, v1 - arch * 0.6, 6)
    pts.push(...bot.slice(1))
  }
  return pts
}

/** Polyline through face-space points. */
function facePath(ctx: CanvasRenderingContext2D, map: FaceMap, pts: [number, number][], close = false) {
  ctx.beginPath()
  pts.forEach(([u, v], i) => {
    const p = map(u, v)
    if (i) ctx.lineTo(p[0], p[1])
    else ctx.moveTo(p[0], p[1])
  })
  if (close) ctx.closePath()
}

/** Quadratic curve in face space, sampled so it follows perspective on side walls. */
function faceCurve(u0: number, v0: number, cu: number, cv: number, u1: number, v1: number, n = 8): [number, number][] {
  const out: [number, number][] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const a = (1 - t) * (1 - t)
    const b = 2 * (1 - t) * t
    const c = t * t
    out.push([a * u0 + b * cu + c * u1, a * v0 + b * cv + c * v1])
  }
  return out
}

/**
 * Dim wall texture: faint scrawled glyphs and speckle noise, plus extra panel seams,
 * seeded per face so it doesn't crawl when you move.
 */
function drawWallTexture(
  ctx: CanvasRenderingContext2D,
  map: FaceMap,
  key: string,
  alpha: number,
  scale: number,
  front: boolean,
  o: RenderOpts,
  busy: boolean,
) {
  if (scale < 26) return
  const r = rng(hash(key + 'tex'))
  const { rgba } = o
  ctx.save()
  poly(ctx, faceRect(map, 0, -0.5, 1, 0.5))
  ctx.clip()
  ctx.shadowBlur = 0
  // extra panel seams
  ctx.strokeStyle = rgba(alpha * 0.16)
  ctx.lineWidth = 1
  ctx.beginPath()
  for (const u of [0.25, 0.75]) {
    const p = map(u, -0.5)
    const q = map(u, -0.22)
    ctx.moveTo(p[0], p[1])
    ctx.lineTo(q[0], q[1])
    const p2 = map(u, 0.3)
    const q2 = map(u, 0.5)
    ctx.moveTo(p2[0], p2[1])
    ctx.lineTo(q2[0], q2[1])
  }
  {
    const p = map(0, 0.41)
    const q = map(1, 0.41)
    ctx.moveTo(p[0], p[1])
    ctx.lineTo(q[0], q[1])
  }
  ctx.stroke()
  // speckle noise and short scratches
  if (scale > 40) {
    const n = Math.min(90, Math.floor(scale * 0.35))
    ctx.fillStyle = rgba(alpha * 0.13)
    for (let i = 0; i < n; i++) {
      const p = map(r(), -0.5 + r())
      ctx.fillRect(p[0], p[1], 1, 1)
    }
    ctx.strokeStyle = rgba(alpha * 0.14)
    ctx.beginPath()
    for (let i = 0; i < 6; i++) {
      const u = r()
      const v = -0.45 + r() * 0.9
      const p = map(u, v)
      const q = map(u + 0.02 + r() * 0.05, v + (r() - 0.5) * 0.04)
      ctx.moveTo(p[0], p[1])
      ctx.lineTo(q[0], q[1])
    }
    ctx.stroke()
  }
  // scrawled glyphs spread over the panel
  const count = (busy ? 2 : 3) + Math.floor(r() * 2)
  const slots: [number, number][] = [
    [0.14, -0.34],
    [0.62, -0.36],
    [0.84, -0.08],
    [0.12, 0.1],
    [0.4, 0.2],
    [0.78, 0.2],
    [0.3, 0.36],
    [0.6, -0.12],
  ]
  for (let i = slots.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[slots[i], slots[j]] = [slots[j]!, slots[i]!]
  }
  for (let i = 0; i < count; i++) {
    const [su, sv] = slots[i]!
    const g = GLYPH_POOL[Math.floor(r() * GLYPH_POOL.length)]!
    const size = 0.05 + r() * 0.035
    faceText(ctx, map, su + (r() - 0.5) * 0.06, sv + (r() - 0.5) * 0.05, g, size, alpha * (0.22 + r() * 0.14), front, o)
  }
  ctx.restore()
}

/**
 * Ribbed biomechanical paneling: repeating curved rib segments running down both edges of
 * the face, like a ribcage pressed into the plating. Thin wireframe, no fill.
 */
function drawRibs(ctx: CanvasRenderingContext2D, map: FaceMap, alpha: number, scale: number, o: RenderOpts) {
  if (scale < 24) return
  ctx.save()
  poly(ctx, faceRect(map, 0, -0.5, 1, 0.5))
  ctx.clip()
  const n = 9
  for (const edge of [0, 1] as const) {
    const dir = edge === 0 ? 1 : -1
    const a = edge
    for (let i = 0; i < n; i++) {
      const v = -0.46 + (i * 0.92) / (n - 1)
      const reach = 0.07 + 0.045 * Math.sin((i / (n - 1)) * Math.PI)
      // upper edge sweeps out from the wall edge and hooks back down to the edge: a rib bone
      const upper = faceCurve(a, v - 0.04, a + dir * reach * 1.5, v - 0.035, a + dir * reach, v + 0.012, 8)
      const lower = faceCurve(a + dir * reach, v + 0.012, a + dir * reach * 0.75, v + 0.04, a, v + 0.028, 6)
      facePath(ctx, map, [...upper, ...lower.slice(1)])
      ctx.strokeStyle = o.rgba(alpha * 0.62)
      ctx.lineWidth = 1.2
      ctx.stroke()
      if (scale > 60) {
        const inner = faceCurve(a, v - 0.012, a + dir * reach * 1.0, v - 0.008, a + dir * reach * 0.55, v + 0.018, 6)
        facePath(ctx, map, inner)
        ctx.strokeStyle = o.rgba(alpha * 0.3)
        ctx.lineWidth = 1
        ctx.stroke()
      }
    }
    facePath(ctx, map, [
      [a + dir * 0.025, -0.5],
      [a + dir * 0.025, 0.5],
    ])
    ctx.strokeStyle = o.rgba(alpha * 0.35)
    ctx.stroke()
  }
  // vertebrae column down the middle
  if (scale > 90) {
    ctx.strokeStyle = o.rgba(alpha * 0.3)
    for (let i = 0; i < 7; i++) {
      const v = -0.16 + i * 0.07
      const wdt = 0.022 - Math.abs(i - 3) * 0.002
      facePath(
        ctx,
        map,
        [
          [0.5 - wdt, v],
          [0.5, v - 0.018],
          [0.5 + wdt, v],
          [0.5, v + 0.018],
        ],
        true,
      )
      ctx.stroke()
    }
  }
  ctx.restore()
}

/** Segmented spine / trachea tubes bundled along the top of the face. */
function drawSpineTubes(ctx: CanvasRenderingContext2D, map: FaceMap, alpha: number, scale: number, o: RenderOpts, seg: Seg) {
  const tubes: [number, number][] = [
    [-0.43, 0.026],
    [-0.365, 0.022],
    [-0.305, 0.016],
  ]
  for (const [vc, rad] of tubes) {
    seg(0, vc - rad, 1, vc - rad, alpha * 0.85, 1.2)
    seg(0, vc + rad, 1, vc + rad, alpha * 0.85, 1.2)
  }
  if (scale > 30) {
    const step = scale > 120 ? 0.07 : 0.12
    for (let u = step * 0.5; u < 1; u += step) {
      for (const [vc, rad] of tubes) {
        const pts = faceCurve(u - 0.012, vc - rad, u + 0.012, vc, u - 0.012, vc + rad, 5)
        facePath(ctx, map, pts)
        ctx.strokeStyle = o.rgba(alpha * 0.55)
        ctx.lineWidth = 1
        ctx.stroke()
      }
    }
  }
  seg(0, 0.4, 1, 0.4, alpha * 0.6, 1.2)
  seg(0, 0.44, 1, 0.44, alpha * 0.6, 1.2)
  if (scale > 40) {
    for (let u = 0.06; u < 1; u += 0.11) seg(u, 0.4, u + 0.008, 0.44, alpha * 0.4)
  }
}

/** Organic cable clusters drooping from the ceiling corners. */
function drawTendrils(ctx: CanvasRenderingContext2D, map: FaceMap, key: string, alpha: number, scale: number, o: RenderOpts) {
  if (scale < 20) return
  const r = rng(hash(key + 'tendril'))
  ctx.save()
  poly(ctx, faceRect(map, 0, -0.5, 1, 0.5))
  ctx.clip()
  for (const corner of [0, 1] as const) {
    const dir = corner === 0 ? 1 : -1
    // one bundle per ceiling corner: several cables that hang together and splay at the tips
    const bundle = 4
    const baseDrop = 0.26 + r() * 0.12
    const baseOut = 0.1 + r() * 0.06
    for (let c = 0; c < bundle; c++) {
      const k = c - (bundle - 1) / 2
      const su = corner + dir * (0.015 + c * 0.022) // start spread along the ceiling
      const drop = baseDrop + k * 0.07 + r() * 0.03
      const out = baseOut + k * 0.06
      const pts = faceCurve(su, -0.5, corner + dir * (out * 0.35 + 0.02), -0.5 + drop * 0.55, corner + dir * out, -0.5 + drop, 10)
      const tip = pts[pts.length - 1]!
      // slight hook at the tip
      const curl = faceCurve(tip[0], tip[1], tip[0] + dir * 0.035, tip[1] + 0.035, tip[0] + dir * 0.005, tip[1] + 0.055, 5)
      facePath(ctx, map, [...pts, ...curl.slice(1)])
      ctx.strokeStyle = o.rgba(alpha * (0.7 - Math.abs(k) * 0.12))
      ctx.lineWidth = 1.1
      ctx.stroke()
    }
    if (scale > 50) {
      // binding rings where the bundle leaves the ceiling
      for (const t of [0.05, 0.1]) {
        const u0 = corner
        facePath(ctx, map, [
          [u0 + dir * 0.005, -0.5 + t],
          [u0 + dir * (0.015 + bundle * 0.022 + 0.01), -0.5 + t + 0.012],
        ])
        ctx.strokeStyle = o.rgba(alpha * 0.5)
        ctx.stroke()
      }
    }
  }
  ctx.restore()
}

/** Faint vein-like branching cracks. */
function drawVeins(ctx: CanvasRenderingContext2D, map: FaceMap, key: string, alpha: number, o: RenderOpts) {
  const r = rng(hash(key + 'vein'))
  ctx.save()
  poly(ctx, faceRect(map, 0, -0.5, 1, 0.5))
  ctx.clip()
  const fromLeft = r() < 0.5
  const dir = fromLeft ? 1 : -1
  const branch = (u0: number, v0: number, ang: number, len: number, depth: number) => {
    const u1 = u0 + Math.cos(ang) * len * dir
    const v1 = v0 + Math.sin(ang) * len
    const bend = (r() - 0.5) * 0.6
    const pts = faceCurve(u0, v0, (u0 + u1) / 2 + Math.sin(ang) * bend * len * dir, (v0 + v1) / 2 - Math.cos(ang) * bend * len, u1, v1, 6)
    facePath(ctx, map, pts)
    ctx.strokeStyle = o.rgba(alpha * (depth === 0 ? 0.32 : 0.22))
    ctx.lineWidth = depth === 0 ? 1.1 : 1
    ctx.stroke()
    if (depth >= 2) return
    const kids = depth === 0 ? 2 : r() < 0.6 ? 1 : 2
    for (let k = 0; k < kids; k++) {
      const t = 0.45 + r() * 0.5
      const idx = Math.round(t * (pts.length - 1))
      const [bu, bv] = pts[idx]!
      branch(bu, bv, ang + (k % 2 === 0 ? 1 : -1) * (0.5 + r() * 0.5), len * (0.45 + r() * 0.25), depth + 1)
    }
  }
  branch(fromLeft ? 0 : 1, -0.3 + r() * 0.6, (r() - 0.5) * 0.5, 0.3 + r() * 0.15, 0)
  ctx.restore()
}

// ── world decals ────────────────────────────────────────────────────

/** Wall switch or breaker panel. The lever points up when off, down when on. */
function drawSwitch(
  ctx: CanvasRenderingContext2D,
  map: FaceMap,
  d: Extract<Decal, { kind: 'switch' }>,
  alpha: number,
  scale: number,
  front: boolean,
  o: RenderOpts,
  seg: Seg,
) {
  const big = !!d.breaker
  const u0 = big ? 0.26 : 0.36
  const u1 = big ? 0.74 : 0.64
  const top = big ? -0.3 : -0.18
  const bottom = big ? 0.2 : 0.12
  const a = Math.min(1, alpha * 1.2)
  facePath(ctx, map, archedRect(u0, top, u1, bottom, 0.03), true)
  ctx.fillStyle = '#000'
  ctx.fill()
  ctx.strokeStyle = o.rgba(a)
  ctx.lineWidth = scale > 100 ? 1.8 : 1.1
  ctx.stroke()
  const mid = (u0 + u1) / 2
  // lever slot and lever
  seg(mid, top + 0.1, mid, bottom - 0.06, a * 0.5)
  const knob = d.on ? bottom - 0.08 : top + 0.12
  seg(mid - 0.06, knob, mid + 0.06, knob, a, 3)
  if (big) {
    for (let i = 0; i < 4; i++) {
      const v = top + 0.08 + i * 0.03
      seg(u0 + 0.04, v, u0 + 0.12, v, a * 0.4)
      seg(u1 - 0.12, v, u1 - 0.04, v, a * 0.4)
    }
    // hazard chevrons
    for (let i = 0; i < 4; i++) {
      const u = u0 + 0.04 + i * ((u1 - u0 - 0.08) / 4)
      seg(u, bottom - 0.02, u + 0.04, bottom - 0.05, a * 0.5)
    }
  }
  // status lamp
  const p = map(u1 - 0.06, top + 0.06)
  ctx.beginPath()
  ctx.arc(p[0], p[1], Math.max(1.2, scale * 0.012), 0, Math.PI * 2)
  ctx.fillStyle = o.rgba(d.on ? a : a * 0.25)
  ctx.fill()
  faceText(ctx, map, mid, bottom + 0.06, d.on ? `${d.label} ON` : d.label, 0.045, a * 0.85, front, o, 'center', 3.5)
}

function drawLift(
  ctx: CanvasRenderingContext2D,
  map: FaceMap,
  d: Extract<Decal, { kind: 'lift' }>,
  alpha: number,
  scale: number,
  front: boolean,
  o: RenderOpts,
  seg: Seg,
) {
  const a = Math.min(1, alpha * 1.15)
  facePath(ctx, map, archedRect(0.16, -0.36, 0.84, 0.5, 0.05), true)
  ctx.fillStyle = '#000'
  ctx.fill()
  ctx.strokeStyle = o.rgba(a)
  ctx.lineWidth = scale > 100 ? 2 : 1.2
  ctx.stroke()
  // split doors
  seg(0.5, -0.3, 0.5, 0.5, a * 0.8)
  for (const u of [0.24, 0.76]) seg(u, -0.28, u, 0.5, a * 0.35)
  // floor indicator
  poly(ctx, faceRect(map, 0.34, -0.47, 0.66, -0.39))
  ctx.strokeStyle = o.rgba(a * 0.7)
  ctx.stroke()
  const live = d.lit !== false
  faceText(ctx, map, 0.5, -0.43, d.sign ?? '▼', 0.05, live ? a : a * 0.35, front, o, 'center', 3.5)
  faceText(ctx, map, 0.5, 0.02, d.label, 0.07, a * 0.8, front, o, 'center', 4)
  if (!live) faceText(ctx, map, 0.5, 0.12, 'NO POWER', 0.045, a * 0.6, front, o, 'center', 3.5)
  // call buttons
  seg(0.88, -0.02, 0.92, -0.02, a, 2)
  seg(0.88, 0.04, 0.92, 0.04, a * 0.5, 2)
}

/** Glass display case with a black hole gun silhouette inside. */
function drawCase(
  ctx: CanvasRenderingContext2D,
  map: FaceMap,
  d: Extract<Decal, { kind: 'case' }>,
  alpha: number,
  scale: number,
  front: boolean,
  o: RenderOpts,
  seg: Seg,
) {
  const a = Math.min(1, alpha * 1.15)
  facePath(ctx, map, archedRect(0.12, -0.32, 0.88, 0.22, 0.04), true)
  ctx.fillStyle = o.rgba(0.05)
  ctx.fill()
  ctx.strokeStyle = o.rgba(a)
  ctx.lineWidth = scale > 100 ? 1.8 : 1.1
  ctx.stroke()
  // glass glare
  seg(0.2, -0.24, 0.32, -0.1, a * 0.35)
  seg(0.24, -0.24, 0.36, -0.1, a * 0.2)
  // the weapon: chamber orb with a spiral and two prongs
  const c = map(0.5, -0.04)
  const r = Math.abs(map(0.5, 0.04)[1] - c[1])
  if (r > 1.5) {
    ctx.strokeStyle = o.rgba(a * 0.9)
    ctx.beginPath()
    ctx.arc(c[0], c[1], r, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    for (let i = 0; i <= 20; i++) {
      const t = i / 20
      const ang = t * Math.PI * 3.2
      const rr = r * (1 - t) * 0.85
      const x = c[0] + Math.cos(ang) * rr
      const y = c[1] + Math.sin(ang) * rr
      if (i) ctx.lineTo(x, y)
      else ctx.moveTo(x, y)
    }
    ctx.stroke()
  }
  seg(0.38, -0.08, 0.2, -0.14, a * 0.8)
  seg(0.38, 0.0, 0.2, -0.06, a * 0.8)
  seg(0.62, -0.04, 0.78, -0.02, a * 0.8, 2)
  // plinth + label
  seg(0.16, 0.22, 0.84, 0.22, a * 0.6)
  d.lines.forEach((line, i) => faceText(ctx, map, 0.5, 0.29 + i * 0.065, line, 0.045, a * (i ? 0.7 : 0.95), front, o, 'center', 3.5))
}

/** Collapsed debris: jagged slabs and rebar piled up the face. */
function drawDebris(ctx: CanvasRenderingContext2D, map: FaceMap, key: string, alpha: number, scale: number, o: RenderOpts) {
  const r = rng(hash(key + 'debris'))
  ctx.save()
  poly(ctx, faceRect(map, 0, -0.5, 1, 0.5))
  ctx.clip()
  // a pile outline rising from the floor
  const pts: [number, number][] = [[0, 0.5]]
  for (let i = 0; i <= 10; i++) pts.push([i / 10, -0.25 + r() * 0.35 - Math.sin((i / 10) * Math.PI) * 0.15])
  pts.push([1, 0.5])
  facePath(ctx, map, pts, true)
  ctx.fillStyle = '#000'
  ctx.fill()
  ctx.strokeStyle = o.rgba(alpha * 0.9)
  ctx.lineWidth = scale > 80 ? 1.6 : 1.1
  ctx.stroke()
  // slabs
  ctx.strokeStyle = o.rgba(alpha * 0.55)
  ctx.lineWidth = 1
  for (let i = 0; i < 9; i++) {
    const u = 0.05 + r() * 0.85
    const v = -0.05 + r() * 0.5
    const wdt = 0.08 + r() * 0.14
    const ht = 0.05 + r() * 0.08
    const sk = (r() - 0.5) * 0.08
    facePath(ctx, map, [
      [u, v],
      [u + wdt, v + sk],
      [u + wdt - 0.02, v + ht + sk],
      [u - 0.01, v + ht],
    ], true)
    ctx.stroke()
  }
  // rebar
  ctx.strokeStyle = o.rgba(alpha * 0.75)
  for (let i = 0; i < 4; i++) {
    const u = 0.1 + r() * 0.8
    facePath(ctx, map, [
      [u, 0.1 + r() * 0.2],
      [u + (r() - 0.5) * 0.2, -0.3 - r() * 0.15],
    ])
    ctx.stroke()
  }
  ctx.restore()
  if (scale > 60) faceText(ctx, map, 0.5, 0.42, '// COLLAPSE', 0.04, alpha * 0.6, false, o, 'center', 3)
}

/** A scalding steam vent filling the passage: plumes, a hazard band, a warning plate. */
function drawSteam(ctx: CanvasRenderingContext2D, map: FaceMap, key: string, alpha: number, scale: number, front: boolean, o: RenderOpts, seg: Seg) {
  const r = rng(hash(key + 'steam'))
  ctx.save()
  poly(ctx, faceRect(map, 0, -0.5, 1, 0.5))
  ctx.clip()
  ctx.fillStyle = o.rgba(0.05)
  ctx.fill()
  // broken pipe across the top, venting
  seg(0, -0.4, 1, -0.4, alpha * 0.8, 2)
  seg(0, -0.34, 1, -0.34, alpha * 0.5)
  const n = scale > 80 ? 9 : 5
  const drift = o.blink * 0.04
  for (let i = 0; i < n; i++) {
    const u0 = 0.06 + (i / n) * 0.9 + (r() - 0.5) * 0.04
    const pts: [number, number][] = []
    for (let k = 0; k <= 12; k++) {
      const t = k / 12
      pts.push([u0 + Math.sin(t * 7 + i * 1.7 + drift * 20) * 0.035 * (0.4 + t), -0.34 + t * 0.84])
    }
    facePath(ctx, map, pts)
    ctx.strokeStyle = o.rgba(alpha * (0.22 + r() * 0.3))
    ctx.lineWidth = 1 + r() * 1.6
    ctx.stroke()
  }
  // condensed curls
  for (let i = 0; i < 7; i++) {
    const c = map(0.1 + r() * 0.8, -0.2 + r() * 0.6)
    ctx.beginPath()
    ctx.arc(c[0], c[1], Math.max(2, scale * (0.02 + r() * 0.03)), r() * 3, r() * 3 + 3.6)
    ctx.strokeStyle = o.rgba(alpha * 0.35)
    ctx.lineWidth = 1
    ctx.stroke()
  }
  ctx.restore()
  for (let i = 0; i < 8; i++) seg(0.06 + i * 0.11, -0.46, 0.12 + i * 0.11, -0.36, alpha * 0.55, 1.3)
  if (scale > 34) faceText(ctx, map, 0.5, 0.02, '!! STEAM !!', 0.06, Math.min(1, alpha * 1.1), front, o, 'center', 3.5)
}

/** A loose vent grate low on the wall: only drawn once SCAN has shown it. */
function drawGrate(ctx: CanvasRenderingContext2D, map: FaceMap, alpha: number, scale: number, front: boolean, o: RenderOpts, seg: Seg) {
  const a = Math.min(1, alpha * 1.2)
  poly(ctx, faceRect(map, 0.2, 0.08, 0.8, 0.46))
  ctx.fillStyle = '#000'
  ctx.fill()
  ctx.strokeStyle = o.rgba(a)
  ctx.lineWidth = scale > 100 ? 2 : 1.2
  ctx.stroke()
  for (let i = 1; i < 7; i++) seg(0.23, 0.08 + i * 0.054, 0.77, 0.08 + i * 0.054, a * 0.6)
  for (const [u, v] of [[0.24, 0.12], [0.76, 0.12], [0.24, 0.42], [0.76, 0.42]] as const) {
    const p = map(u, v)
    ctx.beginPath()
    ctx.arc(p[0], p[1], Math.max(1, scale * 0.01), 0, Math.PI * 2)
    ctx.fillStyle = o.rgba(a * 0.8)
    ctx.fill()
  }
  // one corner already bent out
  seg(0.72, 0.42, 0.84, 0.5, a, 1.5)
  if (scale > 34) faceText(ctx, map, 0.5, 0.0, 'LOOSE GRATE // USE', 0.045, a * 0.9, front, o, 'center', 3.5)
}

/** A choking tangle of biomechanical tendrils filling the passage. */
function drawTangle(ctx: CanvasRenderingContext2D, map: FaceMap, key: string, alpha: number, scale: number, o: RenderOpts) {
  const r = rng(hash(key + 'tangle'))
  ctx.save()
  poly(ctx, faceRect(map, 0, -0.5, 1, 0.5))
  ctx.clip()
  const n = scale > 80 ? 26 : 14
  for (let i = 0; i < n; i++) {
    const u0 = r()
    const u1 = r()
    const side = r() < 0.5
    const pts = side
      ? faceCurve(0, -0.45 + r() * 0.9, 0.3 + r() * 0.4, (r() - 0.5) * 0.9, 1, -0.45 + r() * 0.9, 12)
      : faceCurve(u0, -0.5, (u0 + u1) / 2 + (r() - 0.5) * 0.5, (r() - 0.5) * 0.6, u1, 0.5, 12)
    facePath(ctx, map, pts)
    ctx.strokeStyle = o.rgba(alpha * (0.35 + r() * 0.45))
    ctx.lineWidth = 1 + r() * 1.4
    ctx.stroke()
  }
  // knotted nodes
  ctx.fillStyle = o.rgba(alpha * 0.5)
  for (let i = 0; i < 6; i++) {
    const p = map(0.1 + r() * 0.8, -0.35 + r() * 0.7)
    ctx.beginPath()
    ctx.arc(p[0], p[1], Math.max(1, scale * 0.012), 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

/** Jammed blast door with hazard stripes. */
function drawBlast(ctx: CanvasRenderingContext2D, map: FaceMap, alpha: number, scale: number, front: boolean, o: RenderOpts, seg: Seg) {
  const a = Math.min(1, alpha * 1.1)
  poly(ctx, faceRect(map, 0.06, -0.42, 0.94, 0.5))
  ctx.fillStyle = '#000'
  ctx.fill()
  ctx.strokeStyle = o.rgba(a)
  ctx.lineWidth = scale > 100 ? 2.2 : 1.3
  ctx.stroke()
  // the two leaves, stuck a crack apart
  seg(0.49, -0.42, 0.49, 0.5, a * 0.8)
  seg(0.51, -0.42, 0.51, 0.5, a * 0.8)
  for (const v of [-0.3, -0.05, 0.2]) {
    seg(0.06, v, 0.49, v, a * 0.4)
    seg(0.51, v, 0.94, v, a * 0.4)
  }
  // hazard stripes along the bottom
  for (let i = 0; i < 9; i++) {
    const u = 0.08 + i * 0.095
    seg(u, 0.48, u + 0.06, 0.36, a * 0.65, 1.4)
  }
  seg(0.06, 0.36, 0.94, 0.36, a * 0.5)
  if (scale > 30) faceText(ctx, map, 0.5, -0.17, 'JAMMED', 0.06, a * 0.85, front, o, 'center', 3.5)
}

// ── sprites ─────────────────────────────────────────────────────────

/** Enemies and pickups standing in a floor cell. `base` = floor centre, S = px per world unit. */
function drawSprite(ctx: CanvasRenderingContext2D, sp: Sprite, base: Pt, S: number, alpha: number, o: RenderOpts) {
  if (S < 4 || alpha < 0.03) return
  ctx.save()
  ctx.shadowBlur = 0
  ctx.lineJoin = 'round'
  const [bx, by] = base
  if (sp.kind === 'item') drawPickup(ctx, sp, bx, by, S, alpha, o)
  else if (sp.lurk) drawFoe(ctx, sp, bx, by, S, alpha, o)
  else {
    // glitch: a faint offset ghost and a jittered main body
    const r = rng(hash(sp.id) + o.blink * 7919)
    const jx = (r() - 0.5) * S * 0.04
    ctx.globalAlpha = 0.28
    drawFoe(ctx, sp, bx + S * 0.035 + jx, by, S, alpha, o)
    ctx.globalAlpha = 1
    drawFoe(ctx, sp, bx + jx * 0.3, by, S, alpha, o)
    // glitch slice
    if (r() < 0.6) {
      const y = by - S * (0.1 + r() * 0.6) * (sp.kind === 'crawler' ? 0.4 : 1)
      ctx.strokeStyle = o.rgba(alpha * 0.7)
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(bx - S * 0.25 + jx * 4, y)
      ctx.lineTo(bx + S * 0.12 + jx * 4, y)
      ctx.stroke()
    }
    const top = by - S * FOE_TOP[sp.kind]
    if (sp.shield) {
      // a faint hex-dashed bubble around whatever carries a shield
      const hgt = by - top
      ctx.setLineDash([4, 3])
      ctx.strokeStyle = o.rgba(alpha * 0.55)
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.ellipse(bx, by - hgt * 0.5, Math.max(S * 0.3, hgt * 0.5), hgt * 0.58, 0, 0, Math.PI * 2)
      ctx.stroke()
      ctx.setLineDash([])
    }
    if (sp.stun) {
      // crackling sparks over its head
      ctx.strokeStyle = o.rgba(alpha)
      ctx.lineWidth = 1.4
      for (const sx of [-1, 1]) {
        pl(ctx, [
          [bx + sx * S * 0.06, top - 6],
          [bx + sx * S * 0.1, top - 12],
          [bx + sx * S * 0.05, top - 14],
          [bx + sx * S * 0.11, top - 22],
        ])
        ctx.stroke()
      }
    }
    if (sp.hp !== undefined && sp.hp < 1) {
      const wd = S * 0.42
      ctx.strokeStyle = o.rgba(alpha * 0.9)
      ctx.strokeRect(bx - wd / 2, top - 4, wd, 3)
      ctx.fillStyle = o.rgba(alpha)
      ctx.fillRect(bx - wd / 2, top - 4, wd * Math.max(0, sp.hp), 3)
    }
  }
  ctx.restore()
}

const FOE_TOP: Record<SpriteKind, number> = { crawler: 0.42, sentry: 0.82, warden: 1.02, stalker: 0.62, drone: 0.8, archivist: 1.08, item: 0.4 }

function strokeFill(ctx: CanvasRenderingContext2D, o: RenderOpts, a: number, width = 1.2) {
  ctx.fillStyle = '#000'
  ctx.fill()
  ctx.strokeStyle = o.rgba(a)
  ctx.lineWidth = width
  ctx.stroke()
}

function pl(ctx: CanvasRenderingContext2D, pts: readonly (readonly [number, number])[], close = false) {
  ctx.beginPath()
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  if (close) ctx.closePath()
}

function drawFoe(ctx: CanvasRenderingContext2D, sp: Sprite, bx: number, by: number, S: number, alpha: number, o: RenderOpts) {
  const a = Math.min(1, alpha * 1.2)
  const lw = S > 120 ? 1.6 : 1.1
  if (sp.kind === 'crawler') {
    // legs: three jointed pairs
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const hx = bx + side * S * (0.08 + i * 0.05)
        const hy = by - S * 0.16
        pl(ctx, [
          [hx, hy],
          [hx + side * S * (0.16 + i * 0.03), by - S * (0.3 - i * 0.03)],
          [hx + side * S * (0.22 + i * 0.05), by],
        ])
        ctx.strokeStyle = o.rgba(a * 0.85)
        ctx.lineWidth = lw
        ctx.stroke()
      }
    }
    // segmented body
    ctx.beginPath()
    ctx.ellipse(bx, by - S * 0.18, S * 0.22, S * 0.1, 0, 0, Math.PI * 2)
    strokeFill(ctx, o, a, lw)
    ctx.beginPath()
    ctx.ellipse(bx, by - S * 0.27, S * 0.13, S * 0.07, 0, 0, Math.PI * 2)
    strokeFill(ctx, o, a * 0.9, lw)
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath()
      ctx.ellipse(bx + i * S * 0.07, by - S * 0.18, S * 0.02, S * 0.085, 0, 0, Math.PI * 2)
      ctx.strokeStyle = o.rgba(a * 0.45)
      ctx.lineWidth = 1
      ctx.stroke()
    }
    // head with mandibles and two eyes
    ctx.beginPath()
    ctx.ellipse(bx, by - S * 0.12, S * 0.07, S * 0.05, 0, 0, Math.PI * 2)
    strokeFill(ctx, o, a, lw)
    for (const side of [-1, 1]) {
      pl(ctx, [
        [bx + side * S * 0.04, by - S * 0.09],
        [bx + side * S * 0.09, by - S * 0.04],
        [bx + side * S * 0.04, by - S * 0.02],
      ])
      ctx.stroke()
      ctx.fillStyle = o.rgba(sp.awake ? 1 : 0.5)
      ctx.fillRect(bx + side * S * 0.03 - 1, by - S * 0.135 - 1, 2.5, 2.5)
    }
  } else if (sp.kind === 'sentry') {
    // base
    pl(ctx, [
      [bx - S * 0.2, by],
      [bx + S * 0.2, by],
      [bx + S * 0.1, by - S * 0.1],
      [bx - S * 0.1, by - S * 0.1],
    ], true)
    strokeFill(ctx, o, a, lw)
    // vertebral column
    for (let i = 0; i < 6; i++) {
      const y = by - S * (0.14 + i * 0.065)
      ctx.beginPath()
      ctx.ellipse(bx, y, S * (0.07 - i * 0.004), S * 0.028, 0, 0, Math.PI * 2)
      strokeFill(ctx, o, a * 0.85, 1)
    }
    // cable back down to the floor
    pl(ctx, [
      [bx + S * 0.08, by - S * 0.55],
      [bx + S * 0.2, by - S * 0.35],
      [bx + S * 0.16, by - S * 0.12],
      [bx + S * 0.24, by],
    ])
    ctx.strokeStyle = o.rgba(a * 0.5)
    ctx.stroke()
    // head: elongated hood with a lens
    pl(ctx, [
      [bx - S * 0.18, by - S * 0.56],
      [bx - S * 0.1, by - S * 0.7],
      [bx + S * 0.06, by - S * 0.76],
      [bx + S * 0.2, by - S * 0.66],
      [bx + S * 0.16, by - S * 0.52],
      [bx - S * 0.12, by - S * 0.5],
    ], true)
    strokeFill(ctx, o, a, lw)
    ctx.beginPath()
    ctx.arc(bx, by - S * 0.6, S * 0.05, 0, Math.PI * 2)
    ctx.fillStyle = o.rgba(sp.awake ? 0.85 : 0.25)
    ctx.fill()
    ctx.strokeStyle = o.rgba(a)
    ctx.stroke()
    // fins
    for (const side of [-1, 1]) {
      pl(ctx, [
        [bx + side * S * 0.16, by - S * 0.62],
        [bx + side * S * 0.3, by - S * 0.7],
        [bx + side * S * 0.18, by - S * 0.56],
      ])
      ctx.strokeStyle = o.rgba(a * 0.7)
      ctx.stroke()
    }
  } else if (sp.kind === 'stalker') {
    drawStalker(ctx, sp, bx, by, S, a, lw, o)
  } else if (sp.kind === 'drone') {
    drawDrone(ctx, sp, bx, by, S, a, lw, o)
  } else if (sp.kind === 'archivist') {
    drawArchivist(ctx, sp, bx, by, S, a, lw, o)
  } else {
    // WARDEN: digitigrade legs, ribcage torso, long claws, elongated head
    ctx.strokeStyle = o.rgba(a)
    ctx.lineWidth = lw * 1.2
    for (const side of [-1, 1]) {
      pl(ctx, [
        [bx + side * S * 0.1, by - S * 0.42],
        [bx + side * S * 0.24, by - S * 0.24],
        [bx + side * S * 0.15, by - S * 0.08],
        [bx + side * S * 0.27, by],
      ])
      ctx.stroke()
    }
    pl(ctx, [
      [bx - S * 0.14, by - S * 0.44],
      [bx, by - S * 0.38],
      [bx + S * 0.14, by - S * 0.44],
    ])
    ctx.stroke()
    // spine and ribs
    pl(ctx, [
      [bx, by - S * 0.42],
      [bx, by - S * 0.8],
    ])
    ctx.stroke()
    for (let i = 0; i < 5; i++) {
      const y = by - S * (0.76 - i * 0.07)
      const reach = S * (0.2 - Math.abs(i - 1.5) * 0.02)
      for (const side of [-1, 1]) {
        ctx.beginPath()
        ctx.moveTo(bx, y)
        ctx.quadraticCurveTo(bx + side * reach * 1.1, y - S * 0.02, bx + side * reach * 0.9, y + S * 0.06)
        ctx.strokeStyle = o.rgba(a * 0.8)
        ctx.lineWidth = lw
        ctx.stroke()
      }
    }
    // shoulders and arms with long claws
    pl(ctx, [
      [bx - S * 0.28, by - S * 0.8],
      [bx + S * 0.28, by - S * 0.8],
    ])
    ctx.strokeStyle = o.rgba(a)
    ctx.lineWidth = lw * 1.2
    ctx.stroke()
    for (const side of [-1, 1]) {
      const ex = bx + side * S * 0.38
      const ey = by - S * 0.56
      const hx = bx + side * S * 0.3
      const hy = by - S * 0.34
      pl(ctx, [
        [bx + side * S * 0.28, by - S * 0.8],
        [ex, ey],
        [hx, hy],
      ])
      ctx.stroke()
      for (let c = 0; c < 3; c++) {
        pl(ctx, [
          [hx, hy],
          [hx + side * S * (0.02 - c * 0.04), hy + S * (0.16 + c * 0.02)],
        ])
        ctx.stroke()
      }
    }
    // elongated head sweeping back
    ctx.beginPath()
    ctx.ellipse(bx + S * 0.07, by - S * 0.9, S * 0.22, S * 0.075, -0.45, 0, Math.PI * 2)
    strokeFill(ctx, o, a, lw * 1.2)
    ctx.beginPath()
    ctx.ellipse(bx + S * 0.07, by - S * 0.9, S * 0.14, S * 0.035, -0.45, 0, Math.PI * 2)
    ctx.strokeStyle = o.rgba(a * 0.45)
    ctx.lineWidth = 1
    ctx.stroke()
    // jaw and a lit eye slit
    pl(ctx, [
      [bx - S * 0.1, by - S * 0.84],
      [bx - S * 0.04, by - S * 0.78],
      [bx + S * 0.04, by - S * 0.8],
    ])
    ctx.strokeStyle = o.rgba(a)
    ctx.stroke()
    pl(ctx, [
      [bx - S * 0.1, by - S * 0.88],
      [bx - S * 0.02, by - S * 0.9],
    ])
    ctx.strokeStyle = o.rgba(sp.awake ? 1 : 0.4)
    ctx.lineWidth = 2
    ctx.stroke()
  }
}

/** STALKER: a long, starved thing. Curled on the ceiling until it drops, then low and all limbs. */
function drawStalker(ctx: CanvasRenderingContext2D, sp: Sprite, bx: number, by: number, S: number, a: number, lw: number, o: RenderOpts) {
  const stroke = (al: number, w = lw) => {
    ctx.strokeStyle = o.rgba(al)
    ctx.lineWidth = w
    ctx.stroke()
  }
  if (sp.lurk) {
    // hanging from the ceiling: a curled husk on a root of tendrils, one dim eye
    const cy = by - S * 0.98
    const al = a * 0.5
    for (const dx of [-0.12, -0.04, 0.05, 0.13]) {
      ctx.beginPath()
      ctx.moveTo(bx + S * dx * 1.6, cy)
      ctx.quadraticCurveTo(bx + S * dx * 0.4, cy + S * 0.08, bx + S * dx * 0.5, cy + S * 0.14)
      stroke(al * 0.8, 1)
    }
    ctx.beginPath()
    ctx.ellipse(bx, cy + S * 0.22, S * 0.1, S * 0.12, 0.2, 0, Math.PI * 2)
    strokeFill(ctx, o, al, lw)
    for (let i = 0; i < 4; i++) {
      ctx.beginPath()
      ctx.ellipse(bx, cy + S * (0.14 + i * 0.045), S * (0.08 - i * 0.008), S * 0.012, 0.2, 0, Math.PI * 2)
      stroke(al * 0.6, 1)
    }
    // folded limbs
    for (const side of [-1, 1]) {
      pl(ctx, [
        [bx + side * S * 0.06, cy + S * 0.16],
        [bx + side * S * 0.18, cy + S * 0.22],
        [bx + side * S * 0.1, cy + S * 0.32],
        [bx + side * S * 0.15, cy + S * 0.36],
      ])
      stroke(al * 0.8, 1)
    }
    ctx.fillStyle = o.rgba(al * (o.blink ? 0.9 : 0.4))
    ctx.fillRect(bx - 1, cy + S * 0.3, 2.5, 2.5)
    return
  }
  // a tendril still tying it to the ceiling it fell from
  ctx.beginPath()
  ctx.moveTo(bx + S * 0.04, by - S)
  ctx.bezierCurveTo(bx + S * 0.16, by - S * 0.8, bx - S * 0.08, by - S * 0.7, bx + S * 0.02, by - S * 0.5)
  stroke(a * 0.35, 1)
  // long arms planted far forward, elbows high
  for (const side of [-1, 1]) {
    pl(ctx, [
      [bx + side * S * 0.08, by - S * 0.42],
      [bx + side * S * 0.3, by - S * 0.56],
      [bx + side * S * 0.36, by - S * 0.2],
      [bx + side * S * 0.3, by],
    ])
    stroke(a, lw * 1.1)
    for (let c = 0; c < 3; c++) {
      pl(ctx, [
        [bx + side * S * 0.3, by],
        [bx + side * S * (0.24 + c * 0.06), by + S * 0.02],
      ])
      stroke(a * 0.7, 1)
    }
    // hind legs folded under
    pl(ctx, [
      [bx + side * S * 0.06, by - S * 0.24],
      [bx + side * S * 0.2, by - S * 0.32],
      [bx + side * S * 0.14, by - S * 0.04],
      [bx + side * S * 0.2, by],
    ])
    stroke(a * 0.8)
  }
  // hunched spine, ribbed
  ctx.beginPath()
  ctx.moveTo(bx, by - S * 0.22)
  ctx.quadraticCurveTo(bx - S * 0.02, by - S * 0.62, bx + S * 0.02, by - S * 0.5)
  stroke(a, lw * 1.2)
  for (let i = 0; i < 5; i++) {
    const y = by - S * (0.28 + i * 0.06)
    pl(ctx, [
      [bx - S * (0.1 - i * 0.01), y + S * 0.02],
      [bx, y],
      [bx + S * (0.1 - i * 0.01), y + S * 0.02],
    ])
    stroke(a * 0.6, 1)
  }
  // smooth eyeless head thrust forward, a lit mouth
  ctx.beginPath()
  ctx.ellipse(bx, by - S * 0.5, S * 0.09, S * 0.12, 0, 0, Math.PI * 2)
  strokeFill(ctx, o, a, lw * 1.1)
  pl(ctx, [
    [bx - S * 0.05, by - S * 0.44],
    [bx, by - S * 0.41],
    [bx + S * 0.05, by - S * 0.44],
  ])
  stroke(sp.awake ? 1 : 0.4, 2)
}

/** MEND DRONE: a hovering maintenance unit gone wrong. Rotors, a lens, a projector, a fleshy cable. */
function drawDrone(ctx: CanvasRenderingContext2D, sp: Sprite, bx: number, by: number, S: number, a: number, lw: number, o: RenderOpts) {
  const cy = by - S * (0.56 + (o.blink ? 0.02 : 0))
  const stroke = (al: number, w = lw) => {
    ctx.strokeStyle = o.rgba(al)
    ctx.lineWidth = w
    ctx.stroke()
  }
  // dangling umbilical, a little too organic
  ctx.beginPath()
  ctx.moveTo(bx, cy + S * 0.08)
  ctx.bezierCurveTo(bx - S * 0.08, cy + S * 0.2, bx + S * 0.1, cy + S * 0.28, bx - S * 0.02, cy + S * 0.4)
  stroke(a * 0.55, 1.2)
  for (let i = 1; i < 4; i++) {
    const p = cy + S * (0.1 + i * 0.075)
    ctx.beginPath()
    ctx.ellipse(bx + Math.sin(i * 1.7) * S * 0.03, p, S * 0.02, S * 0.01, 0, 0, Math.PI * 2)
    stroke(a * 0.45, 1)
  }
  // rotor arms
  for (const side of [-1, 1]) {
    pl(ctx, [
      [bx + side * S * 0.1, cy - S * 0.02],
      [bx + side * S * 0.24, cy - S * 0.08],
    ])
    stroke(a * 0.9)
    ctx.beginPath()
    ctx.ellipse(bx + side * S * 0.24, cy - S * 0.1, S * 0.1, S * 0.022, 0, 0, Math.PI * 2)
    stroke(a * 0.7, 1)
    pl(ctx, [
      [bx + side * S * (0.24 - (o.blink ? 0.08 : -0.08)), cy - S * 0.1],
      [bx + side * S * (0.24 + (o.blink ? 0.08 : -0.08)), cy - S * 0.1],
    ])
    stroke(a * 0.5, 1)
  }
  // hex body
  const hex: [number, number][] = []
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + Math.PI / 6
    hex.push([bx + Math.cos(ang) * S * 0.13, cy + Math.sin(ang) * S * 0.09])
  }
  pl(ctx, hex, true)
  strokeFill(ctx, o, a, lw * 1.1)
  // lens and a projector fin
  ctx.beginPath()
  ctx.arc(bx, cy, S * 0.045, 0, Math.PI * 2)
  ctx.fillStyle = o.rgba(sp.awake ? 0.9 : 0.3)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(bx, cy, S * 0.07, 0, Math.PI * 2)
  stroke(a * 0.6, 1)
  pl(ctx, [
    [bx - S * 0.05, cy + S * 0.09],
    [bx, cy + S * 0.15],
    [bx + S * 0.05, cy + S * 0.09],
  ])
  stroke(a * 0.8)
  // a little + on its back: it was built to heal
  pl(ctx, [
    [bx - S * 0.02, cy - S * 0.13],
    [bx + S * 0.02, cy - S * 0.13],
  ])
  stroke(a * 0.7, 1)
  pl(ctx, [
    [bx, cy - S * 0.15],
    [bx, cy - S * 0.11],
  ])
  stroke(a * 0.7, 1)
}

/** ARCHIVIST: a tall, stooped keeper built from storage drawers, cables for a cloak, a tape-reel face. */
function drawArchivist(ctx: CanvasRenderingContext2D, sp: Sprite, bx: number, by: number, S: number, a: number, lw: number, o: RenderOpts) {
  const stroke = (al: number, w = lw) => {
    ctx.strokeStyle = o.rgba(al)
    ctx.lineWidth = w
    ctx.stroke()
  }
  // cable cloak trailing on the floor
  const r = rng(hash(sp.id + 'cloak'))
  for (let i = 0; i < 11; i++) {
    const u = -0.2 + (i / 10) * 0.4
    ctx.beginPath()
    ctx.moveTo(bx + S * u * 0.7, by - S * 0.62)
    ctx.quadraticCurveTo(bx + S * u * 1.2, by - S * 0.3, bx + S * (u * 1.4 + (r() - 0.5) * 0.08), by)
    stroke(a * (0.3 + r() * 0.35), 1)
  }
  // stacked drawer torso, slightly askew
  for (let i = 0; i < 4; i++) {
    const y0 = by - S * (0.86 - i * 0.07)
    const wdt = S * (0.17 - i * 0.012)
    const sk = (i % 2 ? 1 : -1) * S * 0.012
    pl(ctx, [
      [bx - wdt + sk, y0],
      [bx + wdt + sk, y0],
      [bx + wdt + sk, y0 + S * 0.06],
      [bx - wdt + sk, y0 + S * 0.06],
    ], true)
    strokeFill(ctx, o, a * 0.95, lw)
    pl(ctx, [
      [bx - S * 0.03 + sk, y0 + S * 0.03],
      [bx + S * 0.03 + sk, y0 + S * 0.03],
    ])
    stroke(a * 0.7, 1.4)
  }
  // one drawer hangs open, spilling ribbon
  ctx.beginPath()
  ctx.moveTo(bx + S * 0.15, by - S * 0.63)
  ctx.bezierCurveTo(bx + S * 0.3, by - S * 0.55, bx + S * 0.12, by - S * 0.35, bx + S * 0.26, by - S * 0.18)
  stroke(a * 0.6, 1)
  // shoulders, a long index claw and a cradling arm
  pl(ctx, [
    [bx - S * 0.26, by - S * 0.86],
    [bx, by - S * 0.9],
    [bx + S * 0.26, by - S * 0.86],
  ])
  stroke(a, lw * 1.3)
  pl(ctx, [
    [bx + S * 0.26, by - S * 0.86],
    [bx + S * 0.36, by - S * 0.6],
    [bx + S * 0.3, by - S * 0.38],
    [bx + S * 0.34, by - S * 0.16],
  ])
  stroke(a, lw)
  pl(ctx, [
    [bx - S * 0.26, by - S * 0.86],
    [bx - S * 0.34, by - S * 0.66],
    [bx - S * 0.16, by - S * 0.56],
  ])
  stroke(a, lw)
  // a little disc it holds close
  ctx.beginPath()
  ctx.arc(bx - S * 0.14, by - S * 0.56, S * 0.04, 0, Math.PI * 2)
  stroke(a * 0.9, 1)
  // neck vertebrae and the tape-reel head
  for (let i = 0; i < 3; i++) {
    ctx.beginPath()
    ctx.ellipse(bx + S * 0.02 * i, by - S * (0.92 + i * 0.03), S * 0.03, S * 0.012, 0, 0, Math.PI * 2)
    stroke(a * 0.8, 1)
  }
  const hx = bx + S * 0.06
  const hy = by - S * 1.0
  pl(ctx, [
    [hx - S * 0.14, hy - S * 0.05],
    [hx + S * 0.14, hy - S * 0.07],
    [hx + S * 0.12, hy + S * 0.05],
    [hx - S * 0.12, hy + S * 0.06],
  ], true)
  strokeFill(ctx, o, a, lw * 1.1)
  const spin = o.blink * 1.3
  for (const side of [-1, 1]) {
    const cx = hx + side * S * 0.065
    ctx.beginPath()
    ctx.arc(cx, hy, S * 0.035, 0, Math.PI * 2)
    stroke(a, lw)
    for (let k = 0; k < 3; k++) {
      const ang = spin + (k / 3) * Math.PI * 2
      pl(ctx, [
        [cx, hy],
        [cx + Math.cos(ang) * S * 0.03, hy + Math.sin(ang) * S * 0.03],
      ])
      stroke(a * 0.7, 1)
    }
  }
  pl(ctx, [
    [hx - S * 0.03, hy + S * 0.035],
    [hx + S * 0.03, hy + S * 0.035],
  ])
  stroke(sp.awake ? 1 : 0.4, 2)
  // a halo of loose glyph fragments
  ctx.font = `${Math.max(7, Math.round(S * 0.05))}px "Share Tech Mono", ui-monospace, monospace`
  ctx.textAlign = 'center'
  ctx.fillStyle = o.rgba(a * 0.55)
  const frags = ['0x', '//', '∆', '01', 'mX']
  frags.forEach((t, i) => {
    const ang = (i / frags.length) * Math.PI * 2 + spin * 0.3
    ctx.fillText(t, hx + Math.cos(ang) * S * 0.24, hy - S * 0.02 + Math.sin(ang) * S * 0.1)
  })
}

const PICKUP_LABEL: Record<string, string> = {
  medkit: 'MEDKIT',
  battery: 'BATTERY',
  keycard: 'KEYCARD',
  cell: 'ENERGY CELL',
  bh: 'CHARGE',
  pistol: 'PISTOL',
  chainsaw: 'CHAINSAW',
  laser: 'LASER RIFLE',
  beam: 'ENERGY BEAM',
  blackhole: 'BLACK HOLE GUN',
  overclock: 'OVERCLOCK',
  shield: 'SHIELD',
  scan: 'SCAN',
  cache: 'SHARD CACHE',
  ram: 'RAM CELL',
}

function drawPickup(ctx: CanvasRenderingContext2D, sp: Sprite, bx: number, by: number, S: number, alpha: number, o: RenderOpts) {
  const a = Math.min(1, alpha * 1.25)
  const item = sp.item ?? ''
  const cy = by - S * 0.14
  const r = S * 0.08
  // floor ring and a faint light shaft so pickups read at a distance
  ctx.beginPath()
  ctx.ellipse(bx, by, S * 0.16, S * 0.045, 0, 0, Math.PI * 2)
  ctx.strokeStyle = o.rgba(a * 0.55)
  ctx.lineWidth = 1
  ctx.stroke()
  pl(ctx, [
    [bx, by],
    [bx, by - S * 0.42],
  ])
  ctx.strokeStyle = o.rgba(a * 0.18)
  ctx.stroke()
  ctx.lineWidth = S > 100 ? 1.6 : 1.1
  ctx.strokeStyle = o.rgba(a)
  ctx.fillStyle = '#000'
  if (item === 'medkit') {
    ctx.beginPath()
    ctx.rect(bx - r, cy - r * 0.8, r * 2, r * 1.6)
    strokeFill(ctx, o, a)
    pl(ctx, [
      [bx - r * 0.5, cy],
      [bx + r * 0.5, cy],
    ])
    ctx.lineWidth = 2
    ctx.stroke()
    pl(ctx, [
      [bx, cy - r * 0.5],
      [bx, cy + r * 0.5],
    ])
    ctx.stroke()
  } else if (item === 'keycard') {
    ctx.beginPath()
    ctx.rect(bx - r * 1.2, cy - r * 0.75, r * 2.4, r * 1.5)
    strokeFill(ctx, o, a)
    ctx.fillStyle = o.rgba(a * 0.8)
    ctx.fillRect(bx - r * 1.2, cy - r * 0.45, r * 2.4, r * 0.3)
    ctx.strokeRect(bx - r * 0.9, cy + r * 0.05, r * 0.5, r * 0.4)
  } else if (item === 'ram') {
    // memory chip with pins
    ctx.beginPath()
    ctx.rect(bx - r * 1.1, cy - r * 0.7, r * 2.2, r * 1.4)
    strokeFill(ctx, o, a)
    for (let i = 0; i < 4; i++) {
      const x = bx - r * 0.8 + i * r * 0.53
      pl(ctx, [
        [x, cy + r * 0.7],
        [x, cy + r],
      ])
      ctx.stroke()
    }
    ctx.fillStyle = o.rgba(a * 0.8)
    ctx.fillRect(bx - r * 0.6, cy - r * 0.3, r * 1.2, r * 0.6)
  } else if (item === 'cell' || item === 'battery' || item === 'bh') {
    ctx.beginPath()
    ctx.rect(bx - r * 0.55, cy - r, r * 1.1, r * 2)
    strokeFill(ctx, o, a)
    ctx.strokeRect(bx - r * 0.25, cy - r * 1.25, r * 0.5, r * 0.25)
    pl(
      ctx,
      item === 'battery'
        ? [
            [bx - r * 0.3, cy],
            [bx + r * 0.3, cy],
          ]
        : [
            [bx + r * 0.15, cy - r * 0.6],
            [bx - r * 0.2, cy + r * 0.05],
            [bx + r * 0.2, cy - r * 0.05],
            [bx - r * 0.15, cy + r * 0.6],
          ],
    )
    ctx.stroke()
  } else if (item === 'overclock' || item === 'shield' || item === 'scan' || item === 'cache') {
    const rr = r * 1.3
    for (const k of [1, 0.65]) {
      pl(ctx, [
        [bx, cy - rr * k],
        [bx + rr * k, cy],
        [bx, cy + rr * k],
        [bx - rr * k, cy],
      ], true)
      if (k === 1) strokeFill(ctx, o, a)
      else {
        ctx.strokeStyle = o.rgba(a * 0.6)
        ctx.stroke()
      }
    }
    const glyph = item === 'overclock' ? '»' : item === 'shield' ? '◈' : item === 'scan' ? '≋' : '◇'
    if (r > 3) {
      ctx.font = `${Math.round(rr)}px "Share Tech Mono", ui-monospace, monospace`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = o.rgba(a)
      ctx.fillText(glyph, bx, cy + 1)
    }
  } else {
    // weapon crate on a stand
    ctx.beginPath()
    ctx.rect(bx - r * 2.2, cy - r * 0.6, r * 4.4, r * 1.2)
    strokeFill(ctx, o, a)
    for (const sx of [-1, 1]) {
      pl(ctx, [
        [bx + sx * r * 2.2, cy - r * 0.2],
        [bx + sx * r * 1.9, cy - r * 0.6],
      ])
      ctx.stroke()
    }
    pl(ctx, [
      [bx - r * 1.6, cy],
      [bx + r * 1.2, cy - r * 0.2],
    ])
    ctx.lineWidth = 2
    ctx.stroke()
  }
  if (S > 46) {
    ctx.font = `${Math.min(11, Math.max(8, Math.round(S * 0.055)))}px "Share Tech Mono", ui-monospace, monospace`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'
    ctx.fillStyle = o.rgba(a * 0.85)
    ctx.fillText(PICKUP_LABEL[item] ?? item.toUpperCase(), bx, by + S * 0.06)
  }
}

// ── weapon in your hands ────────────────────────────────────────────

function drawViewmodel(ctx: CanvasRenderingContext2D, weapon: string, o: RenderOpts, hot: boolean) {
  const { w, h } = o
  const u = Math.min(w, h * 1.25) / 330
  const ax = w * 0.5 + VM_X * u
  const ay = h
  const P = (x: number, y: number): [number, number] => [ax + x * u, ay + y * u]
  const shape = (pts: [number, number][], a = 0.95, width = 1.5) => {
    pl(ctx, pts.map(([x, y]) => P(x, y)), true)
    strokeFill(ctx, o, a, width)
  }
  const line = (pts: [number, number][], a = 0.7, width = 1) => {
    pl(ctx, pts.map(([x, y]) => P(x, y)))
    ctx.strokeStyle = o.rgba(a)
    ctx.lineWidth = width
    ctx.stroke()
  }
  const ring = (x: number, y: number, rx: number, ry: number, rot: number, a = 0.85, fill = true) => {
    const [cx, cy] = P(x, y)
    ctx.beginPath()
    ctx.ellipse(cx, cy, rx * u, ry * u, rot, 0, Math.PI * 2)
    if (fill) strokeFill(ctx, o, a, 1.2)
    else {
      ctx.strokeStyle = o.rgba(a)
      ctx.lineWidth = 1.2
      ctx.stroke()
    }
  }
  // gloved hand under the grip, shared by every weapon
  const hand = () => {
    shape([[46, -6], [70, -22], [104, 4], [96, 20], [52, 20]], 0.8, 1.3)
    for (let i = 0; i < 3; i++) line([[58 + i * 10, -10 - i * 3], [66 + i * 10, 6 - i * 2]], 0.45)
  }
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.shadowColor = o.rgba(1)
  ctx.shadowBlur = hot ? 8 : 0
  if (weapon === 'pistol') {
    // grip, frame, then the slide narrowing toward the muzzle
    shape([[38, -30], [66, -40], [90, 14], [54, 20]])
    shape([[10, -70], [46, -24], [58, -16], [56, -32], [22, -78]], 0.9)
    line([[40, -22], [30, -8], [48, -14]], 0.7, 1.4)
    shape([[-7, -90], [9, -94], [62, -36], [34, -22]])
    line([[1, -92], [48, -29]], 0.5)
    for (let i = 0; i < 5; i++) line([[36 + i * 4, -44 + i * 4.5], [46 + i * 4, -48 + i * 4.5]], 0.55)
    ring(1, -92, 5, 3, -0.8, 1)
    line([[3, -96], [6, -100]], 0.9, 2)
    // top rail, rear sight, ejection port, a status LED and the trigger guard
    line([[-3, -95], [9, -99], [60, -41]], 0.55)
    line([[52, -50], [57, -54], [60, -48]], 0.85, 1.4)
    shape([[22, -66], [32, -70], [38, -62], [28, -58]], 0.7, 1)
    line([[46, -22], [40, -6], [56, -2], [60, -14]], 0.6)
    const [lx, ly] = P(48, -30)
    ctx.beginPath()
    ctx.arc(lx, ly, 1.8 * u, 0, Math.PI * 2)
    ctx.fillStyle = o.rgba(o.blink ? 1 : 0.4)
    ctx.fill()
    hand()
  } else if (weapon === 'chainsaw') {
    // engine block with a top handle, a long bar and its teeth
    shape([[6, -50], [66, -70], [102, -10], [34, 16]])
    for (let i = 0; i < 5; i++) line([[30 + i * 10, -46 - i * 3], [46 + i * 10, -4 - i * 3]], 0.4)
    line([[22, -58], [36, -96], [78, -96], [80, -70]], 0.9, 2.4)
    shape([[-28, -116], [-12, -122], [34, -46], [14, -36]])
    line([[-20, -119], [24, -41]], 0.45)
    for (let i = 0; i <= 10; i++) {
      const t = i / 10
      const lx = -28 + 42 * t
      const ly = -116 + 80 * t
      const rx = -12 + 46 * t
      const ry = -122 + 76 * t
      line([[lx, ly], [lx - 5, ly + 1], [lx + 1, ly + 5]], 0.85)
      line([[rx, ry], [rx + 5, ry - 1], [rx + 1, ry + 5]], 0.85)
    }
    ring(-20, -119, 7, 4, -1, 0.9)
    // exhaust grille, pull-cord ring, fuel cap and a cable into the glove
    for (let i = 0; i < 4; i++) line([[70 + i * 6, -62 + i * 8], [78 + i * 6, -66 + i * 8]], 0.6)
    ring(88, -34, 7, 5, 0.4, 0.8, false)
    line([[88, -34], [72, -40]], 0.5)
    ring(40, -60, 4, 3, 0, 0.8)
    line([[94, -10], [104, 8], [96, 18]], 0.45)
    hand()
  } else if (weapon === 'laser') {
    shape([[20, -46], [76, -68], [104, 0], [38, 16]])
    shape([[-8, -102], [8, -106], [48, -38], [22, -26]])
    for (let i = 0; i < 5; i++) ring(5 + i * 8.5, -92 + i * 13, 11, 4.5, -1.0, 0.9)
    shape([[40, -72], [64, -82], [72, -66], [48, -56]], 0.85, 1.2)
    ring(68, -75, 4, 4, 0, 1, false)
    line([[46, -36], [84, -50]], 0.5)
    line([[52, -24], [90, -38]], 0.5)
    // heat-sink fins along the barrel, a charge gauge and the power cable
    for (let i = 0; i < 4; i++) line([[16 + i * 8, -84 + i * 12], [26 + i * 8, -90 + i * 12]], 0.55)
    shape([[56, -54], [74, -60], [78, -52], [60, -46]], 0.7, 1)
    for (let i = 0; i < 4; i++) line([[59 + i * 4, -53 + i * -1.4], [59 + i * 4, -49 + i * -1.4]], i < 3 ? 0.95 : 0.3, 1.6)
    line([[92, -20], [110, -6], [104, 14]], 0.45, 1.2)
    const [tx, ty] = P(0, -104)
    ctx.beginPath()
    ctx.arc(tx, ty, 3.5 * u, 0, Math.PI * 2)
    ctx.fillStyle = o.rgba(0.95)
    ctx.fill()
    hand()
  } else if (weapon === 'beam') {
    shape([[18, -40], [80, -62], [106, 4], [36, 16]])
    shape([[-16, -88], [20, -98], [60, -38], [24, -22]])
    for (const sgn of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const bx = 2 + i * 12 + sgn * 18
        const by = -82 + i * 15
        shape([[bx, by], [bx + sgn * 20, by - 12], [bx + sgn * 6, by + 8]], 0.8, 1.1)
      }
    }
    const [cx, cy] = P(2, -94)
    ctx.beginPath()
    ctx.arc(cx, cy, 9 * u, 0, Math.PI * 2)
    ctx.fillStyle = o.rgba(0.6)
    ctx.fill()
    ctx.strokeStyle = o.rgba(1)
    ctx.lineWidth = 1.5
    ctx.stroke()
    ring(2, -94, 15, 7, -0.85, 0.7, false)
    for (let i = 0; i < 4; i++) line([[14 + i * 9, -70 + i * 12], [30 + i * 9, -76 + i * 12]], 0.6)
    // coil windings around the emitter neck, a vent and the feed line
    for (let i = 0; i < 6; i++) ring(10 + i * 4, -80 + i * 6, 6, 2.5, -0.9, 0.55, false)
    shape([[66, -40], [86, -48], [90, -36], [70, -28]], 0.7, 1)
    for (let i = 0; i < 3; i++) line([[70 + i * 6, -38], [74 + i * 6, -32]], 0.5)
    line([[96, -8], [112, 4], [104, 18]], 0.45, 1.2)
    hand()
  } else if (weapon === 'blackhole') {
    hand()
    line([[0, -88], [28, -50]], 0.95, 2.4)
    line([[14, -92], [42, -54]], 0.95, 2.4)
    const [cx, cy] = P(48, -34)
    ctx.beginPath()
    ctx.arc(cx, cy, 30 * u, 0, Math.PI * 2)
    strokeFill(ctx, o, 0.95, 1.8)
    ctx.beginPath()
    for (let i = 0; i <= 28; i++) {
      const t = i / 28
      const ang = t * Math.PI * 4 + o.blink * 0.8
      const rr = 26 * u * (1 - t)
      const x = cx + Math.cos(ang) * rr
      const y = cy + Math.sin(ang) * rr
      if (i) ctx.lineTo(x, y)
      else ctx.moveTo(x, y)
    }
    ctx.strokeStyle = o.rgba(0.7)
    ctx.lineWidth = 1
    ctx.stroke()
    ring(6, -90, 11, 5, -0.9, 0.95, false)
    // containment clamps around the chamber and a warning tick
    for (const ang of [0.6, 2.2, 3.8, 5.4]) {
      const x0 = 48 + Math.cos(ang) * 30
      const y0 = -34 + Math.sin(ang) * 30
      line([[x0, y0], [48 + Math.cos(ang) * 37, -34 + Math.sin(ang) * 37]], 0.85, 2)
    }
    ring(48, -34, 34, 34, 0, 0.3, false)
    line([[74, -62], [80, -70]], o.blink ? 0.9 : 0.3, 2)
  }
  ctx.restore()
}
