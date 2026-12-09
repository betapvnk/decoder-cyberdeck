import assert from 'node:assert/strict'
import { hashFor, parseDeckHash } from '../src/lib/deckRoute.ts'
import { SCREENS } from '../src/nav.ts'

const labels = SCREENS.map((s) => s.label)
assert.deepEqual(labels, ['TERM', 'TOOLS', 'ORCL', 'LOGS', 'SYS', 'TRNS'])
assert.equal(SCREENS.length, 6)
assert.equal(SCREENS.find((s) => s.id === 'transmissions')?.title, 'TRANSMISSIONS')
assert.ok(!SCREENS.some((s) => s.id === 'scope' || s.id === 'spectrum'))

function route(hash: string, redirected = false) {
  const got = parseDeckHash(hash)
  assert.equal(got.redirected, redirected, `${hash} redirected`)
  return got.route
}

assert.deepEqual(route('#/transmissions'), { screen: 'transmissions', tool: null, sub: null })
assert.deepEqual(route('#/tools/transmissions', true), { screen: 'transmissions', tool: null, sub: null })
assert.deepEqual(route('#/trns', true), { screen: 'transmissions', tool: null, sub: null })
assert.deepEqual(route('#/scope', true), { screen: 'tools', tool: 'scope', sub: null })
assert.deepEqual(route('#/spectrum', true), { screen: 'games', tool: null, sub: 'spectrum' })
assert.deepEqual(route('#/spec', true), { screen: 'games', tool: null, sub: 'spectrum' })
assert.deepEqual(route('#/tools/scope'), { screen: 'tools', tool: 'scope', sub: null })
assert.deepEqual(route('#/tools/spectrum', true), { screen: 'games', tool: null, sub: 'spectrum' }, 'spectrum moved to games')
assert.deepEqual(route('#/games'), { screen: 'games', tool: null, sub: null })
assert.deepEqual(route('#/games/maze'), { screen: 'games', tool: null, sub: 'maze' })
assert.deepEqual(route('#/games/undergrid', true), { screen: 'games', tool: null, sub: 'maze' })
assert.deepEqual(route('#/games/pulse'), { screen: 'games', tool: null, sub: 'pulse' })
assert.deepEqual(route('#/games/ascent', true), { screen: 'games', tool: null, sub: 'pulse' })
assert.deepEqual(route('#/games/spectrum'), { screen: 'games', tool: null, sub: 'spectrum' })
assert.deepEqual(route('#/games/shop'), { screen: 'games', tool: null, sub: 'shop' })
assert.deepEqual(route('#/games/skins', true), { screen: 'games', tool: null, sub: 'shop' })
assert.deepEqual(route('#/games/nope', true), { screen: 'games', tool: null, sub: null })
assert.deepEqual(route('#/maze', true), { screen: 'games', tool: null, sub: 'maze' })
assert.deepEqual(route('#/tools/vitals'), { screen: 'tools', tool: 'vitals', sub: null })
assert.deepEqual(route('#/tools/pulse', true), { screen: 'tools', tool: 'vitals', sub: null })
assert.deepEqual(route('#/tools/uplink', true), { screen: 'tools', tool: null, sub: null })
assert.deepEqual(route('#/tools/scan'), { screen: 'tools', tool: 'scan', sub: null })
assert.deepEqual(route('#/tools/signal'), { screen: 'tools', tool: 'signal', sub: null }, 'other shelved routes stay open')
assert.deepEqual(route('#/tools/cipher/key'), { screen: 'tools', tool: 'cipher', sub: 'key' })
assert.deepEqual(route('#/tools/key', true), { screen: 'tools', tool: 'cipher', sub: 'key' })
assert.deepEqual(route('#/oracle'), { screen: 'oracle', tool: null, sub: null })

assert.equal(hashFor('transmissions'), '#/transmissions')
assert.equal(hashFor('tools', 'transmissions'), '#/transmissions')
assert.equal(hashFor('tools', 'scope'), '#/tools/scope')
assert.equal(hashFor('tools', 'spectrum'), '#/games/spectrum')
assert.equal(hashFor('games'), '#/games')
assert.equal(hashFor('games', null, 'maze'), '#/games/maze')
assert.equal(hashFor('games', null, 'bogus'), '#/games')
assert.equal(hashFor('games', null, 'shop'), '#/games/shop')
assert.equal(hashFor('tools', 'cipher', 'hash'), '#/tools/cipher/hash')
assert.equal(hashFor('sys'), '#/sys')

console.log('deckRoute tests passed')
