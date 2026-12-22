import assert from 'node:assert/strict'
import { test } from 'node:test'
import { goodsById } from '../src/classic-catalog.ts'
import { careNeed, createCareSave, goodsStock, growthPerHour, replacementRequired, replacementText, settleCare, setGrowthPaused, timedGood, useGood } from '../src/classic-care.ts'
import { treat } from '../src/classic-health.ts'
import { purchaseGoods } from '../src/classic-shop.ts'

const now = 1_767_000_000_000
const fresh = () => createCareSave('蓝蓝', 'blue', now)

test('cart checks funds and every item before writing stock', () => {
  const save = fresh()
  const invalid = purchaseGoods(save, [{ id: '102020003', quantity: 2 }, { id: 't0002', quantity: 1 }])
  assert.deepEqual(invalid, { ok: false, error: goodsById.get('t0002').name + ' · 需要 Lv. 5' })
  assert.equal(save.coins, 5000)
  assert.equal(save.inventory['102020003'], undefined)
  const price = purchaseGoods({ ...save, coins: 5 }, [{ id: '102020003', quantity: 2 }])
  assert.deepEqual(price, { ok: false, error: '元宝不足，还差 5 元宝。' })
  const member = purchaseGoods(save, [{ id: '102010074', quantity: 1 }])
  assert.equal(member.ok, false)
  assert.match(member.error, /粉钻/)
})

test('mixed checkout aggregates lines and keeps medicine in the medicine bag', () => {
  const result = purchaseGoods(fresh(), [
    { id: '102020003', quantity: 1 }, { id: '102020003', quantity: 2 }, { id: '10001', quantity: 1 },
  ])
  assert.equal(result.ok, true)
  assert.equal(result.total, 65)
  assert.equal(result.count, 4)
  assert.equal(result.save.coins, 4935)
  assert.equal(result.save.inventory['102020003'], 3)
  assert.equal(result.save.inventory['10001'], undefined)
  assert.equal(goodsStock(result.save, goodsById.get('10001')), 1)
})

test('purchased medicine and the existing diagnosis share the same stock', () => {
  const saved = purchaseGoods({ ...fresh(), health: 4, illness: 1, diagnosed: true }, [{ id: '10001', quantity: 1 }]).save
  const healed = treat(saved, '10001', true)
  assert.equal(healed.health, 5)
  assert.equal(healed.medicine['10001'], 0)
  assert.equal(healed.coins, 4950)
  assert.equal(treat(healed, '10001', false), undefined)
})

test('restorative items use their effects, and timed goods replace within their own category', () => {
  const save = { ...fresh(), satiety: 1040, growth: 1150 }
  const purchased = purchaseGoods(save, [{ id: '102010001', quantity: 1 }, { id: 'b0000001', quantity: 1 }]).save
  const fed = useGood(purchased, goodsById.get('102010001'), now)
  assert.equal(fed.satiety, 1140)
  assert.equal(fed.inventory['102010001'], 3)
  const dressed = useGood(fed, goodsById.get('b0000001'), now + 12_000)
  assert.equal(timedGood(dressed, 'background', now), undefined)
  assert.equal(timedGood(dressed, 'background', now + 60_000)?.id, 'b0000001')
  assert.equal(growthPerHour(dressed.mood, dressed, now + 60_000), 85)
  assert.equal(timedGood(dressed, 'background', now + 61 * 60_000), undefined)
  const reset = useGood({ ...dressed, inventory: { ...dressed.inventory, b0000000: 1 } }, goodsById.get('b0000000'), now + 60_000)
  assert.equal(timedGood(reset, 'background', now + 80_000)?.id, 'b0000000')
  assert.equal(growthPerHour(reset.mood, reset, now + 80_000), 80)
})

test('timed effects mark expiry once and credit only the fraction of a minute they were active', t => {
  t.mock.method(Math, 'random', () => .99)
  const effect = { id: 'b0000001', since: now, until: now + 40_000 }
  const save = { ...fresh(), timed: { background: effect } }
  assert.equal(settleCare(save, now + 39_999), save)
  const expired = settleCare(save, now + 40_000)
  assert.equal(expired.timed.background.expired, true)
  assert.equal(timedGood(expired, 'background', now + 40_000), undefined)
  assert.equal(settleCare(expired, now + 41_000), expired)
  const first = 80 / 60 + 5 * 40_000 / 3_600_000
  assert.equal(settleCare(expired, now + 60_000).growth, first)
  assert.equal(settleCare(expired, now + 120_000).growth, first + 80 / 60)
})

