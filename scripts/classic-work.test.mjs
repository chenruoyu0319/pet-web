import assert from 'node:assert/strict'
import test from 'node:test'
import referenceJobs from './fixtures/work.json' with { type: 'json' }
import { careFatigue, createCareSave, settleCare, setGrowthPaused, stopActivitiesForHealth, useGood } from '../src/classic-care.ts'
import { goodsById } from '../src/classic-catalog.ts'
import { gradeExam, prepareExam } from '../src/classic-exam.ts'
import { studyAvailability } from '../src/classic-study.ts'
import { autoStartWork, autoWorkStatus, beginShift, finishShift, jobs, jobsById, validWork, workBlock, workRequirements } from '../src/classic-work.ts'

const minute = 60_000
const start = 1_800_000_000_000
const pet = () => ({ ...createCareSave('企鹅', 'blue', start), intelligence: 25, charm: 25, strength: 25 })
const atWork = (options = {}) => ({
  ...pet(), ...options, shift: { job: 'bz', startedAt: start, minutesDone: 0 },
})

test('a legacy shift keeps its original identity across a pause and records known costs', t => {
  t.mock.method(Math, 'random', () => .99)
  const paused = setGrowthPaused(atWork(), true, start + minute)
  const resumed = setGrowthPaused(JSON.parse(JSON.stringify(paused)), false, start + 3 * minute)
  assert.equal(resumed.shift.id, start)
  assert.equal(resumed.shift.startedAt, start + 2 * minute)
  const finished = settleCare(resumed, start + (jobsById.get('bz').minutes + 2) * minute)
  assert.equal(finished.shiftResult.shiftId, start)
  assert.equal(finished.shiftResult.mode, 'manual')
  assert.equal(finished.shiftResult.wage, jobsById.get('bz').wage)
  assert.deepEqual(settleCare(finished, finished.settledAt), finished)
})

test('a new shift cannot reuse the identifier of a shift started and stopped in the same millisecond', () => {
  const original = pet()
  const first = beginShift(original, 'bz', start, 'manual')
  const stopped = finishShift({ ...original, shift: first }, { job: 'bz', endedAt: start, status: 'stopped' })
  const next = beginShift(stopped, 'bz', start, 'manual')
  assert.equal(next.startedAt, first.startedAt)
  assert.notEqual(next.id, first.id)
})

test('a legacy queue shift keeps its original mode after pause and reload', t => {
  t.mock.method(Math, 'random', () => .99)
  const original = atWork({ workHistory: [{ job: 'bz', startedAt: start, status: 'queued' }] })
  original.shift.automatic = true
  const paused = setGrowthPaused(original, true, start + minute)
  const resumed = setGrowthPaused(JSON.parse(JSON.stringify(paused)), false, start + 3 * minute)
  const finished = settleCare(resumed, start + (jobsById.get('bz').minutes + 2) * minute)
  assert.equal(finished.shiftResult.mode, 'queued')
  assert.equal(finished.shiftResult.careCost, undefined)
})

test('low-wallet messages follow the same qualification and cooldown checks as automatic work', () => {
  const save = { ...pet(), coins: 20, workAuto: { enabled: true, below: 200, until: start + 20 * minute } }
  assert.match(autoWorkStatus(save, 1, start), /没有符合/)
  assert.equal(autoStartWork(save, 1, start), save)
  const cooling = { ...save, workAuto: { ...save.workAuto, lastAt: start - 9 * minute } }
  assert.match(autoWorkStatus(cooling, 2, start), /冷却中，约 1 分钟/)
  assert.equal(autoStartWork(cooling, 2, start), cooling)
  assert.equal(autoStartWork(cooling, 2, start + minute).shift.job, 'bz')
})

