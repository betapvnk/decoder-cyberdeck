/**
 * Optional focus-window ambient layer for UPLINK.
 *
 * Set HUM_STEM_URL to a same-origin or CORS-enabled audio file to replace
 * the generated brown-noise + sine pad with a looped album stem later.
 * Leave it null to keep the synthesized drone.
 */
export const HUM_STEM_URL: string | null = null

let sharedCtx: AudioContext | null = null

export function getUplinkAudio(): AudioContext {
  if (!sharedCtx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) throw new Error('Web Audio is not available')
    sharedCtx = new Ctor()
  }
  return sharedCtx
}

export async function unlockUplinkAudio(): Promise<AudioContext> {
  const ctx = getUplinkAudio()
  if (ctx.state === 'suspended') await ctx.resume()
  return ctx
}

function clampVol(v: number): number {
  if (!Number.isFinite(v)) return 0
  return Math.min(1, Math.max(0, v))
}

function brownNoiseBuffer(ctx: AudioContext, seconds = 6): AudioBuffer {
  const rate = ctx.sampleRate
  const len = Math.max(rate, Math.floor(rate * seconds))
  const buf = ctx.createBuffer(2, len, rate)
  const fade = Math.floor(rate * 0.04)
  for (let ch = 0; ch < buf.numberOfChannels; ch += 1) {
    const data = buf.getChannelData(ch)
    let last = 0
    for (let i = 0; i < len; i += 1) {
      const white = Math.random() * 2 - 1
      last = (last + 0.02 * white) / 1.02
      data[i] = Math.max(-1, Math.min(1, last * 3.4))
    }
    for (let i = 0; i < fade; i += 1) {
      const t = i / fade
      const blended = data[i]! * t + data[len - fade + i]! * (1 - t)
      data[i] = blended
      data[len - fade + i] = blended
    }
  }
  return buf
}

async function loadStem(ctx: AudioContext, url: string): Promise<AudioBuffer> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`stem ${res.status}`)
  const raw = await res.arrayBuffer()
  return ctx.decodeAudioData(raw.slice(0))
}

export type UplinkHum = {
  start: () => Promise<void>
  stop: () => void
  setVolume: (v: number) => void
  readonly playing: boolean
}

export function createUplinkHum(initialVolume = 0.35): UplinkHum {
  let master: GainNode | null = null
  let nodes: AudioNode[] = []
  let sources: AudioBufferSourceNode[] = []
  let oscillators: OscillatorNode[] = []
  let playing = false
  let volume = clampVol(initialVolume)
  let startGen = 0

  const disconnect = () => {
    for (const src of sources) {
      try {
        src.stop()
      } catch {
        /* already stopped */
      }
      try {
        src.disconnect()
      } catch {
        /* ignore */
      }
    }
    for (const osc of oscillators) {
      try {
        osc.stop()
      } catch {
        /* already stopped */
      }
      try {
        osc.disconnect()
      } catch {
        /* ignore */
      }
    }
    for (const node of nodes) {
      try {
        node.disconnect()
      } catch {
        /* ignore */
      }
    }
    sources = []
    oscillators = []
    nodes = []
    master = null
    playing = false
  }

  const attachGenerated = (ctx: AudioContext, dest: GainNode) => {
    const noise = ctx.createBufferSource()
    noise.buffer = brownNoiseBuffer(ctx)
    noise.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 520
    filter.Q.value = 0.6
    const noiseGain = ctx.createGain()
    noiseGain.gain.value = 0.22
    noise.connect(filter)
    filter.connect(noiseGain)
    noiseGain.connect(dest)
    noise.start()
    sources.push(noise)
    nodes.push(filter, noiseGain)

    const pad = (freq: number, gain: number, detune: number) => {
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.value = freq
      osc.detune.value = detune
      const g = ctx.createGain()
      g.gain.value = gain
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = 280
      osc.connect(lp)
      lp.connect(g)
      g.connect(dest)
      osc.start()
      oscillators.push(osc)
      nodes.push(g, lp)
    }
    pad(58, 0.07, -4)
    pad(87, 0.035, 6)
  }

  return {
    async start() {
      const gen = ++startGen
      const ctx = await unlockUplinkAudio()
      if (gen !== startGen) return
      disconnect()
      const dest = ctx.createGain()
      dest.gain.value = volume * 0.45
      dest.connect(ctx.destination)
      master = dest
      nodes.push(dest)
      playing = true
      if (HUM_STEM_URL) {
        try {
          const buf = await loadStem(ctx, HUM_STEM_URL)
          if (gen !== startGen) return
          const src = ctx.createBufferSource()
          src.buffer = buf
          src.loop = true
          src.connect(dest)
          src.start()
          sources.push(src)
          return
        } catch {
          /* fall back to the generated drone */
        }
      }
      attachGenerated(ctx, dest)
    },
    stop() {
      startGen += 1
      disconnect()
    },
    setVolume(v: number) {
      volume = clampVol(v)
      if (master) master.gain.value = volume * 0.45
    },
    get playing() {
      return playing
    },
  }
}

export function playPhaseChime(): void {
  void (async () => {
    try {
      const ctx = await unlockUplinkAudio()
      const now = ctx.currentTime
      const master = ctx.createGain()
      master.gain.setValueAtTime(0.0001, now)
      master.gain.exponentialRampToValueAtTime(0.16, now + 0.02)
      master.gain.exponentialRampToValueAtTime(0.08, now + 0.16)
      master.gain.exponentialRampToValueAtTime(0.0001, now + 0.55)
      master.connect(ctx.destination)

      const tone = (freq: number, start: number, dur: number, gain: number) => {
        const osc = ctx.createOscillator()
        osc.type = 'sine'
        osc.frequency.setValueAtTime(freq, start)
        const g = ctx.createGain()
        g.gain.setValueAtTime(0.0001, start)
        g.gain.exponentialRampToValueAtTime(gain, start + 0.018)
        g.gain.exponentialRampToValueAtTime(0.0001, start + dur)
        osc.connect(g)
        g.connect(master)
        osc.start(start)
        osc.stop(start + dur + 0.02)
        osc.onended = () => {
          osc.disconnect()
          g.disconnect()
        }
      }
      tone(392, now, 0.28, 0.9)
      tone(588, now + 0.14, 0.36, 0.7)
      window.setTimeout(() => master.disconnect(), 700)
    } catch {
      /* no audio context, or autoplay still blocked */
    }
  })()
}

export function pulseVibrate(): void {
  try {
    navigator.vibrate?.([28, 50, 40])
  } catch {
    /* unsupported or blocked */
  }
}

export function notificationsAvailable(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window
}

export async function requestNotifyPermission(): Promise<boolean> {
  if (!notificationsAvailable()) return false
  if (Notification.permission === 'granted') return true
  if (Notification.permission === 'denied') return false
  try {
    const result = await Notification.requestPermission()
    return result === 'granted'
  } catch {
    return false
  }
}

export function notifyPhase(phase: 'focus' | 'break' | 'longBreak'): void {
  if (!notificationsAvailable() || Notification.permission !== 'granted') return
  const body =
    phase === 'focus'
      ? 'Focus window is open. Hold the uplink.'
      : phase === 'longBreak'
        ? 'Long break. The uplink is standing by.'
        : 'Break window. The uplink is holding.'
  try {
    const note = new Notification('UPLINK', { body, silent: true })
    window.setTimeout(() => note.close(), 6000)
  } catch {
    /* iOS / unsigned contexts can throw */
  }
}
