import assert from 'node:assert/strict'
import { SUBLEVEL_7 as F } from '../src/data/maze.ts'
import type { MazePos } from '../src/lib/maze.ts'
import {
  BASE_HP,
  BASE_RAM,
  HACKS,
  HP_PER_CORE,
  MAX_LEVEL,
  RAM_CELL,
  RAM_PER_POINT,
  grantXp,
  level,
  levelForXp,
  maxChar,
  maxHp,
  maxRam,
  newChar,
  sanitizeChar,
  spendPoint,
  unlockedHacks,
  unspentPoints,
  xpForLevel,
  xpProgress,
  xpToNext,
} from '../src/lib/mazeChar.ts'
import {
  EMP_DMG,
  FIREWALL_POOL,
  FOES,
  LEECH_DMG,
  OVERLOAD_STUN,
  WEAPONS,
  act,
  bonusXp,
  foeSpec,
  grantAll,
  hackBlocked,
  newWorld,
  restartFloor,
  sanitizeWorld,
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
const texts = (ev: WorldEvent[]) => ev.map((e) => ('text' in e ? e.text : '')).join(' | ')
const withLevel = (s: WorldState, l: number): WorldState => ({ ...s, char: { ...s.char, xp: xpForLevel(l) } })

// ── XP curve
assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map(xpToNext), [60, 80, 100, 100, 500, 600, 700])
assert.deepEqual([1, 2, 3, 4, 5, 6].map(xpForLevel), [0, 60, 140, 240, 340, 840])
assert.equal(levelForXp(0), 1)
assert.equal(levelForXp(59), 1)
assert.equal(levelForXp(60), 2)
assert.equal(levelForXp(339), 4)
assert.equal(levelForXp(340), 5)
assert.equal(levelForXp(1e7), MAX_LEVEL)
assert.equal(xpToNext(MAX_LEVEL), Infinity)
for (let l = 1; l < MAX_LEVEL; l++) assert.equal(levelForXp(xpForLevel(l)), l, `level ${l} round-trips`)
assert.deepEqual(xpProgress({ ...newChar(), xp: 90 }), { into: 30, need: 80, frac: 30 / 80 })

// ── grants: once per key, multi-level jumps report every level and unlock
let c = newChar()
let g = grantXp(c, 70, 'a')
assert.equal(level(g.c), 2)
assert.deepEqual(g.levels, [{ level: 2, unlocked: ['firewall'] }])
assert.equal(grantXp(g.c, 70, 'a').gained, 0, 'same key pays once')
g = grantXp(g.c, 300, 'b')
assert.deepEqual(g.levels.map((l) => l.level), [3, 4, 5])
assert.deepEqual(g.levels.flatMap((l) => l.unlocked), ['scan', 'leech', 'emp'])
c = g.c
assert.deepEqual(unlockedHacks(c), ['overload', 'firewall', 'scan', 'leech', 'emp'])
assert.deepEqual(unlockedHacks(newChar()), ['overload'])
assert.deepEqual(Object.values(HACKS).map((h) => h.level), [1, 2, 3, 4, 5])

// ── stats
assert.equal(unspentPoints(c), 4)
c = spendPoint(spendPoint(spendPoint(c, 'core'), 'ram'), 'aim')
assert.equal(maxHp(c), BASE_HP + HP_PER_CORE)
assert.equal(maxRam(c), BASE_RAM + RAM_PER_POINT)
assert.equal(unspentPoints(c), 1)
c = spendPoint(c, 'core')
assert.equal(spendPoint(c, 'core'), c, 'no points, no change')
// sanitize: junk and impossible spends
assert.deepEqual(sanitizeChar('junk'), newChar())
const fixed = sanitizeChar({ xp: 70, core: 3, ram: 0, aim: 2, awarded: ['x', 1, 'x'] })
assert.equal(level(fixed), 2)
assert.equal(fixed.core + fixed.ram + fixed.aim, 1, 'over-spent points refunded')
assert.deepEqual(fixed.awarded, ['x'])
assert.equal(level(maxChar(newChar())), MAX_LEVEL)