test('illness cancels the shift and the opt-in clinic shares the local-day budget', async t => {
  t.mock.method(Math, 'random', () => .99)
  const { defaultCompanionCare } = await import('../src/classic-companion-care.ts')
  const { onlineDayStart } = await import('../src/classic-care.ts')
  const original = atWork({ health: 4, illness: 0, medicine: { '10003': 1 }, coins: 100,
    workAuto: { enabled: false, below: 200, until: start + 4 * minute, care: { ...defaultCompanionCare(), heal: true, budget: 25 } },
    workCareSpend: { day: onlineDayStart(start), coins: 15 } })
  const result = settleCare(original, start)
  assert.equal(result.health, 5)
  assert.equal(result.coins, 90)
  assert.equal(result.medicine['10003'], 0)
  assert.equal(result.shiftResult.status, 'health')
  assert.equal(result.shiftResult.wage, undefined)
  assert.equal(result.workCareSpend.coins, 25)
  assert.equal(result.workCareLog[0].kind, 'treated')
  assert.deepEqual(settleCare(result, start), result)
  const blocked = settleCare({ ...original, workCareSpend: { ...original.workCareSpend, coins: 16 } }, start)
  assert.equal(blocked.health, 4)
  assert.equal(blocked.coins, 100)
  assert.equal(blocked.workCareLog[0].kind, 'clinic-budget')
  const optedOut = settleCare({ ...original, workAuto: { ...original.workAuto, care: defaultCompanionCare() } }, start)
  assert.equal(optedOut.health, 4)
  assert.equal(optedOut.workCareLog, undefined)
})

test('all reference jobs match the timing, wage, eligibility and stat rewards', () => {
  const traits = (row = {}) => Object.fromEntries(Object.entries({
    intelligence: row.intel, charm: row.charm, strength: row.strong,
  }).filter(([, value]) => value))
  assert.equal(jobs.length, 24)
  assert.deepEqual(jobs.map(job => job.id), Object.values(referenceJobs).map(row => row.id))
  for (const row of Object.values(referenceJobs)) {
    const job = jobsById.get(row.id)
    assert.equal(job.description, row.desc)
    assert.deepEqual([job.minutes, job.wage, job.level], [row.useTime, row.yb, row.needLevel], row.name)
    assert.deepEqual(job.gains, traits(row), row.name)
    assert.deepEqual(job.traits ?? {}, traits(row.useArtt), row.name)
    assert.deepEqual(job.education ?? {}, row.education ?? {}, row.name)
    assert.ok(workRequirements(pet(), job, job.level).every(requirement => !requirement.target.includes('undefined')))
  }
})

test('job requirements change after passing the qualifying exam and enforce each trait', () => {
  const ready = { ...pet(), lessons: { labouring: 9 } }
  const mason = jobsById.get('nwg')
  assert.deepEqual(workRequirements(ready, mason, 4).map(r => r.met), [true, false])
  const paper = prepareExam(ready, 'labouring')
  const promoted = gradeExam(ready, paper, paper.questions.map(q => q.answer)).save
  assert.deepEqual(workRequirements(promoted, mason, 4).map(r => r.met), [true, true])
  assert.deepEqual(workRequirements(promoted, mason, 3).map(r => r.met), [false, true])
  const actor = jobsById.get('yy')
  const actorPet = { ...pet(), intelligence: 800, strength: 999, charm: 800, lessons: { manner: 31, labouring: 31 } }
  assert.deepEqual(workRequirements(actorPet, actor, 12).filter(r => !r.met).map(r => r.label), ['体力'])
})

test('work and learning are mutually exclusive and unavailable during pause, illness or poor mood', () => {
  assert.equal(workBlock(pet()), undefined)
  assert.match(workBlock({ ...pet(), lesson: { subject: 'chinese', startedAt: start, minutesDone: 0 } }), /上课/)
  assert.match(workBlock(atWork()), /已经在打工/)
  assert.equal(studyAvailability(atWork()).reason, 'working')
  assert.equal(prepareExam({ ...atWork(), lessons: { chinese: 9 } }, 'chinese'), undefined)
  for (const blocked of [{ hatching: true }, { mood: 0 }, { health: 0 }, { health: 4 }, { pausedAt: start }]) {
    assert.ok(workBlock({ ...pet(), ...blocked }))
  }
  assert.equal(validWork(atWork()), true)
  assert.equal(validWork({ ...atWork(), lesson: { subject: 'chinese', startedAt: start, minutesDone: 0 } }), false)
  assert.equal(validWork({ ...atWork(), shift: { job: 'no-job', startedAt: start, minutesDone: 0 } }), false)
  const low = { ...pet(), satiety: 100, mood: 400 }
  assert.equal(careFatigue(atWork(low), 1100, 1), careFatigue(low, 1100, 1) + 2)
})

