const MOCK_LOGS: { time: string; channel: string; level: 'info' | 'warn' | 'alert'; msg: string }[] = [
  { time: '07:41:02', channel: 'BOOT', level: 'info', msg: 'decoder core online' },
  { time: '07:41:03', channel: 'SYS', level: 'info', msg: 'phosphor rail locked at 12.04V' },
  { time: '07:41:08', channel: 'UPLINK', level: 'info', msg: 'handshake accepted  NODE 07' },
  { time: '07:42:11', channel: 'AUTH', level: 'info', msg: 'operator session opened' },
  { time: '07:44:19', channel: 'SCOPE', level: 'info', msg: 'probe channel A armed' },
  { time: '07:48:33', channel: 'SIGNAL', level: 'warn', msg: 'transient spike  2.1σ  ch-4' },
  { time: '07:49:01', channel: 'SIGNAL', level: 'info', msg: 'spike resolved  baseline ok' },
  { time: '07:55:44', channel: 'ORACLE', level: 'info', msg: 'lattice standby' },
  { time: '08:02:17', channel: 'MEM', level: 'info', msg: 'heap 348/512 MB' },
  { time: '08:11:06', channel: 'GHOST', level: 'info', msg: 'signature mask idle' },
  { time: '08:16:22', channel: 'UPLINK', level: 'warn', msg: 'retry window  14ms jitter' },
  { time: '08:16:23', channel: 'UPLINK', level: 'info', msg: 'link recovered  strength 84%' },
  { time: '08:21:50', channel: 'HASH', level: 'info', msg: 'digest cache warm' },
  { time: '08:27:04', channel: 'RESIDUE', level: 'info', msg: 'no leftover frames' },
  { time: '08:27:58', channel: 'SYS', level: 'info', msg: 'core temp 41.8C  nominal' },
  { time: '08:28:12', channel: 'LOGS', level: 'info', msg: 'viewport attached' },
]

export function Logs() {
  return (
    <section className="screen">
      <h1 className="screen-title">
        LOGS <span className="tag">{MOCK_LOGS.length} EVT</span>
      </h1>
      <ol className="log-list">
        {MOCK_LOGS.map((entry, i) => (
          <li key={`${entry.time}-${i}`} className="log-item">
            <span className="log-time">{entry.time}</span>
            <span
              className={
                entry.level === 'warn'
                  ? 'log-ch is-warn'
                  : entry.level === 'alert'
                    ? 'log-ch is-alert'
                    : 'log-ch'
              }
            >
              {entry.channel}
            </span>
            <span className="log-msg">{entry.msg}</span>
          </li>
        ))}
      </ol>
      <p className="todo-note">
        TODO: stream live events, add filters (channel / level), and persist a
        rolling buffer. Entries above are static mock data.
      </p>
    </section>
  )
}
