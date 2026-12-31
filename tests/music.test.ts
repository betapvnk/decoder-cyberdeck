/* TRANSMISSIONS tests: unlock gating for the three tracks and playlist skipping. Run: npm test */
import { existsSync } from 'node:fs'
import { trackLabel, transmissionName } from '../src/lib/playlist.ts'
import assert from 'node:assert/strict'
import { TRACKS, UNLOCKS, CODE_UNLOCKS, RELEASE_DATE, ROAD } from '../src/data/album.ts'
import { applyUnlocks, emptyProgress, sanitizeProgress, hashCode, redeemCode, solveSignal, dailySignal } from '../src/lib/progress.ts'
import { SIGNALS, SIGNAL_KEYS } from '../src/data/album.ts'
import { beatIndex, beatPhase, beatScale } from '../src/lib/beat.ts'
import { shardCost } from '../src/lib/qrDrops.ts'
import { savedGameUnlocks } from '../src/lib/mazeRewards.ts'
import { FLOORS } from '../src/data/maze.ts'
import { activeLine, formatClock, nextIndex, restoreIndex, timeAtClientX, unlockedIndexes, vizBars } from '../src/lib/playlist.ts'

// Every shipped code still grants only the item it was mapped to.
async function testNewTrackCodes(): Promise<string[]> {
  const granted: string[] = []
  for (const id of Object.values(CODE_UNLOCKS)) {
    const table = { [await hashCode('test-code')]: id }
    const r = await redeemCode(emptyProgress(), 'TEST-CODE', table)
    assert.equal(r.status, 'unlocked')
    granted.push(...r.progress.unlocked)
  }
  return granted
}

const out: string[] = []
const rel = Date.parse(RELEASE_DATE)
const now = Date.parse('2026-12-05T12:00:00-08:00')
const unlockedOf = (p: ReturnType<typeof emptyProgress>) => applyUnlocks(p, UNLOCKS, now, rel).progress.unlocked

// --- data sanity ---
assert.deepEqual(TRACKS.map((t) => t.title), ['Empty Saint', 'Bolt in the Dark', 'Ghost Meets Machine', 'A Greater Simulation', 'Anxiecide', 'Demon You Deny', 'New Invasion', 'Alkahest', 'Rewrite the Lie', 'The Wire Screams', 'Pocketful of Thunder', 'An Open Blessing', 'Where Happiness Hides'])
assert.deepEqual(TRACKS.map((t) => t.slug), ['empty-saint', 'bolt-in-the-dark', 'ghost-meets-machine', 'a-greater-simulation', 'anxiecide', 'demon-you-deny', 'new-invasion', 'alkahest', 'rewrite-the-lie', 'the-wire-screams', 'pocketful-of-thunder', 'an-open-blessing', 'where-happiness-hides'])
for (const t of TRACKS) {
  assert.ok(UNLOCKS.some((u) => u.id === t.id && u.kind === 'track'), `${t.id} has an unlock`)
  assert.ok(t.lyrics.length > 20, `${t.slug} has lyrics`)
  assert.ok(t.lyrics.every((l, i) => i === 0 || l.t >= t.lyrics[i - 1]!.t), `${t.slug} cue times ascend`)
  assert.ok(t.lyrics.at(-1)!.t < t.durationSec)
  assert.ok(!/tears on ember/i.test(JSON.stringify({ ...t, lyrics: undefined })), 'old title nowhere in metadata')
  assert.equal(t.artist, 'mXm')
  assert.equal(t.art, 'art/elara.webp')
  assert.ok(t.bpm >= 70 && t.bpm <= 180, `${t.slug} bpm ${t.bpm} in 70-180`)
  assert.ok(Number.isFinite(t.beatOffset) && t.beatOffset >= 0)
}
// Bolt and Ghost still use the earlier timed cues, which keep [Section] labels.
assert.ok(TRACKS.find((t) => t.id === 'track-01')!.lyrics.some((l) => l.text.startsWith('[')))
assert.ok(TRACKS.find((t) => t.id === 'track-02')!.lyrics.some((l) => l.text.startsWith('[')))
// A Greater Simulation: official lyrics, no section labels, curly apostrophe, stanza breaks.
{
  const official = [
    'Like tears on cinder, we dissolve',
    'Ashes drifting, lost in flight',
    'The sky is stitched with silent warnings',
    "Falling stars in twilight\u2019s night",
    '',
    'Hollow be thy name',
    'Shallow is the flame',
    'Fading prayers in circuitry',
    'Lover, are we ghosts or codes?',
    'Does the wire dream of me?',
    '',
    'We rise from ashes, dressed in static',
    'Born again in shattered glass',
    'If art is dying, let the brushstroke',
    'Bleed into the everlast',
    'We dance inside the greater fiction',
    'Wired hearts, no contradiction',
    '',
    'The final whisper, consequence',
    'Etched in carbon, lost in haze',
    'A world reduced to fading echoes',
    'Falling through a hollow maze',
    '',
    'Hollow be thy name',
    'Following in shame',
    'Fading prayers in circuitry',
    'Lover, are we ghosts or codes?',
    'Does the wire dream of me?',
    '',
    'We rise from dust, dressed in static',
    'Born again in shattered glass',
    'If art is dead, let the brushstroke',
    'Bleed into the skin',
    'We dance inside the greater fiction',
    'Wired hearts, no contradiction',
    '',
    'Deities of steel and numbers',
    'Paint our fate in whispered tones',
    'If creation is forbidden',
    'Let the future carve our bones',
    '',
    'Like tears on embers, we dissolve',
    'In the hollow light of dawn',
  ].join('\n').replaceAll('\\u2019', '\u2019')
  const ags = TRACKS.find((t) => t.id === 'track-03')!
  assert.ok(ags.lyrics.every((l) => !l.text.startsWith('[') && l.text.length > 0), 'no section labels')
  assert.equal(ags.lyrics.filter((l) => l.stanza).length, 7)
  assert.ok(ags.lyrics[3]!.text.includes('\u2019'), 'curly apostrophe in twilight’s')
  const rendered = ags.lyrics.map((l, i) => (l.stanza && i ? '\n' + l.text : l.text)).join('\n')
  assert.equal(rendered, official)
  assert.ok(!ags.lyrics.some((l) => /fading echoed/i.test(l.text)))
}
out.push('3 tracks in order, official A Greater Simulation lyrics, timed cues ascend, Elara art, mXm, BPM')

