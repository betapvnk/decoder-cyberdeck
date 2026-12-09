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

  // bloom on the floor in front of lit doorways
  for (const dcl of floor.decals) {
    if (dcl.kind !== 'door' || !dcl.lit) continue
    drawDoorBloom(ctx, pos, dcl, P, o)
  }

  // ── walls ────────────────────────────────────────────────────────
  const frontSide = opposite(pos.facing)
  const rightWallSide = turnLeft(pos.facing) // faces of cells on the right point left
  const leftWallSide = turnRight(pos.facing)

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
      const alpha = fade(zn)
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
  }
  ctx.shadowBlur = 0
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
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
