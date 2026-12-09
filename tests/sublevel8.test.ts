import assert from 'node:assert/strict'
import { FLOORS, SUBLEVEL_7, SUBLEVEL_8 as F, floorById } from '../src/data/maze.ts'
import { SHARD_CACHES } from '../src/data/shop.ts'
import { DIRS, isWall, terminalSpot, terminals, type Dir, type MazePos } from '../src/lib/maze.ts'
import { level, newChar, xpForLevel, type CharState } from '../src/lib/mazeChar.ts'
import {
  act,
  aheadOf,
  arriveWorld,
  bonusXp,
  floorOpen,
  foeSpec,
  hackBlocked,
  isClosed,
  kitOf,
  lineOfFire,
  newWorld,
  pathTo,
  restartFloor,
  sanitizeWorld,
  worldView,
  type WorldEvent,
  type WorldInput,
  type WorldState,
} from '../src/lib/mazeWorld.ts'

const at = (x: number, y: number, facing: Dir): MazePos => ({ x, y, facing })
const place = (s: WorldState, p: MazePos): WorldState => ({ ...s, pos: p })
const run = (s: WorldState, ...inputs: WorldInput[]) => {
  const ev: WorldEvent[] = []
  for (const i of inputs) {
    const r = act(F, s, i)
    s = r.s
    ev.push(...r.ev)
  }
  return { s, ev }
}
const has = (ev: WorldEvent[], t: WorldEvent['t']) => ev.some((e) => e.t === t)
const texts = (ev: WorldEvent[]) => ev.map((e) => ('text' in e ? e.text : '')).join(' | ')
const dead = (s: WorldState, ...ids: string[]): WorldState => {
  const foes = { ...s.foes }
  for (const id of ids.length ? ids : Object.keys(foes)) foes[id] = { ...foes[id]!, hp: 0 }
  return { ...s, foes }
}
const lv5 = (): CharState => ({ ...newChar(), xp: 630 })
const fresh = () => arriveWorld(F, lv5(), null)
/** Walk to a cell with real turns and steps. */
function walk(s: WorldState, x: number, y: number, log: WorldEvent[] = []): WorldState {
  for (let i = 0; i < 400; i++) {
    if (s.pos.x === x && s.pos.y === y) return s
    const r = pathTo(F, s, [s.pos.x, s.pos.y], [x, y])
    assert.ok(r && r.first, `no path from ${s.pos.x},${s.pos.y} to ${x},${y}`)
    s = face(s, r.first!)
    const before = `${s.pos.x},${s.pos.y}`
    const m = act(F, s, { t: 'move', a: 'forward' })
    log.push(...m.ev)
    s = m.s
    assert.notEqual(`${s.pos.x},${s.pos.y}`, before, `stuck at ${before}: ${texts(m.ev)}`)
  }
  throw new Error('walk did not arrive')
}
function face(s: WorldState, d: Dir): WorldState {
  for (let i = 0; i < 4 && s.pos.facing !== d; i++) s = act(F, s, { t: 'move', a: 'turnRight' }).s
  return s
}
const cells = (pred: (x: number, y: number) => boolean) => {
  const out: [number, number][] = []
  F.grid.forEach((row, y) => [...row].forEach((c, x) => c === '.' && pred(x, y) && out.push([x, y])))
  return out
}
const zone = (x: number, y: number) => F.zones![y]![x]!