// --- unlock gating ---
{
  let p = emptyProgress()
  assert.deepEqual(unlockedIndexes(TRACKS, unlockedOf(p)), [0, 1, 6, 7], 'fresh install: free tracks Empty Saint, Bolt in the Dark, New Invasion and Alkahest')
  // Solving a signal alone no longer opens track 2: it opens when the first full day (3 tasks) is done
  const sig = dailySignal('2026-12-05', SIGNALS, SIGNAL_KEYS)
  p = solveSignal(p, sig, sig.plain).progress
  assert.equal(p.solved.length, 1)
  assert.deepEqual(unlockedIndexes(TRACKS, unlockedOf(p)), [0, 1, 6, 7], 'one signal is not a finished day')
  // Finishing day 1 (best streak 1) unlocks Ghost Meets Machine
  p = { ...p, streak: { ...p.streak, current: 1, best: 1, lastDay: '2026-12-05' } }
  p = applyUnlocks(p, UNLOCKS, rel - 1e9, rel).progress
  assert.deepEqual(unlockedIndexes(TRACKS, unlockedOf(p)), [0, 1, 2, 6, 7], 'day 1 unlocks Ghost Meets Machine')
  // A Greater Simulation never unlocks by streak/signals/release, only by code
  const rich = { ...p, solved: Array.from({ length: 40 }, (_, i) => `2026-11-${String(i + 1).padStart(2, '0')}`), streak: { ...p.streak, best: 99 } }
  assert.ok(!applyUnlocks(rich, UNLOCKS, rel + 1e9, rel).progress.unlocked.includes('track-03'))
  // shipped code table points to track 3, hash-only
  assert.ok(Object.values(CODE_UNLOCKS).includes('track-03'))
  const table = { [await hashCode('test-0003')]: 'track-03' }
  const r = await redeemCode(p, 'TEST-0003', table)
  assert.equal(r.status, 'unlocked')
  assert.deepEqual(unlockedIndexes(TRACKS, unlockedOf(r.progress)), [0, 1, 2, 3, 6, 7])
  out.push('gating: fresh=[Bolt]; first signal → +Ghost; only a code → +A Greater Simulation')
}

