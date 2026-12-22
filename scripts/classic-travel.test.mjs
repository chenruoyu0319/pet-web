import assert from 'node:assert/strict'
import test from 'node:test'
import { createCareSave, onlineDayStart, settleCare, setGrowthPaused } from '../src/classic-care.ts'
import { beijingDayStart } from '../src/classic-day.ts'
import { archivePetMails, claimPetMails } from '../src/classic-mail.ts'
import { claimIslandTravel, claimWorkTask, workTasksFor } from '../src/classic-work-tasks.ts'
import { beginTrip, claimTravelSouvenir, claimTravelTask, finishTour, finishTrip, travelCounts, travelMap,
  travelPhotos, travelTasksFor, tripIdentity, validTravel } from '../src/classic-travel.ts'

test('restored trips roll once at restored progress; visible travel advances minute by minute', t => {
  const random = t.mock.method(Math, 'random', () => .99)
  const start = out()
  const restore = { ...start, settledAt: now + 55 * minute, trip: { ...start.trip, minutesDone: 55 } }
  let rolls = [.99, .001]
  random.mock.mockImplementation(() => rolls.shift() ?? .99)
  assert.equal(settleCare(restore, now + 60 * minute).tripResult.endedAt, now + 57 * minute)
  rolls = [.99, .001]
  const offline = settleCare(restore, now + 60 * minute, { resumeTravel: true })
  assert.equal(offline.tripResult.status, 'finished')
  assert.equal(offline.tripResult.endedAt, now + 60 * minute)
})

test('companion uses inventory in travel and records it under the shared care budget', t => {
  t.mock.method(Math, 'random', () => .99)
  const start = out({ ...pet(), satiety: 500, workAuto: { enabled: false, below: 200, until: now + 60 * minute },
    inventory: { '102010001': 1 } })
  const state = settleCare(start, now + minute)
  assert.equal(state.inventory['102010001'], 0)
  assert.equal(state.satiety, 596.5)
  assert.equal(state.workCareLog[0].activity, 'travel')
  assert.equal(state.trip.minutesDone, 1)
})

test('travel supplies use the shared budget and a pause neither spends it nor advances travel', t => {
  t.mock.method(Math, 'random', () => .99)
  const care = { food: { below: 60, id: '' }, clean: { below: 60, id: '' }, toy: { below: 60, id: '' }, restock: true, budget: 5 }
  const start = out({ ...pet(), satiety: 300, coins: 20, workAuto: { enabled: false, below: 200, until: now + 60 * minute, care },
    inventory: {} })
  const first = settleCare(start, now + minute)
  assert.equal(first.coins, 15)
  assert.deepEqual(first.workCareSpend, { day: onlineDayStart(now), coins: 5 })
  const paused = setGrowthPaused(first, true, now + minute)
  assert.equal(settleCare(paused, now + 30 * minute).trip.minutesDone, 1)
  const resumed = setGrowthPaused(paused, false, now + 30 * minute)
  const state = settleCare(resumed, now + 31 * minute)
  assert.equal(state.trip.minutesDone, 2)
  assert.equal(state.coins, 15)
  assert.equal(state.workCareLog.length, 1)
})

test('sampled travel task and Jones errand share actual returns and reward once per day', t => {
  t.mock.method(Math, 'random', () => .99)
  const a = { ...pet(), workTasks: workTasksFor(pet(), now) }
  assert.equal(a.workTasks.travelDaily.target, 2)
  assert.equal(claimIslandTravel(a, now), undefined)
  const first = finishTrip(out(a), 'finished', now + 60 * minute)
  assert.equal(claimWorkTask(first, 'travel-daily', now + 60 * minute), undefined)
  const handed = claimIslandTravel(first, now + 60 * minute)
  assert.equal(handed.coins, a.coins + 150)
  assert.equal(claimIslandTravel(handed, now + 60 * minute), undefined)
  const second = finishTrip(out(handed), 'finished', now + 120 * minute)
  const claimed = claimWorkTask(second, 'travel-daily', now + 120 * minute)
  assert.equal(claimed.coins, handed.coins + 50)
  assert.equal(claimWorkTask(claimed, 'travel-daily', now + 120 * minute), undefined)
  assert.equal(claimIslandTravel(claimed, now + 24 * 60 * minute), undefined)
  assert.equal(claimWorkTask(claimed, 'travel-daily', now + 24 * 60 * minute), undefined)
})