test('a mid-minute shift resumes after reload and awards exactly once at its own deadline', t => {
  t.mock.method(Math, 'random', () => .99)
  const original = atWork()
  original.shift.startedAt += 30_000
  const partial = settleCare(original, start + minute)
  assert.equal(partial.shift.minutesDone, 0)
  assert.equal(partial.mood, 998.5)
  const first = settleCare(partial, start + minute + 30_000)
  assert.equal(first.shift.minutesDone, 1)
  assert.equal(first.mood, 997.5)
  assert.equal(first.satiety, 1096.5)
  assert.equal(first.cleanliness, 1096.5)

  const reload = JSON.parse(JSON.stringify(first))
  const after = settleCare(reload, start + 31 * minute)
  assert.equal(after.shift, undefined)
  const { gifts, ...result } = after.shiftResult
  assert.deepEqual(result, { job: 'bz', endedAt: start + 30 * minute + 30_000, status: 'finished', wage: 10,
    shiftId: start + 30_000, mode: 'manual' })
  assert.equal(gifts.length, 1)
  assert.equal(gifts[0].quantity, 2)
  assert.equal(goodsById.get(gifts[0].id).category, 'medicine')
  assert.equal(after.medicine[gifts[0].id], (original.medicine[gifts[0].id] ?? 0) + 2)
  assert.equal(after.coins, first.coins + 10)
  assert.equal(after.strength, first.strength + 1)
  const repeat = settleCare(JSON.parse(JSON.stringify(after)), start + 32 * minute)
  assert.equal(repeat.coins, after.coins)
  assert.deepEqual(repeat.medicine, after.medicine)
})

test('mid-shift pause excludes paused time, mood exhaustion and critical health cancel pay', t => {
  t.mock.method(Math, 'random', () => .99)
  const original = atWork()
  const paused = setGrowthPaused(original, true, start + 6 * minute + 20_000)
  const reload = JSON.parse(JSON.stringify(paused))
  const resumed = setGrowthPaused(reload, false, start + 66 * minute + 20_000)
  assert.equal(resumed.shift.minutesDone, 6)
  const almost = settleCare(resumed, start + 90 * minute - 1)
  assert.equal(almost.shift.minutesDone, 29)
  assert.equal(almost.coins, original.coins)
  assert.equal(settleCare(almost, start + 90 * minute).coins, original.coins + 10)

  for (const [status, override] of [['mood', { mood: 1 }], ['health', { health: 0 }], ['health', { health: 4 }]]) {
    const stopped = settleCare(atWork(override), start + 45 * minute)
    assert.equal(stopped.shift, undefined)
    assert.equal(stopped.shiftResult.status, status)
    assert.equal(stopped.coins, original.coins)
    assert.equal(stopped.strength, original.strength)
  }
  const critical = stopActivitiesForHealth(atWork({ health: 4 }), start + 1000)
  assert.deepEqual(critical.shiftResult, { job: 'bz', status: 'health', endedAt: start + 1000, shiftId: start, mode: 'manual' })
  assert.equal(critical.shift, undefined)
  assert.equal(critical.coins, original.coins)
})

test('a work injury beats payout on the final minute, standard wages keep the gift and stats', t => {
  const original = atWork({ workDifficulty: 'standard' })
  const random = t.mock.method(Math, 'random', () => .5)
  const finished = settleCare(original, start + 30 * minute)
  assert.equal(finished.shiftResult.wage, 4)
  assert.equal(finished.coins, original.coins + 4)
  assert.equal(finished.strength, original.strength + 1)
  const [gift] = finished.shiftResult.gifts
  assert.equal(goodsById.get(gift.id).category, 'food')
  assert.equal(finished.inventory[gift.id], (original.inventory[gift.id] ?? 0) + 1)
  const lastMinute = settleCare(original, start + 29 * minute)
  random.mock.mockImplementation(() => 0)
  const hurt = settleCare({ ...lastMinute, mood: 190 }, start + 30 * minute)
  assert.equal(hurt.health, 4)
  assert.equal(hurt.shiftResult.status, 'health')
  assert.equal(hurt.coins, original.coins)
  assert.deepEqual(hurt.inventory, original.inventory)
})

