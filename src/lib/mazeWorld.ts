/**
 * UNDERGRID world engine: doors, power, obstructions, items, power-ups, weapons and
 * step-based combat (enemies act when you act). Pure functions over plain data so the
 * tests run in node. The floor data (src/data/maze.ts) says what is where; this file
 * says how it behaves.
 */
import {
  DIRS,
  VEC,
  decalsOn,
  isWall,
  opposite,
  relCell,
  step,
  terminalSpot,
  terminals,
  type Decal,
  type Dir,
  type DoorDef,
  type EnemyKind,
  type GoalCond,
  type GoalDef,
  type ItemKind,
  type MazeFloor,
  type MazePos,
  type MoveAction,
  type ObstructionDef,
  type ObstructionKind,
} from './maze.ts'
import {
  HACKS,
  RAM_CELL,
  RAM_REGEN_EVERY,
  XP_REWARD,
  aimMult,
  grantXp,
  hasHack,
  maxChar,
  maxHp,
  maxRam,
  newChar,
  spendPoint,
  type CharState,
  type HackId,
  type Stat,
} from './mazeChar.ts'

// ── tuning ──────────────────────────────────────────────────────────
export const MAX_HP = 100
export const MEDKIT_HEAL = 40
export const BATTERY_CHARGE = 50
export const START_LIGHT = 30
export const LIGHT_DRAIN = 2
/** How far you can see an enemy to aim at it (cells). */
export const SIGHT = 8
export const POWERUP_TURNS = { overclock: 15, shield: 25, scan: 30 } as const
export type PowerupKind = keyof typeof POWERUP_TURNS

export type Weapon = 'pistol' | 'chainsaw' | 'laser' | 'beam' | 'blackhole'
export const WEAPON_ORDER: readonly Weapon[] = ['pistol', 'chainsaw', 'laser', 'beam', 'blackhole']
export type WeaponSpec = {
  name: string
  short: string
  dmg: number
  range: number
  /** Ammo per shot. */
  cost: number
  ammo: 'none' | 'cell' | 'bh'
  /** Obstruction this weapon removes. */
  clears?: ObstructionKind
  /** Black hole: everything within this many cells of the impact is deleted. */
  radius?: number
  blurb: string
}
export const WEAPONS: Readonly<Record<Weapon, WeaponSpec>> = {
  pistol: { name: 'PISTOL', short: 'PST', dmg: 8, range: 3, cost: 0, ammo: 'none', blurb: 'Never runs dry. Range 3.' },
  chainsaw: {
    name: 'CHAINSAW',
    short: 'SAW',
    dmg: 28,
    range: 1,
    cost: 0,
    ammo: 'none',
    clears: 'tendrils',
    blurb: 'Melee, right in front of you. Cuts tendrils.',
  },
  laser: {
    name: 'LASER RIFLE',
    short: 'LSR',
    dmg: 22,
    range: 7,
    cost: 1,
    ammo: 'cell',
    clears: 'debris',
    blurb: 'Long range. Burns debris. 1 cell a shot.',
  },
  beam: {
    name: 'ENERGY BEAM',
    short: 'BEAM',
    dmg: 16,
    range: 6,
    cost: 3,
    ammo: 'cell',
    blurb: 'Hits everything in a line. 3 cells a shot.',
  },
  blackhole: {
    name: 'BLACK HOLE GUN',
    short: 'BHG',
    dmg: 90,
    range: 6,
    cost: 1,
    ammo: 'bh',
    radius: 2,
    blurb: 'Pulls in and deletes everything near the impact.',
  },
}

export type FoeSpec = {
  name: string
  hp: number
  /** Melee damage (0 = no melee). */
  dmg: number
  /** Turns between attacks. */
  every: number
  /** 0 = never moves, 1 = every turn, 2 = every other turn. */
  moves: 0 | 1 | 2
  /** Wakes up when you are this many steps away (walking). */
  aggro: number
  ranged?: { dmg: number; range: number }
  boss?: boolean
  /** XP for the kill. */
  xp: number
  /** Boss shield: soaks half of each hit until it is gone. EMP strips it. */
  shield?: number
  /** Hides on the ceiling, unseen and untargetable, until you come within `aggro`; then drops. */
  ambush?: boolean
  /** Projects a shield of `amount` onto an unshielded ally within `radius` (instead of attacking). */
  shields?: { amount: number; radius: number }
  /** Keeps its distance: never closes in nearer than 2 cells. */
  keepAway?: boolean
  /** Once, at half HP, rewrites its shield to this much. */
  reshield?: number
}
export const FOES: Readonly<Record<EnemyKind, FoeSpec>> = {
  crawler: { name: 'CRAWLER', hp: 24, dmg: 6, every: 1, moves: 1, aggro: 4, xp: 40 },
  sentry: { name: 'SENTRY', hp: 36, dmg: 0, every: 2, moves: 0, aggro: 0, ranged: { dmg: 7, range: 5 }, xp: 70 },
  warden: { name: 'WARDEN', hp: 150, dmg: 14, every: 2, moves: 2, aggro: 5, ranged: { dmg: 9, range: 4 }, boss: true, xp: 220, shield: 40 },
  stalker: { name: 'STALKER', hp: 30, dmg: 10, every: 1, moves: 1, aggro: 2, xp: 55, ambush: true },
  drone: {
    name: 'MEND DRONE',
    hp: 28,
    dmg: 0,
    every: 3,
    moves: 2,
    aggro: 4,
    ranged: { dmg: 4, range: 3 },
    xp: 50,
    shields: { amount: 12, radius: 4 },
    keepAway: true,
  },
  archivist: {
    name: 'ARCHIVIST',
    hp: 220,
    dmg: 16,
    every: 2,
    moves: 2,
    aggro: 6,
    ranged: { dmg: 10, range: 5 },
    boss: true,
    xp: 400,
    shield: 50,
    reshield: 30,
  },
}

/** Per-tier growth for enemy HP, damage and XP. Tier 1 (the tutorial) is the base table. */
export const TIER_GROWTH = 0.3
const tierCache = new Map<string, FoeSpec>()
/** Enemy stats on a floor, scaled by its tier. */
export function foeSpec(floor: MazeFloor, kind: EnemyKind): FoeSpec {
  const tier = Math.max(1, floor.tier ?? 1)
  if (tier === 1) return FOES[kind]
  const k = `${kind}@${tier}`
  let spec = tierCache.get(k)
  if (!spec) {
    const m = 1 + TIER_GROWTH * (tier - 1)
    const b = FOES[kind]
    spec = {
      ...b,
      hp: Math.round(b.hp * m),
      dmg: Math.round(b.dmg * m),
      xp: Math.round(b.xp * m),
      ranged: b.ranged && { ...b.ranged, dmg: Math.round(b.ranged.dmg * m) },
      shield: b.shield && Math.round(b.shield * m),
      reshield: b.reshield && Math.round(b.reshield * m),
    }
    tierCache.set(k, spec)
  }
  return spec
}

export const ITEM_NAMES: Readonly<Record<ItemKind, string>> = {
  medkit: 'MEDKIT',
  battery: 'BATTERY',
  keycard: 'KEYCARD',
  cell: 'ENERGY CELL',
  bh: 'SINGULARITY CHARGE',
  pistol: 'PISTOL',
  chainsaw: 'CHAINSAW',
  laser: 'LASER RIFLE',
  beam: 'ENERGY BEAM',
  blackhole: 'BLACK HOLE GUN',
  overclock: 'OVERCLOCK',
  shield: 'SHIELD',
  scan: 'SCAN',
  ram: 'RAM CELL',
}