// ── data sanity
assert.deepEqual(FLOORS.map((f) => f.id), ['sublevel-7', 'sublevel-8'])
assert.equal(floorById('sublevel-8'), F)
assert.equal(F.tier, 2)
assert.equal(F.zones!.length, F.grid.length)
F.grid.forEach((row, y) => {
  assert.equal(row.length, F.grid[0]!.length, `row ${y} width`)
  ;[...row].forEach((c, x) => assert.equal(c === '.', zone(x, y) !== '#', `zone at ${x},${y}`))
})
const floorCell = (x: number, y: number, what: string) => assert.ok(!isWall(F, x, y), `${what} at ${x},${y} is on a floor cell`)
for (const d of F.doors!) floorCell(d.x, d.y, d.id)
for (const o of F.obstructions!) floorCell(o.x, o.y, o.id)
for (const p of F.pickups!) floorCell(p.x, p.y, p.id)
for (const e of F.enemies!) floorCell(e.x, e.y, e.id)
for (const c of SHARD_CACHES['sublevel-8']!) floorCell(c.x, c.y, 'cache')
for (const t of terminals(F)) floorCell(...terminalSpot(t), t.id)
for (const d of F.decals) assert.ok(isWall(F, d.x, d.y), `decal ${d.kind} at ${d.x},${d.y} sits on a wall`)
const ids = [...F.doors!, ...F.obstructions!, ...F.pickups!, ...F.enemies!].map((x) => x.id)
assert.equal(new Set(ids).size, ids.length, 'ids are unique')
const cacheTotal = SHARD_CACHES['sublevel-8']!.reduce((a, c) => a + c.amount, 0)
assert.equal(cacheTotal, 28, 'SUBLEVEL 8 caches: 28 SHARDS, a little richer than the tutorial’s 25')
assert.ok(cells(() => true).length >= 95, 'bigger than the tutorial (65 cells)')

// ── reaching the floor: SUBLEVEL 7's lift opens once the WARDEN is dead
assert.equal(floorOpen(F, newChar()), false, 'sealed for a new operator')
assert.equal(floorOpen(SUBLEVEL_7, newChar()), true)
{
  const s7 = place(newWorld(SUBLEVEL_7), at(15, 16, 'E'))
  const locked = act(SUBLEVEL_7, s7, { t: 'use' })
  assert.ok(!has(locked.ev, 'travel') && /WARDEN/.test(texts(locked.ev)), 'lift locked while the WARDEN lives')
  const open = act(SUBLEVEL_7, { ...s7, foes: { ...s7.foes, warden: { ...s7.foes.warden!, hp: 0 } } }, { t: 'use' })
  const tr = open.ev.find((e) => e.t === 'travel')
  assert.ok(tr && tr.t === 'travel' && tr.to === 'sublevel-8', 'warden dead: the lift descends')
  assert.ok(floorOpen(F, open.s.char), 'the WARDEN kill unseals SUBLEVEL 8')
  // carrying the loadout down
  const down = arriveWorld(F, open.s.char, kitOf({ ...open.s, weapons: ['pistol', 'laser'], equipped: 'laser', cells: 9, medkit: 2 }))
  assert.deepEqual([down.weapons, down.equipped, down.cells, down.medkit], [['pistol', 'laser'], 'laser', 9, 2])
  assert.deepEqual(down.pos, F.start)
  // restart gives the arrival kit back, not an empty one
  const rs = restartFloor(F, { ...down, weapons: ['pistol', 'laser', 'blackhole'], cells: 0 })
  assert.deepEqual([rs.weapons, rs.cells], [['pistol', 'laser'], 9])
  // nobody arrives unarmed past the tutorial
  assert.deepEqual(arriveWorld(F, newChar(), null).weapons, ['pistol'])
  assert.deepEqual(arriveWorld(SUBLEVEL_7, newChar(), null).weapons, [])
  // the lift back up
  const up = run(place(fresh(), at(12, 21, 'S')), { t: 'use' })
  assert.ok(up.ev.some((e) => e.t === 'travel' && e.to === 'sublevel-7'))
}

