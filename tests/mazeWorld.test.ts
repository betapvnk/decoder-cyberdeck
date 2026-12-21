import assert from 'node:assert/strict'
import { SUBLEVEL_7 as F, SUBLEVEL_8 } from '../src/data/maze.ts'
import { savedGameUnlocks } from '../src/lib/mazeRewards.ts'
import { SHARD_CACHES } from '../src/data/shop.ts'
import { isWall, type MazeFloor, type MazePos } from '../src/lib/maze.ts'
import {
  FOES,
  MAX_HP,
  POWERUP_TURNS,
  WEAPONS,
  act,
  bonusXp,
  currentGoal,
  fireTarget,
  grantAll,
  isClosed,
  knownCells,
  lineOfFire,
  newWorld,
  pathTo,
  sanitizeWorld,
  worldOracle,
  worldView,
  type WorldEvent,
  type WorldInput,
  type WorldState,
} from '../src/lib/mazeWorld.ts'

const at = (x: number, y: number, facing: MazePos['facing']): MazePos => ({ x, y, facing })
const run = (s: WorldState, ...inputs: WorldInput[]) => {
  const ev: WorldEvent[] = []
  for (const i of inputs) {
    const r = act(F, s, i)
    s = r.s
    ev.push(...r.ev)
  }
  return { s, ev }
}
const fwd: WorldInput = { t: 'move', a: 'forward' }
const place = (s: WorldState, p: MazePos): WorldState => ({ ...s, pos: p })
const has = (ev: WorldEvent[], t: WorldEvent['t']) => ev.some((e) => e.t === t)
const texts = (ev: WorldEvent[]) => ev.map((e) => ('text' in e ? e.text : '')).join(' | ')

// ── layout: sections connect only through doors / obstructions, and the lift is reachable
const s0 = newWorld(F)
assert.equal(s0.hp, MAX_HP)
assert.equal(Object.keys(s0.foes).length, 4)
assert.ok(isClosed(F, s0, 4, 8), 'B-07 starts shut')
assert.equal(pathTo(F, s0, [4, 15], [4, 7]), null, 'cannot reach supply before B-07 opens')
const allOpen: WorldState = {
  ...s0,
  opened: F.doors!.map((d) => d.id),
  cleared: F.obstructions!.map((o) => o.id),
}
assert.ok(pathTo(F, allOpen, [4, 15], [15, 16]), 'lift reachable with everything open')
assert.equal(pathTo(F, allOpen, [4, 15], [15, 16])!.dist < 40, true)
for (const c of SHARD_CACHES[F.id]!) {
  assert.ok(!isWall(F, c.x, c.y), `cache ${c.x},${c.y} on floor`)
  assert.ok(pathTo(F, allOpen, [4, 15], [c.x, c.y]), `cache ${c.x},${c.y} reachable`)
}
for (const p of F.pickups!) assert.ok(!isWall(F, p.x, p.y), `pickup ${p.id} on floor`)
for (const e of F.enemies!) assert.ok(!isWall(F, e.x, e.y), `enemy ${e.id} on floor`)

// world view: closed doors are solid with a door face, obstructions get faces too
const v0 = worldView(F, s0)
assert.ok(isWall(v0.floor, 4, 8))
assert.ok(v0.floor.decals.some((d) => d.kind === 'door' && d.x === 4 && d.y === 8 && d.side === 'S' && d.lit))
assert.ok(v0.floor.decals.some((d) => d.kind === 'tangle' && d.x === 10 && d.y === 6))
assert.ok(v0.floor.decals.some((d) => d.kind === 'door' && d.x === 12 && d.y === 14 && d.note === 'NO POWER'))
assert.ok(v0.dark.has('10,10') && v0.dark.has('11,11'), 'section D (and its pillar) is dark')
assert.ok(!v0.dark.has('4,12') && !v0.dark.has('3,12'), 'arrival is lit')
assert.equal(worldView(F, s0), v0, 'view is cached')

// ── A: walk the corridor, bump the hatch, open it
let { s, ev } = run(s0, fwd, fwd, fwd, fwd, fwd, fwd)
assert.deepEqual(s.pos, at(4, 9, 'N'))
;({ s, ev } = run(s, fwd))
assert.deepEqual(s.pos, at(4, 9, 'N'), 'shut hatch blocks')
assert.match(texts(ev), /B-07 IS SHUT/)
assert.match(worldOracle(F, s, 'where?'), /B-07/)
;({ s, ev } = run(s, { t: 'use' }))
assert.ok(has(ev, 'door') && s.opened.includes('b07'))
;({ s, ev } = run(s, fwd, fwd))
assert.deepEqual(s.pos, at(4, 7, 'N'))