// ── state ───────────────────────────────────────────────────────────
/** sh: shield left. rs: the one boss re-shield is spent. */
export type Foe = { x: number; y: number; hp: number; cd: number; awake: boolean; stun?: number; sh?: number; rs?: boolean }
/** What you carry between floors (taken at arrival so RESTART FLOOR gives it back). */
export type Kit = { weapons: Weapon[]; equipped: Weapon | null; medkit: number; battery: number; cells: number; bh: number }
export type WorldState = {
  v: 1
  floor: string
  pos: MazePos
  hp: number
  medkit: number
  battery: number
  cells: number
  bh: number
  keys: string[]
  weapons: Weapon[]
  equipped: Weapon | null
  /** Flashlight charge 0..100. */
  light: number
  opened: string[]
  /** Circuits (section ids or switch circuits) turned on by switches. */
  powered: string[]
  switched: string[]
  cleared: string[]
  taken: string[]
  foes: Record<string, Foe>
  timers: Record<PowerupKind, number>
  /** SCAN was used once: the whole map stays revealed. */
  scanned: boolean
  /** Cells you have stood on, "x,y". */
  seen: string[]
  checkpoint: MazePos
  turn: number
  deaths: number
  /** RAM (mana) for hacks. */
  ram: number
  /** FIREWALL: damage left to absorb, and steps left. */
  fw: number
  fwT: number
  /** The floor's one EMP door/switch jolt is spent. */
  empUsed: boolean
  /** Story flags ("lift", trigger ids). */
  flags: string[]
  /** Doors sealed behind you by a trigger: shut for good. */
  sealed: string[]
  /** Loadout you arrived with. */
  kit: Kit | null
  /** The operator: level, XP, stats. Saved separately (decoder:v1:maze-char). */
  char: CharState
}

export type WorldEvent =
  | { t: 'msg'; text: string }
  | { t: 'bump'; text: string }
  | { t: 'pickup'; item: ItemKind; text: string }
  | { t: 'fire'; weapon: Weapon; dist: number; hit: boolean }
  | { t: 'hit'; id: string; kind: EnemyKind; x: number; y: number; dmg: number; blocked?: number }
  | { t: 'kill'; id: string; kind: EnemyKind; x: number; y: number }
  | { t: 'singularity'; x: number; y: number; dist: number }
  | { t: 'hurt'; dmg: number; by: EnemyKind; ranged: boolean; x: number; y: number }
  | { t: 'shielded'; by: EnemyKind }
  | { t: 'clear'; id: string; kind: ObstructionKind; x: number; y: number }
  | { t: 'power'; circuit: string; name: string }
  | { t: 'door'; id: string; label: string }
  | { t: 'heal'; amount: number }
  | { t: 'checkpoint'; name: string }
  | { t: 'death'; at: string }
  | { t: 'terminal'; id: string }
  | { t: 'lift'; text: string }
  | { t: 'hack'; hack: HackId; dist: number; x?: number; y?: number; heal?: number }
  | { t: 'xp'; amount: number; why: string }
  | { t: 'levelup'; level: number; unlocked: HackId[] }
  | { t: 'shieldDown'; id: string; x: number; y: number }
  | { t: 'shieldUp'; id: string; kind: EnemyKind; x: number; y: number; amount: number; by?: string }
  | { t: 'ambush'; id: string; kind: EnemyKind; x: number; y: number }
  | { t: 'seal'; id: string; label: string; text: string }
  | { t: 'travel'; to: string; text: string }
  | { t: 'signal'; unlock: string | null; title: string; text: string }

export type WorldInput =
  | { t: 'move'; a: MoveAction }
  | { t: 'use' }
  | { t: 'fire' }
  | { t: 'equip'; w: Weapon }
  | { t: 'cycle' }
  | { t: 'item'; item: 'medkit' | 'battery' }
  | { t: 'wait' }
  | { t: 'hack'; h: HackId }
  | { t: 'spend'; stat: Stat }

const key = (x: number, y: number) => `${x},${y}`

export function newWorld(floor: MazeFloor, char: CharState = newChar()): WorldState {
  const foes: Record<string, Foe> = {}
  for (const e of floor.enemies ?? []) {
    const spec = foeSpec(floor, e.kind)
    foes[e.id] = { x: e.x, y: e.y, hp: spec.hp, cd: 0, awake: false, ...(spec.shield ? { sh: spec.shield } : {}) }
  }
  return {
    v: 1,
    floor: floor.id,
    pos: { ...floor.start },
    hp: maxHp(char),
    medkit: 0,
    battery: 0,
    cells: 0,
    bh: 0,
    keys: [],
    weapons: [],
    equipped: null,
    light: START_LIGHT,
    opened: [],
    powered: [],
    switched: [],
    cleared: [],
    taken: [],
    foes,
    timers: { overclock: 0, shield: 0, scan: 0 },
    scanned: false,
    seen: [key(floor.start.x, floor.start.y)],
    checkpoint: { ...floor.start },
    turn: 0,
    deaths: 0,
    ram: maxRam(char),
    fw: 0,
    fwT: 0,
    empUsed: false,
    flags: [],
    sealed: [],
    kit: null,
    char,
  }
}

const KIT_WEAPONS = new Set<string>(['pistol', 'chainsaw', 'laser', 'beam', 'blackhole'])
export function kitOf(s: WorldState): Kit {
  return { weapons: [...s.weapons], equipped: s.equipped, medkit: s.medkit, battery: s.battery, cells: s.cells, bh: s.bh }
}
function sanitizeKit(raw: unknown): Kit | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Partial<Kit>
  const weapons = (Array.isArray(r.weapons) ? [...new Set(r.weapons)].filter((w) => typeof w === 'string' && KIT_WEAPONS.has(w)) : []) as Weapon[]
  const n = (v: unknown, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(hi, Math.round(v))) : 0)
  return {
    weapons,
    equipped: typeof r.equipped === 'string' && weapons.includes(r.equipped) ? r.equipped : (weapons[0] ?? null),
    medkit: n(r.medkit, 99),
    battery: n(r.battery, 99),
    cells: n(r.cells, 999),
    bh: n(r.bh, 99),
  }
}

/** A fresh floor for an operator arriving with `kit` (weapons, medkits, ammo carry over). */
export function arriveWorld(floor: MazeFloor, char: CharState, kit: Kit | null): WorldState {
  const s = newWorld(floor, char)
  // past the tutorial nobody arrives unarmed: the lift locker always has a pistol
  const deep = (floor.tier ?? 1) > 1
  const k = sanitizeKit(kit) ?? (deep ? { weapons: [], equipped: null, medkit: 0, battery: 0, cells: 0, bh: 0 } : null)
  if (!k) return s
  if (deep && !k.weapons.includes('pistol')) {
    k.weapons = ['pistol', ...k.weapons]
    k.equipped = k.equipped ?? 'pistol'
  }
  s.weapons = k.weapons
  s.equipped = k.equipped
  s.medkit = k.medkit
  s.battery = k.battery
  s.cells = k.cells
  s.bh = k.bh
  s.kit = k
  return s
}

/** Is this floor open to the operator? (FLOORS without `unlock` always are.) */
export function floorOpen(floor: MazeFloor, char: CharState): boolean {
  return !floor.unlock || char.awarded.includes(floor.unlock)
}

function clone(s: WorldState): WorldState {
  const foes: Record<string, Foe> = {}
  for (const [id, f] of Object.entries(s.foes)) foes[id] = { ...f }
  return {
    ...s,
    pos: { ...s.pos },
    keys: [...s.keys],
    weapons: [...s.weapons],
    opened: [...s.opened],
    powered: [...s.powered],
    switched: [...s.switched],
    cleared: [...s.cleared],
    taken: [...s.taken],
    foes,
    timers: { ...s.timers },
    seen: [...s.seen],
    checkpoint: { ...s.checkpoint },
    flags: [...(s.flags ?? [])],
    sealed: [...(s.sealed ?? [])],
  }
}

const int = (v: unknown, lo: number, hi: number, fb: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : fb
const strs = (v: unknown, allowed?: Set<string>) =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && (!allowed || allowed.has(x))))] : []
const isDir = (v: unknown): v is Dir => typeof v === 'string' && (DIRS as readonly string[]).includes(v)

