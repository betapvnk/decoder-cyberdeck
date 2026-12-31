import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { AlbumCountdownBanner } from '../components/AlbumCountdownBanner'
import { EarlyAccessPanel } from '../components/EarlyAccessPanel'
import { TodayCard } from '../components/TodayCard'
import { openIntro } from '../hooks/useIntro'
import { GuideButton } from '../components/GuideButton'
import { GuidePanel } from '../components/GuidePanel'
import { useGuide } from '../hooks/useGuide'
import { formatGuideLines, GUIDE_IDS, GUIDES, resolveGuideId } from '../data/guides'
import { SAMPLE_TERMINAL_BOOT_LINES, isToolId, type SampleToolId } from '../data/sample'
import { useDeckRoute } from '../hooks/useDeckRoute'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import {
  STORAGE_CAPS,
  STORAGE_KEYS,
  capEnd,
  isStringArray,
  usePersistentState,
} from '../hooks/usePersistentState'
import { requestGuide } from '../lib/guideBus'
import { hashText } from '../lib/hashText'
import { evaluate } from '../lib/calc'
import { pickConsultStatus } from '../lib/oracleConsult'
import { formatTerminalSpread, formatTerminalSupport, hashSpread, pullSpread } from '../lib/oracleSpread'
import { isCrisisQuestion } from '../lib/oracleCrisis'
import { formatStamp, formatUptime, getUptimeMs } from '../lib/session'
import { isShelved } from '../data/features'
import { ALBUM_TITLE, TRACKS, UNLOCKS } from '../data/album'
import { getPlayerState, pause as pausePlayer, play as playPlayer, playIndex } from '../lib/player'
import { formatClock, unlockedIndexes } from '../lib/playlist'
import { RELEASE_MS, getProgress, redeem, submitSignal, todaysSignal, unlockTitle } from '../hooks/useProgress'
import { countdown, formatCountdown as formatRelease, formatStreak, normalizeCode, parseUnlockPayload, streakStatus, tasksCount, tasksDone } from '../lib/progress'
import { toBase64, fromBase64 } from '../lib/textCodec'
import { SCREENS, isScreenId, type ScreenId } from '../nav'
import { GAMES } from '../data/games'
import { FLOORS } from '../data/maze'
import { ECONOMY, SHOP_ITEMS } from '../data/shop'
import { getWallet } from '../hooks/useWallet'

type Line = { id: number; kind: 'in' | 'out'; text: string }

function isTermLines(value: unknown): value is Line[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        item !== null &&
        typeof item === 'object' &&
        typeof (item as Line).id === 'number' &&
        ((item as Line).kind === 'in' || (item as Line).kind === 'out') &&
        typeof (item as Line).text === 'string',
    )
  )
}

function bumpLineSeq(lines: Line[]) {
  const maxId = lines.reduce((max, line) => Math.max(max, line.id), 0)
  if (maxId >= lineSeq) lineSeq = maxId + 1
}

let lineSeq = 1
let hasBooted = false

const HELP_LINES = [
  'DECODER SHELL  —  commands',
  '  help                 this list',
  '  status               node / uplink / core snapshot',
  '  scan                 sweep the sample RF band',
  '  decode <text>        base64 decode',
  '  encode <text>        base64 encode',
  '  hash <text>          SHA-256 digest',
  '  calc <expr>          evaluate an expression',
  '  oracle               horoscope pull from the 12 Core Fragments',
  '  today                your 3 daily tasks and your streak',
  '  signal               today\'s coded signal (crack it in CIPHER)',
  '  solve <answer>       submit the decoded signal',
  '  intro                replay the 3-screen welcome',
  '  countdown            album release clock, then early access',
  '  play [n]             play a transmission (album track)',
  '  pause                pause the music',
  '  tracks               list tracks and lock state',
  '  redeem <code>        enter a DECODER: code found in the wild',
  '  ping                 uplink echo',
  '  uptime               time since this session boot',
  '  date                 local clock',
  '  whoami               operator identity',
  '  history              commands this session',
  '  tune                 open the tuner (metronome is the other tab)',
  '  metronome            open the metronome tab of TUNE',
  '  games                open the GAMES hub',
  '  undergrid | maze     drop straight into UNDERGRID',
  '  shop                 spend SHARDS on deck colors and PULSE hearts',
  '  shards               your SHARDS balance and how to earn more',
  '  open <screen>        jump to a deck screen or tool',
  '  guide [screen]       print a screen guide, or open it',
  '  clear                wipe the buffer',
]

