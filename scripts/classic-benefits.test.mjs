import assert from 'node:assert/strict'
import test from 'node:test'
import { careShortcuts, companionExam, createCareSave, growthPerHour, onlineDayStart, petLuck, recordOnline,
  settleCare, setGrowthPaused, readCareSave, writeCareSave, useGood } from '../src/classic-care.ts'
import { studyResultText, schools, earnedDiplomas } from '../src/classic-study.ts'
import { careLogText, defaultCompanionCare, selectCompanionSupply, validCompanionCare } from '../src/classic-companion-care.ts'
import { catalog, goodsById } from '../src/classic-catalog.ts'
import { openPinkDiamond, pinkQuote, pinkStatus, validPinkDiamond } from '../src/classic-pink-diamond.ts'
import { purchaseGoods, shopPrice } from '../src/classic-shop.ts'
import { claimSignin, signinQuote, signinPools, signinStatus, validSignin } from '../src/classic-signin.ts'

const dawn = Date.parse('2026-12-18T06:00:00+08:00')
const minute = 60_000
const day = 1440 * minute
const fresh = () => ({ ...createCareSave('圆圆', 'violet', dawn), diamonds: 40 })
const subscribe = (save, now) => openPinkDiamond(save, pinkQuote(save, 1, now), now).save
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' != ' + b)

const auto = (care, until = dawn + day) => ({
  since: dawn, until, enabled: false, below: 200, care: { ...defaultCompanionCare(), ...care },
})

test('home care is opt-in, observes pause and expiry, and applies at most one item per care minute', t => {
  t.mock.method(Math, 'random', () => .6)
  const low = { ...fresh(), satiety: 300, cleanliness: 400, mood: 20, workAuto: auto({}) }
  assert.deepEqual(settleCare(low, dawn + minute).inventory, low.inventory)
  const enabled = { ...low, workAuto: auto({ homeCare: true }) }
  const cared = settleCare(enabled, dawn + minute)
  assert.equal(cared.workCareLog.length, 1)
  assert.match(careLogText(cared.workCareLog[0]), /在小屋.*冰淇淋/)
  assert.equal(cared.inventory['10013006'], 1)
  assert.equal(cared.cleanliness, 397.5)
  assert.equal(cared.mood, low.mood - 1.5 + 20)
  assert.deepEqual(settleCare(cared, dawn + minute), cared)
  assert.deepEqual(settleCare({ ...enabled, pausedAt: dawn }, dawn + day).inventory, low.inventory)
  assert.deepEqual(settleCare({ ...enabled, workAuto: auto({ homeCare: true }, dawn + minute) }, dawn + minute).inventory, low.inventory)
  assert.equal(validCompanionCare({ ...enabled.workAuto.care, homeCare: 1 }), false)
  const idle = settleCare({ ...enabled, mood: 0 }, dawn + minute)
  assert.equal(idle.growth, 0)
  assert.ok(idle.mood > 0)
})

test('care shortcuts put in-stock items first even after many previous purchases', () => {
  const inventory = Object.fromEntries(catalog.filter(g => g.category === 'food').map(g => [g.id, 0]))
  const last = Object.keys(inventory).slice(-3)
  for (const id of last) inventory[id] = 1
  const shortcuts = careShortcuts(inventory, 'food')
  assert.equal(shortcuts.length, 3)
  assert.deepEqual(new Set(shortcuts.map(good => good.id)), new Set(last))
  assert.equal(careShortcuts({}, 'food').length, 2)
})

test('automatic and manual care award the same mood for each kind of supply', t => {
  t.mock.method(Math, 'random', () => .6)
  for (const id of ['10013006', '10021008', 't0002']) {
    const base = { ...fresh(), satiety: 350, cleanliness: 350, mood: 170, inventory: { [id]: 1 } }
    const manual = useGood(settleCare(base, dawn + minute), goodsById.get(id), dawn + minute)
    const assisted = settleCare({ ...base, workAuto: auto({ homeCare: true }) }, dawn + minute)
    assert.equal(assisted.mood, manual.mood)
    assert.equal(assisted.inventory[id], 0)
    assert.equal(assisted.workCareLog.length, 1)
  }
})