test('only successful shifts count toward the current work day, and task claims persist exactly once', async t => {
  const { claimWorkTask } = await import('../src/classic-work-tasks.ts')
  t.mock.method(Math, 'random', () => .5)
  const beforeReset = Date.parse('2026-12-06T05:59:00+08:00')
  const pet = { ...createCareSave('企鹅', 'blue', beforeReset), growth: 125,
    shift: { job: 'bz', startedAt: beforeReset - 29 * minute, minutesDone: 29 } }
  const finished = settleCare(pet, beforeReset + minute)
  assert.equal(finished.workTasks.count, 1)
  assert.equal(finished.workTasks.day, beforeReset + minute)
  const claimed = claimWorkTask(finished, 'work-one', beforeReset + minute)
  assert.equal(claimed.coins, finished.coins + 50)
  assert.equal(claimWorkTask(JSON.parse(JSON.stringify(claimed)), 'work-one', beforeReset + minute), undefined)
  const tomorrow = Date.parse('2026-12-07T06:00:00+08:00')
  assert.equal(claimWorkTask(claimed, 'work-one', tomorrow), undefined)
  assert.equal(settleCare({ ...pet, health: 4 }, beforeReset + minute).workTasks, undefined)
})

test('low-balance work picks the highest hourly pay it qualifies for and observes subscription, cooldown and availability', async () => {
  const { autoStartWork } = await import('../src/classic-work.ts')
  const ready = { ...pet(), coins: 100, workAuto: { enabled: true, below: 200, until: start + 60 * minute }, lessons: { labouring: 10 } }
  assert.equal(autoStartWork(ready, 6, start).shift.job, 'mj')
  assert.equal(autoStartWork(ready, 6, start).shift.automatic, true)
  for (const override of [{ health: 4 }, { pausedAt: start }, { coins: 200 },
    { workAuto: { ...ready.workAuto, until: start } }, { workAuto: { ...ready.workAuto, lastAt: start - 5 * minute } }]) {
    assert.equal(autoStartWork({ ...ready, ...override }, 6, start).shift, undefined)
  }
})

test('work-only daily tasks and the three-shift reward use one saved draw per day', async t => {
  const { claimWorkTask, workTasksFor } = await import('../src/classic-work-tasks.ts')
  t.mock.method(Math, 'random', () => .99)
  const original = { ...pet(), growth: 125, coins: 20 }
  const workTasks = { ...workTasksFor(original, start), count: 3 }
  assert.equal(workTasks.daily.target, 3)
  assert.equal(workTasks.daily.coins, 50)
  assert.ok(goodsById.has(workTasks.daily.gift))
  const saved = { ...original, workTasks }
  assert.equal(workTasksFor(saved, start + minute).bonus, workTasks.bonus)
  const daily = claimWorkTask(saved, 'work-daily', start)
  assert.equal(daily.coins, original.coins + 50)
  const dailyStock = goodsById.get(workTasks.daily.gift).category === 'medicine' ? 'medicine' : 'inventory'
  assert.equal(daily[dailyStock][workTasks.daily.gift], (original[dailyStock][workTasks.daily.gift] ?? 0) + 1)
  const claimed = claimWorkTask(daily, 'work-three', start)
  const stock = goodsById.get(workTasks.bonus).category === 'medicine' ? 'medicine' : 'inventory'
  assert.equal(claimed[stock][workTasks.bonus], (daily[stock][workTasks.bonus] ?? 0) + 1)
  assert.equal(claimWorkTask(claimed, 'work-three', start), undefined)
})

test('companion subscription uses either currency, extends expiry and prevents overdrafts', async () => {
  const { buyWorkAuto } = await import('../src/classic-work.ts')
  const day = 86_400_000
  const original = { ...pet(), coins: 300, diamonds: 1 }
  const opened = buyWorkAuto(original, 'coins', 1, start)
  assert.equal(opened.coins, 0)
  assert.equal(opened.workAuto.until, start + day)
  const extended = buyWorkAuto(opened, 'diamonds', 1, start)
  assert.equal(extended.diamonds, 0)
  assert.equal(extended.workAuto.until, start + 4 * day)
  assert.equal(buyWorkAuto(extended, 'coins', 1, start), undefined)
  assert.equal(buyWorkAuto(original, 'diamonds', 0, start), undefined)
})

