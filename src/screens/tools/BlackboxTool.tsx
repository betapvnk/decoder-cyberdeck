import { useEffect, useRef, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { SAMPLE_BLACKBOX_NOTES } from '../../data/sample'
import {
  STORAGE_CAPS,
  STORAGE_KEYS,
  capEnd,
  usePersistentState,
} from '../../hooks/usePersistentState'
import { formatStamp } from '../../lib/session'

type Entry = { id: number; t: string; msg: string }

function isEntries(value: unknown): value is Entry[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        item !== null &&
        typeof item === 'object' &&
        typeof (item as Entry).id === 'number' &&
        typeof (item as Entry).t === 'string' &&
        typeof (item as Entry).msg === 'string',
    )
  )
}

let boxSeq = 1

function bumpBoxSeq(entries: Entry[]) {
  const maxId = entries.reduce((max, entry) => Math.max(max, entry.id), 0)
  if (maxId >= boxSeq) boxSeq = maxId + 1
}

export function BlackboxTool() {
  const [recording, setRecording] = useState(false)
  const [entries, setEntries] = usePersistentState<Entry[]>(
    STORAGE_KEYS.blackboxEntries,
    [],
    { validate: isEntries, cap: capEnd(STORAGE_CAPS.blackboxEntries) },
  )
  const recRef = useRef(false)
  recRef.current = recording
  bumpBoxSeq(entries)

  useEffect(() => {
    if (!recording) return
    setEntries((prev) => [...prev, { id: boxSeq++, t: formatStamp(), msg: 'REC start' }])
    const id = window.setInterval(() => {
      if (!recRef.current) return
      const msg = SAMPLE_BLACKBOX_NOTES[Math.floor(Math.random() * SAMPLE_BLACKBOX_NOTES.length)]!
      setEntries((prev) => [...prev, { id: boxSeq++, t: formatStamp(), msg }])
    }, 1600)
    return () => window.clearInterval(id)
  }, [recording, setEntries])

  const stop = () => {
    setRecording(false)
    setEntries((prev) => [...prev, { id: boxSeq++, t: formatStamp(), msg: 'REC stop' }])
  }

  const clear = () => {
    setRecording(false)
    setEntries([])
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
        <Button variant="ghost" onClick={clear} disabled={!entries.length && !recording}>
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