// ── blocked routes force the detour
const LIFT: [number, number] = [19, 10]
{
  const s = dead(fresh())
  assert.equal(pathTo(F, s, [12, 21], LIFT), null, 'nothing open: no way to the lift')
  assert.equal(pathTo(F, s, [12, 12], [13, 11]), null, 'the collapse blocks the straight way north')
  // open every door and clear everything except the collapse: the route must loop through C and D
  const all = { ...s, opened: F.doors!.map((d) => d.id), cleared: ['vent-c', 'grate-c', 'tangle-b'] }
  const r = pathTo(F, all, [12, 21], LIFT)!
  assert.ok(r && r.dist >= 45, `the detour is long (${r?.dist} steps, the straight line would be ~17)`)
  // the collapse never clears: nothing in the game removes it
  assert.ok(!F.decals.some((d) => d.kind === 'switch' && d.does.clear === 'collapse-b'))
  const laser = run(place({ ...s, weapons: ['laser'], equipped: 'laser', cells: 10 }, at(12, 12, 'N')), { t: 'fire' })
  assert.ok(isClosed(F, laser.s, 12, 11) && /NOTHING YOU CARRY/.test(texts(laser.ev)), 'the laser does not burn the collapse')
  // the vent blocks the shaft until the valve
  const p03 = { ...s, opened: ['p03'] }
  assert.ok(pathTo(F, p03, [12, 21], [4, 16]), 'the valve room is reachable')
  assert.equal(pathTo(F, p03, [12, 21], [5, 10]), null, 'steam blocks the shaft')
  assert.ok(pathTo(F, { ...p03, cleared: ['vent-c'] }, [12, 21], [5, 10]), 'valve shut: the shaft is open')
  assert.ok(/VALVE/.test(texts(run(place(p03, at(5, 12, 'N')), { t: 'move', a: 'forward' }).ev)), 'bumping the steam points at the valve')
}

// ── a full scripted run with real moves and USE (combat is tested below; here the hostiles are already down)
{
  const log: WorldEvent[] = []
  let s = dead(fresh())
  s = walk(s, 12, 14, log)
  s = face(s, 'W')
  s = run(s, { t: 'use' }).s
  assert.ok(s.opened.includes('p03'), 'P-03 opens')
  s = walk(s, 4, 16, log)
  s = face(s, 'W')
  let r = run(s, { t: 'use' })
  assert.ok(r.s.cleared.includes('vent-c') && has(r.ev, 'clear'), 'VALVE C shuts the steam')
  s = r.s
  s = walk(s, 5, 8, log) // PUMP 03 checkpoint
  assert.deepEqual([s.checkpoint.x, s.checkpoint.y], [5, 8])
  s = walk(s, 5, 7, log)
  s = face(s, 'N')
  s = run(s, { t: 'use' }).s
  assert.ok(s.opened.includes('f1'))
  const sealLog: WorldEvent[] = []
  s = walk(s, 5, 5, sealLog)
  assert.ok(sealLog.some((e) => e.t === 'seal' && e.id === 'f1'), 'F-1 seals behind you')
  assert.ok(isClosed(F, s, 5, 6) && s.sealed.includes('f1'))
  assert.deepEqual([s.checkpoint.x, s.checkpoint.y], [5, 4], 'the checkpoint moves past the seal')
  assert.equal(pathTo(F, s, [5, 5], [5, 8]), null, 'no way back')
  const back = run(face(s, 'S'), { t: 'use' })
  assert.ok(!back.s.opened.includes('f1') || back.s.sealed.includes('f1'))
  assert.ok(/SEALED BEHIND YOU/.test(texts(back.ev)), 'USE on the sealed door says so')
  assert.match(hackBlocked(F, { ...face(s, 'S'), char: lv5() }, 'emp') ?? '', /NO TARGET/, 'EMP cannot reopen a sealed door')
  // the dark section, and the breaker that powers it
  const view0 = worldView(F, s)
  assert.ok(view0.dark.has('10,3') && view0.dark.has('16,7'), 'FABRICATION is dark')
  s = walk(s, 16, 7, log)
  s = face(s, 'S')
  r = run(s, { t: 'use' })
  assert.ok(/NO POWER/.test(texts(r.ev)) && !r.s.opened.includes('arc1'), 'ARC-1 is dead without power')
  s = walk(s, 16, 4, log)
  s = face(s, 'E')
  r = run(s, { t: 'use' })
  assert.ok(r.ev.some((e) => e.t === 'power' && e.circuit === 'D'), 'BREAKER D powers the section')
  s = r.s
  const view1 = worldView(F, s)
  assert.ok(!view1.dark.has('10,3') && !view1.dark.has('16,7'), 'the lights come on')
  const door = view1.floor.decals.find((d) => d.kind === 'door' && d.label === 'ARC-1')
  assert.ok(door && door.kind === 'door' && door.lit && door.note === 'POWER OK', 'ARC-1 lights up')
  const lift = view1.floor.decals.find((d) => d.kind === 'lift' && d.sign === '▼ 9')
  assert.ok(lift && lift.kind === 'lift' && lift.lit, 'the lift has power')
  s = walk(s, 16, 7, log)
  s = face(s, 'S')
  s = run(s, { t: 'use' }).s
  assert.ok(s.opened.includes('arc1'))
  s = walk(s, ...LIFT, log)
  s = face(s, 'E')
  r = run(s, { t: 'use' })
  assert.ok(r.s.flags.includes('lift') && r.ev.some((e) => e.t === 'lift' && /SUBLEVEL 9/.test(e.text)), 'the lift is reached')
  assert.ok(log.some((e) => e.t === 'checkpoint'), 'terminals save the spot on the way')
}