test('consecutive automatic shifts preserve both receipts and their automatic starts after reload', async t => {
  const { autoStartWork, workHistoryFor } = await import('../src/classic-work.ts')
  t.mock.method(Math, 'random', () => .99)
  const original = { ...pet(), growth: 125, coins: 10, workAuto: { enabled: true, below: 200, until: start + 120 * minute } }
  const first = settleCare(autoStartWork(original, 2, start), start + 30 * minute)
  const loaded = JSON.parse(JSON.stringify(first))
  const second = settleCare(autoStartWork(loaded, 2, start + 30 * minute), start + 60 * minute)
  assert.deepEqual(workHistoryFor(second).map(entry => entry.status), ['finished', 'automatic', 'finished', 'automatic'])
  assert.equal(second.coins, 30)
  assert.equal(workHistoryFor({ shiftResult: first.shiftResult }).length, 1)
})

test('companion care uses stock during a shift and growth credits only the active half-minute', t => {
  t.mock.method(Math, 'random', () => .99)
  const original = atWork({ satiety: 450, workAuto: { enabled: false, below: 200, until: start + 30_000 } })
  const half = settleCare(original, start + minute)
  assert.ok(Math.abs(half.growth - 80 * 1.05 / 60) < 1e-9)
  assert.deepEqual(half.inventory, original.inventory)
  const active = settleCare({ ...original, workAuto: { ...original.workAuto, until: start + 2 * minute } }, start + minute)
  assert.equal(active.inventory['10013006'], original.inventory['10013006'] - 1)
  assert.equal(active.satiety, 450 - 3.5 + 360)
  assert.equal(active.shift.minutesDone, 1)
})

test('custody runs work, study and travel in order, holds after pause, and persists a completed round', async t => {
  const { queue, tickCustody, validCustody } = await import('../src/classic-custody.ts')
  t.mock.method(Math, 'random', () => .99)
  const custody = { ...queue.emptyCustody(), running: true, loop: false, queue: [
    { kind: 'work', target: 'bz' }, { kind: 'study', target: 'chinese' }, { kind: 'trip', target: '' },
  ] }
  const original = { ...pet(), growth: 125, custody, workAuto: { enabled: true, below: 200, until: start + 9e7 } }
  const started = tickCustody(original, 2, start)
  assert.equal(started.shift.job, 'bz')
  const finished = settleCare(started, start + 30 * minute)
  assert.equal(finished.workHistory[1].status, 'queued')
  const after = tickCustody(JSON.parse(JSON.stringify(finished)), 2, start + 30 * minute)
  assert.equal(after.custody.cur, 1)
  const learning = tickCustody(after, 2, start + 30 * minute)
  assert.equal(learning.lesson.subject, 'chinese')
  const studied = settleCare(learning, start + 75 * minute)
  const next = tickCustody(studied, 2, start + 75 * minute)
  const travelling = tickCustody(next, 2, start + 75 * minute)
  assert.ok(validCustody(travelling))
  assert.match(workBlock(travelling), /旅行/)
  const paused = setGrowthPaused(travelling, true, start + 90 * minute)
  assert.equal(settleCare(paused, start + 180 * minute).trip.minutesDone, 15)
  const resume = setGrowthPaused(paused, false, start + 180 * minute)
  const returned = settleCare(resume, start + 225 * minute)
  assert.equal(returned.tripResult.status, 'finished')
  assert.deepEqual(returned.visits, [travelling.trip.destination])
  const round = tickCustody(returned, 2, start + 225 * minute)
  assert.equal(round.custody.running, false)
  assert.equal(round.custody.rounds, 1)
})

test('standard mode scales newly delivered system mail only once', async () => {
  const { claimPetMail, deliverPetMail } = await import('../src/classic-mail.ts')
  const now = new Date(start)
  const delivered = deliverPetMail({ ...pet(), workDifficulty: 'standard' }, { holiday: '春节' }, now)
  const mail = delivered.mailbox[0]
  assert.equal(mail.goods.find(item => item.id === 'yb').quantity, 80)
  const claimed = claimPetMail({ ...delivered, workDifficulty: 'easy' }, mail.id)
  assert.equal(claimed.inventory.yb, (delivered.inventory.yb ?? 0) + 80)
  assert.equal(claimed.coins, delivered.coins)
  assert.equal(deliverPetMail(delivered, { holiday: '春节' }, now).mailbox.length, 1)
})

