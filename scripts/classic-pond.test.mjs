import assert from 'node:assert/strict'
import test from 'node:test'
import { createCareSave, onlineDayStart, readCareSave, settleCare, writeCareSave } from '../src/classic-care.ts'
import { autoPondCare, fryCatalog, pondBoosts, pondCapacity, pondFishView, pondMasters, pondModel, pondNews, pondState,
  settlePond, takePondMaster, updatePond, validPond } from '../src/classic-pond.ts'
import { defaultCompanionCare, careLogText } from '../src/classic-companion-care.ts'
import { openPinkDiamond, pinkQuote, pinkStatus, validPinkDiamond } from '../src/classic-pink-diamond.ts'
import { beijingDayStart } from '../src/classic-day.ts'

const now = Date.parse('2026-12-14T12:00:00+08:00')
const hour = 3600000
const pet = () => createCareSave('养鱼测试', 'blue', now)
const run = (save, action, at = now) => updatePond(save, { revision: pondState(save).revision, ...action }, at)
const stock = (save, quantity = 1) => run(save, { action: 'stock', fryId: 2, quantity })

test('reference fry catalogue, payments, level locks and stock capacity', () => {
  assert.equal(fryCatalog.length, 21)
  const base = pet()
  assert.match(run(base, { action: 'stock', fryId: 1, quantity: 1 }).error, /Lv. 3/)
  assert.equal(run(base, { action: 'stock', fryId: 4, quantity: 1 }).error, '需要 Lv. 3，仅粉钻可投放')
  const withDiamonds = { ...base, diamonds: 10 }
  const lowLevelMember = openPinkDiamond(withDiamonds, pinkQuote(withDiamonds, 1, now), now).save
  assert.equal(run(lowLevelMember, { action: 'stock', fryId: 4, quantity: 1 }).error, '需要 Lv. 3')
  assert.match(run({ ...base, growth: 100000 }, { action: 'stock', fryId: 4, quantity: 1 }).error, /粉钻/)
  assert.match(stock({ ...base, coins: 1 }).error, /元宝不足/)
  assert.match(stock(base, 4).error, /1 至 3/)
  assert.match(stock(base, 1.5).error, /1 至 3/)
  const { save: placed, slots } = stock(base, 3)
  assert.deepEqual(slots, [1, 2, 3])
  assert.equal(placed.coins, 4994)
  assert.deepEqual(placed.pond.fish.map(fish => fish.slot), [1, 2, 3])
  assert.equal(new Set(placed.pond.fish.map(fish => fish.id)).size, 3)
  assert.match(stock(placed).error, /没有空鱼位/)
  assert.match(updatePond(placed, { action: 'stock', fryId: 2, quantity: 1, revision: 0 }, now).error, /已更新/)
})

test('two growth stages, offline settlement and paid feed use elapsed time accurately', () => {
  const placed = stock(pet()).save
  const [fish] = placed.pond.fish
  assert.equal(pondFishView(fish, placed.pond, now + 2 * hour - 1).stage, '鱼苗')
  assert.equal(pondFishView(fish, placed.pond, now + 2 * hour).stage, '成长中')
  assert.equal(pondFishView(fish, placed.pond, now + 4 * hour).stage, '成熟')
  const progressed = settlePond(placed, now + 2 * hour)
  assert.equal(pondFishView(fish, progressed.pond, now - hour).stage, '成长中')
  assert.match(run({ ...progressed, coins: 9 }, { action: 'feed', id: fish.id }, now + 2 * hour).error, /余额不足/)
  const { save: fed, slots } = run(progressed, { action: 'feed', id: fish.id }, now + 3 * hour)
  assert.deepEqual(slots, [1])
  assert.equal(fed.coins, progressed.coins - 10)
  assert.equal(pondFishView(fed.pond.fish[0], fed.pond, now + 3 * hour).stage, '成熟')
  assert.match(run(fed, { action: 'feed', id: fish.id }, now + 3 * hour).error, /已.*成熟/)
})