/** Restore a saved world, dropping anything that no longer fits the floor. */
export function sanitizeWorld(floor: MazeFloor, raw: unknown, char: CharState = newChar()): WorldState {
  const base = newWorld(floor, char)
  if (!raw || typeof raw !== 'object') return base
  const r = raw as Partial<WorldState>
  if (r.v !== 1 || r.floor !== floor.id) return base
  const okPos = (p: unknown): p is MazePos => {
    const q = p as MazePos
    return !!q && Number.isInteger(q.x) && Number.isInteger(q.y) && isDir(q.facing) && !isWall(floor, q.x, q.y)
  }
  const doorIds = new Set((floor.doors ?? []).map((d) => d.id))
  const obsIds = new Set((floor.obstructions ?? []).map((d) => d.id))
  const pickIds = new Set((floor.pickups ?? []).map((d) => d.id))
  const s: WorldState = {
    ...base,
    pos: okPos(r.pos) ? { x: r.pos.x, y: r.pos.y, facing: r.pos.facing } : base.pos,
    hp: int(r.hp, 1, maxHp(char), maxHp(char)),
    medkit: int(r.medkit, 0, 99, 0),
    battery: int(r.battery, 0, 99, 0),
    cells: int(r.cells, 0, 999, 0),
    bh: int(r.bh, 0, 99, 0),
    keys: strs(r.keys),
    weapons: strs(r.weapons, new Set(WEAPON_ORDER)) as Weapon[],
    light: int(r.light, 0, 100, START_LIGHT),
    opened: strs(r.opened, doorIds),
    powered: strs(r.powered),
    switched: strs(r.switched),
    cleared: strs(r.cleared, obsIds),
    taken: strs(r.taken, pickIds),
    scanned: r.scanned === true,
    seen: strs(r.seen).slice(0, 2000),
    checkpoint: okPos(r.checkpoint) ? { ...r.checkpoint } : base.checkpoint,
    turn: int(r.turn, 0, 1e9, 0),
    deaths: int(r.deaths, 0, 1e9, 0),
    // saves from before hacks existed have no RAM yet: start full
    ram: int(r.ram, 0, maxRam(char), maxRam(char)),
    fw: int(r.fw, 0, 999, 0),
    fwT: int(r.fwT, 0, 99, 0),
    empUsed: r.empUsed === true,
    flags: strs(r.flags),
    sealed: strs(r.sealed, doorIds),
    kit: sanitizeKit(r.kit),
  }
  s.equipped = typeof r.equipped === 'string' && s.weapons.includes(r.equipped as Weapon) ? (r.equipped as Weapon) : (s.weapons[0] ?? null)
  if (r.timers && typeof r.timers === 'object') {
    for (const k of Object.keys(POWERUP_TURNS) as PowerupKind[]) s.timers[k] = int(r.timers[k], 0, POWERUP_TURNS[k], 0)
  }
  if (r.foes && typeof r.foes === 'object') {
    for (const [id, f0] of Object.entries(base.foes)) {
      const f = (r.foes as Record<string, Partial<Foe>>)[id]
      if (!f) continue
      const hp = int(f.hp, 0, f0.hp, f0.hp)
      const placed = Number.isInteger(f.x) && Number.isInteger(f.y) && !isWall(floor, f.x!, f.y!)
      s.foes[id] = { x: placed ? f.x! : f0.x, y: placed ? f.y! : f0.y, hp, cd: 0, awake: false }
      // drones can grant shields to anyone, so any foe may carry one
      if (f0.sh || f.sh) s.foes[id]!.sh = int(f.sh, 0, 999, f0.sh ?? 0)
      if (f.rs === true) s.foes[id]!.rs = true
    }
  }
  return s
}

// ── queries ─────────────────────────────────────────────────────────
export function zoneAt(floor: MazeFloor, x: number, y: number): string | null {
  const c = floor.zones?.[y]?.[x]
  return c && c !== '#' && c !== '.' ? c : null
}

export function sectionName(floor: MazeFloor, id: string): string {
  return floor.sections?.find((s) => s.id === id)?.name ?? `CIRCUIT ${id.toUpperCase()}`
}

/** A circuit is on if a switch powered it, or it is a section that starts powered. */
export function isPowered(floor: MazeFloor, s: WorldState, circuit: string | undefined): boolean {
  if (!circuit) return true
  if (s.powered.includes(circuit)) return true
  return floor.sections?.find((x) => x.id === circuit)?.powered ?? false
}

export function doorAt(floor: MazeFloor, x: number, y: number): DoorDef | undefined {
  return floor.doors?.find((d) => d.x === x && d.y === y)
}
export function obstructionAt(floor: MazeFloor, x: number, y: number): ObstructionDef | undefined {
  return floor.obstructions?.find((d) => d.x === x && d.y === y)
}

/** A closed door or an uncleared obstruction fills this cell. */
export function isClosed(floor: MazeFloor, s: WorldState, x: number, y: number): boolean {
  const d = doorAt(floor, x, y)
  if (d && (!s.opened.includes(d.id) || s.sealed.includes(d.id))) return true
  const o = obstructionAt(floor, x, y)
  return !!o && !s.cleared.includes(o.id)
}

/** A hidden grate shows (and can be opened) once SCAN has swept the floor. */
export const obstructionShown = (s: WorldState, o: ObstructionDef) => !o.hidden || s.scanned

/** A dormant ambusher: on the ceiling, not drawn as a foe and not targetable. */
export function lurking(floor: MazeFloor, kind: EnemyKind, f: Foe): boolean {
  return !f.awake && !!foeSpec(floor, kind).ambush
}

export function solid(floor: MazeFloor, s: WorldState, x: number, y: number): boolean {
  return isWall(floor, x, y) || isClosed(floor, s, x, y)
}

export function foeAt(floor: MazeFloor, s: WorldState, x: number, y: number): { id: string; foe: Foe; kind: EnemyKind } | null {
  for (const e of floor.enemies ?? []) {
    const f = s.foes[e.id]
    if (f && f.hp > 0 && f.x === x && f.y === y) return { id: e.id, foe: f, kind: e.kind }
  }
  return null
}


export type WorldView = { floor: MazeFloor; dark: ReadonlySet<string> }
let viewCache: { floor: MazeFloor; key: string; view: WorldView } | null = null

/**
 * The floor as it looks right now: closed doors and obstructions become solid cells with
 * door / debris / tendril / blast-door faces, switches show on or off, and `dark` holds every
 * cell (floor or wall) that sits in an unpowered section. Cached until doors, power or
 * obstructions change, so rendering never rebuilds it per frame.
 */
export function worldView(floor: MazeFloor, s: WorldState): WorldView {
  const k = `${s.opened.join()}|${s.cleared.join()}|${s.powered.join()}|${s.switched.join()}|${s.sealed.join()}|${s.scanned}`
  if (viewCache && viewCache.floor === floor && viewCache.key === k) return viewCache.view
  const grid = floor.grid.map((row, y) =>
    row
      .split('')
      .map((c, x) => (c !== '#' && isClosed(floor, s, x, y) ? '#' : c))
      .join(''),
  )
  const open = (x: number, y: number) => grid[y]?.[x] === '.'
  const extra: Decal[] = []
  for (const d of floor.doors ?? []) {
    const sealed = s.sealed.includes(d.id)
    if (s.opened.includes(d.id) && !sealed) continue
    const powered = !sealed && (d.lock !== 'power' || isPowered(floor, s, d.power))
    const note = sealed
      ? 'SEALED'
      : d.lock === 'key'
        ? `KEY ${d.key ?? '?'}`
        : d.lock === 'power'
          ? powered
            ? 'POWER OK'
            : 'NO POWER'
          : d.lock === 'sealed'
            ? 'SEALED'
            : undefined
    for (const side of DIRS) {
      const [dx, dy] = VEC[side]
      if (!open(d.x + dx, d.y + dy)) continue
      extra.push({
        kind: 'door',
        x: d.x,
        y: d.y,
        side,
        label: d.label,
        lit: d.lit && powered,
        u0: 0.14,
        u1: 0.86,
        lock: sealed ? 'sealed' : d.lock,
        note,
        message: d.message ?? d.label,
      })
    }
  }
  for (const o of floor.obstructions ?? []) {
    if (s.cleared.includes(o.id) || !obstructionShown(s, o)) continue
    const kind = o.kind === 'tendrils' ? 'tangle' : o.kind === 'collapse' ? 'debris' : o.kind === 'vent' ? 'steam' : o.kind
    const label = o.kind === 'collapse' ? 'COLLAPSE' : undefined
    for (const side of DIRS) {
      const [dx, dy] = VEC[side]
      if (open(o.x + dx, o.y + dy)) extra.push({ kind, x: o.x, y: o.y, side, ...(label ? { label } : {}) })
    }
  }
  const decals = floor.decals.map((d) => (d.kind === 'switch' ? { ...d, on: s.switched.includes(d.id) } : d.kind === 'lift' && d.power ? { ...d, lit: isPowered(floor, s, d.power) } : d))
  const dark = new Set<string>()
  if (floor.zones && floor.sections) {
    const unlit = (x: number, y: number) => {
      const z = zoneAt(floor, x, y)
      return z ? !isPowered(floor, s, z) : null
    }
    for (let y = 0; y < floor.grid.length; y++) {
      for (let x = 0; x < floor.grid[y]!.length; x++) {
        const own = unlit(x, y)
        if (own !== null) {
          if (own) dark.add(key(x, y))
          continue
        }
        // walls take the light of the floor cells around them: dark only if every lit neighbour is dark
        let any = false
        let all = true
        for (const d of DIRS) {
          const n = unlit(x + VEC[d][0], y + VEC[d][1])
          if (n === null) continue
          any = true
          if (!n) all = false
        }
        if (any && all) dark.add(key(x, y))
      }
    }
  }
  const view: WorldView = { floor: { ...floor, grid, decals: [...decals, ...extra] }, dark }
  viewCache = { floor, key: k, view }
  return view
}

