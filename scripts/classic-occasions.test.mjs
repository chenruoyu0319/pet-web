import assert from 'node:assert/strict'
import test from 'node:test'
import { petDay, timeGreeting } from '../src/classic-calendar.ts'
import { createCareSave, useGood } from '../src/classic-care.ts'
import { archivePetMails, claimPetMail, claimPetMails, deliverPetMail, deliverWelcomeMail, settleMailboxClaim, validMailbox } from '../src/classic-mail.ts'
import { travelPhotos } from '../src/classic-travel.ts'
import { catalog, goodsById, goodsFile } from '../src/classic-catalog.ts'

test('local dates supply time-of-day, lunar festival and solar-term greetings', async () => {
  assert.match(timeGreeting(new Date(2026, 1, 17, 6)), /天刚亮/)
  assert.match(timeGreeting(new Date(2026, 1, 17, 23)), /夜深/)
  const eve = await petDay(new Date(2026, 1, 16, 12))
  assert.match(eve.greeting, /除夕/)
  const spring = await petDay(new Date(2026, 1, 17, 12))
  assert.equal(spring.holiday, '春节')
  assert.ok(spring.remarks.some(line => line.includes('农历正月初一')))
  assert.match((await petDay(new Date(2026, 11, 22, 12))).greeting, /冬至/)
})

test('birthday and holiday mail coexist, persist one delivery each, and claim once', async () => {
  const bornAt = new Date(2025, 0, 1, 10).getTime()
  const now = new Date(2026, 0, 1, 12)
  const day = await petDay(now)
  const initial = createCareSave('庆典企鹅', 'blue', bornAt)
  const pending = { ...initial, hatching: true }
  assert.equal(deliverPetMail(pending, day, now), pending)
  const delivered = deliverPetMail(initial, day, now)
  assert.deepEqual(delivered.mailbox.map(entry => entry.id), ['holiday-2026-元旦', 'birthday-2026'])
  assert.equal(validMailbox(delivered.mailbox), true)
  assert.equal(deliverPetMail(delivered, day, now), delivered)
  assert.equal(validMailbox([...delivered.mailbox, delivered.mailbox[0]]), false)
  const holiday = delivered.mailbox[0]
  const updated = claimPetMail(delivered, holiday.id)
  assert.equal(updated.coins, initial.coins)
  assert.equal(updated.diamonds ?? 0, initial.diamonds ?? 0)
  assert.equal(updated.inventory.yb, 200)
  assert.ok(updated.inventory.diamond >= 10 && updated.inventory.diamond <= 20)
  assert.equal(new Set(holiday.goods.map(item => item.id)).size, 9)
  assert.deepEqual(holiday.goods.map(item => goodsById.get(item.id).category), ['food', 'food', 'food', 'toy', 'toy', 'clean', 'background', 'nums', 'nums'])
  const background = holiday.goods.find(item => goodsById.get(item.id).category === 'background')
  assert.equal(background.quantity, 1)
  assert.equal(goodsById.get(background.id).price, undefined)
  for (const { id, quantity } of holiday.goods) assert.equal(updated.inventory[id], (initial.inventory[id] ?? 0) + quantity)
  assert.equal(claimPetMail(updated, holiday.id), undefined)
  assert.equal(claimPetMail(updated, 'birthday-2026').inventory.yb, 500)
  const withCoins = useGood(updated, goodsById.get('yb'), now.getTime(), 200)
  const withDiamonds = useGood(withCoins, goodsById.get('diamond'), now.getTime(), updated.inventory.diamond)
  assert.equal(withDiamonds.coins, initial.coins + 200)
  assert.equal(withDiamonds.diamonds, updated.inventory.diamond)
  assert.equal(withDiamonds.inventory.yb, 0)
  assert.equal(withDiamonds.inventory.diamond, 0)
  assert.equal(useGood(withDiamonds, goodsById.get('diamond'), now.getTime()), undefined)
})

