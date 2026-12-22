import assert from 'node:assert/strict'
import test from 'node:test'
import { createCareSave, readCareSave, writeCareSave } from '../src/classic-care.ts'
import { autoFarmCare, farmCrops, farmNews, farmPlotHazards, farmPlotView, farmState, farmWeather, settleFarm, updateFarm, validFarm } from '../src/classic-farm.ts'
import { careLogText, defaultCompanionCare } from '../src/classic-companion-care.ts'

const now = Date.parse('2026-12-14T10:00:00+08:00')
const hour = 3_600_000
const base = () => createCareSave('农场回归', 'violet', now)
const run = (save, request, at = now, random = () => 0.99) =>
  updateFarm(save, { ...request, revision: farmState(save).revision }, at, random)
const buy = (save, id, quantity = 1, at = now) => run(save, { action: 'buy', id, quantity }, at)
const plot = (save, mode, index, at = now, id) => run(save, { action: 'plot', mode, index, id }, at)
const batch = (save, mode, at = now, id) => run(save, { action: 'batch', mode, id }, at)

test('farm seed ranks, wallet gates, chronological reclamation and bulk seed fallback', () => {
  assert.equal(farmCrops.length, 20)
  assert.equal(farmState(base()).plots.filter(plot => plot.open).length, 6)
  assert.match(buy(base(), 'carrot').error, /2 级/)
  assert.match(buy(base(), 'radish', 200).error, /元宝不足/)
  assert.match(buy(base(), 'radish', 0).error, /数量/)
  const seeds = buy(buy(base(), 'radish', 2).save, 'grape').save
  assert.equal(seeds.coins, 4770)
  assert.match(plot(seeds, 'plant', 6, now, 'radish').error, /田块/)
  const { save: planted, plots } = batch(seeds, 'plant', now, 'grape')
  assert.deepEqual(plots, [0, 1, 2])
  assert.deepEqual(planted.farm.bag, {})
  assert.deepEqual(planted.farm.plots.slice(0, 3).map(plot => plot.crop.id), ['grape', 'radish', 'radish'])
  assert.match(plot(planted, 'reclaim', 6).error, /10000/)
  assert.match(plot({ ...planted, coins: 12000 }, 'reclaim', 7).error, /顺序/)
  const reclaimed = plot({ ...planted, coins: 12000 }, 'reclaim', 6).save
  assert.equal(reclaimed.coins, 2000)
  assert.equal(reclaimed.farm.plots.filter(plot => plot.open).length, 7)
  assert.ok(validFarm(reclaimed.farm))
})

test('ripe return batches only mature land, persists yield, avoids duplicate harvest and supports both sales', () => {
  const seeds = buy(buy(base(), 'radish', 2).save, 'apple').save
  const planted = batch(seeds, 'plant').save
  assert.equal(farmPlotView(planted.farm.plots[0], now + 5 * hour).stage, '发芽')
  assert.match(batch(planted, 'harvest', now + 14 * hour - 1).error, /没有成熟/)
  const at = now + 14 * hour
  const quote = { action: 'batch', mode: 'harvest', revision: planted.farm.revision }
  const { save: harvested, plots } = updateFarm(planted, quote, at, () => 0.99)
  assert.deepEqual(plots, [0, 1])
  assert.deepEqual(harvested.farm.barn, { radish: 52 })
  assert.equal(harvested.farm.plots[0].crop.harvested, true)
  assert.equal(harvested.farm.exp, 21)
  assert.equal(harvested.coins, planted.coins)
  assert.match(updateFarm(harvested, quote, at).error, /农场已更新/)
  const nextSeeds = buy(harvested, 'radish', 1, at).save
  assert.equal(batch(nextSeeds, 'plant', at).plots[0], 3)
  const nextCrop = plot(nextSeeds, 'plant', 0, at, 'radish').save
  assert.equal(nextCrop.farm.plots[0].crop.plantedAt, at)
  assert.equal(nextCrop.farm.plots[0].crop.harvested, undefined)
  const cleared = batch(harvested, 'clear', at).save
  assert.equal(cleared.farm.plots[0].crop, undefined)
  assert.equal(cleared.farm.plots[2].crop.id, 'apple')
  const sold = run(cleared, { action: 'sell', id: 'radish', quantity: 2 }, at).save
  assert.equal(sold.coins, cleared.coins + 36)
  assert.equal(sold.farm.barn.radish, 50)
  assert.match(run(sold, { action: 'sell', id: 'radish', quantity: 51 }, at).error, /库存/)
  const final = run(sold, { action: 'sellAll' }, at).save
  assert.equal(final.coins, sold.coins + 900)
  assert.deepEqual(final.farm.barn, {})
})