// ── a straight tutorial run levels at the right lessons
const s0 = newWorld(F)
const milestones: [string, (s: WorldState) => WorldState, number][] = [
  ['B-07', (s) => ({ ...s, opened: [...s.opened, 'b07'] }), 1],
  ['red door', (s) => ({ ...s, opened: [...s.opened, 'c-red'] }), 1],
  ['pistol', (s) => ({ ...s, taken: [...s.taken, 'c-pistol'] }), 1],
  ['first crawler', (s) => ({ ...s, foes: { ...s.foes, 'crawler-c': { ...s.foes['crawler-c']!, hp: 0 } } }), 2],
  ['chainsaw + tendrils', (s) => ({ ...s, taken: [...s.taken, 'c-saw'], cleared: [...s.cleared, 'tangle-c'] }), 2],
  ['laser', (s) => ({ ...s, taken: [...s.taken, 'd-laser'] }), 2],
  ['dark crawler', (s) => ({ ...s, foes: { ...s.foes, 'crawler-d': { ...s.foes['crawler-d']!, hp: 0 } } }), 3],
  ['sentry', (s) => ({ ...s, foes: { ...s.foes, 'sentry-d': { ...s.foes['sentry-d']!, hp: 0 } } }), 4],
  ['breaker', (s) => ({ ...s, powered: [...s.powered, 'D'] }), 4],
  ['E-01', (s) => ({ ...s, opened: [...s.opened, 'e01'] }), 5],
  ['warden', (s) => ({ ...s, foes: { ...s.foes, warden: { ...s.foes.warden!, hp: 0 } } }), 5],
  ['blast', (s) => ({ ...s, cleared: [...s.cleared, 'blast-e'] }), 5],
  ['lift', (s) => ({ ...s, flags: [...s.flags, 'lift'] }), 5],
]
let t = s0
const levelAt: Record<string, number> = {}
for (const [name, f, want] of milestones) {
  t = bonusXp(F, f(t)).s
  levelAt[name] = level(t.char)
  assert.equal(level(t.char), want, `level after ${name}`)
}
const straightXp = t.char.xp
assert.equal(straightXp, 630)
// extras: 3 terminals, 5 caches, the debris shortcut
let full = t
for (const id of ['node-42', 'shaft-09', 'vault-3c']) full = bonusXp(F, full, `term:x:${id}`, 30, 'T').s
for (let i = 0; i < 5; i++) full = bonusXp(F, full, `cache:${i}`, 15, 'C').s
full = bonusXp(F, { ...full, cleared: [...full.cleared, 'debris-d'] }).s
assert.equal(full.char.xp, 820)
assert.equal(level(full.char), 5, 'even a completionist run tops out at LV 5')
// level-up refills
const hurt = bonusXp(F, { ...s0, hp: 10, ram: 0, foes: { ...s0.foes, 'crawler-c': { ...s0.foes['crawler-c']!, hp: 0 } }, opened: ['b07', 'c-red'] })
assert.ok(hurt.ev.some((e) => e.t === 'levelup' && e.level === 2 && e.unlocked.includes('firewall')))
assert.equal(hurt.s.hp, maxHp(hurt.s.char))
assert.equal(hurt.s.ram, maxRam(hurt.s.char))
// XP is paid once even if the floor restarts
const again = bonusXp(F, restartFloor(F, t))
assert.equal(again.s.char.xp, straightXp)
assert.equal(again.s.foes.warden!.hp, FOES.warden.hp, 'floor is fresh')
assert.ok(!again.ev.some((e) => e.t === 'xp'))
// kills pay through act()
const killRun = run({ ...newWorld(F), pos: at(10, 3, 'E'), weapons: ['chainsaw'], equipped: 'chainsaw', foes: { ...s0.foes, 'crawler-c': { x: 11, y: 3, hp: 5, cd: 0, awake: true } } }, { t: 'fire' })
assert.ok(killRun.ev.some((e) => e.t === 'xp' && e.amount === FOES.crawler.xp))
// first terminal use pays, second does not
const term1 = run({ ...newWorld(F), pos: at(8, 9, 'N') }, { t: 'use' })
assert.ok(term1.ev.some((e) => e.t === 'xp' && e.amount === 30))
assert.ok(!run(term1.s, { t: 'use' }).ev.some((e) => e.t === 'xp'))