test('early release replaces a slot without awarding mastery or allowing a stale repeat', () => {
  const stocked = stock(pet(), 2).save
  const release = { action: 'release', id: stocked.pond.fish[0].id, revision: stocked.pond.revision }
  const { save: released, slots } = updatePond(stocked, release, now + hour)
  assert.deepEqual(slots, [1])
  assert.equal(released.coins, stocked.coins + 1)
  assert.equal(released.pond.harvested, 0)
  const { save: replaced, slots: replacedSlots } = stock(released)
  assert.deepEqual(replacedSlots, [1])
  assert.equal(replaced.pond.fish.find(fish => fish.slot === 1).id > release.id, true)
  assert.match(updatePond(replaced, release, now + hour).error, /已更新/)
  assert.match(updatePond(stocked, release, now + 4 * hour).error, /请选择收获/)
})

test('batch harvest only sells mature fish and awards the milestone and scaled wallet once', () => {
  const first = stock({ ...pet(), workDifficulty: 'standard' }, 2).save
  const mixed = run(first, { action: 'stock', fryId: 2, quantity: 1 }, now + 3 * hour).save
  mixed.pond.harvested = 999
  const quote = { action: 'harvestAll', revision: mixed.pond.revision }
  assert.match(updatePond(mixed, quote, now + 3 * hour).error, /没有成熟/)
  const { save: sold, slots } = updatePond(mixed, quote, now + 4 * hour)
  assert.deepEqual(slots, [1, 2])
  assert.equal(sold.coins, mixed.coins + 8)
  assert.equal(sold.pond.fish.length, 1)
  assert.equal(sold.pond.harvested, 1001)
  assert.equal(pondMasters(sold.pond), 1)
  assert.match(updatePond(sold, quote, now + 4 * hour).error, /已更新/)
  assert.match(run(pet(), { action: 'harvestAll' }).error, /没有鱼/)
})

test('classic save round trips with the pond and validates old saves and fish references', t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const storage = new Map()
  Object.defineProperty(globalThis, 'localStorage', { configurable: true,
    value: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) } })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else delete globalThis.localStorage
  })
  const base = pet()
  writeCareSave(base)
  assert.equal(readCareSave().pond, undefined)
  const stocked = stock(base, 2).save
  writeCareSave(stocked)
  assert.deepEqual(readCareSave().pond, stocked.pond)
  const bad = structuredClone(stocked.pond)
  bad.fish[0].fryId = 999
  assert.equal(validPond(bad), false)
  bad.fish[0].fryId = 2
  bad.fish[0].slot = bad.fish[1].slot
  assert.equal(validPond(bad), false)
})

