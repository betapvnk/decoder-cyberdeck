/** Shared camera lifecycle helpers for Pulse and Residue. */

export type TorchCaps = MediaTrackCapabilities & { torch?: boolean }
export type TorchConstraint = MediaTrackConstraintSet & { torch?: boolean }

/** Friendly message for a getUserMedia failure; every one points to the fallback. */
export function cameraError(err: unknown, fallback: string): string {
  const name = err && typeof err === 'object' && 'name' in err ? String((err as { name: unknown }).name) : ''
  if (name === 'NotAllowedError' || name === 'SecurityError')
    return `Camera permission was blocked. Allow camera access for this site in your browser settings and try again, or ${fallback}.`
  if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'DevicesNotFoundError')
    return `No camera found on this device. ${capitalize(fallback)}.`
  if (name === 'NotReadableError' || name === 'AbortError')
    return `The camera is busy (another app may be using it). Close it and try again, or ${fallback}.`
  return `Could not start the camera. ${capitalize(fallback)}.`
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** Why the camera cannot be used at all, or null if it can be tried. */
export function cameraUnavailable(fallback: string): string | null {
  if (!window.isSecureContext)
    return `The camera only works on a secure (https) page. Open the deck from its https link, or ${fallback}.`
  if (!navigator.mediaDevices?.getUserMedia)
    return `This browser does not give web apps camera access. ${capitalize(fallback)}.`
  return null
}

/** Back camera, low resolution by default (160×120), ~30fps. No audio. */
export function requestBackCamera(size: { width: number; height: number } = { width: 160, height: 120 }): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      facingMode: { ideal: 'environment' },
      width: { ideal: size.width },
      height: { ideal: size.height },
      frameRate: { ideal: 30 },
    },
  })
}

/** Turn the torch off where supported, then stop every track. */
export function releaseStream(stream: MediaStream | null): void {
  if (!stream) return
  for (const track of stream.getVideoTracks()) {
    const caps = (track.getCapabilities?.() ?? {}) as TorchCaps
    if (caps.torch) track.applyConstraints({ advanced: [{ torch: false } as TorchConstraint] }).catch(() => {})
  }
  for (const track of stream.getTracks()) track.stop()
}

/** Call `onFrame` per new video frame (requestVideoFrameCallback, else rAF). Returns a cancel function. */
export function watchVideoFrames(video: HTMLVideoElement, onFrame: (nowMs: number) => void): () => void {
  let cancelled = false
  let raf = 0
  let vfc = 0
  let lastMediaTime = -1
  const hasVfc = 'requestVideoFrameCallback' in HTMLVideoElement.prototype
  if (hasVfc) {
    const tick = (now: number) => {
      if (cancelled) return
      onFrame(now)
      vfc = video.requestVideoFrameCallback(tick)
    }
    vfc = video.requestVideoFrameCallback(tick)
  } else {
    const tick = (now: number) => {
      if (cancelled) return
      if (video.currentTime !== lastMediaTime) {
        lastMediaTime = video.currentTime
        onFrame(now)
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
  }
  return () => {
    cancelled = true
    cancelAnimationFrame(raf)
    if (hasVfc && vfc) video.cancelVideoFrameCallback(vfc)
  }
}