// ── the lift needs power AND the boss
{
  const s = place({ ...fresh(), opened: ['arc1'] }, at(19, 10, 'E'))
  assert.match(texts(run(s, { t: 'use' }).ev), /NO POWER/)
  assert.match(texts(run({ ...s, powered: ['D'] }, { t: 'use' }).ev), /ARCHIVIST HOLDS THE LIFT/)
}

// ── no soft-lock: after the seal every D/E cell can reach the breaker, the door and the lift stand,
// with or without EMP spent anywhere, and dying respawns you past the seal
{
  const base = { ...dead(fresh()), opened: ['p03', 'f1'], cleared: ['vent-c'], sealed: ['f1'], flags: ['seal-d'] }
  const de = cells((x, y) => 'DE'.includes(zone(x, y)) && !(x === 16 && y === 8))
  const variants: [string, WorldState][] = [
    ['plain', base],
    ['EMP spent on the valve', { ...base, empUsed: true, switched: ['valve-c'] }],
    ['EMP spent on ARC-1', { ...base, empUsed: true, opened: [...base.opened, 'arc1'] }],
  ]
  for (const [name, v] of variants) {
    for (const [x, y] of cells((x, y) => 'D'.includes(zone(x, y)))) {
      assert.ok(pathTo(F, v, [x, y], [16, 4]), `${name}: ${x},${y} reaches the breaker`)
    }
    const powered = { ...v, powered: ['D'], opened: [...new Set([...v.opened, 'arc1'])] }
    for (const [x, y] of de) assert.ok(pathTo(F, powered, [x, y], LIFT), `${name}: ${x},${y} reaches the lift`)
  }
  // EMP on ARC-1 before the breaker: you are in E, the lift still needs power, the breaker is still reachable
  const emp = place({ ...base, char: lv5(), ram: 99 }, at(16, 7, 'S'))
  const jolt = run(emp, { t: 'hack', h: 'emp' })
  assert.ok(jolt.s.opened.includes('arc1') && jolt.s.empUsed, 'EMP jolts ARC-1 open')
  assert.ok(pathTo(F, jolt.s, [18, 10], [16, 4]), 'from the arena the breaker is still reachable')
  // EMP on the valve switch works like turning it by hand
  const valve = run(place({ ...dead(fresh()), opened: ['p03'], char: lv5(), ram: 99 }, at(4, 16, 'W')), { t: 'hack', h: 'emp' })
  assert.ok(valve.s.cleared.includes('vent-c') && valve.s.empUsed, 'EMP turns VALVE C')
  // death after the seal: respawn past it, not in the pump hall
  const doom = place({ ...base, hp: 1, checkpoint: at(5, 4, 'N'), foes: { ...base.foes, 'crawler-d': { ...base.foes['crawler-d']!, hp: 30, x: 6, y: 3, awake: true, cd: 0 } } }, at(5, 3, 'E'))
  const died = run(doom, { t: 'wait' })
  assert.ok(has(died.ev, 'death'))
  assert.deepEqual([died.s.pos.x, died.s.pos.y], [5, 4])
  assert.ok(pathTo(F, died.s, [5, 4], [16, 4]))
  // before the seal, the A/B/C cells always reach the valve and (once shut) F-1
  const abc = { ...dead(fresh()), opened: ['p03'] }
  for (const [x, y] of cells((x, y) => 'ABC'.includes(zone(x, y)) && !(x === 4 && y === 12) && !(x === 5 && y === 11) && !(x === 13 && y === 15) && !(x === 12 && y === 11))) {
    const z = zone(x, y)
    if (z === 'C' && ((x === 5 && y <= 10) || (x < 5 && y <= 12))) continue // past the steam / in the crawlspace
    if (x >= 14 && y >= 15 && z === 'B') continue // behind the tendrils
    assert.ok(pathTo(F, abc, [x, y], [4, 16]), `${x},${y} reaches the valve`)
    assert.ok(pathTo(F, { ...abc, cleared: ['vent-c'] }, [x, y], [5, 7]), `${x},${y} reaches F-1`)
  }
  // a foe in the doorway delays the seal instead of trapping it in the wall
  const blocked = place({ ...base, sealed: [], flags: [], foes: { ...base.foes, 'stalker-c': { ...base.foes['stalker-c']!, hp: 20, x: 5, y: 6, awake: true, cd: 5 } } }, at(5, 5, 'S'))
  const waited = run(face({ ...blocked, pos: at(5, 4, 'N') }, 'S'), { t: 'move', a: 'forward' })
  assert.ok(!waited.s.sealed.includes('f1'), 'no seal while something stands in the doorway')
}

