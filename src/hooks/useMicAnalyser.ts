import { useEffect, useRef, useState } from 'react'
import { SAMPLE_MIC_FFT_SIZE } from '../data/sample'

export type MicAnalyser = {
  active: boolean
  error: string | null
  getTimeDomain: (target: Uint8Array) => boolean
  getFrequency: (target: Uint8Array) => boolean
  fftSize: number
}

/**
 * Optional microphone input for Scope and Spectrum.
 * Falls back quietly if permission is denied or getUserMedia is missing.
 */
export function useMicAnalyser(enabled: boolean): MicAnalyser {
  const [active, setActive] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const ctxRef = useRef<AudioContext | null>(null)

  useEffect(() => {
    if (!enabled) {
      stopMic(streamRef, ctxRef, analyserRef)
      setActive(false)
      setError(null)
      return
    }

    let cancelled = false
    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('no audio input on this deck')
        setActive(false)
        return
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
          video: false,
        })
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        const ctx = new AudioContext()
        const source = ctx.createMediaStreamSource(stream)
        const analyser = ctx.createAnalyser()
        analyser.fftSize = SAMPLE_MIC_FFT_SIZE
        analyser.smoothingTimeConstant = 0.65
        source.connect(analyser)
        streamRef.current = stream
        ctxRef.current = ctx
        analyserRef.current = analyser
        setError(null)
        setActive(true)
      } catch {
        setError('mic access denied — using sample source')
        setActive(false)
      }
    }
    void start()

    return () => {
      cancelled = true
      stopMic(streamRef, ctxRef, analyserRef)
    }
  }, [enabled])

  return {
    active,
    error,
    fftSize: SAMPLE_MIC_FFT_SIZE,
    getTimeDomain: (target) => {
      const node = analyserRef.current
      if (!node) return false
      if (target.length !== node.fftSize) return false
      node.getByteTimeDomainData(target as Uint8Array<ArrayBuffer>)
      return true
    },
    getFrequency: (target) => {
      const node = analyserRef.current
      if (!node) return false
      if (target.length !== node.frequencyBinCount) return false
      node.getByteFrequencyData(target as Uint8Array<ArrayBuffer>)
      return true
    },
  }
}

function stopMic(
  streamRef: { current: MediaStream | null },
  ctxRef: { current: AudioContext | null },
  analyserRef: { current: AnalyserNode | null },
) {
  streamRef.current?.getTracks().forEach((t) => t.stop())
  streamRef.current = null
  analyserRef.current = null
  const ctx = ctxRef.current
  ctxRef.current = null
  if (ctx && ctx.state !== 'closed') void ctx.close()
}