const OPEN_ALIASES: Record<string, { screen: ScreenId; tool?: SampleToolId; sub?: string }> = {
  terminal: { screen: 'terminal' },
  term: { screen: 'terminal' },
  tools: { screen: 'tools' },
  oracle: { screen: 'oracle' },
  orcl: { screen: 'oracle' },
  logs: { screen: 'logs' },
  sys: { screen: 'sys' },
  scope: { screen: 'tools', tool: 'scope' },
  spectrum: { screen: 'games', sub: 'spectrum' },
  spec: { screen: 'games', sub: 'spectrum' },
  games: { screen: 'games' },
  game: { screen: 'games' },
  maze: { screen: 'games', sub: 'maze' },
  undergrid: { screen: 'games', sub: 'maze' },
  pulse: { screen: 'games', sub: 'pulse' },
  ascent: { screen: 'games', sub: 'pulse' },
  match: { screen: 'games', sub: 'match' },
  lock: { screen: 'games', sub: 'lock' },
  shop: { screen: 'games', sub: 'shop' },
  skins: { screen: 'games', sub: 'shop' },
  signal: { screen: 'tools', tool: 'signal' },
  key: { screen: 'tools', tool: 'cipher', sub: 'key' },
  vitals: { screen: 'tools', tool: 'vitals' },
  ghost: { screen: 'tools', tool: 'ghost' },
  residue: { screen: 'tools', tool: 'residue' },
  blackbox: { screen: 'tools', tool: 'blackbox' },
  cipher: { screen: 'tools', tool: 'cipher' },
  hash: { screen: 'tools', tool: 'cipher', sub: 'hash' },
  uplink: { screen: 'tools', tool: 'uplink' },
  focus: { screen: 'tools', tool: 'uplink' },
  pomodoro: { screen: 'tools', tool: 'uplink' },
  tuner: { screen: 'tools', tool: 'tune', sub: 'tuner' },
  tune: { screen: 'tools', tool: 'tune' },
  metronome: { screen: 'tools', tool: 'tune', sub: 'metronome' },
  metro: { screen: 'tools', tool: 'tune', sub: 'metronome' },
  scan: { screen: 'tools', tool: 'scan' },
  qr: { screen: 'tools', tool: 'scan' },
  archive: { screen: 'tools', tool: 'archive' },
  rewards: { screen: 'tools', tool: 'archive' },
  transmissions: { screen: 'transmissions' },
  trns: { screen: 'transmissions' },
  music: { screen: 'transmissions' },
  player: { screen: 'transmissions' },
  album: { screen: 'transmissions' },
  vault: { screen: 'tools', tool: 'archive' },
  calc: { screen: 'tools', tool: 'calc' },
  calculator: { screen: 'tools', tool: 'calc' },
}

function openTargets(): string {
  const tools = Object.entries(OPEN_ALIASES)
    .filter(([key, t]) => t.tool && key === t.tool && !isShelved(t.tool))
    .map(([key]) => key)
  return SCREENS.map((s) => s.id).join(', ') + '  |  tools: ' + tools.join(', ') + '  |  games: undergrid, pulse, match, lock, spectrum, shop'
}

function albumStatusLines(): string[] {
  const p = getProgress()
  const st = streakStatus(p)
  const have = UNLOCKS.filter((u) => p.unlocked.includes(u.id)).length
  return [
    `${formatStreak(st.current).toLowerCase()}   best ${st.best}   signals ${p.solved.length}   rewards ${have}/${UNLOCKS.length}`,
    `album ${ALBUM_TITLE.toLowerCase()} // ${formatRelease(countdown(Date.now(), RELEASE_MS)).toLowerCase()}`,
  ]
}