test('a clock rollback cannot reopen a budget and the day boundary ignores the device time zone', t => {
  t.mock.method(Math, 'random', () => .6)
  const old = process.env.TZ
  t.after(() => { if (old === undefined) delete process.env.TZ; else process.env.TZ = old })
  for (const zone of ['Asia/Shanghai', 'America/New_York', 'UTC']) {
    process.env.TZ = zone
    const now = dawn + 2 * minute
    assert.equal(onlineDayStart(now), dawn)
    const online = recordOnline(fresh(), dawn - minute, now)
    assert.equal(online.online.todayMs, 2 * minute)
    assert.equal(signinStatus(online, now).online, 2 * minute)
    const state = { ...fresh(), satiety: 200, inventory: {}, workAuto: auto({ homeCare: true, restock: true, budget: 5 }),
      workCareSpend: { day: dawn + day, coins: 5 } }
    const settled = settleCare(state, now)
    assert.equal(settled.coins, state.coins)
    assert.deepEqual(settled.workCareSpend, state.workCareSpend)
  }
})

test('long absences preserve the 24h cap and reloading never repeats an elapsed period', t => {
  t.mock.method(Math, 'random', () => .9)
  const base = { ...fresh(), growth: 1e6, satiety: 8000, cleanliness: 8000 }
  const after = settleCare(base, dawn + 30 * day)
  assert.equal(after.satiety, 8000 - 1440 * 2.5)
  assert.equal(after.settledAt, dawn + 30 * day)
  assert.equal(after.mood, 0)
  assert.equal(settleCare(after, dawn + 30 * day + minute).growth, after.growth)
  const restored = JSON.parse(JSON.stringify(after))
  assert.equal(settleCare(restored, after.settledAt), restored)
})

test('corrupt and empty saves are distinct from no save, and a bad write retains the last playable snapshot', t => {
  const old = globalThis.localStorage
  let raw = null
  globalThis.localStorage = { getItem: () => raw, setItem: (_, value) => { raw = value } }
  t.after(() => { if (old) globalThis.localStorage = old; else delete globalThis.localStorage })
  assert.equal(readCareSave(), undefined)
  for (raw of ['', '{', 'null', '{}']) assert.throws(readCareSave, /无法读取/)
  const pet = { ...fresh(), charm: 1e12 }
  writeCareSave(pet)
  const valid = raw
  assert.throws(() => writeCareSave({ ...pet, coins: -3 }))
  assert.equal(raw, valid)
  writeCareSave(useGood(pet, goodsById.get('10013006'), dawn))
  assert.equal(readCareSave().charm, 1e12)
  assert.equal(readCareSave().inventory['10013006'], 1)
})