/** Breadth-first path on open cells (closed doors and obstructions block). `to` may itself be solid. */
export function pathTo(
  floor: MazeFloor,
  s: WorldState,
  from: readonly [number, number],
  to: readonly [number, number],
): { dist: number; first: Dir | null } | null {
  const view = worldView(floor, s).floor
  const seen = new Map<string, { dist: number; first: Dir | null }>()
  seen.set(key(from[0], from[1]), { dist: 0, first: null })
  const queue: [number, number][] = [[from[0], from[1]]]
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i]!
    const cur = seen.get(key(x, y))!
    if (x === to[0] && y === to[1]) return cur
    for (const d of DIRS) {
      const nx = x + VEC[d][0]
      const ny = y + VEC[d][1]
      if (seen.has(key(nx, ny))) continue
      const isTarget = nx === to[0] && ny === to[1]
      if (!isTarget && isWall(view, nx, ny)) continue
      seen.set(key(nx, ny), { dist: cur.dist + 1, first: cur.first ?? d })
      queue.push([nx, ny])
    }
  }
  return null
}

export type LineHit = { id: string; kind: EnemyKind; foe: Foe; d: number; x: number; y: number }
export type LineOfFire = {
  foes: LineHit[]
  /** First solid cell in the line, if within range. */
  block: { x: number; y: number; d: number; obstruction?: ObstructionDef; door?: DoorDef } | null
}

/** Cells straight ahead until a wall, closed door or obstruction. */
export function lineOfFire(floor: MazeFloor, s: WorldState, range = SIGHT): LineOfFire {
  const foes: LineHit[] = []
  for (let d = 1; d <= range; d++) {
    const [x, y] = relCell(s.pos, d, 0)
    if (solid(floor, s, x, y)) {
      const o = obstructionAt(floor, x, y)
      const door = doorAt(floor, x, y)
      return {
        foes,
        block: {
          x,
          y,
          d,
          obstruction: o && !s.cleared.includes(o.id) && obstructionShown(s, o) ? o : undefined,
          door: door && !s.opened.includes(door.id) ? door : undefined,
        },
      }
    }
    const f = foeAt(floor, s, x, y)
    if (f && !lurking(floor, f.kind, f.foe)) foes.push({ ...f, d, x, y })
  }
  return { foes, block: null }
}

/** What the FIRE button would do right now (for the HUD). */
export function fireTarget(
  floor: MazeFloor,
  s: WorldState,
): { foe: LineHit | null; inRange: boolean; clearable: ObstructionDef | null } {
  const lof = lineOfFire(floor, s)
  const w = s.equipped ? WEAPONS[s.equipped] : null
  const foe = lof.foes[0] ?? null
  const ob = lof.block?.obstruction
  const clearable = w && ob && w.clears === ob.kind && lof.block!.d <= w.range ? ob : null
  return { foe, inRange: !!foe && !!w && foe.d <= w.range, clearable }
}

/** What USE would touch on the face straight ahead. */
export type Ahead =
  | { kind: 'door'; door: DoorDef }
  | { kind: 'obstruction'; obstruction: ObstructionDef }
  | { kind: 'decal'; decal: Decal }
  | null

export function aheadOf(floor: MazeFloor, s: WorldState): Ahead {
  const [x, y] = relCell(s.pos, 1, 0)
  const door = doorAt(floor, x, y)
  if (door && (!s.opened.includes(door.id) || s.sealed.includes(door.id))) return { kind: 'door', door }
  const ob = obstructionAt(floor, x, y)
  if (ob && !s.cleared.includes(ob.id)) return obstructionShown(s, ob) ? { kind: 'obstruction', obstruction: ob } : null
  if (!isWall(floor, x, y)) return null
  const list = decalsOn(floor, x, y, opposite(s.pos.facing))
  const pick =
    list.find((d) => d.kind === 'terminal') ??
    list.find((d) => d.kind === 'switch' || d.kind === 'lift' || d.kind === 'case') ??
    list.find((d) => d.kind === 'door')
  return pick ? { kind: 'decal', decal: pick } : null
}

export function terminalAt(floor: MazeFloor, x: number, y: number) {
  return terminals(floor).find((t) => {
    const [sx, sy] = terminalSpot(t)
    return sx === x && sy === y
  })
}

export function checkpointName(floor: MazeFloor, p: MazePos): string {
  const t = terminalAt(floor, p.x, p.y)
  if (t) return t.name
  const z = zoneAt(floor, p.x, p.y)
  return z && (p.x !== floor.start.x || p.y !== floor.start.y) ? sectionName(floor, z) : 'ARRIVAL'
}

// ── goals / oracle ──────────────────────────────────────────────────
export function goalDone(s: WorldState, c: GoalCond): boolean {
  if ('opened' in c) return s.opened.includes(c.opened)
  if ('key' in c) return s.keys.includes(c.key)
  if ('took' in c) return s.taken.includes(c.took)
  if ('killed' in c) return (s.foes[c.killed]?.hp ?? 0) <= 0
  if ('cleared' in c) return s.cleared.includes(c.cleared)
  if ('powered' in c) return s.powered.includes(c.powered)
  if ('flag' in c) return (s.flags ?? []).includes(c.flag)
  return false
}

export function currentGoal(floor: MazeFloor, s: WorldState): GoalDef | null {
  return floor.goals?.find((g) => !goalDone(s, g.until)) ?? null
}

function goalCell(s: WorldState, g: GoalDef): [number, number] | null {
  if ('foe' in g.at) {
    const f = s.foes[g.at.foe]
    return f && f.hp > 0 ? [f.x, f.y] : null
  }
  return [g.at[0], g.at[1]]
}

const REL_WORDS = ['STRAIGHT AHEAD', 'TO YOUR RIGHT', 'BEHIND YOU', 'TO YOUR LEFT'] as const

/** The Oracle inside the maze: names the next lesson and points the way. */
export function worldOracle(floor: MazeFloor, s: WorldState, question: string): string {
  const q = question.trim().replace(/\s+/g, ' ')
  const lead = q ? `You asked "${q.length > 40 ? q.slice(0, 39) + '…' : q}". ` : ''
  const g = currentGoal(floor, s)
  if (!g) return `${lead}The floor is quiet. The lift waits.`
  const cell = goalCell(s, g)
  if (!cell) return `${lead}${g.text}`
  const r = pathTo(floor, s, [s.pos.x, s.pos.y], cell)
  if (!r) return `${lead}${g.text} The way is blocked. Look for another.`
  if (r.dist === 0) return `${lead}${g.text} You are standing on it.`
  const rel = (DIRS.indexOf(r.first!) - DIRS.indexOf(s.pos.facing) + 4) % 4
  return `${lead}${g.text} ${REL_WORDS[rel]}, ${r.dist} step${r.dist === 1 ? '' : 's'}.`
}