const minute = 60_000
const now = Date.parse('2026-12-07T08:00:00+08:00')
const pet = () => createCareSave('企鹅', 'blue', now)
const out = (save = pet(), city = '北京市') => ({
  ...save, trip: { ...beginTrip(save, now), destination: city },
})

test('clock rollback keeps the same trip and resumes from its saved minutes', t => {
  t.mock.method(Math, 'random', () => .99)
  const before = out()
  const advanced = settleCare(before, now + 7 * minute)
  const rolledBack = now - 10 * minute
  const restored = settleCare(advanced, rolledBack, { resumeTravel: true })
  assert.equal(restored.trip.minutesDone, 7)
  assert.equal(tripIdentity(restored.trip), tripIdentity(before.trip))
  const resumed = settleCare(restored, rolledBack + minute)
  assert.equal(resumed.trip.minutesDone, 8)
  assert.equal(resumed.mood, advanced.mood - 2.5)
  assert.equal(resumed.travel, undefined)
})

test('return feedback remains pending after reload and is marked for the same trip only', async t => {
  const { markTripPresented } = await import('../src/classic-travel.ts')
  t.mock.method(Math, 'random', () => .99)
  const ended = finishTrip(out(), 'finished', now + 60 * minute)
  const restored = JSON.parse(JSON.stringify(ended))
  assert.equal(validTravel(restored), true)
  assert.equal(restored.tripResult.presented, false)
  assert.equal(markTripPresented(restored, restored.tripResult.tripId + 1), restored)
  const seen = markTripPresented(restored, restored.tripResult.tripId)
  assert.equal(seen.tripResult.presented, true)
  assert.equal(markTripPresented(seen, restored.tripResult.tripId), seen)
  assert.deepEqual(seen.travel, restored.travel)
  assert.deepEqual(seen.mailbox, restored.mailbox)
})

test('a new day fixes travel rewards before departure and stale claims never apply to it', async t => {
  const { prepareTravelDay } = await import('../src/classic-travel.ts')
  const random = t.mock.method(Math, 'random', () => .99)
  const tomorrow = beijingDayStart(now) + 24 * 60 * minute
  const today = prepareTravelDay(pet(), now)
  const preview = travelTasksFor(today, now).find(task => task.id === 'daily-5').gifts
  assert.equal(preview.length, 2)
  random.mock.mockImplementation(() => .02)
  const returned = finishTrip(out(today), 'finished', now + 60 * minute)
  assert.deepEqual(travelTasksFor(returned, now + 60 * minute).find(task => task.id === 'daily-5').gifts, preview)
  assert.equal(prepareTravelDay(returned, now), returned)
  const next = finishTrip(out(prepareTravelDay(returned, tomorrow)), 'finished', tomorrow + minute)
  assert.equal(claimTravelTask(next, 'daily-1', tomorrow + minute, beijingDayStart(now)), undefined)
  const received = claimTravelTask(next, 'daily-1', tomorrow + minute, tomorrow)
  assert.equal(received.inventory['102010001'], (next.inventory['102010001'] ?? 0) + 1)
})

test('a previous map round cannot claim a new round of location rewards', t => {
  t.mock.method(Math, 'random', () => .99)
  const full = { ...pet(), coins: 10_000, visits: travelMap.provinces.map(region => region.name) }
  const reset = finishTour(full)
  const next = { ...reset, travel: { ...reset.travel, counts: travelCounts(full) } }
  assert.equal(claimTravelTask(next, 'cities-35', now, 0), undefined)
  const claimed = claimTravelTask(next, 'cities-35', now, 1)
  assert.equal(claimed.inventory.yb, 2048)
  assert.equal(claimed.coins, next.coins)
})