test('study care and automatic promotion save the correct completed course, gain, inventory and diploma once', t => {
  t.mock.method(Math, 'random', () => .6)
  const prior = globalThis.localStorage
  let raw
  globalThis.localStorage = { setItem: (_, value) => { raw = value }, getItem: () => raw }
  t.after(() => { if (prior) globalThis.localStorage = prior; else delete globalThis.localStorage })
  for (const [index, school] of schools.slice(0, 4).entries()) {
    const last = dawn + school.minutes * minute
    const save = { ...fresh(), workAuto: auto({ homeCare: true, exam: true }), settledAt: last - minute,
      satiety: 300, lessons: { chinese: school.offset + school.lessons - 1 },
      lesson: { subject: 'chinese', startedAt: dawn, minutesDone: school.minutes - 1 } }
    const promoted = settleCare(save, last)
    assert.equal(promoted.intelligence, save.intelligence + school.gain)
    assert.equal(promoted.lessons.chinese, schools[index + 1].offset)
    assert.deepEqual(earnedDiplomas(promoted), [{ subject: 'chinese', title: school.label + '语文' }])
    assert.match(studyResultText(promoted), new RegExp(school.label + '语文.*' + school.gain + '.*升入'))
    assert.match(careLogText(promoted.workCareLog[0]), /语文考试通过/)
    assert.match(careLogText(promoted.workCareLog[1]), /学习时/)
    writeCareSave(promoted)
    const restored = settleCare(readCareSave(), last)
    assert.equal(restored.lessons.chinese, promoted.lessons.chinese)
    assert.equal(restored.workCareLog.length, 2)
    assert.equal(companionExam(restored, 'chinese', last), undefined)
    const manual = settleCare({ ...save, workAuto: auto({}) }, last)
    assert.match(studyResultText(manual), /等待升学考试/)
    assert.equal(companionExam({ ...manual, health: 4, workAuto: save.workAuto }, 'chinese', last), undefined)
    assert.equal(companionExam({ ...manual, workAuto: auto({ exam: true }, last) }, 'chinese', last), undefined)
  }
})

test('pink shop prices cover all listed items and expired or stale baskets cannot spend money', () => {
  const buyer = { ...subscribe(fresh(), dawn), growth: 1e9, coins: 1e8 }
  const listed = catalog.filter(good => good.price !== undefined)
  assert.equal(listed.filter(good => good.member).length, 14)
  for (const good of listed) {
    const unitPrice = Math.round(good.price * .8)
    assert.equal(shopPrice(good, true), unitPrice)
    const order = [{ id: good.id, quantity: 3, unitPrice }]
    const result = purchaseGoods(buyer, order, dawn)
    assert.equal(result.total, unitPrice * 3, good.name)
    assert.equal(result.save.coins, buyer.coins - result.total)
    if (good.member || good.price !== unitPrice) assert.equal(purchaseGoods(buyer, order, buyer.pinkDiamond.until).ok, false)
  }
  const mixed = [{ id: '102010001', quantity: 2 }, { id: '102010074', quantity: 1 }]
  assert.equal(purchaseGoods(buyer, mixed, dawn).total, 488)
  assert.equal(purchaseGoods(buyer, mixed, buyer.pinkDiamond.until).ok, false)
  assert.equal(buyer.inventory['102010001'], 3)
})

test('pink rebuy uses rounded unit prices and respects the actual remaining daily budget', () => {
  const settings = { ...defaultCompanionCare(), restock: true, budget: 10 }
  const hungry = { ...fresh(), inventory: {}, satiety: 0 }
  const supply = selectCompanionSupply(hungry, settings, 1100, 1, 6, true)
  assert.equal(supply.cost, 4)
  assert.equal(supply.good.id, '102010001')
  assert.equal(selectCompanionSupply(hungry, settings, 1100, 1, 6, false), undefined)
  assert.equal(selectCompanionSupply(hungry, settings, 1100, 1, 7, true), undefined)
})

test('the final fraction of mood uses only the flat reference rate even with every growth bonus', t => {
  t.mock.method(Math, 'random', () => .6)
  const item = catalog.find(good => good.category === 'food' && good.growth > 0)
  const boosted = {
    ...subscribe(fresh(), dawn), workAuto: auto({}),
    timed: { food: { id: item.id, since: dawn, until: dawn + minute * 2 } },
  }
  for (const mood of [0, .75, 1.5]) {
    const first = settleCare({ ...boosted, mood }, dawn + minute)
    near(first.growth, 10 / 60 * (mood / 1.5))
    near(settleCare(first, dawn + minute * 2).growth, first.growth)
  }
  const positive = settleCare({ ...boosted, mood: 1.51 }, dawn + minute)
  near(positive.growth, (40 + 10 + item.growth) * 1.1 / 60)
})