// ── actions ─────────────────────────────────────────────────────────
export function grantAll(s0: WorldState): WorldState {
  const s = clone(s0)
  s.char = maxChar(s.char)
  s.hp = maxHp(s.char)
  s.ram = maxRam(s.char)
  s.weapons = [...WEAPON_ORDER]
  s.equipped = s.equipped ?? 'pistol'
  s.cells = Math.max(s.cells, 30)
  s.bh = Math.max(s.bh, 3)
  s.medkit = Math.max(s.medkit, 2)
  return s
}

export function act(floor: MazeFloor, s0: WorldState, input: WorldInput): { s: WorldState; ev: WorldEvent[] } {
  const s = clone(s0)
  const ev: WorldEvent[] = []
  switch (input.t) {
    case 'move':
      move(floor, s, input.a, ev)
      break
    case 'use':
      interact(floor, s, ev)
      break
    case 'fire':
      fire(floor, s, ev)
      break
    case 'equip':
      if (s.weapons.includes(input.w)) {
        s.equipped = input.w
        ev.push({ t: 'msg', text: `${WEAPONS[input.w].name} READY. ${WEAPONS[input.w].blurb}` })
      }
      break
    case 'cycle': {
      if (!s.weapons.length) {
        ev.push({ t: 'msg', text: 'NO WEAPONS YET.' })
        break
      }
      const owned = WEAPON_ORDER.filter((w) => s.weapons.includes(w))
      const i = s.equipped ? owned.indexOf(s.equipped) : -1
      const w = owned[(i + 1) % owned.length]!
      s.equipped = w
      ev.push({ t: 'msg', text: `${WEAPONS[w].name} READY. ${WEAPONS[w].blurb}` })
      break
    }
    case 'item':
      if (input.item === 'medkit') {
        if (s.medkit < 1) ev.push({ t: 'msg', text: 'NO MEDKITS.' })
        else if (s.hp >= maxHp(s.char)) ev.push({ t: 'msg', text: 'HP IS FULL. SAVE IT.' })
        else {
          const amount = Math.min(MEDKIT_HEAL, maxHp(s.char) - s.hp)
          s.medkit--
          s.hp += amount
          ev.push({ t: 'heal', amount })
          tick(floor, s, ev)
        }
      } else if (s.battery < 1) ev.push({ t: 'msg', text: 'NO BATTERIES.' })
      else if (s.light >= 100) ev.push({ t: 'msg', text: 'LIGHT IS FULL.' })
      else {
        s.battery--
        s.light = Math.min(100, s.light + BATTERY_CHARGE)
        ev.push({ t: 'msg', text: `LIGHT CHARGED TO ${s.light}%.` })
        tick(floor, s, ev)
      }
      break
    case 'wait':
      tick(floor, s, ev)
      break
    case 'hack':
      castHack(floor, s, input.h, ev)
      break
    case 'spend': {
      const before = s.char
      s.char = spendPoint(s.char, input.stat)
      if (s.char === before) ev.push({ t: 'msg', text: 'NO POINTS TO SPEND. LEVEL UP FIRST.' })
      else {
        // the new capacity arrives filled
        s.hp += maxHp(s.char) - maxHp(before)
        s.ram += maxRam(s.char) - maxRam(before)
        ev.push({ t: 'msg', text: input.stat === 'core' ? 'CORE UP. MAX HP RAISED.' : input.stat === 'ram' ? 'RAM UP. MORE HACKS PER FIGHT.' : 'AIM UP. EVERY WEAPON HITS HARDER.' })
      }
      break
    }
  }
  settle(floor, s, ev)
  return { s, ev }
}

/** Pay out XP for anything newly true: kills, story beats, first terminal use, the lift. */
function settle(floor: MazeFloor, s: WorldState, ev: WorldEvent[]) {
  const award = (key: string, amount: number, why: string) => {
    const r = grantXp(s.char, amount, key)
    if (!r.gained) return
    s.char = r.c
    ev.push({ t: 'xp', amount, why })
    for (const l of r.levels) {
      s.hp = maxHp(s.char)
      s.ram = maxRam(s.char)
      ev.push({ t: 'levelup', level: l.level, unlocked: l.unlocked })
    }
  }
  for (const e of floor.enemies ?? []) {
    if ((s.foes[e.id]?.hp ?? 1) > 0) continue
    const k = `kill:${floor.id}:${e.id}`
    const fresh = !s.char.awarded.includes(k)
    award(k, foeSpec(floor, e.kind).xp, `${FOES[e.kind].name} DOWN`)
    const r = floor.reward
    if (fresh && r && r.foe === e.id) ev.push({ t: 'signal', unlock: r.unlock ?? null, title: r.title, text: r.text })
  }
  for (const e of ev) if (e.t === 'terminal') award(`term:${floor.id}:${e.id}`, XP_REWARD.terminal, 'TERMINAL LINKED')
  for (const b of floor.beats ?? []) if (goalDone(s, b.when)) award(`beat:${floor.id}:${b.id}`, b.xp, b.label)
}

/**
 * Bring a loaded world up to date with XP it already earned (saves from before leveling)
 * and pay one-time XP from outside the engine, e.g. a SHARD cache.
 */
export function bonusXp(floor: MazeFloor, s0: WorldState, key?: string, amount = 0, why = ''): { s: WorldState; ev: WorldEvent[] } {
  const s = clone(s0)
  const ev: WorldEvent[] = []
  if (key && amount > 0) {
    const r = grantXp(s.char, amount, key)
    if (r.gained) {
      s.char = r.c
      ev.push({ t: 'xp', amount, why })
      for (const l of r.levels) {
        s.hp = maxHp(s.char)
        s.ram = maxRam(s.char)
        ev.push({ t: 'levelup', level: l.level, unlocked: l.unlocked })
      }
    }
  }
  settle(floor, s, ev)
  return { s, ev }
}

/** A fresh copy of the floor for the same operator (XP already paid stays paid). */
export function restartFloor(floor: MazeFloor, s: WorldState): WorldState {
  return arriveWorld(floor, s.char, s.kit)
}

// ── hacks ───────────────────────────────────────────────────────────
export const OVERLOAD_STUN = 3
export const OVERLOAD_DMG = 4
export const FIREWALL_POOL = 30
export const FIREWALL_TURNS = 8
export const LEECH_DMG = 16
export const EMP_DMG: Readonly<Record<EnemyKind, number>> = { crawler: 12, sentry: 45, warden: 25, stalker: 14, drone: 40, archivist: 30 }

/** Why a hack can't be cast right now, or null if it can. */
export function hackBlocked(floor: MazeFloor, s: WorldState, h: HackId): string | null {
  const spec = HACKS[h]
  if (!hasHack(s.char, h)) return `${spec.name} UNLOCKS AT LV ${spec.level}.`
  if (s.ram < spec.cost) return `NOT ENOUGH RAM. ${spec.name} NEEDS ${spec.cost}.`
  if (spec.range > 0) {
    const target = lineOfFire(floor, s).foes.find((f) => f.d <= spec.range)
    if (!target && !(h === 'emp' && empTarget(floor, s))) return h === 'emp' ? 'NO TARGET. FACE A HOSTILE OR A DEAD DOOR.' : `NO TARGET WITHIN ${spec.range}. FACE A HOSTILE.`
  }
  return null
}

function empTarget(floor: MazeFloor, s: WorldState): { door?: DoorDef; sw?: Extract<Decal, { kind: 'switch' }> } | null {
  if (s.empUsed) return null
  const a = aheadOf(floor, s)
  if (a?.kind === 'door' && a.door.lock === 'power' && !isPowered(floor, s, a.door.power)) return { door: a.door }
  if (a?.kind === 'decal' && a.decal.kind === 'switch' && !s.switched.includes(a.decal.id)) return { sw: a.decal }
  return null
}