test('three hazards reduce yield once, manual care awards experience, and fertilizer packs split into seven units', () => {
  const seed = buy({ ...base(), coins: 10000 }, 'radish').save
  const supply = buy(seed, 'rapid-pack').save
  assert.equal(supply.farm.bag.rapid, 7)
  const sown = plot(supply, 'plant', 0, now, 'radish').save
  const at = now + hour
  const sprayed = updateFarm(sown, { action: 'plot', mode: 'water', index: 0, revision: sown.farm.revision }, at, () => 0).save
  assert.deepEqual(sprayed.farm.plots[0].crop.hazards, ['weeds', 'insects'])
  assert.equal(sprayed.farm.exp, 3)
  const cared = batch(sprayed, 'care', at).save
  assert.equal(cared.farm.exp, 7)
  assert.deepEqual(cared.farm.plots[0].crop.hazards, [])
  const fertilized = plot(cared, 'fertilize', 0, at, 'rapid').save
  assert.equal(fertilized.farm.bag.rapid, 6)
  assert.equal(farmPlotView(fertilized.farm.plots[0], at).remaining, 8 * hour)
  const mature = now + 14 * hour
  const damaged = batch(sown, 'harvest', mature)
  const offline = run(sown, { action: 'batch', mode: 'harvest' }, mature, () => 0).save
  const stressed = run(sprayed, { action: 'batch', mode: 'harvest' }, mature, () => 0).save
  assert.equal(damaged.save.farm.barn.radish, 26)
  assert.equal(offline.farm.barn.radish, 21)
  assert.equal(stressed.farm.barn.radish, 17)
  const frozen = settleFarm(fertilized, now + 14 * hour)
  assert.ok(frozen.farm.plots[0].crop.yield > 0)
  assert.equal(settleFarm(frozen, now + 20 * hour), frozen)
  assert.equal(settleFarm(frozen, now), frozen)
})

test('farm sales use the same difficulty for single, bulk and previously quoted income', () => {
  const stocked = buy({ ...base(), workDifficulty: 'standard' }, 'radish').save
  stocked.farm.barn = { radish: 10, grape: 1 }
  assert.match(run(stocked, { action: 'sell', id: 'radish', quantity: 10, expectedIncome: 180 }).error, /金额已变化/)
  const taken = run(stocked, { action: 'sell', id: 'radish', quantity: 10, expectedIncome: 72 }).save
  assert.equal(taken.coins, stocked.coins + 72)
  assert.deepEqual(taken.farm.barn, { grape: 1 })
  const cleared = run(stocked, { action: 'sellAll', expectedIncome: 79 }).save
  assert.equal(cleared.coins, stocked.coins + 79)
  assert.deepEqual(cleared.farm.barn, {})
})