test('pink diamond buys with diamonds, grants five fish slots, and preserves daily boosts on renewal', () => {
  const base = { ...pet(), diamonds: 140, growth: 1000 }
  const quote = pinkQuote(base, 1, now)
  const member = openPinkDiamond(base, quote, now).save
  assert.equal(member.diamonds, 130)
  assert.equal(pinkStatus(member, now).level, 1)
  assert.equal(pondCapacity(member, now), 5)
  assert.equal(pondBoosts(member, now).available, 2)
  assert.match(openPinkDiamond(member, quote, now).error, /已更新/)
  const stocked = run(member, { action: 'stock', fryId: 4, quantity: 5 }).save
  assert.equal(stocked.pond.fish.length, 5)
  const boosted = run(stocked, { action: 'boost' }).save
  assert.equal(pondBoosts(boosted, now).available, 1)
  assert.ok(boosted.pond.fish.every(fish => fish.feedings === 1))
  assert.equal(boosted.coins, stocked.coins)
  const renewed = openPinkDiamond(boosted, pinkQuote(boosted, 12, now), now).save
  assert.equal(renewed.pinkDiamond.until - boosted.pinkDiamond.until, 365 * 24 * hour)
  assert.equal(renewed.diamonds, 10)
  assert.equal(pinkStatus(renewed, now).annual, true)
  assert.equal(pondBoosts(renewed, now).available, 1)
  const nextDawn = beijingDayStart(now) + 24 * hour
  assert.equal(pondBoosts(renewed, nextDawn).available, 2)
  assert.equal(pinkStatus(renewed, nextDawn + 4 * 24 * hour).level, 2)
  const expiry = renewed.pinkDiamond.until
  assert.equal(pondCapacity(renewed, expiry), 3)
  assert.equal(pondBoosts(renewed, expiry).available, 0)
  assert.match(stock(renewed, 1).error, /没有空鱼位/)
  assert.match(run(renewed, { action: 'stock', fryId: 2, quantity: 1 }, expiry).error, /没有空鱼位/)
  assert.equal(run(renewed, { action: 'harvestAll' }, expiry).save.pond.fish.length, 0)
  assert.ok(validPinkDiamond(renewed.pinkDiamond))
  assert.ok(validPond(renewed.pond))
  const first = stock(member).save
  const mixed = run(first, { action: 'stock', fryId: 2, quantity: 1 }, now + 3 * hour).save
  const { save: accelerated, slots } = run(mixed, { action: 'boost' }, now + 4 * hour)
  assert.deepEqual(slots, [2])
  assert.deepEqual(accelerated.pond.fish.map(fish => fish.feedings), [0, 1])
})

test('pond news is throttled for 30 minutes and recognizes new ripe fish after reload', () => {
  const tenMinutes = 600_000
  const earlier = stock(pet()).save
  const both = run(earlier, { action: 'stock', fryId: 2, quantity: 1 }, now + tenMinutes).save
  const news = pondNews(both, now + 4 * hour)
  assert.equal(news.count, 1)
  assert.equal(pondNews({ ...both, pausedAt: now + hour }, now + 4 * hour), undefined)
  const refreshed = JSON.parse(JSON.stringify(news.save))
  assert.equal(pondNews(refreshed, now + 4 * hour + tenMinutes), undefined)
  const next = pondNews(refreshed, now + 4 * hour + 3 * tenMinutes)
  assert.equal(next.count, 2)
  assert.equal(pondNews(next.save, now + 6 * hour), undefined)
  assert.ok(validPond(next.save.pond))
})

test('companion harvests first, then feeds within the shared budget and five-minute cooldown', () => {
  const first = stock(pet()).save
  const save = run(first, { action: 'stock', fryId: 2, quantity: 2 }, now + 3 * hour).save
  const at = now + 4 * hour
  const active = { ...save, workAuto: { enabled: false, below: 200, since: now, until: now + 6 * hour,
    care: { ...defaultCompanionCare(), fish: true, fishFeed: true, budget: 15 } },
    workCareSpend: { day: onlineDayStart(at), coins: 5 },
  }
  const cared = autoPondCare(active, at)
  assert.deepEqual(cared.pond.fish.map(fish => fish.feedings), [1, 0])
  assert.equal(cared.pond.harvested, 1)
  assert.equal(cared.coins, active.coins)
  assert.equal(cared.workCareSpend.coins, 15)
  assert.match(careLogText(cared.workCareLog[0]), /收获 1 尾鱼.+喂养 1 尾鱼/)
  assert.equal(autoPondCare(cared, at + 4 * 60_000), cared)
  const checked = autoPondCare(cared, at + 5 * 60_000)
  assert.deepEqual(checked, { ...cared, pond: { ...cared.pond, through: at + 5 * 60_000, lastAutoAt: at + 5 * 60_000 } })
  assert.equal(autoPondCare(active, active.workAuto.until), active)
  const harvestOnly = { ...active, workAuto: { ...active.workAuto, care: { ...active.workAuto.care, fishFeed: false } } }
  const elapsed = settleCare(harvestOnly, at)
  assert.equal(elapsed.pond.harvested, 0)
  const offline = autoPondCare(elapsed, at)
  assert.equal(offline.pond.harvested, 1)
  assert.equal(offline.coins, active.coins + 10)
  assert.ok(offline.pond.fish.every(fish => fish.feedings === 0))
})