export function Terminal() {
  const guide = useGuide('terminal')
  const { navigate } = useDeckRoute()
  const [earlyOpen, setEarlyOpen] = useState(false)
  const reduced = usePrefersReducedMotion()
  const [lines, setLines] = usePersistentState<Line[]>(
    STORAGE_KEYS.terminalScrollback,
    [],
    { validate: isTermLines, cap: capEnd(STORAGE_CAPS.terminalScrollback) },
  )
  const [cmdHistory, setCmdHistory] = usePersistentState<string[]>(
    STORAGE_KEYS.terminalHistory,
    [],
    { validate: isStringArray, cap: capEnd(STORAGE_CAPS.terminalHistory) },
  )
  const [partial, setPartial] = useState<string | null>(null)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const historyRef = useRef<string[]>(cmdHistory)
  historyRef.current = cmdHistory
  const histIdx = useRef(-1)
  const draftRef = useRef('')
  const queueRef = useRef<string[]>([])
  const typingRef = useRef(false)
  const reducedRef = useRef(reduced)
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  reducedRef.current = reduced

  const flushQueue = () => {
    if (typingRef.current) return
    if (queueRef.current.length === 0) {
      setBusy(false)
      return
    }
    if (reducedRef.current) {
      const dump = queueRef.current.splice(0)
      setLines((prev) => [...prev, ...dump.map((text) => ({ id: lineSeq++, kind: 'out' as const, text }))])
      setPartial(null)
      setBusy(false)
      return
    }
    const next = queueRef.current.shift() ?? ''
    typingRef.current = true
    setBusy(true)
    setPartial('')
    let i = 0
    const tick = () => {
      i += 1
      if (i >= next.length) {
        setLines((prev) => [...prev, { id: lineSeq++, kind: 'out', text: next }])
        setPartial(null)
        typingRef.current = false
        flushQueue()
        return
      }
      setPartial(next.slice(0, i))
      window.setTimeout(tick, next.length > 80 ? 8 : 16)
    }
    if (next.length === 0) {
      setLines((prev) => [...prev, { id: lineSeq++, kind: 'out', text: '' }])
      setPartial(null)
      typingRef.current = false
      flushQueue()
      return
    }
    window.setTimeout(tick, 16)
  }

  const enqueue = (text: string | string[]) => {
    const chunks = (Array.isArray(text) ? text : text.split('\n')).map((s) => s.replace(/\s+$/g, ''))
    queueRef.current.push(...chunks)
    setBusy(true)
    flushQueue()
  }

  useEffect(() => {
    bumpLineSeq(lines)
    if (hasBooted) return
    hasBooted = true
    // Returning with saved scrollback: show it as-is, no "session restored" notice.
    if (lines.length === 0) {
      enqueue([...SAMPLE_TERMINAL_BOOT_LINES])
    }
    // enqueue is stable enough for first mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [lines, partial])

  const run = async (raw: string) => {
    const trimmed = raw.replace(/\s+/g, ' ').trim()
    if (!trimmed) return
    const nextHist = [...historyRef.current, trimmed].slice(-STORAGE_CAPS.terminalHistory)
    historyRef.current = nextHist
    setCmdHistory(nextHist)
    histIdx.current = -1
    draftRef.current = ''
    setLines((prev) => [...prev, { id: lineSeq++, kind: 'in', text: trimmed }])
    setInput('')

    const sp = trimmed.indexOf(' ')
    const cmd = (sp < 0 ? trimmed : trimmed.slice(0, sp)).toLowerCase()
    const args = sp < 0 ? '' : trimmed.slice(sp + 1).trim()

    switch (cmd) {
      case 'help':
        enqueue(HELP_LINES)
        return
      case 'clear':
        queueRef.current = []
        typingRef.current = false
        setPartial(null)
        setLines([])
        setBusy(false)
        return
      case 'status': {
        enqueue([
          'NODE 07   UPLINK OK',
          `uptime ${formatUptime(getUptimeMs())}`,
          ...albumStatusLines(),
          'full numbers: open sys',
        ])
        return
      }
      case 'today': {
        const p = getProgress()
        const d = tasksDone(p)
        const st = streakStatus(p)
        const box = (v: boolean) => (v ? '[x]' : '[ ]')
        enqueue([
          `TODAY  ${tasksCount(d)}/3 done   ${formatStreak(st.current).toLowerCase()}`,
          `${box(d.signal)} decode today's signal  (type signal)`,
          `${box(d.oracle)} ask the oracle         (open oracle)`,
          `${box(d.play)} play a song             (open music)`,
          st.passAvailable ? 'free pass ready' : `free pass back in ${st.passBackIn}d`,
        ])
        return
      }
      case 'intro':
        enqueue('replaying the welcome ...')
        openIntro()
        return
      case 'signal': {
        const s = todaysSignal()
        const done = getProgress().solved.includes(s.day)
        enqueue([
          `INCOMING SIGNAL ${s.day}  //  ${s.hint}`,
          s.encoded,
          done ? `decoded ✓  ${s.plain}` : 'crack it in CIPHER (open cipher), then: solve <answer>',
        ])
        return
      }
      case 'solve': {
        if (!args) {
          enqueue('usage: solve <decoded signal>')
          return
        }
        const r = submitSignal(args)
        enqueue(
          r.correct
            ? [
                r.already ? 'already decoded today.' : 'SIGNAL DECODED ✓  task done (type today)',
                ...r.newly.map((id) => `UNLOCKED → ${unlockTitle(id)}  (open rewards)`),
              ]
            : 'no lock. check the hint (type signal) and try again.',
        )
        return
      }
      case 'tracks': {
        const open = unlockedIndexes(TRACKS, getProgress().unlocked)
        const cur = getPlayerState()
        enqueue([
          `TRANSMISSIONS  ${open.length}/${TRACKS.length} unlocked   album ${ALBUM_TITLE.toLowerCase()}`,
          ...TRACKS.map((t, i) => {
            const n = String(i + 1).padStart(2, '0')
            const on = cur.playing && cur.index === i ? '▶' : ' '
            return open.includes(i)
              ? `${on} ${n}  ${t.title}  ${formatClock(t.durationSec)}`
              : `  ${n}  [LOCKED] TRANSMISSION ${n}  -  ${t.hint.toLowerCase()}`
          }),
          'play <n> to start one. open music for the full player.',
        ])
        return
      }
      case 'pause':
        pausePlayer()
        enqueue(getPlayerState().started ? 'paused.' : 'nothing is playing. try: play')
        return
      case 'play': {
        // Called straight from the key press (no await before it) so the browser allows sound.
        const n = args ? Number.parseInt(args, 10) : NaN
        if (args && (!Number.isFinite(n) || n < 1 || n > TRACKS.length)) {
          enqueue(`usage: play [1-${TRACKS.length}]   (type tracks to list them)`)
          return
        }
        const started = args ? playIndex(n - 1) : playPlayer()
        void started.then((r) => {
          const st = getPlayerState()
          enqueue(r.ok ? `▶ ${TRACKS[st.index]!.title}  (pause to stop, open music for lyrics)` : (r.reason ?? 'could not play'))
        })
        return
      }
      case 'countdown':
        enqueue(`ALBUM: ${ALBUM_TITLE} // ${formatRelease(countdown(Date.now(), RELEASE_MS))}`)
        setEarlyOpen(true)
        return
      case 'redeem': {
        const code = parseUnlockPayload(args) ?? (args ? normalizeCode(args) : '')
        if (!code) {
          enqueue('usage: redeem <code>')
          return
        }
        const r = await redeem(code)
        enqueue(
          r.status === 'unlocked'
            ? `KEY ACCEPTED → ${unlockTitle(r.itemId)}  (open rewards)`
            : r.status === 'already'
              ? `key already used → ${unlockTitle(r.itemId)}`
              : 'unknown key. the gate stays shut.',
        )
        return
      }
      case 'whoami':
        enqueue('operator@decoder  uid=07  shell=phosphor')
        return
      case 'date':
        enqueue(formatStamp())
        return
      case 'uptime':
        enqueue(`up ${formatUptime(getUptimeMs())}`)
        return
      case 'history':
        enqueue(
          historyRef.current.length
            ? historyRef.current.map((c, i) => `${String(i + 1).padStart(3, ' ')}  ${c}`)
            : '(empty)',
        )
        return
      case 'ping':
        enqueue([
          'PING uplink.node07',
          '64 bytes from uplink: time=18 ms',
          '64 bytes from uplink: time=21 ms',
          '64 bytes from uplink: time=17 ms',
          '3 packets, 0 lost, rtt min/avg/max 17/18/21 ms',
        ])
        return
      case 'scan':
        enqueue([
          'scanning band 80–980 ...',
          '  118.0   idle',
          '  220.4   hiss',
          '  440.0   lock candidate',
          '  612.1   idle',
          '  804.6   noise',
          'scan complete. 1 candidate near 440.0',
        ])
        return
      case 'encode':
        if (!args) {
          enqueue('usage: encode <text>')
          return
        }
        enqueue(toBase64(args))
        return
      case 'decode':
        if (!args) {
          enqueue('usage: decode <text>')
          return
        }
        try {
          enqueue(fromBase64(args))
        } catch {
          enqueue('decode failed: not valid base64')
        }
        return
      case 'hash':
        if (!args) {
          enqueue('usage: hash <text>')
          return
        }
        enqueue(await hashText(args, 'SHA-256'))
        return
      case 'calc': {
        if (!args) {
          enqueue([
            'usage: calc <expr>',
            'examples:  calc 19.99 * 1.08',
            '           calc 200 + 15%',
            'open calc  for split, units, FX, date, and BPM',
          ])
          return
        }
        const result = evaluate(args)
        enqueue(result.ok ? result.formatted : `calc: ${result.error}`)
        return
      }
      case 'oracle': {
        if (isCrisisQuestion(args)) {
          enqueue(formatTerminalSupport(args))
          return
        }
        const spread = pullSpread(args)
        const seed = hashSpread([
          spread.cards.PAST.id,
          spread.cards.PRESENT.id,
          spread.cards.FUTURE.id,
          spread.question,
        ])
        if (reduced) {
          enqueue(formatTerminalSpread(spread))
          return
        }
        enqueue([...pickConsultStatus(seed), '', ...formatTerminalSpread(spread)])
        return
      }
      case 'uplink': {
        enqueue('UPLINK is offline for now. open music to play a song, or open tools.')
        window.setTimeout(() => navigate('tools'), reduced ? 0 : 280)
        return
      }
      case 'guide': {
        if (!args) {
          enqueue([
            'Every screen has a ? button in its title row.',
            'usage: guide <screen>',
            `topics: ${GUIDE_IDS.join(', ')}`,
            '',
            ...formatGuideLines(GUIDES.terminal),
          ])
          guide.show()
          return
        }
        const id = resolveGuideId(args)
        if (!id) {
          enqueue(`unknown guide '${args}'. topics: ${GUIDE_IDS.join(', ')}`)
          return
        }
        enqueue(formatGuideLines(GUIDES[id]))
        requestGuide(id)
        if (isToolId(id)) navigate('tools', id)
        else if (id === 'tools') navigate('tools')
        else if (id !== 'terminal') navigate(id)
        else guide.show()
        return
      }
      case 'open': {
        if (!args) {
          enqueue(`usage: open <screen>    ${openTargets()}`)
          return
        }
        const key = args.toLowerCase().replace(/^#\/?/, '')
        const found = OPEN_ALIASES[key] ?? (isScreenId(key) ? { screen: key } : null)
        const target = found && !(found.screen === 'tools' && 'tool' in found && found.tool && isShelved(found.tool)) ? found : null
        if (!target) {
          enqueue(`unknown target '${args}'. ${openTargets()}`)
          return
        }
        enqueue(
          `opening ${'tool' in target && target.tool ? `tools/${target.tool}` : target.screen === 'games' && 'sub' in target && target.sub ? `games/${target.sub === 'maze' ? 'undergrid' : target.sub}` : target.screen} ...`,
        )
        window.setTimeout(() => navigate(target.screen, 'tool' in target ? target.tool ?? null : null, 'sub' in target ? target.sub ?? null : null), reduced ? 0 : 280)
        return
      }
      case 'games':
      case 'game': {
        enqueue([
          'GAMES // 5 MODULES',
          ...GAMES.map((g, i) => `  ${String(i + 1).padStart(2, '0')}  ${g.name.padEnd(13)} ${g.status === 'soon' ? 'coming online' : g.status === 'module' ? 'module' : 'playable'}`),
          'type undergrid to drop straight in. opening games ...',
        ])
        window.setTimeout(() => navigate('games'), reduced ? 0 : 280)
        return
      }
      case 'shop':
      case 'skins': {
        const w = getWallet()
        enqueue([
          `SHOP // ${w.shards} SHARDS`,
          ...SHOP_ITEMS.map((i) => `  ${i.name.padEnd(15)} ${String(i.price).padStart(3)} SHARDS  ${w.owned.includes(i.id) ? 'owned' : ''}`),
          'opening shop ...',
        ])
        window.setTimeout(() => navigate('games', null, 'shop'), reduced ? 0 : 280)
        return
      }
      case 'shards':
      case 'wallet': {
        const w = getWallet()
        enqueue([
          `SHARDS // ${w.shards} in the wallet (${w.lifetime} earned all time)`,
          `  PULSE        ${ECONOMY.pulsePickup} per shard in a gap, +1 per ${ECONOMY.pulseRunBonusPerWalls} walls (max ${ECONOMY.pulseRunBonusCap}) at run end`,
          `  UNDERGRID    shard caches (one time each), +${ECONOMY.terminalUse} per terminal per day`,
          `  TODAY        +${ECONOMY.dailyBonus} when all 3 tasks are done`,
          'type shop to spend them.',
        ])
        return
      }
      case 'maze':
      case 'undergrid': {
        enqueue([`UNDERGRID // ${FLOORS[0]!.title}`, `${FLOORS[0]!.sector}  depth ${FLOORS[0]!.depthM}m`, 'jacking in ...'])
        window.setTimeout(() => navigate('games', null, 'maze'), reduced ? 0 : 420)
        return
      }
      case 'tuner':
      case 'tune':
      case 'metronome':
      case 'metro': {
        const sub = cmd.startsWith('metro') ? 'metronome' : 'tuner'
        enqueue(`opening tools/tune (${sub}) ...`)
        window.setTimeout(() => navigate('tools', 'tune', sub), reduced ? 0 : 280)
        return
      }
      default:
        enqueue(`${cmd}: command not found. type help`)
    }
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      const hist = historyRef.current
      if (!hist.length) return
      if (histIdx.current < 0) draftRef.current = input
      const next = histIdx.current < 0 ? hist.length - 1 : Math.max(0, histIdx.current - 1)
      histIdx.current = next
      setInput(hist[next] ?? '')
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      const hist = historyRef.current
      if (histIdx.current < 0) return
      const next = histIdx.current + 1
      if (next >= hist.length) {
        histIdx.current = -1
        setInput(draftRef.current)
      } else {
        histIdx.current = next
        setInput(hist[next] ?? '')
      }
    }
  }

  return (
    <section className="screen screen-terminal">
      <header className="screen-title">
        <span>
          TERMINAL <span className="tag">SHELL</span>
        </span>
        <div className="screen-title-actions">
          <GuideButton id="terminal" open={guide.open} unseen={guide.unseen} onToggle={guide.toggle} />
        </div>
      </header>
      <GuidePanel id="terminal" open={guide.open} onClose={guide.close} />
      <EarlyAccessPanel open={earlyOpen} onClose={() => setEarlyOpen(false)} />
      <AlbumCountdownBanner onUnlockEarly={() => setEarlyOpen(true)} />
      <TodayCard />
      <div
        className="term-scroll"
        ref={scrollRef}
        onClick={() => inputRef.current?.focus()}
      >
        {lines.map((line) =>
          line.kind === 'in' ? (
            <p key={line.id} className="term-line">
              <span className="term-prompt">
                <span className="term-gt">›</span>
                {line.text}
              </span>
            </p>
          ) : (
            <p key={line.id} className="term-line">
              {line.text || '\u00a0'}
            </p>
          ),
        )}
        {partial !== null ? (
          <p className="term-line">
            {partial}
            <span className="term-cursor blink" aria-hidden="true" />
          </p>
        ) : null}
      </div>
      <form
        className="term-prompt term-input-row"
        onSubmit={(e) => {
          e.preventDefault()
          if (busy && !reduced) {
            // let typewriter finish; still accept input
          }
          void run(input)
        }}
      >
        <span className="term-gt">›</span>
        <input
          ref={inputRef}
          className="term-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          spellCheck={false}
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="off"
          enterKeyHint="send"
          aria-label="Terminal command"
          inputMode="text"
        />
      </form>
    </section>
  )
}