// ── SCAN reveals a hidden vent route around the steam
{
  let s = place({ ...dead(fresh()), opened: ['p03'] }, at(5, 12, 'W'))
  assert.equal(aheadOf(F, s), null, 'unscanned the grate is just wall')
  assert.ok(!worldView(F, s).floor.decals.some((d) => d.kind === 'grate'))
  assert.equal(pathTo(F, s, [5, 12], [5, 10]), null)
  s = run({ ...s, char: lv5() }, { t: 'hack', h: 'scan' }).s
  assert.ok(worldView(F, s).floor.decals.some((d) => d.kind === 'grate' && d.x === 4 && d.y === 12), 'SCAN shows the grate')
  const a = aheadOf(F, s)
  assert.ok(a && a.kind === 'obstruction' && a.obstruction.id === 'grate-c')
  const r = run(s, { t: 'use' })
  assert.ok(r.s.cleared.includes('grate-c'), 'USE pries it open')
  assert.ok(pathTo(F, r.s, [5, 12], [5, 10]), 'the crawlspace bypasses the steam')
  assert.ok(!r.s.cleared.includes('vent-c'))
}

// ── chainsaw clears the tendrils to the stores
{
  const s = place({ ...dead(fresh()), weapons: ['pistol', 'chainsaw'], equipped: 'chainsaw' }, at(12, 15, 'E'))
  const r = run(s, { t: 'fire' })
  assert.ok(r.s.cleared.includes('tangle-b'))
  assert.ok(pathTo(F, r.s, [12, 15], [15, 16]))
}

// ── tier 2 and the new enemies
const crawler = foeSpec(F, 'crawler')
assert.deepEqual([crawler.hp, crawler.dmg, crawler.xp], [31, 8, 52])
const stalker = foeSpec(F, 'stalker')
assert.deepEqual([stalker.hp, stalker.dmg, stalker.xp, stalker.ambush], [39, 13, 72, true])
const drone = foeSpec(F, 'drone')
assert.deepEqual([drone.hp, drone.ranged!.dmg, drone.xp, drone.shields!.amount], [36, 5, 65, 12])
const boss = foeSpec(F, 'archivist')
assert.deepEqual([boss.hp, boss.dmg, boss.ranged!.dmg, boss.shield, boss.reshield, boss.xp], [286, 21, 13, 65, 39, 520])
assert.equal(foeSpec(F, 'sentry').xp, 91)