// ── B: items and power-ups
s = place(s, at(4, 6, 'W'))
;({ s, ev } = run(s, fwd)) // (3,6) medkit
assert.equal(s.medkit, 1)
assert.ok(ev.some((e) => e.t === 'pickup' && e.item === 'medkit'))
;({ s, ev } = run(s, { t: 'move', a: 'strafeRight' })) // facing W, strafe right = N → (3,5)
assert.deepEqual([s.pos.x, s.pos.y], [3, 5])
assert.deepEqual(s.keys, ['RED'])
s = place(s, at(4, 6, 'E'))
;({ s, ev } = run(s, fwd)) // (5,6) scan
assert.equal(s.timers.scan, POWERUP_TURNS.scan - 1, 'scan started and ticked once')
assert.ok(s.scanned)
assert.ok(knownCells(F, s).has('13,17'), 'scan reveals the whole map')
// medkit: full HP refuses, hurt heals and costs a turn
;({ s, ev } = run(s, { t: 'item', item: 'medkit' }))
assert.equal(s.medkit, 1)
s = { ...s, hp: 50 }
;({ s, ev } = run(s, { t: 'item', item: 'medkit' }))
assert.equal(s.hp, 90)
assert.equal(s.medkit, 0)
// keycard door
const noKey = place({ ...s, keys: [] }, at(5, 5, 'E'))
assert.match(texts(run(noKey, { t: 'use' }).ev), /KEYCARD RED REQUIRED/)
s = place(s, at(5, 5, 'E'))
;({ s, ev } = run(s, { t: 'use' }))
assert.ok(s.opened.includes('c-red'))

// ── C: pistol, first crawler, chainsaw cuts tendrils
;({ s, ev } = run(s, fwd, fwd)) // (6,5) then (7,5) pistol
assert.deepEqual([s.pos.x, s.pos.y], [7, 5])
assert.deepEqual(s.weapons, ['pistol'])
assert.equal(s.equipped, 'pistol')
// the crawler wakes, closes in and bites; shooting it in range kills it
s = place(s, at(9, 3, 'E')) // chainsaw cell; crawler at (11,3) two cells east
s = { ...s, taken: [...s.taken, 'c-saw'], weapons: ['pistol', 'chainsaw'], equipped: 'pistol' }
assert.equal(fireTarget(F, s).foe?.kind, 'crawler')
assert.ok(fireTarget(F, s).inRange)
let kills = 0
let hurtBy = 0
for (let i = 0; i < 8 && (s.foes['crawler-c']!.hp > 0); i++) {
  const r = run(s, { t: 'fire' })
  s = r.s
  kills += r.ev.filter((e) => e.t === 'kill').length
  hurtBy += r.ev.filter((e) => e.t === 'hurt').length
  assert.ok(r.ev.some((e) => e.t === 'fire' && e.weapon === 'pistol'))
}
assert.equal(kills, 1, 'pistol kills the crawler')
assert.equal(Math.ceil(FOES.crawler.hp / WEAPONS.pistol.dmg), 3, 'three pistol shots')
assert.ok(hurtBy >= 1, 'the crawler got a bite in')
// pistol on tendrils explains, chainsaw cuts them
s = place(s, at(10, 5, 'S'))
;({ s, ev } = run(s, { t: 'fire' }))
assert.match(texts(ev), /CUT THEM/)
assert.ok(!s.cleared.includes('tangle-c'))
;({ s, ev } = run(s, { t: 'equip', w: 'chainsaw' }, { t: 'fire' }))
assert.ok(ev.some((e) => e.t === 'clear' && e.kind === 'tendrils'))
assert.ok(!isClosed(F, s, 10, 6))