// ── RAM: regen per step, RAM cells, costs
let r = { ...newWorld(F), ram: 0 }
r = run(r, { t: 'wait' }, { t: 'wait' }, { t: 'wait' }, { t: 'wait' }).s
assert.equal(r.ram, 2, '+1 RAM every 2 steps')
const cell = run({ ...newWorld(F), ram: 0, pos: at(4, 12, 'N') }, { t: 'move', a: 'forward' })
assert.ok(cell.ev.some((e) => e.t === 'pickup' && e.item === 'ram'))
assert.equal(cell.s.ram, RAM_CELL)
assert.match(hackBlocked(F, { ...newWorld(F), ram: 2 }, 'firewall')!, /UNLOCKS AT LV 2/)
assert.match(hackBlocked(F, withLevel({ ...newWorld(F), ram: 2 }, 2), 'firewall')!, /NOT ENOUGH RAM/)
assert.match(hackBlocked(F, newWorld(F), 'overload')!, /NO TARGET/)
const broke = run({ ...newWorld(F), ram: 2 }, { t: 'hack', h: 'overload' })
assert.equal(broke.s.turn, 0, 'a refused hack costs no turn')

// ── OVERLOAD: damage + freeze; frozen crawler cannot bite
const crawlerNext = (hp = 24) => ({ ...newWorld(F), pos: at(10, 3, 'E'), foes: { ...s0.foes, 'crawler-c': { x: 11, y: 3, hp, cd: 0, awake: true } } })
const ov = run(crawlerNext(), { t: 'hack', h: 'overload' })
assert.equal(ov.s.ram, BASE_RAM - HACKS.overload.cost)
assert.ok(ov.ev.some((e) => e.t === 'hack' && e.hack === 'overload'))
assert.equal(ov.s.foes['crawler-c']!.hp, 24 - 4)
assert.ok(!ov.ev.some((e) => e.t === 'hurt'), 'frozen on the cast turn')
const frozen = run(ov.s, { t: 'wait' }, { t: 'wait' })
assert.ok(!frozen.ev.some((e) => e.t === 'hurt'), `frozen for ${OVERLOAD_STUN} steps`)
assert.ok(run(frozen.s, { t: 'wait' }).ev.some((e) => e.t === 'hurt'), 'thaws and bites')
// bosses only freeze for one step
const wd = { ...withLevel(newWorld(F), 5), pos: at(13, 15, 'S'), opened: ['e01'], foes: { ...s0.foes, warden: { ...s0.foes.warden!, x: 13, y: 17, awake: true } } }
assert.equal(run(wd, { t: 'hack', h: 'overload' }).s.foes.warden!.stun, 0)

// ── FIREWALL soaks damage, then expires
let fw = run(withLevel(crawlerNext(), 2), { t: 'hack', h: 'firewall' })
assert.equal(fw.s.fw, FIREWALL_POOL - FOES.crawler.dmg, 'the bite on the cast turn is already absorbed')
const fw2 = run(fw.s, { t: 'wait' }, { t: 'wait' }, { t: 'wait' })
assert.ok(!fw2.ev.some((e) => e.t === 'hurt'), 'bites absorbed')
assert.ok(fw2.ev.some((e) => e.t === 'shielded'))
assert.equal(fw2.s.hp, fw.s.hp)
assert.equal(fw2.s.fw, FIREWALL_POOL - 4 * FOES.crawler.dmg)
fw = run(withLevel(newWorld(F), 2), { t: 'hack', h: 'firewall' }, ...Array(8).fill({ t: 'wait' }))
assert.equal(fw.s.fw, 0, 'expires after 8 steps')

// ── SCAN reveals the map
const sc = run(withLevel(newWorld(F), 3), { t: 'hack', h: 'scan' })
assert.ok(sc.s.scanned && sc.s.timers.scan > 0)

// ── LEECH damages and heals by the damage dealt
const le = run({ ...withLevel(crawlerNext(), 4), hp: 50 }, { t: 'hack', h: 'leech' })
assert.equal(le.s.foes['crawler-c']!.hp, 24 - LEECH_DMG)
assert.ok(le.ev.some((e) => e.t === 'heal' && e.amount === LEECH_DMG))
const leWeak = run({ ...withLevel(crawlerNext(5), 4), hp: 50 }, { t: 'hack', h: 'leech' })
assert.ok(leWeak.ev.some((e) => e.t === 'heal' && e.amount === 5), 'heals only what it drained')

