/**
 * UNDERGRID first-person wireframe renderer (canvas 2D).
 * Painter's algorithm: floor/ceiling grid first, then wall cells far to near, outer to inner,
 * each face filled black and stroked in phosphor so nearer walls hide farther ones.
 */
import { decalsOn, isWall, opposite, relCell, turnLeft, turnRight, type Decal, type MazeFloor, type MazePos } from '../../lib/maze'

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
const GLYPH_POOL = ['X7', 'Δ3', '::/', '0x2F', 'RSD', '/|\\', 'Ξ', '7Λ', '--?', '◊◊', '#0', 'Λ/']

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
  const zNear = 0.22
  const zFar = DEPTH + EYE + 0.5
  ctx.shadowColor = rgba(0.9)
  ctx.shadowBlur = 7
  for (let l = -7.5; l <= 7.5; l += 0.5) {
    const major = Math.abs((l + 0.5) % 1) < 1e-6
    for (let z = zNear; z < zFar; z += 0.5) {
      const z2 = Math.min(zFar, z + 0.5)
      const a = fade((z + z2) / 2)
      line(P(l, z, 0.5), P(l, z2, 0.5), a * (major ? 1 : 0.42))
      if (major && Math.abs(l) <= 1.5) line(P(l, z, -0.5), P(l, z2, -0.5), a * 0.28)
    }
  }
  for (let z = EYE - 0.5; z <= zFar; z += 0.5) {
    if (z < zNear) continue
    const major = Math.abs(((z - (EYE - 0.5)) % 1)) < 1e-6
    const a = fade(z)
    line(P(-7.5, z, 0.5), P(7.5, z, 0.5), a * (major ? 1 : 0.42))
    if (major) line(P(-1.5, z, -0.5), P(1.5, z, -0.5), a * 0.25)
  }
  // horizon haze line
  line([0, cy], [w, cy], 0.08)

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

  ctx.shadowBlur = scale > 40 ? 6 : 3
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
    // stray scratched glyph on some plain faces
    if (!decals.length && r() < 0.28 && scale > 30) {
      const g = GLYPH_POOL[Math.floor(r() * GLYPH_POOL.length)]!
      faceText(ctx, map, 0.25 + r() * 0.5, -0.05 + r() * 0.2, g, 0.07, alpha * 0.55, front, o)
    }
  }

  for (const d of decals) {
    if (d.kind === 'pipes') drawPipes(seg, map, ctx, alpha, rgba)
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
) {
  const e = 0.01
  const p = map(u, v)
  const pu = map(u + e, v)
  const pv = map(u, v + e)
  const exx = (pu[0] - p[0]) / e
  const exy = (pu[1] - p[1]) / e
  const eyx = (pv[0] - p[0]) / e
  const eyy = (pv[1] - p[1]) / e
  if (Math.abs(eyy) * sizeV < 3) return
  const k = sizeV / 10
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
  // frame
  poly(ctx, faceRect(map, u0, top, u1, 0.5))
  ctx.fillStyle = d.lit ? o.rgba(0.32) : '#000'
  if (d.lit) {
    ctx.shadowBlur = Math.max(10, scale * 0.6)
    ctx.shadowColor = o.rgba(1)
  }
  ctx.fill()
  ctx.strokeStyle = o.rgba(a)
  ctx.lineWidth = scale > 100 ? 2 : 1.2
  ctx.stroke()
  ctx.shadowBlur = 3
  ctx.shadowColor = o.rgba(0.9)
  const iu = (u1 - u0) * 0.08
  poly(ctx, faceRect(map, u0 + iu, top + 0.04, u1 - iu, 0.5))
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
  // plate
  const mid = (u0 + u1) / 2
  const pw = Math.min(0.11, (u1 - u0) * 0.3)
  poly(ctx, faceRect(map, mid - pw, top + 0.07, mid + pw, top + 0.16))
  ctx.fillStyle = '#000'
  ctx.fill()
  ctx.strokeStyle = o.rgba(a)
  ctx.stroke()
  faceText(ctx, map, mid, top + 0.115, d.label, 0.06, a, front, o)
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
  poly(ctx, faceRect(map, u0, top, u1, bottom))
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
    faceText(ctx, map, tu, top + 0.085 + i * 0.075, s, 0.046, a, front, o, 'left')
  })
}