// ── D: dark, light drains, breaker powers the section and door E-01
const light0 = s.light
;({ s, ev } = run(s, fwd, fwd)) // (10,6) cleared, (10,7) dark
assert.deepEqual([s.pos.x, s.pos.y], [10, 7])
assert.ok(s.light < light0, 'light drains in the dark')
s = place({ ...s, battery: 1, light: 10 }, at(10, 7, 'S'))
;({ s } = run(s, { t: 'item', item: 'battery' }))
assert.equal(s.light, 60)
// laser burns debris from range, pistol cannot
s = place({ ...s, weapons: ['pistol', 'chainsaw', 'laser'], equipped: 'pistol', cells: 4 }, at(13, 11, 'W'))
const lof = lineOfFire(F, place(s, at(12, 11, 'W')))
assert.ok(lof.block, 'pillar blocks')
s = place(s, at(10, 11, 'W'))
s = { ...s, foes: { ...s.foes, 'crawler-d': { ...s.foes['crawler-d']!, hp: 0 }, 'sentry-d': { ...s.foes['sentry-d']!, hp: 0 } } }
;({ s, ev } = run(s, { t: 'fire' }))
assert.match(texts(ev), /BURN/)
;({ s, ev } = run(s, { t: 'equip', w: 'laser' }, { t: 'fire' }))
assert.ok(ev.some((e) => e.t === 'clear' && e.kind === 'debris'))
assert.equal(s.cells, 3)
assert.ok(pathTo(F, s, [10, 11], [4, 15]), 'debris shortcut leads home')
// E-01 is dead until the breaker
s = place(s, at(12, 13, 'S'))
assert.match(texts(run(s, { t: 'use' }).ev), /NO POWER/)
s = place(s, at(13, 13, 'E'))
;({ s, ev } = run(s, { t: 'use' }))
assert.ok(ev.some((e) => e.t === 'power' && e.circuit === 'D'))
assert.ok(!worldView(F, s).dark.has('10,10'), 'section D lit')
assert.match(texts(run(s, { t: 'use' }).ev), /ALREADY ON/)
s = place(s, at(12, 13, 'S'))
;({ s, ev } = run(s, { t: 'use' }))
assert.ok(s.opened.includes('e01'))

// ── sentry: ranged, only along a clear straight line, every other turn
let t = newWorld(F)
t = { ...t, foes: { ...t.foes, 'crawler-d': { ...t.foes['crawler-d']!, hp: 0 } }, opened: ['b07', 'c-red'], cleared: ['tangle-c'] }
t = place(t, at(10, 13, 'E')) // sentry at (13,13), 3 cells east
t = run(t, { t: 'move', a: 'turnLeft' }, { t: 'move', a: 'turnRight' }).s // free turns settle the XP for the setup
let hits = 0
for (let i = 0; i < 4; i++) {
  const r = run(t, { t: 'wait' })
  t = r.s
  hits += r.ev.filter((e) => e.t === 'hurt' && e.ranged).length
}
assert.equal(hits, 2, 'sentry fires every other turn')
assert.equal(t.hp, MAX_HP - 2 * FOES.sentry.ranged!.dmg)
t = place(t, at(10, 12, 'E'))
assert.equal(run(t, { t: 'wait' }).ev.filter((e) => e.t === 'hurt').length, 0, 'no line, no shot')

// shield soaks one hit
t = place({ ...t, timers: { ...t.timers, shield: 5 } }, at(10, 13, 'E'))
const sh = run(t, { t: 'wait' }, { t: 'wait' })
assert.ok(has(sh.ev, 'shielded'))
assert.equal(sh.s.timers.shield, 0)

// beam hits everything in a line; black hole deletes a cluster, wounds a boss
let g = grantAll(newWorld(F))
assert.deepEqual(g.weapons, ['pistol', 'chainsaw', 'laser', 'beam', 'blackhole'])
g = place({ ...g, opened: ['e01'], cleared: ['blast-e'] }, at(11, 16, 'E'))
g = { ...g, foes: { ...g.foes, 'crawler-d': { x: 12, y: 16, hp: 24, cd: 0, awake: true } } }
const beam = run({ ...g, equipped: 'beam' }, { t: 'fire' })
const beamHits = beam.ev.filter((e) => e.t === 'hit').map((e) => (e as { id: string }).id).sort()
assert.deepEqual(beamHits, ['crawler-d'], 'warden not in this row')
g = { ...g, foes: { ...g.foes, warden: { x: 13, y: 16, hp: FOES.warden.hp, cd: 0, awake: true } } }
const beam2 = run({ ...g, equipped: 'beam' }, { t: 'fire' })
assert.deepEqual(beam2.ev.filter((e) => e.t === 'hit').map((e) => (e as { id: string }).id).sort(), ['crawler-d', 'warden'])
assert.equal(beam2.s.cells, 27)
const bh = run({ ...g, equipped: 'blackhole' }, { t: 'fire' })
assert.ok(has(bh.ev, 'singularity'))
assert.equal(bh.s.foes['crawler-d']!.hp, 0, 'crawler deleted')
assert.equal(bh.s.foes.warden!.hp, FOES.warden.hp - WEAPONS.blackhole.dmg, 'boss resists')
assert.equal(bh.s.bh, 2)
// overclock doubles damage
const oc = run({ ...g, equipped: 'laser', timers: { ...g.timers, overclock: 3 } }, { t: 'fire' })
assert.ok(oc.ev.some((e) => e.t === 'hit' && e.dmg === WEAPONS.laser.dmg * 2))
// no ammo, no shot, no turn
const dry = run({ ...g, equipped: 'laser', cells: 0 }, { t: 'fire' })
assert.match(texts(dry.ev), /NO ENERGY CELLS/)
assert.equal(dry.s.turn, g.turn)