test('offline return settles visit count, photo, postcard and daily task exactly once', t => {
  t.mock.method(Math, 'random', () => .99)
  const a = out()
  const b = settleCare(a, now + 60 * minute)
  assert.equal(b.trip, undefined)
  assert.equal(b.tripResult.status, 'finished')
  assert.equal(b.tripResult.endedAt, now + 60 * minute)
  assert.equal(b.tripResult.moodGain, 20)
  assert.deepEqual(b.visits, ['北京市'])
  assert.deepEqual(travelCounts(b), { 北京市: 1 })
  assert.equal(travelTasksFor(b, b.settledAt)[0].done, 1)
  const [photo] = b.travel.album
  assert.ok(['北京市', ''].includes(travelPhotos.find(x => x.id === photo.id).p))
  assert.equal(b.mailbox[0].photoId, photo.id)
  const reloaded = JSON.parse(JSON.stringify(b))
  assert.deepEqual(settleCare(reloaded, b.settledAt), reloaded)
  assert.equal(validTravel(b), true)
})

test('a lucky trip can end after minute 55 and its souvenir stays claimable once', t => {
  t.mock.method(Math, 'random', () => 0)
  const a = out()
  assert.equal(settleCare(a, now + 55 * minute).trip.minutesDone, 55)
  const b = settleCare(a, now + 56 * minute)
  assert.equal(b.tripResult.status, 'early')
  const [souvenir] = b.travel.souvenirs
  assert.equal(souvenir.tripId, tripIdentity(a.trip))
  const c = claimTravelSouvenir(JSON.parse(JSON.stringify(b)), souvenir.tripId)
  assert.ok(c)
  assert.equal(claimTravelSouvenir(c, souvenir.tripId), undefined)
  assert.equal(c.travel.souvenirs[0].claimed, true)
})

test('illness and empty mood interrupt travel before rewards are drawn', t => {
  t.mock.method(Math, 'random', () => .99)
  for (const [state, status] of [[{ health: 4 }, 'health'], [{ mood: 1 }, 'mood']]) {
    const a = settleCare(out({ ...pet(), ...state }), now + 90 * minute)
    assert.equal(a.trip, undefined)
    assert.equal(a.tripResult.status, status)
    assert.equal(a.travel, undefined)
    assert.equal(a.mailbox, undefined)
  }
})

test('pause leaves the identity unchanged, and stopping a trip grants no rewards', t => {
  t.mock.method(Math, 'random', () => .99)
  const a = out()
  const paused = setGrowthPaused(a, true, now + 10 * minute)
  const b = setGrowthPaused(paused, false, now + 30 * minute)
  assert.equal(tripIdentity(b.trip), tripIdentity(a.trip))
  assert.equal(b.trip.startedAt, a.trip.startedAt + 20 * minute)
  const c = finishTrip(b, 'stopped', now + 30 * minute)
  assert.equal(c.trip, undefined)
  assert.equal(c.tripResult.status, 'stopped')
  assert.equal(c.travel, undefined)
})

test('legacy visits seed counts, achievement resets the map and keeps photos and daily tasks', t => {
  t.mock.method(Math, 'random', () => .99)
  const full = out({ ...pet(), coins: 10000, visits: travelMap.provinces.map(region => region.name) })
  const a = finishTrip(full, 'finished', now + 60 * minute)
  assert.equal(travelCounts(a).北京市, 2)
  const b = claimTravelTask(a, 'daily-1', now + 61 * minute, beijingDayStart(now))
  assert.equal(claimTravelTask(b, 'daily-1', now + 61 * minute, beijingDayStart(now)), undefined)
  const c = finishTour(b)
  assert.equal(c.coins, 1112)
  assert.equal(c.travel.achievements, 1)
  assert.deepEqual(travelCounts(c), {})
  assert.deepEqual(c.travel.album, b.travel.album)
  assert.deepEqual(c.travel.daily, b.travel.daily)
  assert.equal(c.travel.daily.day, beijingDayStart(now))
  assert.equal(finishTour(c), undefined)
  const read = claimPetMails(c)
  assert.equal(read.coins, c.coins)
  assert.equal(read.mailbox[0].claimed, true)
  assert.equal(claimPetMails(read, c.mailbox[0].id), undefined)
  const archived = archivePetMails(read, read.mailbox[0].id)
  assert.equal(archived.mailbox.length, 0)
  assert.equal(archived.travel.album.length, 1)
})
