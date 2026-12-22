import assert from 'node:assert/strict'
import test from 'node:test'
import { createCareSave, recordOnline } from '../src/classic-care.ts'
import { goodsById } from '../src/classic-catalog.ts'
import * as signin from '../src/classic-signin.ts'

process.env.TZ = 'Asia/Shanghai'
const at = Date.parse('2026-12-08T06:00:00+08:00')
const pet = () => createCareSave('企鹅', 'blue', at - 86400000)
const apply = (save, kind, now = at, random = () => .5) => signin.claimSignin(save, signin.signinQuote(save, kind, now), now, random)
const online = (save, minutes, now = at) => ({ ...save, online: { through: now, totalMs: minutes * 60000, todayMs: minutes * 60000 } })

test('signs once per 06:00 cycle, awards one diamond and one pool item, and rejects an old day', () => {
  const before = pet()
  const quote = signin.signinQuote(before, 'daily', at - 1)
  assert.ok(signin.claimSignin(before, quote, at).error)
  const first = apply(before, 'daily', at - 1)
  assert.equal(first.save.diamonds, 1)
  assert.equal(first.receipt.goods.length, 1)
  assert.ok(signin.claimSignin(first.save, quote, at - 1).error)
  assert.ok(apply(first.save, 'daily', at - 2).error)
  const second = apply(first.save, 'daily', at)
  assert.equal(second.save.diamonds, 2)
  assert.deepEqual(second.save.signin.signed, [at - 86400000, at])
  assert.equal(signin.validSignin(second.save.signin), true)
  assert.equal(new Set(signin.signinPools.flat().map(good => good.id)).size, 891)
})

test('a daily attribute prize grants twenty units and medicine is routed to its own bag', () => {
  for (const [category, quantity] of [['nums', 20], ['medicine', 1]]) {
    const tier = signin.signinPools.findIndex(pool => pool.some(good => good.category === category))
    const pool = signin.signinPools[tier]
    const index = pool.findIndex(good => good.category === category)
    const random = [ [0, .03, .28][tier], (index + .5) / pool.length ]
    const { save, receipt } = apply(pet(), 'daily', at, () => random.shift())
    const { id } = receipt.goods[0]
    assert.equal(goodsById.get(id).category, category)
    assert.equal(receipt.goods[0].quantity, quantity)
    const key = category === 'medicine' ? 'medicine' : 'inventory'
    assert.equal(save[key][id], (pet()[key][id] ?? 0) + quantity)
  }
})

test('the online gift uses measured time, a fresh 20-minute wait and one accepted price quote', () => {
  assert.ok(apply(online(pet(), 19), 'online').error)
  const first = apply(online(pet(), 21), 'online')
  assert.equal(first.receipt.cost, 0)
  assert.ok(apply(online(first.save, 40), 'online').error)
  const ready = online(first.save, 41)
  const quote = signin.signinQuote(ready, 'online', at)
  assert.equal(quote.cost, 100)
  assert.ok(signin.claimSignin({ ...ready, coins: 99 }, quote, at).error)
  const second = signin.claimSignin(ready, quote, at, () => .5)
  assert.equal(second.save.coins, ready.coins - 100)
  assert.ok(signin.claimSignin(second.save, quote, at).error)
  const tomorrow = at + 86400000
  assert.equal(apply(online(second.save, 20, tomorrow), 'online', tomorrow).receipt.cost, 0)
})

test('000 can retry, a successful draw adds a usable growth item and never grants growth directly', () => {
  const zero = apply(pet(), 'growth', at, () => 0)
  assert.equal(zero.receipt.digits, '000')
  const won = apply(zero.save, 'growth', at, () => .99)
  assert.equal(won.receipt.digits, '599')
  assert.equal(won.save.inventory.growth, 599)
  assert.equal(won.save.growth, pet().growth)
  assert.ok(apply(won.save, 'growth').error)
})

test('the birthday food bonus is daily, requires prior online time and uses the birth day of month', () => {
  const bornAt = Date.parse('2026-11-08T12:00:00+08:00')
  const older = { ...online(pet(), 11), bornAt }
  assert.equal(signin.claimSigninBirthday({ ...older, online: undefined }, at), undefined)
  const result = signin.claimSigninBirthday(older, at, () => 0)
  assert.equal(result.receipt.goods[0].id, '100010496')
  assert.equal(result.save.inventory['100010496'], 1)
  assert.equal(signin.claimSigninBirthday(result.save, at), undefined)
})

test('travel across time zones keeps the same signed calendar and accepts legacy dates once', () => {
  const now = at + 9 * 3600000
  const oldZone = process.env.TZ
  try {
    process.env.TZ = 'Asia/Shanghai'
    const signed = apply(pet(), 'daily', now).save
    for (const zone of ['Asia/Tokyo', 'Asia/Bangkok', 'America/Los_Angeles']) {
      process.env.TZ = zone
      assert.equal(signin.signinStatus(signed, now).day, at)
      assert.equal(signin.signinStatus(signed, now).signed, true)
      assert.ok(apply(signed, 'daily', now).error)
    }
    const legacy = { ...signed, signin: { ...signed.signin, clock: undefined } }
    assert.equal(signin.signinStatus(legacy, now).signed, true)
    assert.ok(apply(legacy, 'daily', now).error)
  } finally {
    if (oldZone === undefined) delete process.env.TZ
    else process.env.TZ = oldZone
  }
})

test('online gift time survives a lagging view and resets at the Beijing boundary', () => {
  const lag = at + 2 * 3600000
  const seen = recordOnline(pet(), lag - 20 * 60000, lag + 100)
  assert.equal(signin.signinStatus(seen, lag).remainingMs, 0)
  const tomorrow = at + 86400000
  const crossing = recordOnline(seen, tomorrow - 10000, tomorrow + 20000)
  assert.equal(signin.signinStatus(crossing, tomorrow + 20000).online, 20000)
  assert.equal(signin.signinStatus(crossing, tomorrow - 1).available, false)
})

test('birthday food can be awarded before 06:00 and is not issued again at 06:00', () => {
  const bornAt = Date.parse('2026-11-08T12:00:00+08:00')
  const older = { ...online(pet(), 11, at - 1), bornAt }
  const early = signin.claimSigninBirthday(older, at - 1, () => 0)
  assert.equal(early.receipt.kind, 'birthday')
  assert.equal(signin.claimSigninBirthday(early.save, at), undefined)
})

test('award history keeps each prize with its own details across days and imports the old last receipt', () => {
  const daily = apply(pet(), 'daily', at)
  const legacy = { ...daily.save, signin: { ...daily.save.signin, history: undefined, last: daily.receipt } }
  const growth = apply(legacy, 'growth', at + 1, () => .99)
  const tomorrow = at + 86400000
  const gift = apply(online(growth.save, 20, tomorrow), 'online', tomorrow)
  assert.deepEqual(signin.signinHistory(gift.save).map(entry => entry.kind), ['online', 'growth', 'daily'])
  assert.equal(signin.signinHistory(gift.save)[0].at, tomorrow)
  assert.equal(signin.signinHistory(gift.save)[1].digits, '599')
  assert.equal(signin.validSignin(gift.save.signin), true)
})

test('all retired items in the prize pools carry their reference marker', () => {
  assert.equal(signin.signinRetiredIds.size, 55)
  const pool = new Set(signin.signinPools.flat().map(good => good.id))
  assert.ok([...signin.signinRetiredIds].every(id => pool.has(id)))
})