test('the adoption date and ordinary days do not generate anniversary mail', async () => {
  const day = new Date(2026, 5, 2, 12)
  const current = createCareSave('新企鹅', 'violet', day.getTime())
  assert.equal(deliverPetMail(current, await petDay(day), day), current)
  const ordinary = new Date(2027, 5, 3, 12)
  assert.equal(deliverPetMail(current, await petDay(ordinary), ordinary), current)
})

test('the post-hatch welcome gift is delivered and claimed once', () => {
  const now = new Date(2026, 5, 2, 12)
  const initial = createCareSave('新企鹅', 'violet', now.getTime())
  const egg = { ...initial, hatching: true }
  assert.equal(deliverWelcomeMail(egg, now), egg)
  const hatched = deliverWelcomeMail(initial, now)
  assert.equal(validMailbox(hatched.mailbox), true)
  assert.equal(hatched.mailbox[0].id, 'welcome')
  assert.equal(hatched.coins, initial.coins)
  assert.equal(deliverWelcomeMail(hatched, now), hatched)
  const claimed = claimPetMail(hatched, 'welcome')
  assert.equal(claimed.coins, initial.coins)
  assert.equal(claimed.inventory.yb, 100)
  assert.equal(claimPetMail(claimed, 'welcome'), undefined)
  assert.equal(deliverWelcomeMail(claimed, now), claimed)
})

test('batch inbox actions preserve pending gifts, award remaining gifts once, and deduplicate deleted mail', async () => {
  const now = new Date(2026, 0, 1, 12)
  const day = await petDay(now)
  const initial = createCareSave('庆典企鹅', 'blue', new Date(2025, 0, 1, 10).getTime())
  const received = deliverWelcomeMail(deliverPetMail(initial, day, now), now)
  assert.equal(received.mailbox.length, 3)
  assert.equal(archivePetMails(received), undefined)
  const oneClaimed = claimPetMail(received, 'welcome')
  const oneArchived = archivePetMails(oneClaimed)
  assert.deepEqual(oneArchived.archivedMailIds, ['welcome'])
  assert.equal(oneArchived.mailbox.length, 2)
  assert.equal(oneArchived.mailbox.every(mail => !mail.claimed), true)
  const allClaimed = claimPetMails(oneArchived)
  assert.equal(allClaimed.coins, initial.coins)
  assert.equal(allClaimed.inventory.yb, 600)
  assert.equal(allClaimed.inventory.diamond, received.mailbox.flatMap(mail => mail.goods).find(item => item.id === 'diamond').quantity)
  const counts = new Map(Object.entries(initial.inventory))
  for (const mail of received.mailbox) {
    for (const { id, quantity } of mail.goods) counts.set(id, (counts.get(id) ?? 0) + quantity)
  }
  assert.deepEqual(allClaimed.inventory, Object.fromEntries(counts))
  assert.equal(claimPetMails(allClaimed), undefined)
  const reloaded = JSON.parse(JSON.stringify(archivePetMails(allClaimed)))
  assert.deepEqual(reloaded.mailbox, [])
  assert.equal(reloaded.archivedMailIds.length, 3)
  assert.equal(deliverWelcomeMail(reloaded, now), reloaded)
  assert.equal(deliverPetMail(reloaded, day, now), reloaded)
})

