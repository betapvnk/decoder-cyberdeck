import { useCallback, useEffect, useRef, useState } from 'react'
import { STORAGE_KEYS, readStored } from './usePersistentState'
import { cameraError, cameraUnavailable, releaseStream, requestBackCamera, watchVideoFrames } from '../lib/camera'
import { PpgTracker, type PpgPhase } from '../lib/ppg'

/**
 * SYNC VITALS for PULSE: a small camera heart-rate scan that reuses the VITALS module's
 * camera helpers and PPG tracker. It never saves readings; it only reports a locked BPM.
 */

export type VitalsSyncStatus = 'idle' | 'starting' | 'scanning' | 'error'

export type VitalsSyncView = { phase: PpgPhase; progress: number; bpm: number | null; provisional: number | null }

const IDLE: VitalsSyncView = { phase: 'nofinger', progress: 0, bpm: null, provisional: null }

type StoredReading = { id: string; at: string; bpm: number; q: number }

/** Newest saved VITALS reading, or null. */
export function lastVitalsReading(): number | null {
  const list = readStored<StoredReading[]>(STORAGE_KEYS.pulseReadings, [], (v): v is StoredReading[] => Array.isArray(v))
  const r = list.find((x) => x && typeof x.bpm === 'number' && Number.isFinite(x.bpm))
  return r ? Math.round(r.bpm) : null
}

export function useVitalsSync(onLocked: (bpm: number) => void) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const trackerRef = useRef(new PpgTracker())
  const framesRef = useRef<{ cancel: () => void } | null>(null)
  const sessionRef = useRef(0)
  const lockedRef = useRef(onLocked)
  lockedRef.current = onLocked
  const [status, setStatus] = useState<VitalsSyncStatus>('idle')
  const [view, setView] = useState<VitalsSyncView>(IDLE)
  const [error, setError] = useState<string | null>(null)

  const stop = useCallback(() => {
    sessionRef.current += 1
    framesRef.current?.cancel()
    framesRef.current = null
    releaseStream(streamRef.current)
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    trackerRef.current.reset()
    setView(IDLE)
    setStatus('idle')
  }, [])

  const start = useCallback(async () => {
    setError(null)
    const unavailable = cameraUnavailable('skip this and play at 60 BPM')
    if (unavailable) {
      setError(unavailable)
      setStatus('error')
      return
    }
    const session = ++sessionRef.current
    const live = () => sessionRef.current === session
    setStatus('starting')
    let stream: MediaStream
    try {
      stream = await requestBackCamera()
    } catch (err) {
      if (!live()) return
      setError(cameraError(err, 'skip this and play at 60 BPM'))
      setStatus('error')
      return
    }
    if (!live()) {
      stream.getTracks().forEach((t) => t.stop())
      return
    }
    streamRef.current = stream
    const video = videoRef.current
    if (!video) {
      releaseStream(stream)
      return
    }
    video.srcObject = stream
    try {
      await video.play()
    } catch {
      /* muted + playsInline: frames are still read below */
    }
    if (!live()) return
    trackerRef.current.reset()
    setStatus('scanning')

    const off = document.createElement('canvas')
    const SIZE = 24
    off.width = SIZE
    off.height = SIZE
    const octx = off.getContext('2d', { willReadFrequently: true })
    let lastUi = 0
    const sample = (now: number) => {
      if (!octx || video.readyState < 2 || !video.videoWidth) return
      const vw = video.videoWidth
      const vh = video.videoHeight
      octx.drawImage(video, vw * 0.25, vh * 0.25, vw * 0.5, vh * 0.5, 0, 0, SIZE, SIZE)
      const px = octx.getImageData(0, 0, SIZE, SIZE).data
      let r = 0
      let g = 0
      let b = 0
      for (let i = 0; i < px.length; i += 4) {
        r += px[i]!
        g += px[i + 1]!
        b += px[i + 2]!
      }
      const n = px.length / 4
      const st = trackerRef.current.push(now, { r: r / n, g: g / n, b: b / n })
      if (st.phase === 'locked' && st.bpm != null) {
        lockedRef.current(st.bpm)
        return
      }
      if (now - lastUi > 160) {
        lastUi = now
        setView({ phase: st.phase, progress: st.progress, bpm: st.bpm, provisional: st.provisional })
      }
    }
    framesRef.current = { cancel: watchVideoFrames(video, sample) }
  }, [])

  useEffect(() => {
    const onHide = () => {
      if (document.hidden) stop()
    }
    document.addEventListener('visibilitychange', onHide)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      stop()
    }
  }, [stop])

  return { videoRef, status, view, error, start, stop }
}