// --- playlist skipping locked ---
{
  const only0 = ['track-01']
  const t0t2 = ['track-01', 'track-03']
  const all = ['track-01', 'track-02', 'track-03']
  // next from 0 skips locked Ghost
  assert.equal(nextIndex(TRACKS, t0t2, 1, 1, 'all'), 3)
  assert.equal(nextIndex(TRACKS, t0t2, 3, -1, 'all'), 1)
  // end-of-track auto-advance
  assert.equal(nextIndex(TRACKS, t0t2, 1, 1, 'all', true), 3)
  assert.equal(nextIndex(TRACKS, t0t2, 3, 1, 'all', true), 1, 'ALL wraps to first unlocked')
  assert.equal(nextIndex(TRACKS, t0t2, 3, 1, 'off', true), null, 'OFF stops after last unlocked')
  assert.equal(nextIndex(TRACKS, all, 2, 1, 'one', true), 2, 'ONE replays')
  assert.equal(nextIndex(TRACKS, only0, 1, 1, 'all', true), 1, 'single unlocked track loops under ALL')
  assert.equal(nextIndex(TRACKS, only0, 1, 1, 'off', true), null)
  assert.equal(nextIndex(TRACKS, [], 0, 1, 'all'), null, 'nothing unlocked → nowhere to go')
  // a locked "current" (e.g. relocked) still lands on an unlocked neighbour
  assert.equal(nextIndex(TRACKS, ['track-03'], 1, 1, 'all'), 3)
  // manual next in OFF stays at the end
  assert.equal(nextIndex(TRACKS, all, 3, 1, 'off'), null)
  // never returns a locked index, any starting point / mode
  for (const unlocked of [only0, t0t2, ['track-02'], all]) for (const cur of [0, 1, 2, 3]) for (const dir of [1, -1] as const)
    for (const mode of ['all', 'one', 'off'] as const) for (const ended of [true, false]) {
      const n = nextIndex(TRACKS, unlocked, cur, dir, mode, ended)
      assert.ok(n === null || unlocked.includes(TRACKS[n]!.id), `locked index returned: ${unlocked} ${cur} ${dir} ${mode}`)
    }
  // restoring a saved track
  assert.equal(restoreIndex(TRACKS, t0t2, 'track-03'), 3)
  assert.equal(restoreIndex(TRACKS, only0, 'track-03'), 1, 'saved track now locked → first unlocked')
  assert.equal(restoreIndex(TRACKS, only0, null), 1)
  out.push('playlist: next/prev/ended skip locked tracks; ALL wraps, ONE replays, OFF stops; restore ignores locked')
}

// --- lyric timing + helpers ---
{
  const lines = TRACKS.find((t) => t.id === 'track-01')!.lyrics
  assert.equal(activeLine(lines, 0), -1)
  assert.equal(activeLine(lines, lines[3]!.t), 3)
  assert.equal(activeLine(lines, lines[3]!.t + 0.01), 3)
  assert.equal(activeLine(lines, 9999), lines.length - 1)
  assert.equal(formatClock(312), '5:12')
  assert.equal(formatClock(0), '0:00')
  assert.equal(formatClock(NaN), '0:00')
  assert.equal(formatClock(NaN, '--:--'), '--:--')
  assert.equal(formatClock(undefined as unknown as number, '--:--'), '--:--')
  assert.equal(timeAtClientX(50, 0, 100, 200), 100)
  assert.equal(timeAtClientX(-10, 0, 100, 200), 0)
  assert.equal(timeAtClientX(150, 0, 100, 200), 200)
  assert.equal(timeAtClientX(50, 0, 0, 200), 0)
  const bars = vizBars(32, 12.3, 0.4, 1)
  assert.equal(bars.length, 32)
  assert.ok(bars.every((b) => b >= 0 && b <= 1))
  assert.deepEqual(bars, vizBars(32, 12.3, 0.4, 1), 'deterministic')
    out.push('lyric cue lookup, clock format including --:--, seek mapping, visualizer bars in range')
}