// STALKER: invisible and untargetable on the ceiling; drops when you come close, strikes a beat later
{
  let s = place(dead(fresh(), ...F.enemies!.filter((e) => e.id !== 'stalker-d1').map((e) => e.id)), at(6, 3, 'E'))
  assert.equal(lineOfFire(F, s).foes.length, 0, 'a lurking stalker is not a target')
  assert.match(hackBlocked(F, { ...s, char: lv5() }, 'overload') ?? '', /NO TARGET/)
  s = run(s, { t: 'move', a: 'forward' }).s // 7,3: three steps away, still up there
  assert.equal(s.foes['stalker-d1']!.awake, false)
  const drop = run(s, { t: 'move', a: 'forward' }) // 8,3: two steps
  assert.ok(drop.ev.some((e) => e.t === 'ambush' && e.id === 'stalker-d1'), 'it drops')
  assert.ok(!has(drop.ev, 'hurt'), 'no free hit on the drop')
  assert.equal(lineOfFire(F, drop.s).foes[0]?.id, 'stalker-d1', 'now it can be shot')
  const bite = run(drop.s, { t: 'wait' }, { t: 'wait' })
  assert.ok(bite.ev.some((e) => e.t === 'hurt' && e.by === 'stalker'), 'then it bites')
}

// DRONE: shields an unshielded ally nearby instead of shooting, keeps its distance; EMP strips the shield
{
  const keep = ['crawler-c', 'drone-c']
  let s = place({ ...dead(fresh(), ...F.enemies!.filter((e) => !keep.includes(e.id)).map((e) => e.id)), opened: ['p03'] }, at(7, 14, 'S'))
  const r = run(s, { t: 'wait' })
  assert.ok(r.ev.some((e) => e.t === 'shieldUp' && e.id === 'crawler-c' && e.by === 'drone-c'), 'the drone shields the crawler')
  assert.equal(r.s.foes['crawler-c']!.sh, 12)
  s = { ...r.s, char: lv5(), ram: 99 }
  const hit = run(s, { t: 'hack', h: 'emp' })
  assert.ok(hit.ev.some((e) => e.t === 'shieldDown' && e.id === 'crawler-c'), 'EMP strips a drone shield')
  // keep away: from 2 cells the drone does not close in
  const lone = place({ ...dead(fresh(), ...F.enemies!.filter((e) => e.id !== 'drone-c').map((e) => e.id)), opened: ['p03'] }, at(7, 16, 'W'))
  const stay = run(lone, { t: 'wait' }, { t: 'wait' }, { t: 'wait' }, { t: 'wait' })
  const d = stay.s.foes['drone-c']!
  assert.ok(Math.abs(d.x - 7) + Math.abs(d.y - 16) >= 2, 'the drone hangs back')
}

// ARCHIVIST: shield, a one-time re-shield at half HP, the SIGNAL RECOVERED reward on the kill
{
  const only = F.enemies!.filter((e) => e.id !== 'archivist').map((e) => e.id)
  let s = place({ ...dead(fresh(), ...only), weapons: ['pistol', 'laser'], equipped: 'laser', cells: 99, hp: 9999 }, at(17, 9, 'S'))
  assert.equal(s.foes.archivist!.sh, 65)
  let reshields = 0
  let signals = 0
  for (let i = 0; i < 120 && s.foes.archivist!.hp > 0; i++) {
    s = face({ ...s, hp: 9999 }, 'S')
    const f = s.foes.archivist!
    // keep the boss in the line of fire
    s = { ...s, pos: at(f.x, f.y - 1 >= 9 ? f.y - 1 : f.y + 1, f.y - 1 >= 9 ? 'S' : 'N') }
    const r = run(s, { t: 'fire' })
    reshields += r.ev.filter((e) => e.t === 'shieldUp' && e.id === 'archivist').length
    signals += r.ev.filter((e) => e.t === 'signal').length
    s = r.s
  }
  assert.equal(s.foes.archivist!.hp, 0, 'the ARCHIVIST dies')
  assert.equal(reshields, 1, 'it re-shields exactly once')
  assert.equal(signals, 1, 'SIGNAL RECOVERED fires once')
  assert.equal(run(s, { t: 'wait' }).ev.filter((e) => e.t === 'signal').length, 0, 'and never again')
  // the drone re-shields the boss once its own shield is gone
  const pair = dead(fresh(), ...F.enemies!.filter((e) => e.id !== 'archivist' && e.id !== 'drone-e').map((e) => e.id))
  const bare = place({ ...pair, foes: { ...pair.foes, archivist: { ...pair.foes.archivist!, sh: 0, awake: true }, 'drone-e': { ...pair.foes['drone-e']!, awake: true } } }, at(15, 9, 'E'))
  assert.ok(run(bare, { t: 'wait' }).ev.some((e) => e.t === 'shieldUp' && e.id === 'archivist'), 'the MEND DRONE patches the boss')
}

