import { useEffect, useRef, useState } from 'react'
import { SAMPLE_SIGNAL } from '../../data/sample'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'
import { Button } from '../../components/ui/Button'
import { Slider } from '../../components/ui/Slider'
import { Meter } from '../../components/Meter'
import { clamp } from '../../lib/telemetry'

function strengthAt(freq: number): number {
  const dist = Math.abs(freq - SAMPLE_SIGNAL.lockMhz)
  const peak = Math.exp(-((dist / 18) ** 2)) * 92
  const noise = SAMPLE_SIGNAL.noiseFloor + Math.sin(freq * 0.37) * 4
  return clamp(peak + noise, 0, 100)
}

export function SignalTool() {
  const reduced = usePrefersReducedMotion()
  const [freq, setFreq] = useState(SAMPLE_SIGNAL.lockMhz - 80)
  const [sweeping, setSweeping] = useState(false)
  const [strength, setStrength] = useState(() => strengthAt(SAMPLE_SIGNAL.lockMhz - 80))
  const freqRef = useRef(freq)
  freqRef.current = freq

  useEffect(() => {
    const id = window.setInterval(() => {
      setStrength(strengthAt(freqRef.current) + (Math.random() - 0.5) * 3)
    }, 180)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    if (!sweeping) return
    if (reduced) {
      setFreq(SAMPLE_SIGNAL.lockMhz)
      setSweeping(false)
      return
    }
    let raf = 0
    let last = performance.now()
    const step = (now: number) => {
      const dt = Math.min(32, now - last)
      last = now
      const next = freqRef.current + dt * 0.045
      if (next >= SAMPLE_SIGNAL.bandMax) {
        setFreq(SAMPLE_SIGNAL.bandMax)
        setSweeping(false)
        return
      }
      setFreq(Number(next.toFixed(1)))
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [sweeping, reduced])

  const locked = Math.abs(freq - SAMPLE_SIGNAL.lockMhz) < 4 && strength > 70

  return (
    <div className="tool-body">
      <Slider
        label="FREQ"
        min={SAMPLE_SIGNAL.bandMin}
        max={SAMPLE_SIGNAL.bandMax}
        step={0.5}
        value={Number(freq.toFixed(1))}
        onChange={(v) => {
          setSweeping(false)
          setFreq(v)
        }}
        format={(v) => `${v.toFixed(1)} MHz`}
      />
      <Meter
        label="STRENGTH"
        value={`${Math.round(strength)}%`}
        ratio={strength / 100}
        tone={locked ? 'ok' : strength > 45 ? 'warn' : 'ok'}
      />
      <p className={locked ? 'tool-status is-lock' : 'tool-status'}>
        {locked ? 'LOCK ON  ·  carrier stable' : 'searching  ·  no lock'}
      </p>
      <div className="ui-row">
        <Button onClick={() => setSweeping(true)} disabled={sweeping}>
          SWEEP
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            setSweeping(false)
            setFreq(SAMPLE_SIGNAL.lockMhz)
          }}
        >
          NUDGE 440
        </Button>
      </div>
    </div>
  )
}