// ── death: back to the last checkpoint, floor kept, foes reset to their posts
let d = place({ ...newWorld(F), opened: ['b07', 'c-red'], hp: 3, checkpoint: at(11, 4, 'E') }, at(10, 3, 'E'))
d = { ...d, foes: { ...d.foes, 'crawler-c': { x: 11, y: 3, hp: 10, cd: 0, awake: true } } }
const dead = run(d, { t: 'wait' })
assert.ok(dead.ev.some((e) => e.t === 'death' && e.at === 'SHAFT 09'))
assert.deepEqual(dead.s.pos, at(11, 4, 'E'))
assert.equal(dead.s.hp, MAX_HP)
assert.deepEqual(dead.s.opened, ['b07', 'c-red'], 'doors stay open')
assert.equal(dead.s.foes['crawler-c']!.hp, 10, 'damage on foes is kept')
assert.equal(dead.s.deaths, 1)

// terminals save your spot
const cp = run(place(newWorld(F), at(8, 10, 'N')), fwd)
assert.ok(cp.ev.some((e) => e.t === 'checkpoint' && e.name === 'NODE 42'))
assert.deepEqual([cp.s.checkpoint.x, cp.s.checkpoint.y], [8, 9])

// lift and sealed things
assert.ok(/WARDEN/.test(texts(run(place(newWorld(F), at(15, 16, 'E')), { t: 'use' }).ev)), 'the lift is locked while the WARDEN lives')
{
  const w = newWorld(F)
  const down = run(place({ ...w, foes: { ...w.foes, warden: { ...w.foes.warden!, hp: 0 } } }, at(15, 16, 'E')), { t: 'use' })
  assert.ok(down.ev.some((e) => e.t === 'travel' && e.to === 'sublevel-8'), 'with the WARDEN dead the lift descends to SUBLEVEL 8')
}
assert.match(texts(run(place(newWorld(F), at(10, 3, 'N')), { t: 'use' }).ev), /DEPTH CLEARANCE REQUIRED/)
assert.ok(!run(place(newWorld(F), at(8, 9, 'N')), { t: 'use' }).ev.some((e) => e.t === 'msg'), 'terminal opens a game, no text')
assert.ok(run(place(newWorld(F), at(8, 9, 'N')), { t: 'use' }).ev.some((e) => e.t === 'terminal'))

// switch clears the blast door
const bl = run(place(newWorld(F), at(12, 17, 'S')), { t: 'use' })
assert.ok(bl.ev.some((e) => e.t === 'clear' && e.kind === 'blast'))

// goals advance with the floor state
assert.match(currentGoal(F, newWorld(F))!.text, /B-07/)
assert.match(currentGoal(F, { ...newWorld(F), opened: ['b07'] })!.text, /KEYCARD/)

// turning is free, moving ticks
const tw = run(newWorld(F), { t: 'move', a: 'turnLeft' })
assert.equal(tw.s.turn, 0)
assert.equal(run(newWorld(F), fwd).s.turn, 1)

