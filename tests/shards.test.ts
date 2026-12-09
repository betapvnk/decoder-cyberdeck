import assert from 'node:assert/strict'
import { ECONOMY, SHARD_CACHES, SHOP_ITEMS, cacheId } from '../src/data/shop.ts'
import {
  awardDaily, buy, collectCache, earn, emptyWallet, equipHeart, needLabel, rewardTerminal, runBonus, sanitizeWallet, spend,
} from '../src/lib/shards.ts'

// earn / spend
let w = emptyWallet()
assert.equal(w.shards, 0)
w = earn(w, 10)
assert.equal(w.shards, 10)
assert.equal(w.lifetime, 10)
assert.equal(earn(w, 0), w, 'earning nothing returns the same wallet')
assert.equal(earn(w, -5), w, 'cannot earn a negative amount')
assert.equal(earn(w, NaN), w)
assert.equal(earn(w, 2.9).shards, 12, 'fractions floor')

// can't go negative
const poor = spend(w, 11)
assert.equal(poor.ok, false)
assert.equal(poor.wallet.shards, 10, 'failed spend leaves the balance alone')
const paid = spend(w, 10)
assert.ok(paid.ok)
assert.equal(paid.wallet.shards, 0)
assert.equal(paid.wallet.lifetime, 10, 'lifetime does not go down when you spend')
assert.equal(spend(paid.wallet, 1).ok, false)
assert.equal(spend(w, -3).wallet.shards, 10, 'negative spend is a no-op')

// one-time caches
let c = collectCache(emptyWallet(), 'sublevel-7:4,7', 3)
assert.equal(c.gained, 3)
assert.equal(c.wallet.shards, 3)
const again = collectCache(c.wallet, 'sublevel-7:4,7', 3)
assert.equal(again.gained, 0, 'a cache pays once')
assert.equal(again.wallet.shards, 3)
assert.equal(again.wallet, c.wallet)
c = collectCache(c.wallet, 'sublevel-7:2,7', 5)
assert.equal(c.wallet.shards, 8, 'a different cache still pays')
assert.deepEqual(c.wallet.caches, ['sublevel-7:4,7', 'sublevel-7:2,7'])
const total = SHARD_CACHES['sublevel-7']!.reduce((s, k) => s + k.amount, 0)
assert.equal(total, 25, 'SUBLEVEL 7 caches add up to 25')
assert.equal(new Set(SHARD_CACHES['sublevel-7']!.map((k) => cacheId('sublevel-7', k.x, k.y))).size, 5, 'cache ids are unique')

// terminals: once per terminal per day
let t = rewardTerminal(emptyWallet(), 'node-42', '2026-12-08')
assert.equal(t.gained, ECONOMY.terminalUse)
const t2 = rewardTerminal(t.wallet, 'node-42', '2026-12-08')
assert.equal(t2.gained, 0, 'same terminal, same day')
const t3 = rewardTerminal(t.wallet, 'shaft-09', '2026-12-08')
assert.equal(t3.gained, ECONOMY.terminalUse, 'another terminal pays')
const t4 = rewardTerminal(t3.wallet, 'node-42', '2026-12-09')
assert.equal(t4.gained, ECONOMY.terminalUse, 'next day it pays again')
assert.deepEqual(t4.wallet.terms, ['node-42'], 'yesterday’s terminals are forgotten')

// daily bonus: once per day
const d = awardDaily(emptyWallet(), '2026-12-08')
assert.equal(d.gained, ECONOMY.dailyBonus)
assert.equal(awardDaily(d.wallet, '2026-12-08').gained, 0)
assert.equal(awardDaily(d.wallet, '2026-12-09').gained, ECONOMY.dailyBonus)

// PULSE run bonus: 1 per 3 walls, capped
assert.equal(runBonus(0), 0)
assert.equal(runBonus(2), 0)
assert.equal(runBonus(3), 1)
assert.equal(runBonus(11), 3)
assert.equal(runBonus(36), 12)
assert.equal(runBonus(500), ECONOMY.pulseRunBonusCap)
assert.equal(runBonus(-4), 0)

// shop
const blue = SHOP_ITEMS.find((i) => i.id === 'skin-blue')!
let s = earn(emptyWallet(), blue.price - 1)
const short = buy(s, 'skin-blue')
assert.ok(!short.ok && short.reason === 'poor' && short.need === 1)
assert.equal(short.wallet.shards, blue.price - 1, 'a failed buy takes nothing')
assert.equal(needLabel(1), 'NEED 1 MORE SHARD')
assert.equal(needLabel(37), 'NEED 37 MORE SHARDS')
s = earn(s, 5)
const got = buy(s, 'skin-blue')
assert.ok(got.ok)
if (got.ok) {
  assert.equal(got.wallet.shards, 4)
  assert.deepEqual(got.wallet.owned, ['skin-blue'])
  const dup = buy(got.wallet, 'skin-blue')
  assert.ok(!dup.ok && dup.reason === 'owned', 'cannot buy twice')
  assert.equal(dup.wallet.shards, 4)
}
assert.ok(!buy(s, 'skin-amber').ok, 'AMBER is not for sale')
assert.ok(!SHOP_ITEMS.some((i) => i.skin === 'amber'), 'AMBER stays a streak reward')

// hearts: only equip what you own
const hw = earn(emptyWallet(), 500)
assert.equal(equipHeart(hw, 'chrome').heart, 'default', 'not owned yet')
const bought = buy(hw, 'heart-chrome')
assert.ok(bought.ok)
if (bought.ok) {
  assert.equal(equipHeart(bought.wallet, 'chrome').heart, 'chrome')
  assert.equal(equipHeart(equipHeart(bought.wallet, 'chrome'), 'default').heart, 'default', 'default is always free')
  assert.equal(equipHeart(bought.wallet, 'glyph').heart, 'default')
  assert.equal(equipHeart(bought.wallet, 'bogus').heart, 'default')
}

// storage hygiene
const bad = sanitizeWallet({ shards: -50, lifetime: 'x', caches: ['a', 7, 'a'], owned: ['skin-red', 'skin-nope'], heart: 'chrome', termDay: 'nope' })
assert.equal(bad.shards, 0)
assert.deepEqual(bad.caches, ['a'])
assert.deepEqual(bad.owned, ['skin-red'])
assert.equal(bad.heart, 'default', 'an unowned heart falls back')
assert.equal(bad.termDay, null)
assert.equal(sanitizeWallet(null).shards, 0)
assert.equal(sanitizeWallet({ shards: 40.7 }).shards, 40)
assert.equal(sanitizeWallet({ shards: 40, lifetime: 3 }).lifetime, 40, 'lifetime is never below the balance')

// economy sanity: a casual day (3 runs of ~10 walls, daily bonus, a terminal or two) lands a 100-200 skin in a few days
const pickupsPerRun = 4
const perRun = pickupsPerRun * ECONOMY.pulsePickup + runBonus(10)
const perDay = 3 * perRun + ECONOMY.dailyBonus + 2 * ECONOMY.terminalUse
assert.ok(perDay >= 30 && perDay <= 60, `casual day = ${perDay} shards`)
for (const i of SHOP_ITEMS) {
  const days = i.price / perDay
  assert.ok(days >= 1.5 && days <= 6, `${i.name} takes ${days.toFixed(1)} days`)
}
console.log(`shards ok: casual day ${perDay}, prices ${SHOP_ITEMS.map((i) => i.price).join('/')}`)
