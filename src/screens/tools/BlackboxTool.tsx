import { useEffect, useRef, useState } from 'react'
import { SAMPLE_BLACKBOX_NOTES } from '../../data/sample'
import { Button } from '../../components/ui/Button'
import { formatStamp } from '../../lib/session'

type Entry = { id: number; t: string; msg: string }

let boxSeq = 1

export function BlackboxTool() {
  const [recording, setRecording] = useState(false)
  const [entries, setEntries] = useState<Entry[]>([])
  const recRef = useRef(false)
  recRef.current = recording

  useEffect(() => {
    if (!recording) return
    setEntries((prev) => [...prev, { id: boxSeq++, t: formatStamp(), msg: 'REC start' }])
    const id = window.setInterval(() => {
      if (!recRef.current) return
      const msg = SAMPLE_BLACKBOX_NOTES[Math.floor(Math.random() * SAMPLE_BLACKBOX_NOTES.length)]!
      setEntries((prev) => [...prev, { id: boxSeq++, t: formatStamp(), msg }])
    }, 1600)
    return () => window.clearInterval(id)
  }, [recording])

  const stop = () => {
    setRecording(false)
    setEntries((prev) => [...prev, { id: boxSeq++, t: formatStamp(), msg: 'REC stop' }])
  }

  return (
    <div className="tool-body">
      <p className={recording ? 'tool-status is-lock' : 'tool-status'}>
        {recording ? 'RECORDING' : entries.length ? 'STOPPED  ·  playback' : 'IDLE  ·  armed'}
      </p>
      <div className="ui-row">
        {recording ? (
          <Button variant="danger" onClick={stop}>
            STOP
          </Button>
        ) : (
          <Button onClick={() => setRecording(true)}>RECORD</Button>
        )}
        <Button
          variant="ghost"
          onClick={() => {
            setRecording(false)
            setEntries([])
          }}
          disabled={!entries.length && !recording}
        >
          CLEAR
        </Button>
      </div>
      <ul className="tool-event-list">
        {entries.length === 0 ? <li className="ui-hint">no frames recorded</li> : null}
        {entries.map((e) => (
          <li key={e.id}>
            <span className="log-time">{e.t.slice(11)}</span>
            <span>{e.msg}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