// sealed door data on a synthetic floor + switch-powered circuit
const tiny: MazeFloor = {
  ...F,
  id: 'tiny',
  grid: ['#####', '#...#', '#####'],
  zones: ['#####', '#XYZ#', '#####'],
  sections: [{ id: 'X', name: 'X', powered: true }],
  start: { x: 1, y: 1, facing: 'E' },
  doors: [{ id: 'gate', x: 2, y: 1, label: 'G-1', lock: 'power', power: 'gate-circuit' }],
  obstructions: [],
  pickups: [],
  enemies: [],
  goals: [],
  decals: [
    { kind: 'switch', x: 1, y: 0, side: 'S', id: 'sw', label: 'SW', does: { power: 'gate-circuit' }, message: 'ON' },
  ],
}
let tn = newWorld(tiny)
assert.match(texts(act(tiny, tn, { t: 'use' }).ev), /NO POWER/)
tn = act(tiny, { ...tn, pos: at(1, 1, 'N') }, { t: 'use' }).s
assert.deepEqual(tn.powered, ['gate-circuit'])
tn = act(tiny, { ...tn, pos: at(1, 1, 'E') }, { t: 'use' }).s
assert.deepEqual(tn.opened, ['gate'])
const sealed: MazeFloor = { ...tiny, id: 'sealed', doors: [{ id: 'g', x: 2, y: 1, label: 'S-0', lock: 'sealed', message: 'NOT YET.' }] }
assert.match(texts(act(sealed, newWorld(sealed), { t: 'use' }).ev), /NOT YET/)

// save / load
const saved = JSON.parse(JSON.stringify(s))
const back = sanitizeWorld(F, saved)
assert.deepEqual(back.opened, s.opened)
assert.deepEqual(back.weapons, s.weapons)
assert.deepEqual(back.pos, s.pos)
assert.equal(sanitizeWorld(F, { v: 1, floor: 'other' }).hp, MAX_HP, 'other floor ignored')
assert.equal(sanitizeWorld(F, 'junk').pos.x, F.start.x)
const bad = sanitizeWorld(F, { ...saved, pos: { x: 0, y: 0, facing: 'N' }, weapons: ['pistol', 'nuke'], opened: ['b07', 'zzz'] })
assert.deepEqual(bad.pos, F.start, 'position inside a wall is dropped')
assert.deepEqual(bad.weapons, ['pistol'])
assert.deepEqual(bad.opened, ['b07'])

// ── ANXIECIDE (TRANSMISSION 04): the WARDEN's kill recovers it, once; the ARCHIVIST holds DEMON YOU DENY (TRANSMISSION 05)
{
  const sig = (ev: { t: string }[]) => ev.filter((e) => e.t === 'signal') as { t: 'signal'; unlock: string | null; title: string; text: string }[]
  const w0 = newWorld(F)
  const deadWarden = { ...w0, foes: { ...w0.foes, warden: { ...w0.foes.warden!, hp: 0 } } }
  const r = bonusXp(F, deadWarden)
  const got = sig(r.ev)
  assert.equal(got.length, 1, 'WARDEN kill → one SIGNAL RECOVERED')
  assert.equal(got[0]!.unlock, 'track-sl8')
  assert.equal(got[0]!.title, 'SIGNAL RECOVERED')
  assert.ok(/The WARDEN was holding ANXIECIDE/.test(got[0]!.text))
  assert.ok(r.s.char.awarded.includes('kill:sublevel-7:warden'))
  assert.equal(sig(bonusXp(F, r.s).ev).length, 0, 'never again on reload')
  assert.ok(!SUBLEVEL_8.reward?.unlock || SUBLEVEL_8.reward.unlock !== 'track-sl8', 'the ARCHIVIST no longer holds ANXIECIDE')
  assert.equal(SUBLEVEL_8.reward?.foe, 'archivist')
  assert.equal(SUBLEVEL_8.reward?.title, 'SIGNAL RECOVERED')
  assert.ok(/The ARCHIVIST was holding DEMON YOU DENY/.test(SUBLEVEL_8.reward!.text))
  assert.equal(SUBLEVEL_8.reward?.unlock, 'signal-sl8')

  // old saves: the WARDEN already dead, either as the XP award or as a dead foe in the SUBLEVEL 7 save
  assert.deepEqual(savedGameUnlocks({ awarded: ['kill:sublevel-7:warden'] }, null, null), ['track-sl8'])
  assert.deepEqual(savedGameUnlocks(null, { foes: { warden: { hp: 0 } } }, null), ['track-sl8'])
  assert.deepEqual(savedGameUnlocks(null, { foes: { warden: { hp: 40 } } }, null), [])
  assert.deepEqual(savedGameUnlocks(null, null, { foes: { archivist: { hp: 0 } } }), ['signal-sl8'])
  assert.deepEqual(savedGameUnlocks('junk', 7, []), [])
  assert.deepEqual(savedGameUnlocks(r.s.char, null, null), ['track-sl8'], 'a real operator save after the kill')
}

console.log('mazeWorld tests passed')