function castHack(floor: MazeFloor, s: WorldState, h: HackId, ev: WorldEvent[]) {
  const why = hackBlocked(floor, s, h)
  if (why) {
    ev.push({ t: 'msg', text: why })
    return
  }
  const spec = HACKS[h]
  const target = spec.range > 0 ? lineOfFire(floor, s).foes.find((f) => f.d <= spec.range) : undefined
  s.ram -= spec.cost
  switch (h) {
    case 'overload': {
      const t = target!
      const boss = foeSpec(floor, t.kind).boss
      ev.push({ t: 'hack', hack: h, dist: t.d, x: t.x, y: t.y })
      damageFoe(floor, s, t, OVERLOAD_DMG, ev)
      const f = s.foes[t.id]!
      if (f.hp > 0) f.stun = boss ? 1 : OVERLOAD_STUN
      ev.push({ t: 'msg', text: `${FOES[t.kind].name} OVERLOADED. FROZEN ${boss ? 1 : OVERLOAD_STUN} STEP${boss ? '' : 'S'}.` })
      break
    }
    case 'firewall':
      s.fw = FIREWALL_POOL
      s.fwT = FIREWALL_TURNS
      ev.push({ t: 'hack', hack: h, dist: 0 })
      ev.push({ t: 'msg', text: `FIREWALL UP. ${FIREWALL_POOL} DAMAGE, ${FIREWALL_TURNS} STEPS.` })
      break
    case 'scan':
      s.timers.scan = POWERUP_TURNS.scan
      s.scanned = true
      ev.push({ t: 'hack', hack: h, dist: 0 })
      ev.push({ t: 'msg', text: 'SCAN COMPLETE. THE MAP IS FULL. CACHES GLOW.' })
      break
    case 'leech': {
      const t = target!
      ev.push({ t: 'hack', hack: h, dist: t.d, x: t.x, y: t.y })
      const dealt = damageFoe(floor, s, t, LEECH_DMG, ev)
      const heal = Math.min(dealt, maxHp(s.char) - s.hp)
      s.hp += heal
      ev[ev.findIndex((e) => e.t === 'hack')] = { t: 'hack', hack: h, dist: t.d, x: t.x, y: t.y, heal }
      if (heal > 0) ev.push({ t: 'heal', amount: heal })
      break
    }
    case 'emp': {
      if (target) {
        const f = s.foes[target.id]!
        ev.push({ t: 'hack', hack: h, dist: target.d, x: target.x, y: target.y })
        if (f.sh) {
          f.sh = 0
          ev.push({ t: 'shieldDown', id: target.id, x: target.x, y: target.y })
          ev.push({ t: 'msg', text: `${FOES[target.kind].name}'S SHIELD IS DOWN.` })
        }
        damageFoe(floor, s, target, EMP_DMG[target.kind], ev)
        if (f.hp > 0) f.stun = Math.max(f.stun ?? 0, 1)
      } else {
        const t = empTarget(floor, s)!
        s.empUsed = true
        ev.push({ t: 'hack', hack: h, dist: 1 })
        if (t.door) {
          s.opened.push(t.door.id)
          ev.push({ t: 'door', id: t.door.id, label: t.door.label })
          ev.push({ t: 'msg', text: `EMP JOLTS ${t.door.label} OPEN. ONE PER FLOOR.` })
        } else if (t.sw) {
          interact(floor, s, ev) // the switch flips as if powered by hand
        }
      }
      break
    }
  }
  tick(floor, s, ev)
}

function move(floor: MazeFloor, s: WorldState, a: MoveAction, ev: WorldEvent[]) {
  const view = worldView(floor, s).floor
  if (a === 'turnLeft' || a === 'turnRight') {
    s.pos = step(view, s.pos, a).pos // turning is free: enemies wait
    return
  }
  const r = step(view, s.pos, a)
  if (r.bumped) {
    const dir = r.pos.facing
    const [dx, dy] = VEC[a === 'forward' ? dir : a === 'back' ? opposite(dir) : a === 'strafeLeft' ? DIRS[(DIRS.indexOf(dir) + 3) % 4]! : DIRS[(DIRS.indexOf(dir) + 1) % 4]!]
    const door = doorAt(floor, s.pos.x + dx, s.pos.y + dy)
    const ob = obstructionAt(floor, s.pos.x + dx, s.pos.y + dy)
    ev.push({
      t: 'bump',
      text:
        door && !s.opened.includes(door.id)
          ? `${door.label} IS SHUT. FACE IT AND TAP USE.`
          : door && s.sealed.includes(door.id)
            ? `${door.label} IS SEALED BEHIND YOU. NO WAY BACK.`
            : ob && !s.cleared.includes(ob.id) && obstructionShown(s, ob)
              ? ob.message
            : '// FRACTURE WALL. NO PASSAGE.',
    })
    return
  }
  const f = foeAt(floor, s, r.pos.x, r.pos.y)
  if (f) {
    ev.push({ t: 'bump', text: `${foeSpec(floor, f.kind).name} IN THE WAY.` })
    return
  }
  s.pos = r.pos
  const k = key(s.pos.x, s.pos.y)
  if (!s.seen.includes(k)) s.seen.push(k)
  if (worldView(floor, s).dark.has(k)) s.light = Math.max(0, s.light - LIGHT_DRAIN)
  takePickups(floor, s, ev)
  const t = terminalAt(floor, s.pos.x, s.pos.y)
  if (t && (s.checkpoint.x !== s.pos.x || s.checkpoint.y !== s.pos.y)) {
    s.checkpoint = { ...s.pos, facing: opposite(t.side) }
    ev.push({ t: 'checkpoint', name: t.name })
  }
  tick(floor, s, ev)
  fireTriggers(floor, s, ev)
}

/** Seal-behind-you moments: fire once the player is inside the zone and the doorway is clear. */
function fireTriggers(floor: MazeFloor, s: WorldState, ev: WorldEvent[]) {
  for (const t of floor.triggers ?? []) {
    if (s.flags.includes(t.id) || zoneAt(floor, s.pos.x, s.pos.y) !== t.zone) continue
    const door = t.seal ? floor.doors?.find((d) => d.id === t.seal) : undefined
    if (door && (foeAt(floor, s, door.x, door.y) || (s.pos.x === door.x && s.pos.y === door.y))) continue
    s.flags.push(t.id)
    if (door && !s.sealed.includes(door.id)) {
      s.sealed.push(door.id)
      ev.push({ t: 'seal', id: door.id, label: door.label, text: t.message })
    } else ev.push({ t: 'msg', text: t.message })
    if (t.checkpoint) s.checkpoint = { ...t.checkpoint }
  }
}

function takePickups(floor: MazeFloor, s: WorldState, ev: WorldEvent[]) {
  for (const p of floor.pickups ?? []) {
    if (p.x !== s.pos.x || p.y !== s.pos.y || s.taken.includes(p.id)) continue
    s.taken.push(p.id)
    const n = p.amount ?? 1
    let text = ''
    switch (p.item) {
      case 'medkit':
        s.medkit += n
        text = `MEDKIT. Open INV and tap it to heal +${MEDKIT_HEAL}.`
        break
      case 'battery':
        s.battery += n
        text = 'BATTERY. In the dark, open INV and tap it to charge your light.'
        break
      case 'keycard':
        if (p.key && !s.keys.includes(p.key)) s.keys.push(p.key)
        text = `KEYCARD ${p.key ?? ''}. Opens ${p.key ?? ''} doors.`
        break
      case 'cell':
        s.cells += n
        text = `ENERGY CELL ×${n}. Ammo for energy weapons.`
        break
      case 'bh':
        s.bh += n
        text = `SINGULARITY CHARGE ×${n}.`
        break
      case 'ram':
        s.ram = Math.min(maxRam(s.char), s.ram + RAM_CELL * n)
        text = `RAM CELL. +${RAM_CELL * n} RAM for hacks.`
        break
      case 'overclock':
      case 'shield':
      case 'scan':
        s.timers[p.item] = POWERUP_TURNS[p.item]
        if (p.item === 'scan') s.scanned = true
        text =
          p.item === 'overclock'
            ? `OVERCLOCK. Double damage for ${POWERUP_TURNS.overclock} moves.`
            : p.item === 'shield'
              ? 'SHIELD. Soaks up the next hit.'
              : 'SCAN. The MAP is filled in and hidden caches show.'
        break
      default: {
        const w = p.item as Weapon
        if (!s.weapons.includes(w)) s.weapons.push(w)
        s.equipped = w
        text = `${WEAPONS[w].name} ACQUIRED. ${WEAPONS[w].blurb}`
      }
    }
    ev.push({ t: 'pickup', item: p.item, text })
  }
}