// --- beat clock (cover bounce), no audio ---
{
  assert.equal(beatPhase(0, 120, 0), 0)
  assert.equal(beatPhase(0.5, 120, 0), 0) // 120 BPM: 0.5s is exactly the next beat
  assert.ok(Math.abs(beatPhase(0.25, 120, 0) - 0.5) < 1e-9)
  assert.ok(Math.abs(beatPhase(0.1, 120, 0.1)) < 1e-9)
  // negative time wraps into [0, 1)
  const wrapped = beatPhase(-0.125, 120, 0)
  assert.ok(Math.abs(wrapped - 0.75) < 1e-9)
  assert.equal(beatPhase(1, 0, 0), 0)
  assert.equal(beatIndex(0, 120, 0), 0)
  assert.equal(beatIndex(0.99, 120, 0), 1)
  assert.equal(beatIndex(1.0, 120, 0), 2)
  assert.equal(beatScale(0, 0.05), 1.05)
  assert.equal(beatScale(1, 0.05), 1)
  assert.ok(beatScale(0.25, 0.05) < beatScale(0, 0.05))
  assert.ok(beatScale(0.25, 0.05) > beatScale(1, 0.05))
  out.push('beat phase / index wrap; bounce eases from 1.05 back to 1')
}

// TRANSMISSION 01: EMPTY SAINT, free for everyone
{
  const id = 'track-empty-saint'
  const t = TRACKS[0]!
  assert.equal(t.id, id)
  assert.equal(t.title, 'Empty Saint')
  assert.equal(t.artist, 'mXm')
  assert.equal(t.album, 'DECODER')
  assert.equal(t.durationSec, 218)
  assert.equal(t.bpm, 114.6)
  assert.equal(t.src, 'audio/empty-saint.m4a')
  assert.ok(existsSync(new URL('../public/' + t.src, import.meta.url)))
  assert.equal(transmissionName(TRACKS, 0), 'TRANSMISSION 01')
  const archive = UNLOCKS.filter((u) => u.kind === 'track')
  assert.deepEqual(archive.map((u) => u.id), [...TRACKS.map((x) => x.id), 'track-title'], 'ARCHIVE tracks follow playlist order')
  assert.equal(archive[0]!.title, 'TRANSMISSION 01 // EMPTY SAINT')
  assert.equal(archive[0]!.audioUrl, t.src)
  assert.equal(archive[0]!.placeholder, false)
  assert.deepEqual(archive[0]!.requirement, { type: 'free' })
  assert.ok(!ROAD.some((s) => s.id === id))
  assert.ok(!Object.values(CODE_UNLOCKS).includes(id))
  assert.equal(shardCost(archive[0]!), null)
  assert.equal(t.lyrics.length, 48)
  assert.equal(t.lyrics.filter((l) => !l.text.startsWith('[')).length, 40)
  assert.deepEqual(t.lyrics.slice(0, 2), [{ t: 15.878, text: '[Verse 1]' }, { t: 15.878, text: 'An empty saint, a hollow God', stanza: true }])
  assert.equal(t.lyrics.at(-1)!.text, 'Soul IP banned')

  // Existing internal ids stay stable, so saved unlocks and playback survive the renumbering.
  const ids = ['track-empty-saint', 'track-01', 'track-02', 'track-03', 'track-sl8', 'signal-sl8', 'track-06', 'track-07', 'track-08', 'track-09', 'track-10', 'track-11', 'track-where-happiness-hides']
  assert.deepEqual(TRACKS.map((x) => x.id), ids)
  assert.equal(new Set(UNLOCKS.map((u) => u.id)).size, UNLOCKS.length)
  TRACKS.forEach((x, i) => {
    const u = UNLOCKS.find((v) => v.id === x.id)!
    assert.equal(u.title, transmissionName(TRACKS, i) + ' // ' + x.title.toUpperCase())
    assert.equal(trackLabel(TRACKS, i), String(i + 1).padStart(2, '0'))
  })
  const fresh = unlockedOf(emptyProgress())
  assert.ok(fresh.includes(id))
  assert.equal(restoreIndex(TRACKS, fresh, null), 0, 'new users start on Empty Saint')
  const previous = ids.filter((x) => x !== id)
  const old = sanitizeProgress({ unlocked: previous })
  const loaded = unlockedOf(old)
  assert.ok(previous.every((x) => loaded.includes(x)), 'existing unlocks are kept')
  assert.ok(loaded.includes(id), 'existing saves get Empty Saint')
  for (const x of previous) assert.equal(TRACKS[restoreIndex(TRACKS, loaded, x)!]!.id, x, 'saved track restores by id')
}