test('batch receipts show only credited amounts and include marking postcards read', () => {
  const receivedAt = Date.parse('2026-12-14T12:00:00+08:00')
  const cap = Number.MAX_SAFE_INTEGER
  const good = '102010001'
  const photoId = travelPhotos[0].id
  const postcard = { id: 'travel-photo-' + photoId, photoId, title: '旅行明信片', message: '', receivedAt, goods: [], coins: 0, diamonds: 0 }
  const gift = { id: 'welcome', title: '欢迎礼包', message: '', receivedAt, goods: [{ id: good, quantity: 3 }], coins: 100, diamonds: 10 }
  const save = { ...createCareSave('企鹅', 'violet', receivedAt), coins: cap - 1, diamonds: cap,
    inventory: { [good]: cap - 4 }, mailbox: [postcard, gift, { ...gift, id: 'holiday-2026-元旦' }] }
  assert.ok(validMailbox(save.mailbox))
  const result = settleMailboxClaim(save)
  assert.deepEqual(result.rewards, { coins: 1, diamonds: 0, goods: [{ id: good, quantity: 4 }] })
  assert.equal(result.claims.length, 3)
  assert.ok(result.save.mailbox.every(mail => mail.claimed))
  assert.equal(settleMailboxClaim(result.save), undefined)
  assert.equal(settleMailboxClaim(result.save, gift.id), undefined)
  const archived = archivePetMails(result.save)
  assert.deepEqual(archived.mailbox, [])
  assert.ok(archived.archivedMailIds.includes(postcard.id))
  assert.equal(deliverWelcomeMail(archived, new Date(receivedAt)), archived)
})

test('a non-shop food can be drawn, claimed and used without any private artwork', t => {
  const now = new Date(2026, 5, 2, 12)
  const starting = { ...createCareSave('新企鹅', 'violet', now.getTime()), satiety: 400, mood: 800 }
  const id = '100010346'
  const food = catalog.filter(good => good.category === 'food')
  const index = food.findIndex(good => good.id === id)
  t.mock.method(Math, 'random', () => index / (food.length - 1))
  const mailed = deliverWelcomeMail(starting, now)
  const gifts = mailed.mailbox[0].goods
  assert.equal(gifts[0].id, id)
  const claimed = claimPetMails(mailed)
  const good = goodsById.get(id)
  assert.equal(good.price, undefined)
  assert.equal(good.path, undefined)
  assert.equal(goodsFile(good), undefined)
  const fed = useGood(claimed, good, now.getTime())
  assert.equal(fed.inventory[id], gifts[0].quantity - 1)
  assert.equal(fed.satiety, 760)
  assert.equal(fed.mood, 820)
})

test('holiday mail covers the full holiday, respects make-up workdays, and preserves old holiday keys', async () => {
  const first = new Date(2026, 1, 17, 12)
  const later = new Date(2026, 1, 18, 12)
  const makeUp = new Date(2026, 1, 28, 12)
  const pet = createCareSave('假日企鹅', 'blue', first.getTime())
  assert.equal((await petDay(later)).holiday, undefined)
  const fromLater = deliverPetMail(pet, await petDay(later), later)
  assert.equal(fromLater.mailbox[0].id, 'holiday-2026-春节')
  const mailed = deliverPetMail(pet, await petDay(first), first)
  const archived = archivePetMails(claimPetMails(mailed))
  assert.equal(deliverPetMail(archived, await petDay(later), later), archived)
  assert.equal(deliverPetMail(pet, { holiday: '春节' }, makeUp), pet)

  const newYear = new Date(2026, 0, 2, 12)
  const oldNewYear = { ...pet, archivedMailIds: ['holiday-2026-元旦'] }
  assert.equal(deliverPetMail(oldNewYear, await petDay(newYear), newYear), oldNewYear)
  const october = new Date(2025, 9, 6, 12)
  const oldCombined = { ...pet, archivedMailIds: ['holiday-2025-国庆节'] }
  assert.equal(deliverPetMail(oldCombined, await petDay(october), october), oldCombined)
})

test('ordinary food and toy quantities use the reference quarter, half, quarter cutoffs', t => {
  const now = new Date(2026, 5, 2, 12)
  const pet = createCareSave('新企鹅', 'blue', now.getTime())
  const random = t.mock.method(Math, 'random', () => 0)
  for (const [roll, quantity] of [[.249, 1], [.25, 2], [.749, 2], [.75, 3]]) {
    random.mock.mockImplementation(() => roll)
    const mail = deliverWelcomeMail(pet, now).mailbox[0]
    assert.deepEqual(mail.goods.slice(0, 5).map(item => item.quantity), Array(5).fill(quantity))
    assert.equal(new Set(mail.goods.slice(0, 5).map(item => item.id)).size, 5)
  }
})