test('pink care growth and luck use the actual membership window including renewal, pause and expiry', () => {
  const member = subscribe(fresh(), dawn + minute / 2)
  assert.equal(pinkStatus(member, dawn).active, false)
  assert.equal(validPinkDiamond(member.pinkDiamond), true)
  assert.equal(growthPerHour(1000, member, dawn + minute), 90)
  assert.equal(petLuck(member, dawn + minute), 3)
  assert.equal(petLuck(member, dawn + 5 * day), 5)
  near(settleCare(member, dawn + minute).growth, 85 / 60)
  const renewed = subscribe(member, dawn + 45_000)
  near(settleCare(renewed, dawn + minute).growth, 85 / 60)
  near(settleCare({ ...member, workAuto: { since: dawn, until: dawn + minute } }, dawn + minute).growth, 85 * 1.1 / 60)
  const end = member.pinkDiamond.until
  const last = { ...member, settledAt: end - 30_000 }
  near(settleCare(last, end + 30_000).growth, 85 / 60)
  near(settleCare(subscribe(last, end + 15_000), end + 30_000).growth, 87.5 / 60)
  const paused = setGrowthPaused(last, true, end - 10_000)
  const resumed = setGrowthPaused(paused, false, end + minute)
  near(settleCare(resumed, end + minute + 40_000).growth, (80 + 10 / 3) / 60)
  assert.equal(petLuck(member, end), 1)
  assert.equal(growthPerHour(1000, member, end), 80)
})

test('a pink second draw handles 000, duplicate requests, old first draws, and 06:00', () => {
  const pet = subscribe(fresh(), dawn)
  const first = signinQuote(pet, 'growth', dawn)
  const won = claimSignin(pet, first, dawn, () => .99).save
  assert.ok(claimSignin(won, first, dawn).error)
  const second = signinQuote(won, 'growth', dawn)
  const zero = claimSignin(won, second, dawn, () => 0)
  assert.equal(signinStatus(zero.save, dawn).draws, 1)
  const twice = claimSignin(zero.save, second, dawn, () => .5).save
  assert.equal(twice.inventory.growth, 599 + Number(twice.signin.extraGrowthDigits))
  assert.equal(validSignin(twice.signin), true)
  assert.equal(validSignin({ ...twice.signin, growthDigits: undefined }), false)
  assert.ok(claimSignin(twice, signinQuote(twice, 'growth', dawn), dawn).error)
  assert.equal(signinStatus(twice, dawn + day).draws, 0)
  const legacy = claimSignin(fresh(), signinQuote(fresh(), 'growth', dawn), dawn, () => .5).save
  const upgrade = subscribe(legacy, dawn + minute)
  assert.equal(claimSignin(upgrade, signinQuote(upgrade, 'growth', dawn + minute), dawn + minute, () => .5).save.signin.history.length, 2)
})

test('pink online gift draws two items from one tier, stacking duplicates with only one charge', () => {
  const at = dawn + 20 * minute
  const ready = { ...subscribe(fresh(), dawn), online: { through: at, todayMs: 20 * minute, totalMs: 20 * minute, signinDay: dawn, signinTodayMs: 20 * minute } }
  const quote = signinQuote(ready, 'online', at)
  const result = claimSignin(ready, quote, at, () => .001)
  assert.equal(result.receipt.goods.length, 2)
  const id = result.receipt.goods[0].id
  assert.ok(signinPools[0].some(good => good.id === id))
  const bag = goodsById.get(id).category === 'medicine' ? 'medicine' : 'inventory'
  assert.equal(result.save[bag][id], (ready[bag][id] ?? 0) + 2)
  assert.equal(result.save.coins, ready.coins)
  assert.equal(validSignin(result.save.signin), true)
  assert.ok(claimSignin(result.save, quote, at).error)
  assert.ok(claimSignin({ ...ready, pinkDiamond: undefined }, quote, at).error)
})