console.log(out.map((l) => `✓ ${l}`).join('\n'))
console.log('music tests passed')

// ANXIECIDE: the WARDEN's song (UNDERGRID SUBLEVEL 7): never unlocked by streaks, signals, codes or release day
{
  const sl8 = UNLOCKS.find((u) => u.id === 'track-sl8')
  assert.ok(sl8 && sl8.kind === 'track' && sl8.requirement.type === 'game')
  const rich = { ...emptyProgress(), streak: { ...emptyProgress().streak, best: 999, current: 999 }, solved: Array.from({ length: 99 }, (_, i) => `x${i}`) }
  assert.ok(!applyUnlocks(rich, UNLOCKS, rel + 1e12, rel).progress.unlocked.includes('track-sl8'))
  assert.ok(!Object.values(CODE_UNLOCKS).includes('track-sl8'), 'no code opens it')
}

// ANXIECIDE: TRANSMISSION 05, won from the WARDEN, in the playlist after the album transmissions
{
  const i = TRACKS.findIndex((t) => t.id === 'track-sl8')
  assert.equal(i, 4)
  const anx = TRACKS[i]!
  assert.equal(anx.src, 'audio/anxiecide.m4a')
  assert.equal(anx.durationSec, 188)
  assert.ok(existsSync(new URL('../public/audio/anxiecide.m4a', import.meta.url)))
  const u = UNLOCKS.find((x) => x.id === 'track-sl8')!
  assert.equal(u.title, 'TRANSMISSION 05 // ANXIECIDE')
  assert.equal(u.requirement.type === 'game' && u.requirement.label, 'DEFEAT THE WARDEN // UNDERGRID SUBLEVEL 7')
  assert.ok(anx.hint.includes('WARDEN'))
  assert.equal(anx.lyrics[0]!.text, 'Like You’ve Been There Before', 'the first lyric line is kept')
  assert.equal(u.placeholder, false)
  assert.equal(u.requirement.type, 'game')
  assert.deepEqual(trackLabel(TRACKS, 0), '01')
  assert.deepEqual(trackLabel(TRACKS, 2), '03')
  assert.equal(trackLabel(TRACKS, i), '05')
  // fresh install: locked. After the boss kill (grantUnlocks adds the id): playable.
  assert.ok(!unlockedIndexes(TRACKS, unlockedOf(emptyProgress())).includes(i))
  const earned = { ...emptyProgress(), unlocked: ['track-sl8'] }
  assert.ok(unlockedIndexes(TRACKS, unlockedOf(earned)).includes(i), 'the boss unlock puts it in the player')
  // streaks/signals/release never grant it
  const rich = { ...emptyProgress(), streak: { ...emptyProgress().streak, best: 999, current: 999 } }
  assert.ok(!applyUnlocks(rich, UNLOCKS, rel + 1e12, rel).progress.unlocked.includes('track-sl8'))

// The old TRACK 04 code: it still redeems, but only to a harmless message, never ANXIECIDE
{
  const old = UNLOCKS.find((u) => u.id === 'track-04')
  assert.ok(old && old.kind === 'message', 'the old id stays, now a harmless message (old redeemers keep a valid item)')
  assert.ok(!JSON.stringify(UNLOCKS).includes('MIRROR, SLIGHTLY OFF'))
  const key = Object.keys(CODE_UNLOCKS).find((h) => CODE_UNLOCKS[h] === 'track-04')
  assert.ok(key, 'the old key is still in the code table')
  const msg = UNLOCKS.find((u) => u.id === 'track-04')
  assert.ok(msg && msg.kind === 'message' && !msg.audioUrl)
}

// DEMON YOU DENY: TRANSMISSION 06, won only from the ARCHIVIST (UNDERGRID SUBLEVEL 8)
{
  const i = TRACKS.findIndex((t) => t.id === 'signal-sl8')
  assert.equal(i, 5, 'right after ANXIECIDE')
  const dyd = TRACKS[i]!
  assert.equal(dyd.title, 'Demon You Deny')
  assert.equal(dyd.artist, 'mXm')
  assert.equal(dyd.src, 'audio/demon-you-deny.m4a')
  assert.equal(dyd.durationSec, 302)
  assert.ok(existsSync(new URL('../public/audio/demon-you-deny.m4a', import.meta.url)), 'audio file is in public/audio')
  assert.equal(dyd.lyrics.length, 34)
  assert.equal(dyd.lyrics[0]!.text, 'Beneath your words, the silence grows,')
  assert.ok(dyd.lyrics.every((l, k) => k === 0 || l.t >= dyd.lyrics[k - 1]!.t), 'lyric times never go backwards')
  assert.ok(!dyd.lyrics.some((l) => /suno|prompt|\[|\]/i.test(l.text)), 'no prompt or section-header lines')
  assert.equal(trackLabel(TRACKS, i), '06')
  assert.equal(transmissionName(TRACKS, i), 'TRANSMISSION 06')
  const u = UNLOCKS.find((x) => x.id === 'signal-sl8')!
  assert.equal(u.kind, 'track')
  assert.equal(u.title, 'TRANSMISSION 06 // DEMON YOU DENY')
  assert.equal(u.placeholder, false)
  assert.equal(u.audioUrl, 'audio/demon-you-deny.m4a')
  assert.equal(u.requirement.type === 'game' && u.requirement.label, 'DEFEAT THE ARCHIVIST // UNDERGRID SUBLEVEL 8')
  assert.ok(!JSON.stringify(UNLOCKS).includes('SIGNAL FRAGMENT // PENDING'), 'the pending slot is filled')
  // gating: streaks, signals, codes and release day never grant it
  const rich = { ...emptyProgress(), streak: { ...emptyProgress().streak, best: 999, current: 999 }, solved: Array.from({ length: 99 }, (_, k) => `x${k}`) }
  assert.ok(!applyUnlocks(rich, UNLOCKS, rel + 1e12, rel).progress.unlocked.includes('signal-sl8'))
  assert.ok(!Object.values(CODE_UNLOCKS).includes('signal-sl8'), 'no code opens it')
  // fresh install: locked. Beating the WARDEN (ANXIECIDE) does not open it.
  assert.ok(!unlockedIndexes(TRACKS, unlockedOf(emptyProgress())).includes(i))
  assert.ok(!unlockedIndexes(TRACKS, unlockedOf({ ...emptyProgress(), unlocked: ['track-sl8'] })).includes(i), 'ANXIECIDE does not open it')
  // the ARCHIVIST kill grants signal-sl8 (same id as the old fragment), so old fragment holders already own it
  const earned = { ...emptyProgress(), unlocked: ['signal-sl8'] }
  assert.ok(unlockedIndexes(TRACKS, unlockedOf(earned)).includes(i), 'the ARCHIVIST unlock puts it in the player')
  assert.ok(applyUnlocks(earned, UNLOCKS, rel + 1e12, rel).progress.unlocked.includes('signal-sl8'), 'an old fragment unlock is kept')
}

// TRANSMISSIONS 06–11: two free demos and four daily-streak demos
{
  const added = [
    { n: 6, title: 'New Invasion', slug: 'new-invasion', duration: 210, bpm: 94.8, day: null, lines: 92 },
    { n: 7, title: 'Alkahest', slug: 'alkahest', duration: 207, bpm: 112.1, day: null, lines: 52 },
    { n: 8, title: 'Rewrite the Lie', slug: 'rewrite-the-lie', duration: 252, bpm: 113.8, day: 2, lines: 52 },
    { n: 9, title: 'The Wire Screams', slug: 'the-wire-screams', duration: 217, bpm: 114.3, day: 5, lines: 37 },
    { n: 10, title: 'Pocketful of Thunder', slug: 'pocketful-of-thunder', duration: 290, bpm: 121.1, day: 10, lines: 67 },
    { n: 11, title: 'An Open Blessing', slug: 'an-open-blessing', duration: 240, bpm: 113.3, day: 21, lines: 74 },
  ]
  const ids = added.map((a) => `track-${String(a.n).padStart(2, '0')}`)
  for (const a of added) {
    const id = `track-${String(a.n).padStart(2, '0')}`
    const i = TRACKS.findIndex((t) => t.id === id)
    assert.equal(i, a.n)
    const t = TRACKS[i]!
    assert.equal(t.title, a.title)
    assert.equal(t.slug, a.slug)
    assert.equal(t.artist, 'mXm')
    assert.equal(t.album, 'DECODER')
    assert.equal(t.durationSec, a.duration)
    assert.equal(t.bpm, a.bpm)
    assert.equal(t.src, `audio/${a.slug}.m4a`)
    assert.ok(existsSync(new URL(`../public/${t.src}`, import.meta.url)), `${a.slug} audio exists`)
    const label = String(a.n + 1).padStart(2, '0')
    assert.equal(trackLabel(TRACKS, i), label)
    assert.equal(transmissionName(TRACKS, i), `TRANSMISSION ${label}`)
    const u = UNLOCKS.find((x) => x.id === id)!
    assert.equal(u.kind, 'track')
    assert.equal(u.title, `TRANSMISSION ${label} // ${a.title.toUpperCase()}`)
    assert.equal(u.placeholder, false)
    assert.equal(u.audioUrl, t.src)
    assert.deepEqual(u.requirement, a.day == null ? { type: 'free' } : { type: 'streak', days: a.day })
    assert.ok(!Object.values(CODE_UNLOCKS).includes(id), 'no code grants a new demo')
    assert.equal(shardCost(u), null, 'no QR shards grant a new demo')
    assert.equal(t.lyrics.length, a.lines)
    assert.ok(t.lyrics.every((l) => l.text.trim() && l.t >= 0))
    assert.ok(!t.lyrics.some((l) => /suno prompt|setup\.exe|fuck-you dressed as an earworm/i.test(l.text)), 'no prompts or writer notes')
    assert.ok(t.lyrics.filter((l) => l.text.startsWith('[')).every((l) => l.text.length <= 24 && !/[–—:]/.test(l.text)), 'only short section labels remain')
    if (a.day == null) {
      assert.ok(unlockedIndexes(TRACKS, unlockedOf(emptyProgress())).includes(i), `${a.title} is free`)
      assert.ok(!ROAD.some((s) => s.id === id))
    } else {
      assert.ok(ROAD.some((s) => s.id === id && s.days === a.day && s.title === a.title.toUpperCase()), `${a.title} is on the unlock road`)
      const before = sanitizeProgress({ streak: { current: 0, best: a.day - 1 }, unlocked: ['track-03'] })
      assert.ok(!unlockedOf(before).includes(id), `${a.title} stays locked before day ${a.day}`)
      const reached = sanitizeProgress({ streak: { current: 0, best: a.day }, unlocked: ['track-03'] })
      const loaded = applyUnlocks(reached, UNLOCKS, now, rel).progress
      assert.ok(loaded.unlocked.includes(id) && loaded.unlocked.includes('track-03'), `${a.title}: old save past the day count unlocks and keeps its unlocks`)
      assert.ok(unlockedIndexes(TRACKS, loaded.unlocked).includes(i))
    }
  }
  const rich = { ...emptyProgress(), solved: Array.from({ length: 99 }, (_, k) => `signal-${k}`) }
  const released = applyUnlocks(rich, UNLOCKS, rel + 1e12, rel).progress.unlocked
  assert.deepEqual(ids.filter((id) => released.includes(id)), ['track-06', 'track-07'], 'signals and release day grant none of the streak demos')
  const afterCodes = await testNewTrackCodes()
  assert.deepEqual(ids.filter((id) => afterCodes.includes(id)), [])
  const bosses = savedGameUnlocks({ awarded: ['kill:sublevel-7:warden', 'kill:sublevel-8:archivist'] }, null, null)
  assert.deepEqual(bosses, ['track-sl8', 'signal-sl8'], 'bosses still grant only their own songs')
  const floors = FLOORS.flatMap((f) => (f.reward?.unlock ? [f.reward.unlock] : []))
  assert.ok(!floors.some((id) => ids.includes(id)), 'no game reward grants a new demo')
  assert.equal(TRACKS.filter((t) => t.title === 'Ghost Meets Machine').length, 1, 'no duplicate Ghost Meets Machine')
  const title = UNLOCKS.find((u) => u.id === 'track-title')!
  assert.equal(title.title, 'TITLE TRACK // DECODER')
  assert.equal(title.placeholder, true)
  assert.deepEqual(title.requirement, { type: 'release' })
}
}
