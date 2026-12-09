/**
 * SHARDS economy + SHOP catalogue (data only, so tests and screens share the numbers).
 *
 * Earn rates (modest on purpose: a casual player makes ~40-50 SHARDS a day, so a
 * 100-200 SHARD skin is a few days of play):
 *   PULSE    pickup 1, floating in ~40% of gaps from wall 2 on (~4 per 10 walls)
 *            run bonus 1 per 3 walls passed, capped at 12 (paid when the run ends)
 *   UNDERGRID cache 3-6 each, one time only (5 caches = 25 total on SUBLEVEL 7)
 *            terminal use 3, once per terminal per day
 *   TODAY    10 for finishing all 3 daily tasks (once per day)
 */
export const ECONOMY = {
  pulsePickup: 1,
  pulseRunBonusPerWalls: 3,
  pulseRunBonusCap: 12,
  terminalUse: 3,
  dailyBonus: 10,
} as const

export type ShopKind = 'crt' | 'heart'

export type ShopItem = {
  id: string
  kind: ShopKind
  name: string
  price: number
  blurb: string
  /** For kind 'crt': the SkinId it equips. For 'heart': the heart style id. */
  skin: string
}

export const SHOP_ITEMS: readonly ShopItem[] = [
  { id: 'skin-blue', kind: 'crt', name: 'BLUE PHOSPHOR', price: 120, blurb: 'Cold P7 blue, like a radar scope at midnight.', skin: 'blue' },
  { id: 'skin-red', kind: 'crt', name: 'RED ALERT', price: 120, blurb: 'Everything is fine. The whole deck says otherwise.', skin: 'red' },
  { id: 'skin-violet', kind: 'crt', name: 'VIOLET', price: 150, blurb: 'Ultraviolet residue. Glows after you look away.', skin: 'violet' },
  { id: 'skin-white', kind: 'crt', name: 'WHITE PHOSPHOR', price: 150, blurb: 'Pure P4 broadcast white with a cool edge.', skin: 'white' },
  { id: 'skin-faded', kind: 'crt', name: 'FADED', price: 100, blurb: 'The same green, burnt in and worn down. Low contrast.', skin: 'faded' },
  { id: 'heart-chrome', kind: 'heart', name: 'CHROME HEART', price: 150, blurb: 'PULSE heart cut from faceted wireframe metal.', skin: 'chrome' },
  { id: 'heart-glyph', kind: 'heart', name: 'GLYPH HEART', price: 150, blurb: 'PULSE heart written in residue glyphs.', skin: 'glyph' },
]

export function shopItem(id: string): ShopItem | undefined {
  return SHOP_ITEMS.find((i) => i.id === id)
}

export const HEART_STYLES = ['default', 'chrome', 'glyph'] as const
export type HeartStyle = (typeof HEART_STYLES)[number]

/** One-time SHARD caches in UNDERGRID, by floor id. Cell is x,y on the floor grid. */
export const SHARD_CACHES: Readonly<Record<string, readonly { x: number; y: number; amount: number }[]>> = {
  'sublevel-7': [
    { x: 2, y: 13, amount: 3 }, // A: west dead end
    { x: 5, y: 5, amount: 5 }, // B: supply
    { x: 11, y: 3, amount: 5 }, // C: armory corner
    { x: 13, y: 12, amount: 6 }, // D: dark ring
    { x: 13, y: 17, amount: 6 }, // E: warden arena
  ],
  'sublevel-8': [
    { x: 10, y: 18, amount: 4 }, // A: relay room
    { x: 15, y: 15, amount: 5 }, // B: stores behind the tendrils
    { x: 3, y: 10, amount: 6 }, // C: the hidden crawlspace
    { x: 14, y: 5, amount: 6 }, // D: the lower loop
    { x: 19, y: 12, amount: 7 }, // E: the archive floor
  ],
}

export function cacheId(floorId: string, x: number, y: number): string {
  return `${floorId}:${x},${y}`
}