function interact(floor: MazeFloor, s: WorldState, ev: WorldEvent[]) {
  const a = aheadOf(floor, s)
  if (!a) {
    ev.push({ t: 'msg', text: 'NOTHING HERE ANSWERS.' })
    return
  }
  if (a.kind === 'door') {
    const d = a.door
    if (s.sealed.includes(d.id)) {
      ev.push({ t: 'msg', text: `${d.label} // SEALED BEHIND YOU. THE ONLY WAY IS DOWN.` })
      return
    }
    const open = () => {
      s.opened.push(d.id)
      ev.push({ t: 'door', id: d.id, label: d.label })
    }
    if (d.lock === 'none') open()
    else if (d.lock === 'key') {
      if (d.key && s.keys.includes(d.key)) open()
      else ev.push({ t: 'msg', text: `${d.label} // KEYCARD ${d.key ?? ''} REQUIRED.` })
    } else if (d.lock === 'power') {
      if (isPowered(floor, s, d.power)) open()
      else ev.push({ t: 'msg', text: `${d.label} // NO POWER. FIND A SWITCH.` })
    } else ev.push({ t: 'msg', text: d.message ?? `${d.label} // SEALED.` })
    return
  }
  if (a.kind === 'obstruction') {
    const o = a.obstruction
    if (o.kind === 'grate') {
      s.cleared.push(o.id)
      ev.push({ t: 'clear', id: o.id, kind: o.kind, x: o.x, y: o.y })
      ev.push({ t: 'msg', text: 'YOU PRY THE GRATE LOOSE. A CRAWLSPACE, JUST WIDE ENOUGH.' })
      tick(floor, s, ev)
      return
    }
    ev.push({ t: 'msg', text: o.message })
    return
  }
  const d = a.decal
  if (d.kind === 'terminal') {
    s.checkpoint = { ...s.pos }
    ev.push({ t: 'terminal', id: d.id })
  } else if (d.kind === 'switch') {
    if (s.switched.includes(d.id)) {
      ev.push({ t: 'msg', text: `${d.label} IS ALREADY ON.` })
      return
    }
    s.switched.push(d.id)
    ev.push({ t: 'msg', text: d.message })
    if (d.does.power && !s.powered.includes(d.does.power)) {
      s.powered.push(d.does.power)
      ev.push({ t: 'power', circuit: d.does.power, name: sectionName(floor, d.does.power) })
    }
    const ob = d.does.clear ? floor.obstructions?.find((o) => o.id === d.does.clear) : undefined
    if (ob && !s.cleared.includes(ob.id)) {
      s.cleared.push(ob.id)
      ev.push({ t: 'clear', id: ob.id, kind: ob.kind, x: ob.x, y: ob.y })
    }
  } else if (d.kind === 'lift') {
    if (d.power && !isPowered(floor, s, d.power)) {
      ev.push({ t: 'msg', text: `${d.label} // NO POWER. FIND THE BREAKER.` })
      return
    }
    if (d.requires && !goalDone(s, d.requires)) {
      ev.push({ t: 'msg', text: d.locked ?? `${d.label} // LOCKED.` })
      return
    }
    if (!s.flags.includes('lift')) s.flags.push('lift')
    if (d.to) ev.push({ t: 'travel', to: d.to, text: d.message })
    else ev.push({ t: 'lift', text: d.message })
  }
  else if (d.kind === 'case' || d.kind === 'door') ev.push({ t: 'msg', text: d.message })
  else ev.push({ t: 'msg', text: 'NOTHING HERE ANSWERS.' })
}

/** Hit a foe; a boss shield soaks half of each hit until it breaks. Returns HP removed. */
function damageFoe(floor: MazeFloor, s: WorldState, h: { id: string; kind: EnemyKind; x: number; y: number }, dmg: number, ev: WorldEvent[]): number {
  const f = s.foes[h.id]!
  let blocked = 0
  if (f.sh && f.sh > 0) {
    blocked = Math.min(f.sh, Math.ceil(dmg / 2))
    f.sh -= blocked
    dmg -= blocked
    if (f.sh <= 0) ev.push({ t: 'shieldDown', id: h.id, x: h.x, y: h.y })
  }
  const dealt = Math.min(f.hp, dmg)
  f.hp = Math.max(0, f.hp - dmg)
  const wasLurking = lurking(floor, h.kind, f)
  f.awake = true
  ev.push({ t: 'hit', id: h.id, kind: h.kind, x: h.x, y: h.y, dmg, ...(blocked ? { blocked } : {}) })
  if (f.hp <= 0) ev.push({ t: 'kill', id: h.id, kind: h.kind, x: h.x, y: h.y })
  else {
    if (wasLurking) ev.push({ t: 'ambush', id: h.id, kind: h.kind, x: f.x, y: f.y })
    const spec = foeSpec(floor, h.kind)
    if (spec.reshield && !f.rs && f.hp <= spec.hp / 2) {
      f.rs = true
      f.sh = Math.max(f.sh ?? 0, spec.reshield)
      ev.push({ t: 'shieldUp', id: h.id, kind: h.kind, x: f.x, y: f.y, amount: spec.reshield })
      ev.push({ t: 'msg', text: `${spec.name} REWRITES ITS SHIELD. STRIP IT AGAIN.` })
    }
  }
  return dealt
}

function fire(floor: MazeFloor, s: WorldState, ev: WorldEvent[]) {
  const w = s.equipped
  if (!w) {
    ev.push({ t: 'msg', text: 'NO WEAPON. FIND ONE.' })
    return
  }
  const spec = WEAPONS[w]
  if (spec.ammo === 'cell' && s.cells < spec.cost) {
    ev.push({ t: 'msg', text: `NO ENERGY CELLS. ${spec.name} NEEDS ${spec.cost}.` })
    return
  }
  if (spec.ammo === 'bh' && s.bh < spec.cost) {
    ev.push({ t: 'msg', text: 'NO SINGULARITY CHARGE.' })
    return
  }
  if (spec.ammo === 'cell') s.cells -= spec.cost
  if (spec.ammo === 'bh') s.bh -= spec.cost
  const dmg = Math.round(spec.dmg * aimMult(s.char)) * (s.timers.overclock > 0 ? 2 : 1)
  const lof = lineOfFire(floor, s)
  const wallD = lof.block ? lof.block.d : SIGHT + 1
  if (w === 'beam') {
    const hits = lof.foes.filter((h) => h.d <= spec.range)
    ev.push({ t: 'fire', weapon: w, dist: Math.min(spec.range, wallD - 0.5), hit: hits.length > 0 })
    for (const h of hits) damageFoe(floor, s, h, dmg, ev)
  } else if (w === 'blackhole') {
    const first = lof.foes.find((h) => h.d <= spec.range)
    const d = first ? first.d : Math.max(1, Math.min(spec.range, wallD - 1))
    const [cx, cy] = relCell(s.pos, d, 0)
    ev.push({ t: 'fire', weapon: w, dist: d, hit: false })
    ev.push({ t: 'singularity', x: cx, y: cy, dist: d })
    const r = spec.radius ?? 2
    for (const e of floor.enemies ?? []) {
      const f = s.foes[e.id]
      if (!f || f.hp <= 0) continue
      if (Math.max(Math.abs(f.x - cx), Math.abs(f.y - cy)) > r) continue
      // bosses resist: a heavy hit instead of deletion
      damageFoe(floor, s, { id: e.id, kind: e.kind, x: f.x, y: f.y }, foeSpec(floor, e.kind).boss ? dmg : f.hp + (f.sh ?? 0) * 2, ev)
    }
  } else {
    const target = lof.foes[0]
    if (target && target.d <= spec.range) {
      ev.push({ t: 'fire', weapon: w, dist: target.d, hit: true })
      damageFoe(floor, s, target, dmg, ev)
    } else {
      const ob = lof.block?.obstruction
      const inReach = !!lof.block && lof.block.d <= spec.range
      ev.push({ t: 'fire', weapon: w, dist: Math.min(spec.range, wallD - 0.5), hit: false })
      if (ob && inReach && spec.clears === ob.kind) {
        s.cleared.push(ob.id)
        ev.push({ t: 'clear', id: ob.id, kind: ob.kind, x: ob.x, y: ob.y })
      } else if (ob && inReach) {
        ev.push({
          t: 'msg',
          text:
            ob.kind === 'tendrils'
              ? 'SHOTS SINK INTO THE TENDRILS. CUT THEM.'
              : ob.kind === 'debris'
                ? 'TOO SOLID. SOMETHING HOTTER MIGHT BURN IT.'
                : ob.kind === 'collapse'
                  ? 'TONS OF CEILING. NOTHING YOU CARRY MOVES THAT. GO AROUND.'
                  : ob.kind === 'vent'
                    ? 'THE STEAM DOES NOT CARE. FIND THE VALVE.'
                    : ob.kind === 'grate'
                      ? 'A LOOSE GRATE. FACE IT AND TAP USE.'
                      : 'THE BLAST DOOR SHRUGS IT OFF. FIND THE SWITCH.',
        })
      } else if (target) ev.push({ t: 'msg', text: `OUT OF RANGE. ${spec.name} REACHES ${spec.range}.` })
    }
  }
  tick(floor, s, ev)
}