// ── EMP: one-shots the sentry, strips the warden shield, or jolts one dead door per floor
const se = { ...withLevel(newWorld(F), 5), pos: at(10, 13, 'E'), foes: { ...s0.foes, 'sentry-d': { x: 13, y: 13, hp: 36, cd: 0, awake: true } } }
const empS = run(se, { t: 'hack', h: 'emp' })
assert.equal(empS.s.foes['sentry-d']!.hp, 0, `EMP ${EMP_DMG.sentry} vs sentry 36`)
assert.ok(empS.ev.some((e) => e.t === 'xp' && e.amount === FOES.sentry.xp))
// warden shield: weapons lose half to it, EMP strips it
assert.equal(s0.foes.warden!.sh, FOES.warden.shield)
const wl = run({ ...wd, weapons: ['laser'], equipped: 'laser', cells: 5, pos: at(13, 15, 'S') }, { t: 'fire' })
const hit = wl.ev.find((e) => e.t === 'hit')!
assert.ok(hit.t === 'hit' && hit.blocked === Math.ceil(WEAPONS.laser.dmg / 2) && hit.dmg === WEAPONS.laser.dmg - hit.blocked)
const we = run(wd, { t: 'hack', h: 'emp' })
assert.equal(we.s.foes.warden!.sh, 0)
assert.ok(we.ev.some((e) => e.t === 'shieldDown'))
assert.equal(we.s.foes.warden!.hp, FOES.warden.hp - EMP_DMG.warden)
// EMP as the breaker: E-01 opens without power, once per floor
const door = { ...withLevel(newWorld(F), 5), pos: at(12, 13, 'S') }
assert.match(texts(run(door, { t: 'use' }).ev), /NO POWER/)
const jolt = run(door, { t: 'hack', h: 'emp' })
assert.ok(jolt.s.opened.includes('e01') && jolt.s.empUsed)
assert.ok(jolt.ev.some((e) => e.t === 'xp' && e.why === 'DEEP ACCESS'))
assert.match(hackBlocked(F, { ...jolt.s, opened: [], ram: 99 }, 'emp')!, /NO TARGET/, 'only one jolt per floor')
// EMP on the breaker throws it
const brk = run({ ...withLevel(newWorld(F), 5), pos: at(13, 13, 'E'), foes: { ...s0.foes, 'sentry-d': { ...s0.foes['sentry-d']!, hp: 0 } } }, { t: 'hack', h: 'emp' })
assert.ok(brk.s.powered.includes('D'))

// ── AIM boosts weapons
const aimed = { ...crawlerNext(), weapons: ['pistol' as const], equipped: 'pistol' as const, char: { ...newChar(), xp: xpForLevel(3), aim: 2 } }
assert.ok(run(aimed, { t: 'fire' }).ev.some((e) => e.t === 'hit' && e.dmg === Math.round(WEAPONS.pistol.dmg * 1.2)))
// spending CORE raises HP right away
const sp = run({ ...withLevel(newWorld(F), 2) }, { t: 'spend', stat: 'core' })
assert.equal(sp.s.hp, BASE_HP + HP_PER_CORE)
assert.equal(sp.s.turn, 0, 'spending is free')

// ── tiers scale foes (nothing scales on the tutorial)
assert.equal(foeSpec(F, 'crawler'), FOES.crawler)
const deep = { ...F, tier: 3 }
assert.equal(foeSpec(deep, 'crawler').hp, Math.round(24 * 1.6))
assert.equal(foeSpec(deep, 'warden').xp, Math.round(220 * 1.6))

// ── saves: old world saves (no RAM, no char) load full, character applies its max HP
const old = JSON.parse(JSON.stringify({ ...newWorld(F), hp: 80 }))
delete old.ram
delete old.char
const loaded = sanitizeWorld(F, old, { ...newChar(), xp: 200, core: 2 })
assert.equal(loaded.ram, BASE_RAM)
assert.equal(loaded.hp, 80)
assert.equal(maxHp(loaded.char), BASE_HP + 2 * HP_PER_CORE)
// migration: a save with progress but no character earns its XP on load
const progressed = sanitizeWorld(F, { ...old, opened: ['b07', 'c-red'], foes: { ...old.foes, 'crawler-c': { ...old.foes['crawler-c'], hp: 0 } } })
const mig = bonusXp(F, progressed)
assert.equal(mig.s.char.xp, 15 + 25 + FOES.crawler.xp)
assert.equal(level(mig.s.char), 2)
// debug grants max level and every hack
const dbg = grantAll(newWorld(F))
assert.equal(level(dbg.char), MAX_LEVEL)
assert.deepEqual(unlockedHacks(dbg.char), ['overload', 'firewall', 'scan', 'leech', 'emp'])

console.log(`mazeChar tests passed (straight run ${straightXp} XP → LV ${level(t.char)}, full run 820 XP → LV 5)`, JSON.stringify(levelAt))