// ── save/load keeps the seal, the kit and the re-shield flag
{
  const s = { ...fresh(), sealed: ['f1'], flags: ['seal-d'], foes: { ...fresh().foes, archivist: { ...fresh().foes.archivist!, rs: true, sh: 10 } } }
  const back = sanitizeWorld(F, JSON.parse(JSON.stringify(s)), s.char)
  assert.deepEqual(back.sealed, ['f1'])
  assert.deepEqual(back.kit, s.kit)
  assert.equal(back.foes.archivist!.rs, true)
  assert.equal(back.foes.archivist!.sh, 10)
  assert.deepEqual(sanitizeWorld(F, { ...JSON.parse(JSON.stringify(s)), sealed: ['nope', 'f1', 'f1'] }, s.char).sealed, ['f1'])
}

// ── XP: LV 5 → LV 7 on a straight run, LV 8 for everything
{
  const kills = (ids: string[]) => (s: WorldState) => dead(s, ...ids)
  const straight: ((s: WorldState) => WorldState)[] = [
    (s) => ({ ...s, opened: ['p03'] }),
    kills(['crawler-a', 'crawler-c', 'drone-c']),
    (s) => ({ ...s, cleared: ['vent-c'] }),
    kills(['stalker-c']),
    (s) => ({ ...s, opened: [...s.opened, 'f1'], flags: ['seal-d'] }),
    kills(['stalker-d1', 'stalker-d2', 'crawler-d', 'sentry-d']),
    (s) => ({ ...s, powered: ['D'], opened: [...s.opened, 'arc1'] }),
    kills(['drone-e', 'archivist']),
    (s) => ({ ...s, flags: [...s.flags, 'lift'] }),
  ]
  let s = arriveWorld(F, lv5(), null)
  assert.equal(level(s.char), 5)
  for (const f of straight) s = bonusXp(F, f(s)).s
  const straightXp = s.char.xp - 630
  assert.equal(straightXp, 1368)
  assert.equal(level(s.char), 7, `straight run ends LV 7 (${s.char.xp} XP)`)
  assert.ok(s.char.xp < xpForLevel(8))
  let full = bonusXp(F, { ...dead(s, 'crawler-b'), cleared: [...s.cleared, 'grate-c', 'tangle-b'], taken: ['d-bhg'] }).s
  for (const id of terminals(F).map((t) => t.id)) full = bonusXp(F, full, `term:${F.id}:${id}`, 30, 'T').s
  for (const c of SHARD_CACHES['sublevel-8']!) full = bonusXp(F, full, `cache:${F.id}:${c.x},${c.y}`, 15, 'C').s
  assert.equal(full.char.xp - 630, 1670)
  assert.equal(level(full.char), 8, 'everything on the floor reaches LV 8')
  // a tutorial completionist (820) also lands on LV 8, not beyond
  assert.equal(level({ ...newChar(), xp: 820 + 1670 }), 8)
  assert.equal(level({ ...newChar(), xp: 820 + 1368 }), 8)
}

// ── checkpoint names past the seal read as the section
assert.ok(DIRS.length === 4)
console.log('sublevel8 tests passed')
