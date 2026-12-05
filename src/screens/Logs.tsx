import { SAMPLE_LOGS } from '../data/sample'

export function Logs() {
  return (
    <section className="screen">
      <h1 className="screen-title">
        LOGS <span className="tag">{SAMPLE_LOGS.length} EVT</span>
      </h1>
      <ol className="log-list">
        {SAMPLE_LOGS.map((entry, i) => (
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
        rolling buffer. Entries above are sample data.
      </p>
    </section>
  )
}