/** Clear line between two cells on the same row or column, within range. */
function straightSight(floor: MazeFloor, s: WorldState, ax: number, ay: number, bx: number, by: number, range: number): boolean {
  if (ax !== bx && ay !== by) return false
  const dist = Math.abs(ax - bx) + Math.abs(ay - by)
  if (dist > range) return false
  const sx = Math.sign(bx - ax)
  const sy = Math.sign(by - ay)
  for (let i = 1; i < dist; i++) {
    const x = ax + sx * i
    const y = ay + sy * i
    if (solid(floor, s, x, y) || foeAt(floor, s, x, y)) return false
  }
  return true
}

function hurt(s: WorldState, dmg: number, by: EnemyKind, ranged: boolean, x: number, y: number, ev: WorldEvent[]) {
  if (s.timers.shield > 0) {
    s.timers.shield = 0
    ev.push({ t: 'shielded', by })
    return
  }
  if (s.fw > 0) {
    const soak = Math.min(s.fw, dmg)
    s.fw -= soak
    dmg -= soak
    if (dmg <= 0) {
      ev.push({ t: 'shielded', by })
      return
    }
  }
  s.hp -= dmg
  ev.push({ t: 'hurt', dmg, by, ranged, x, y })
}

/** One world turn: every awake enemy acts once, power-ups tick down, death is checked. */
function tick(floor: MazeFloor, s: WorldState, ev: WorldEvent[]) {
  s.turn++
  const px = s.pos.x
  const py = s.pos.y
  for (const e of floor.enemies ?? []) {
    const f = s.foes[e.id]
    if (!f || f.hp <= 0) continue
    const spec = foeSpec(floor, e.kind)
    if (f.cd > 0) f.cd--
    if (f.stun && f.stun > 0) {
      f.stun--
      f.awake = true
      continue
    }
    const path = pathTo(floor, s, [f.x, f.y], [px, py])
    const dist = path?.dist ?? Infinity
    if (!f.awake) {
      const sameZone = spec.boss && zoneAt(floor, px, py) !== null && zoneAt(floor, px, py) === zoneAt(floor, e.x, e.y)
      const sees = spec.ranged ? straightSight(floor, s, f.x, f.y, px, py, spec.ranged.range) : false
      if (dist <= spec.aggro || sameZone || sees) f.awake = true
      else continue
      if (spec.ambush) {
        // it drops from the ceiling: one beat to react before it strikes
        ev.push({ t: 'ambush', id: e.id, kind: e.kind, x: f.x, y: f.y })
        f.cd = Math.max(f.cd, 1)
        continue
      }
    }
    if (spec.shields && f.cd === 0) {
      let best: { id: string; f: Foe; kind: EnemyKind } | null = null
      for (const o of floor.enemies ?? []) {
        const g = s.foes[o.id]
        if (!g || o.id === e.id || g.hp <= 0 || (g.sh ?? 0) > 0 || lurking(floor, o.kind, g)) continue
        if (Math.abs(g.x - f.x) + Math.abs(g.y - f.y) > spec.shields.radius) continue
        // bosses first, then whoever is closest to you
        if (!best || (foeSpec(floor, o.kind).boss && !foeSpec(floor, best.kind).boss)) best = { id: o.id, f: g, kind: o.kind }
      }
      if (best) {
        best.f.sh = spec.shields.amount
        f.cd = spec.every
        ev.push({ t: 'shieldUp', id: best.id, kind: best.kind, x: best.f.x, y: best.f.y, amount: spec.shields.amount, by: e.id })
        continue
      }
    }
    const adjacent = Math.abs(f.x - px) + Math.abs(f.y - py) === 1
    if (adjacent && spec.dmg > 0) {
      if (f.cd === 0) {
        hurt(s, spec.dmg, e.kind, false, f.x, f.y, ev)
        f.cd = spec.every
      }
      continue
    }
    if (spec.ranged && f.cd === 0 && straightSight(floor, s, f.x, f.y, px, py, spec.ranged.range)) {
      hurt(s, spec.ranged.dmg, e.kind, true, f.x, f.y, ev)
      f.cd = spec.every
      continue
    }
    if (spec.moves && (spec.moves === 1 || s.turn % 2 === 0) && path?.first && !adjacent && !(spec.keepAway && dist <= 2)) {
      const nx = f.x + VEC[path.first][0]
      const ny = f.y + VEC[path.first][1]
      if (!(nx === px && ny === py) && !foeAt(floor, s, nx, ny) && !solid(floor, s, nx, ny)) {
        f.x = nx
        f.y = ny
      }
    }
  }
  for (const k of Object.keys(s.timers) as PowerupKind[]) if (s.timers[k] > 0) s.timers[k]--
  if (s.fwT > 0 && --s.fwT === 0) s.fw = 0
  if (s.turn % RAM_REGEN_EVERY === 0) s.ram = Math.min(maxRam(s.char), s.ram + 1)
  if (s.hp <= 0) {
    s.deaths++
    s.hp = maxHp(s.char)
    s.fw = 0
    s.fwT = 0
    s.pos = { ...s.checkpoint }
    for (const e of floor.enemies ?? []) {
      const f = s.foes[e.id]
      if (!f || f.hp <= 0) continue
      f.x = e.x
      f.y = e.y
      f.awake = false
      f.cd = 0
    }
    s.timers = { overclock: 0, shield: 0, scan: 0 }
    ev.push({ t: 'death', at: checkpointName(floor, s.pos) })
  }
}

/** Cells to draw on the auto-map: where you have been and what you could see from there. */
export function knownCells(floor: MazeFloor, s: WorldState): Set<string> {
  const out = new Set<string>()
  if (s.scanned) {
    for (let y = 0; y < floor.grid.length; y++) for (let x = 0; x < floor.grid[y]!.length; x++) out.add(key(x, y))
    return out
  }
  for (const c of s.seen) {
    const [x, y] = c.split(',').map(Number) as [number, number]
    out.add(c)
    // what you can see down each straight line from a visited cell
    for (const d of DIRS) {
      for (let i = 1; i <= 6; i++) {
        const nx = x + VEC[d][0] * i
        const ny = y + VEC[d][1] * i
        out.add(key(nx, ny))
        if (solid(floor, s, nx, ny)) break
      }
    }
  }
  return out
}