test('an empty or unproductive pond check starts the same durable five-minute interval', () => {
  const minute = 60_000
  const member = { ...pet(), workAuto: { enabled: false, below: 200, since: now, until: now + 6 * hour,
    care: { ...defaultCompanionCare(), fish: true } } }
  const emptyCheck = autoPondCare(member, now)
  assert.equal(emptyCheck.pond.lastAutoAt, now)
  assert.equal(emptyCheck.pond.revision, 0)
  const stocked = stock(emptyCheck).save
  assert.equal(autoPondCare(stocked, now + minute), stocked)

  const at = now + 239 * minute
  const checked = autoPondCare(stocked, at)
  assert.equal(checked.pond.lastAutoAt, at)
  assert.equal(checked.pond.revision, stocked.pond.revision)
  assert.equal(checked.coins, stocked.coins)
  assert.equal(checked.workCareLog, stocked.workCareLog)
  const reloaded = JSON.parse(JSON.stringify(checked))
  assert.ok(validPond(reloaded.pond))
  assert.equal(autoPondCare(reloaded, now + 4 * hour), reloaded)
  assert.equal(autoPondCare(reloaded, at + 5 * minute - 1), reloaded)
  const harvested = autoPondCare(reloaded, at + 5 * minute)
  assert.equal(harvested.pond.harvested, 1)
  assert.equal(harvested.pond.fish.length, 0)
  assert.equal(harvested.pond.lastAutoAt, at + 5 * minute)
})

test('two hours away settle pond growth and feed once when returning, independently from activity care', () => {
  const stocked = stock(pet()).save
  const member = { ...stocked,
    workAuto: { enabled: false, selfCare: false, below: 200, since: now, until: now + 6 * hour,
      care: { ...defaultCompanionCare(), fish: true, fishFeed: true } },
  }
  const at = now + 2 * hour
  const elapsed = settleCare(member, at)
  assert.equal(elapsed.pond.fish[0].feedings, 0)
  assert.equal(elapsed.coins, member.coins)
  const returned = autoPondCare(elapsed, at)
  assert.equal(returned.pond.fish[0].feedings, 1)
  assert.equal(returned.coins, member.coins - 10)
  assert.equal(returned.pond.harvested, 0)
  assert.equal(pondFishView(returned.pond.fish[0], returned.pond, at).remaining, hour)
  assert.equal(autoPondCare(returned, at), returned)
})

test('an automatic mastery milestone survives reload and is acknowledged only once', () => {
  const stocked = stock(pet()).save
  stocked.pond.harvested = 999
  const member = { ...stocked, workAuto: { enabled: false, below: 200, since: now, until: now + 8 * hour,
    care: { ...defaultCompanionCare(), fish: true } } }
  const returned = autoPondCare(member, now + 4 * hour)
  assert.equal(returned.pond.harvested, 1000)
  assert.equal(returned.pond.autoMaster, 1)
  assert.ok(validPond(returned.pond))
  const recalled = JSON.parse(JSON.stringify(returned))
  assert.equal(takePondMaster(recalled, 2), undefined)
  const acknowledged = takePondMaster(recalled, 1)
  assert.equal(acknowledged.pond.harvested, 1000)
  assert.equal(takePondMaster(acknowledged, 1), undefined)
})

test('shoreline models follow the original sex and level bands', () => {
  assert.deepEqual([1, 4, 5, 7, 8, 20].map(level => pondModel('blue', level)), ['112', '112', '122', '122', '102', '102'])
  assert.deepEqual([4, 5, 8].map(level => pondModel('violet', level)), ['113', '123', '103'])
})