test('a depleted shift stops before spending a toy on either minute schedule', t => {
  t.mock.method(Math, 'random', () => .99)
  const original = atWork({ mood: 1, inventory: { t0002: 1 }, workAuto: { enabled: false, below: 200, until: start + 2 * minute } })
  for (const offset of [0, 30_000]) {
    const active = { ...original, shift: { ...original.shift, startedAt: start + offset } }
    const result = settleCare(active, start + 90_000)
    assert.equal(result.shiftResult.status, 'mood')
    assert.equal(result.inventory.t0002, 1)
  }
})

test('a holiday starting at payoff gets the fixed play task and separate NPC reward', async t => {
  const { claimIslandWork, claimWorkTask, listWorkTasks } = await import('../src/classic-work-tasks.ts')
  t.mock.method(Math, 'random', () => .1)
  const dawn = Date.parse('2026-10-01T06:00:00+08:00')
  const active = { ...atWork(), growth: 125, settledAt: dawn - minute, inventory: { t0002: 5 },
    shift: { job: 'bz', startedAt: dawn - 30 * minute, minutesDone: 29 } }
  let settled = settleCare(active, dawn)
  assert.equal(settled.workTasks.count, 1)
  assert.match(settled.workTasks.holiday.name, /国庆/)
  assert.equal(listWorkTasks(settled.workTasks).find(task => task.id === 'holiday-toy').target, 5)
  assert.equal(claimWorkTask(settled, 'holiday-toy', dawn), undefined)
  for (let i = 0; i < 5; i++) settled = useGood(settled, goodsById.get('t0002'), dawn)
  const played = claimWorkTask(settled, 'holiday-toy', dawn)
  assert.equal(played.coins, settled.coins + 100)
  const island = claimIslandWork(played, dawn)
  assert.equal(island.coins, played.coins + 60)
  assert.equal(island.workTasks.island.gifts.length, 1)
  assert.equal(claimIslandWork(JSON.parse(JSON.stringify(island)), dawn), undefined)
})

test('blocked custody names the missing diploma without starting the shift', async () => {
  const { custodyBlock, queue, tickCustody } = await import('../src/classic-custody.ts')
  const original = { ...pet(), custody: queue.start(queue.addItem(queue.emptyCustody(), { kind: 'work', target: 'nwg' })),
    workAuto: { enabled: true, below: 200, until: start + 10 * minute } }
  assert.match(custodyBlock(original, 4), /泥瓦工.*小学劳技/)
  assert.equal(tickCustody(original, 4, start).shift, undefined)
  assert.equal(custodyBlock({ ...original, lessons: { labouring: 10 } }, 4), undefined)
})

test('companion honors a preferred item, charges restocking once, and renews the budget at dawn', async t => {
  const { defaultCompanionCare, selectCompanionSupply } = await import('../src/classic-companion-care.ts')
  t.mock.method(Math, 'random', () => .99)
  const settings = defaultCompanionCare()
  settings.food.id = '102010001'
  const original = atWork({ satiety: 500 })
  assert.equal(selectCompanionSupply(original, settings, 1100, 1, 0).good.id, settings.food.id)
  settings.food.below = 45
  assert.equal(selectCompanionSupply(original, settings, 1100, 1, 0), undefined)
  settings.food.below = 70
  settings.restock = true
  settings.budget = 5
  const dawn = Date.parse('2026-12-06T06:00:00+08:00')
  const empty = { ...original, inventory: {}, coins: 20, settledAt: dawn - 2 * minute,
    workAuto: { enabled: false, below: 200, until: dawn + 30 * minute, care: settings },
    shift: { job: 'bz', startedAt: dawn - 2 * minute, minutesDone: 0 } }
  const purchased = settleCare(empty, dawn - minute)
  assert.equal(purchased.coins, 15)
  assert.equal(purchased.workCareSpend.coins, 5)
  const reloaded = settleCare(JSON.parse(JSON.stringify(purchased)), dawn - minute)
  assert.equal(reloaded.coins, 15)
  const next = settleCare(reloaded, dawn)
  assert.equal(next.coins, 10)
  assert.deepEqual(next.workCareSpend, { day: dawn, coins: 5 })
  assert.equal(next.shift.careCost, 10)
  assert.deepEqual(next.workCareLog.map(entry => [entry.kind, entry.cost]), [['purchased', 5], ['purchased', 5]])
  const finish = settleCare({ ...next, satiety: 1100, workDifficulty: 'standard' }, dawn + 28 * minute)
  assert.equal(finish.shiftResult.wage, 4)
  assert.equal(finish.shiftResult.careCost, 10)
})
