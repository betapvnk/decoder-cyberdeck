import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { useDeckRoute } from '../../hooks/useDeckRoute'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'
import { redeem, unlockTitle } from '../../hooks/useProgress'
import { applyQrScan, remainingToday, useQrDrops } from '../../hooks/useQrDrops'
import { cameraError, cameraUnavailable, releaseStream, requestBackCamera, watchVideoFrames } from '../../lib/camera'
import { copyText } from '../../lib/clipboard'
import { parseUnlockPayload } from '../../lib/progress'
import { DROP_CAP, type AwardedDrop } from '../../lib/qrDrops'
import { DropReveal } from '../../components/DropReveal'

type Mode = 'idle' | 'starting' | 'scanning'
type Result =
  | { kind: 'text'; text: string }
  | { kind: 'url'; text: string; host: string }
  | { kind: 'album'; text: string; status: 'unlocked' | 'already' | 'unknown'; title?: string }

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> }
type DetectorCtor = {
  new (opts: { formats: string[] }): Detector
  getSupportedFormats?: () => Promise<string[]>
}

const FALLBACK = 'use FROM PHOTO instead'
const SCAN_INTERVAL_MS = 140
const MAX_W = 480

async function nativeDetector(): Promise<Detector | null> {
  const Ctor = (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector
  if (!Ctor) return null
  try {
    const formats = (await Ctor.getSupportedFormats?.()) ?? []
    if (!formats.includes('qr_code')) return null
    return new Ctor({ formats: ['qr_code'] })
  } catch {
    return null
  }
}

let jsqrPromise: Promise<typeof import('jsqr').default> | null = null
function loadJsQr() {
  jsqrPromise ??= import('jsqr').then((m) => m.default)
  return jsqrPromise
}

/** Decode a QR from any drawable source: native BarcodeDetector first, jsQR fallback. */
async function decodeFrom(
  src: CanvasImageSource,
  w: number,
  h: number,
  canvas: HTMLCanvasElement,
  native: Detector | null,
): Promise<string | null> {
  if (native) {
    try {
      const hits = await native.detect(src)
      if (hits[0]?.rawValue) return hits[0].rawValue
    } catch {
      /* fall through to jsQR */
    }
  }
  const scale = Math.min(1, MAX_W / w)
  const cw = Math.max(1, Math.round(w * scale))
  const ch = Math.max(1, Math.round(h * scale))
  if (canvas.width !== cw) canvas.width = cw
  if (canvas.height !== ch) canvas.height = ch
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  ctx.drawImage(src, 0, 0, cw, ch)
  const img = ctx.getImageData(0, 0, cw, ch)
  const jsQR = await loadJsQr()
  const code = jsQR(img.data, cw, ch, { inversionAttempts: 'attemptBoth' })
  return code?.data || null
}

export function ScanTool() {
  const reduced = usePrefersReducedMotion()
  const { navigate } = useDeckRoute()
  const [mode, setMode] = useState<Mode>('idle')
  const modeRef = useRef<Mode>('idle')
  modeRef.current = mode
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<Result | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const [drop, setDrop] = useState<AwardedDrop | null>(null)
  const [dropNote, setDropNote] = useState<'capped' | 'duplicate' | null>(null)
  const qr = useQrDrops()
  const left = remainingToday(qr)
  const videoRef = useRef<HTMLVideoElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const cancelRef = useRef<(() => void) | null>(null)
  const sessionRef = useRef(0)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  const stop = useCallback(() => {
    sessionRef.current += 1
    cancelRef.current?.()
    cancelRef.current = null
    releaseStream(streamRef.current)
    streamRef.current = null
    const v = videoRef.current
    if (v) v.srcObject = null
    setMode('idle')
  }, [])

  const handle = useCallback(async (text: string) => {
    setConfirmOpen(false)
    setDrop(null)
    setDropNote(null)
    const code = parseUnlockPayload(text)
    if (code) {
      const r = await redeem(code)
      setResult({
        kind: 'album',
        text,
        status: r.status,
        ...(r.status !== 'unknown' ? { title: unlockTitle(r.itemId) } : {}),
      })
      return
    }
    const loot = await applyQrScan(text)
    if (loot.status === 'drop') setDrop(loot.drop)
    else if (loot.status === 'capped') setDropNote('capped')
    else if (loot.status === 'duplicate') setDropNote('duplicate')
    if (/^https?:\/\/\S+$/i.test(text.trim())) {
      try {
        const u = new URL(text.trim())
        setResult({ kind: 'url', text: u.href, host: u.host })
        return
      } catch {
        /* not a URL after all */
      }
    }
    setResult({ kind: 'text', text })
  }, [])

  const start = useCallback(async () => {
    setError(null)
    setResult(null)
    setDrop(null)
    setDropNote(null)
    setConfirmOpen(false)
    const unavailable = cameraUnavailable(FALLBACK)
    if (unavailable) {
      setError(unavailable)
      return
    }
    setMode('starting')
    const session = ++sessionRef.current
    const live = () => sessionRef.current === session
    let stream: MediaStream
    try {
      stream = await requestBackCamera({ width: 640, height: 480 })
    } catch (err) {
      if (!live()) return
      setError(cameraError(err, FALLBACK))
      setMode('idle')
      return
    }
    if (!live()) {
      releaseStream(stream)
      return
    }
    streamRef.current = stream
    const video = videoRef.current
    if (!video) return
    video.srcObject = stream
    try {
      await video.play()
    } catch {
      /* muted + playsInline autoplays */
    }
    if (!live()) return
    setMode('scanning')
    const native = await nativeDetector()
    void loadJsQr()
    canvasRef.current ??= document.createElement('canvas')
    let last = 0
    let busy = false
    cancelRef.current = watchVideoFrames(video, (now) => {
      if (busy || now - last < SCAN_INTERVAL_MS || video.readyState < 2 || !video.videoWidth) return
      last = now
      busy = true
      decodeFrom(video, video.videoWidth, video.videoHeight, canvasRef.current!, native)
        .then((text) => {
          if (text && live()) {
            stop()
            void handle(text)
          }
        })
        .finally(() => {
          busy = false
        })
    })
  }, [handle, stop])

  const onPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError(null)
    setResult(null)
    setDrop(null)
    setDropNote(null)
    try {
      const bmp = await createImageBitmap(file)
      canvasRef.current ??= document.createElement('canvas')
      const scale = Math.min(1, 1024 / Math.max(bmp.width, bmp.height))
      const text = await decodeFrom(bmp, bmp.width * scale, bmp.height * scale, canvasRef.current, await nativeDetector())
      bmp.close()
      if (text) await handle(text)
      else setError('No QR code found in that photo. Try a sharper, closer shot.')
    } catch {
      setError('Could not read that image.')
    }
  }

  const stopRef = useRef(stop)
  stopRef.current = stop
  useEffect(() => {
    const onHide = () => {
      if (document.hidden && modeRef.current !== 'idle') stopRef.current()
    }
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', onHide)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', onHide)
      stopRef.current()
    }
  }, [])

  const busy = mode !== 'idle'

  return (
    <div className="tool-body scan-tool">
      <div className={`scan-view ${busy ? 'is-on' : ''} ${reduced ? 'is-still' : ''}`}>
        <video ref={videoRef} className="scan-video" muted playsInline aria-label="Camera viewfinder" />
        <span className="scan-corners" aria-hidden="true" />
        {busy ? <span className="scan-sweep" aria-hidden="true" /> : null}
        {!busy ? <span className="scan-idle">{result ? 'LOCKED' : 'CAMERA OFF'}</span> : null}
      </div>
      <p className="tool-status" role="status">
        {mode === 'starting' ? 'WAKING CAMERA…' : mode === 'scanning' ? 'SEARCHING FOR CODE…' : result ? 'CODE DECODED' : 'READY'}
      </p>
      <p className={`scan-drops ${left === 0 ? 'is-empty' : ''}`} aria-label={`${DROP_CAP - left} of ${DROP_CAP} bonus drops found today`}>
        <span>Scan any QR code for a bonus drop ({DROP_CAP - left}/{DROP_CAP} today)</span>
        <span className="scan-drops-ticks" aria-hidden="true">
          {Array.from({ length: DROP_CAP }, (_, i) => (
            <span key={i} className={i < DROP_CAP - left ? 'drop-tick is-on' : 'drop-tick'} />
          ))}
        </span>
      </p>

      {drop ? <DropReveal drop={drop} reduced={reduced} /> : null}
      {dropNote === 'capped' ? (
        <p className="drop-limit" role="status">
          BONUS DROP LIMIT REACHED — {DROP_CAP}/{DROP_CAP} TODAY · RESETS AT MIDNIGHT
        </p>
      ) : null}
      {dropNote === 'duplicate' ? (
        <p className="drop-limit is-dim" role="status">
          ALREADY SCANNED — TRY A DIFFERENT QR CODE
        </p>
      ) : null}

      {result ? (
        <section className="scan-result">
          {result.kind === 'album' ? (
            <>
              <p className="ui-label">SECRET CODE</p>
              {result.status === 'unlocked' ? (
                <p className="scan-album is-ok">KEY ACCEPTED → {result.title}</p>
              ) : result.status === 'already' ? (
                <p className="scan-album">KEY ALREADY USED → {result.title}</p>
              ) : (
                <p className="scan-album is-bad">UNKNOWN DECODER KEY. THE GATE STAYS SHUT.</p>
              )}
              {result.status !== 'unknown' ? (
                <Button compact onClick={() => navigate('tools', 'archive')}>
                  VIEW REWARDS
                </Button>
              ) : null}
            </>
          ) : (
            <>
              <p className="ui-label">{result.kind === 'url' ? 'LINK' : 'TEXT'}</p>
              <p className="scan-text">{result.text}</p>
              <div className="ui-row">
                <Button
                  variant="ghost"
                  compact
                  onClick={() => {
                    void copyText(result.text).then((ok) => {
                      setCopied(ok)
                      window.setTimeout(() => setCopied(false), 1200)
                    })
                  }}
                >
                  {copied ? 'COPIED' : 'COPY'}
                </Button>
                {result.kind === 'url' && !confirmOpen ? (
                  <Button variant="ghost" compact onClick={() => setConfirmOpen(true)}>
                    OPEN
                  </Button>
                ) : null}
              </div>
              {result.kind === 'url' && confirmOpen ? (
                <div className="scan-confirm" role="alertdialog" aria-label="Confirm opening link">
                  <p>
                    OPEN <strong>{result.host}</strong> IN A NEW TAB? Only open links you trust.
                  </p>
                  <div className="ui-row">
                    <Button
                      compact
                      onClick={() => {
                        window.open(result.text, '_blank', 'noopener,noreferrer')
                        setConfirmOpen(false)
                      }}
                    >
                      OPEN LINK
                    </Button>
                    <Button variant="ghost" compact onClick={() => setConfirmOpen(false)}>
                      CANCEL
                    </Button>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </section>
      ) : null}

      {error ? (
        <p className="pulse-error" role="alert">
          {error}
        </p>
      ) : null}

      <div className="ui-row">
        {busy ? (
          <Button variant="danger" onClick={stop}>
            STOP
          </Button>
        ) : (
          <Button onClick={() => void start()}>{result ? 'SCAN AGAIN' : 'START SCAN'}</Button>
        )}
        <Button variant="ghost" onClick={() => fileRef.current?.click()} disabled={busy}>
          FROM PHOTO
        </Button>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => void onPhoto(e)} />
      </div>
      <p className="ui-hint">Any QR code can give a bonus drop, up to {DROP_CAP} a day. Secret DECODER: codes open special rewards and do not count toward the {DROP_CAP}.</p>
    </div>
  )
}