test('dry land survives harvest, clearing and a new crop and can be watered without a crop', () => {
  const t = now + 14 * hour
  const supply = buy(base(), 'radish', 2).save
  const sown = plot(supply, 'plant', 0, now, 'radish').save
  // Saves from before dry soil was split out recorded it on the crop.
  sown.farm.plots[0].crop.hazards = ['dry']
  const ripe = run(sown, { action: 'plot', mode: 'harvest', index: 0 }, t, () => 0).save
  assert.equal(ripe.farm.barn.radish, 19)
  assert.deepEqual(farmPlotHazards(ripe.farm.plots[0]), ['dry'])
  const cleared = plot(ripe, 'clear', 0, t).save
  assert.equal(cleared.farm.plots[0].dry, true)
  const seeded = plot(cleared, 'plant', 0, t, 'radish').save
  assert.deepEqual(farmPlotHazards(seeded.farm.plots[0]), ['dry'])
  const watered = plot(cleared, 'water', 0, t).save
  assert.deepEqual(farmPlotHazards(watered.farm.plots[0]), [])
  assert.equal(watered.farm.exp, cleared.farm.exp + 2)
  const member = { ...sown, workAuto: { enabled: false, below: 200, since: now, until: t + hour,
    care: { ...defaultCompanionCare(), farm: true } } }
  const handled = autoFarmCare(member, t)
  assert.equal(handled.workCareLog[0].cared, 1)
  assert.equal(handled.farm.exp, watered.farm.exp)
  assert.deepEqual(farmPlotHazards(handled.farm.plots[0]), [])
})

test('farm weather uses Beijing daytime boundaries and is stable across a day', () => {
  const start = Date.parse('2026-12-14T07:00:00+08:00')
  assert.equal(farmWeather(start - 1), 'night')
  assert.ok(['sun', 'rain'].includes(farmWeather(start)))
  assert.equal(farmWeather(start + 10 * hour), farmWeather(start))
  assert.equal(farmWeather(start + 11 * hour), 'night')
})

test('farm and companion log round trip, and automatic harvest, clear, care and planting run once', t => {
  t.mock.method(Math, 'random', () => 0.99)
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const storage = new Map()
  Object.defineProperty(globalThis, 'localStorage', { configurable: true,
    value: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) } })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else delete globalThis.localStorage
  })
  writeCareSave(base())
  assert.equal(readCareSave().farm, undefined)
  const start = buy(buy(base(), 'radish', 2).save, 'apple').save
  const planted = plot(start, 'plant', 0, now, 'radish').save
  const at = now + 14 * hour
  const running = { ...planted, workAuto: { enabled: false, below: 200, since: now, until: now + 20 * hour,
    care: { ...defaultCompanionCare(), farm: true } } }
  const settled = autoFarmCare(running, at)
  assert.equal(settled.coins, running.coins)
  assert.equal(settled.farm.plots[0].crop.plantedAt, at)
  assert.equal(settled.farm.plots[1].crop.id, 'apple')
  assert.ok(settled.farm.barn.radish > 0)
  assert.match(careLogText(settled.workCareLog[0]), /收获 1 块地.+清理 1 块地.+播种 2 块地/)
  writeCareSave(settled)
  const reloaded = readCareSave()
  assert.deepEqual(reloaded.farm, JSON.parse(JSON.stringify(settled.farm)))
  assert.equal(autoFarmCare(reloaded, at + 4 * 60_000), reloaded)
  const checked = autoFarmCare(reloaded, at + 5 * 60_000)
  assert.equal(checked.farm.lastAutoAt, at + 5 * 60_000)
  assert.equal(checked.workCareLog.length, 1)
})

test('room reminders report new ripe or stressed plots and remember the last notice across reload', () => {
  const seeds = buy(buy(base(), 'radish').save, 'apple').save
  const planted = batch(seeds, 'plant').save
  const ripeAt = now + 14 * hour
  const { save: watered } = updateFarm(planted, { action: 'plot', mode: 'water', index: 1, revision: planted.farm.revision }, ripeAt, () => 0)
  const first = farmNews(watered, ripeAt)
  assert.equal(first.ripe, 1)
  assert.equal(first.stressed, 1)
  assert.ok(validFarm(first.save.farm))
  const reloaded = JSON.parse(JSON.stringify(first.save))
  assert.equal(farmNews(reloaded, ripeAt + hour), undefined)
  assert.equal(farmNews({ ...reloaded, pausedAt: ripeAt }, now + 20 * hour), undefined)
  assert.equal(farmNews(reloaded, now + 20 * hour).ripe, 2)
})