test('replacement settles old and new slices exactly once even after reloading', t => {
  t.mock.method(Math, 'random', () => .99)
  const initial = { ...fresh(), inventory: { b0000001: 1, b0000016: 1 } }
  const first = useGood(initial, goodsById.get('b0000001'), now)
  const second = useGood(settleCare(first, now + 30_000), goodsById.get('b0000016'), now + 30_000)
  const reloaded = JSON.parse(JSON.stringify(second))
  const settled = settleCare(reloaded, now + 60_000)
  assert.ok(Math.abs(settled.growth - (85 + 90) / 120) < 1e-12)
  assert.equal(settled.pendingGrowthWindows, undefined)
  assert.equal(settleCare(settled, now + 60_000), settled)
  assert.ok(Math.abs(settleCare(settled, now + 120_000).growth - (85 + 90) / 120 - 90 / 60) < 1e-12)
})

test('time-limited bonuses exclude the pause and preserve the active part before pausing', t => {
  t.mock.method(Math, 'random', () => .99)
  const initial = { ...fresh(), timed: { background: { id: 'b0000001', since: now, until: now + 60_000 } } }
  const paused = setGrowthPaused(initial, true, now + 30_000)
  const resumed = setGrowthPaused(paused, false, now + 120_000)
  assert.equal(timedGood(resumed, 'background', now + 120_000), undefined)
  const settled = settleCare(resumed, now + 150_000)
  assert.ok(Math.abs(settled.growth - (85 + 80) / 120) < 1e-12)
})

test('pet need prompts use the same priority and boundaries across state changes', () => {
  const initial = { ...fresh(), satiety: 299, cleanliness: 299, coins: 199 }
  assert.equal(careNeed(initial), 'hungry')
  assert.equal(careNeed({ ...initial, satiety: 300 }), 'dirty')
  assert.equal(careNeed({ ...initial, satiety: 300, cleanliness: 300 }), 'poor')
  assert.equal(careNeed({ ...initial, satiety: 300, cleanliness: 300, coins: 200 }), undefined)
})

test('replacement approval applies to the exact active effect and naturally expires', () => {
  const initial = { id: '102010075', since: now - 1_000, until: now + 1_000 }
  const save = { ...fresh(), timed: { food: initial } }
  const good = goodsById.get('102010077')
  assert.deepEqual(replacementRequired(save, good, now), initial)
  assert.equal(replacementRequired(save, good, now, initial), undefined)
  assert.equal(replacementRequired(save, good, now + 1_000, initial), undefined)
  assert.match(replacementText(save, good, now + 1_000, initial), /原效果已结束/)
  const renewed = { ...initial, since: now, until: now + 2_000 }
  assert.deepEqual(replacementRequired({ ...save, timed: { food: renewed } }, good, now, initial), renewed)
})

test('attribute goods use the requested quantity atomically and respect current stock and caps', () => {
  const pet = { ...fresh(), growth: 500, coins: 25, inventory: { ...fresh().inventory, growthCut: 3, ybCut: 3 } }
  const pills = goodsById.get('growthCut')
  assert.equal(useGood(pet, pills, now, 4), undefined)
  assert.equal(useGood(pet, pills, now, 1.5), undefined)
  assert.equal(useGood(pet, pills, now, 0), undefined)
  assert.equal(useGood(pet, pills, now, Number.MAX_SAFE_INTEGER + 1), undefined)
  assert.equal(useGood(pet, goodsById.get('10013006'), now, 2), undefined)
  const used = useGood(pet, pills, now, 2)
  assert.equal(used.inventory.growthCut, 1)
  assert.equal(used.growth, 0)
  assert.equal(pet.growth, 500)
  assert.equal(pet.inventory.growthCut, 3)
  const charged = useGood(used, goodsById.get('ybCut'), now, 2)
  assert.equal(charged.coins, 0)
  assert.equal(charged.inventory.ybCut, 1)
})

test('using health-reducing goods ends an ongoing lesson when emergency care becomes necessary', () => {
  const pet = { ...fresh(), health: 2, inventory: { health: 2 }, lesson: { subject: 'chinese', startedAt: now, minutesDone: 1 } }
  const used = useGood(pet, goodsById.get('health'), now + 60_000, 2)
  assert.equal(used.health, 0)
  assert.equal(used.inventory.health, 0)
  assert.equal(used.lesson, undefined)
  assert.deepEqual(used.lessonResult, { subject: 'chinese', endedAt: now + 60_000, status: 'health' })
})
