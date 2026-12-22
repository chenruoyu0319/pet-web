import assert from 'node:assert/strict'
import test from 'node:test'
import { careSaveForAction, createCareSave, onlineDayStart, recordOnline, settleCare, useGood } from '../src/classic-care.ts'
import { goodsById } from '../src/classic-catalog.ts'
import { defaultCompanionCare } from '../src/classic-companion-care.ts'
import * as health from '../src/classic-health.ts'

const pet = () => ({ ...createCareSave('企鹅', 'blue', 1700000000000), health: 4, illness: 0, coins: 100, medicine: {} })

test('medicine labels follow actual prescriptions and describe unused medicines accurately', () => {
  assert.match(health.medicineUseDescription('40003'), /肺结核/)
  assert.match(health.medicineUseDescription('50001'), /暂无.*处方/)
  assert.match(health.medicineUseDescription('60001'), /复活/)
})

test('an attribute item that causes a new illness selects a fresh disease line', t => {
  t.mock.method(Math, 'random', () => .99)
  const before = { ...pet(), health: 5, inventory: { health: 1 } }
  assert.equal(useGood(before, goodsById.get('health')).illness, 2)
  Math.random.mock.mockImplementation(() => .28)
  assert.equal(useGood(before, goodsById.get('health')).illness, 1)
})

test('illness progression rounds the draw before checking the boundary', t => {
  t.mock.method(Math, 'random', () => .00098)
  const before = pet()
  assert.equal(settleCare(before, before.settledAt + 60_000).health, 4)
})

test('catch-up visits the clinic during membership, even when it expires before reopening', t => {
  t.mock.method(Math, 'random', () => 0)
  const before = pet()
  const now = before.settledAt
  const sick = { ...before, medicine: { '20003': 1 }, workAuto: {
    enabled: false, below: 200, since: now, until: now + 120_000, care: { ...defaultCompanionCare(), heal: true },
  } }
  const offline = settleCare(sick, now + 240_000)
  let live = sick
  for (let minute = 1; minute <= 4; minute++) live = settleCare(live, now + minute * 60_000)
  assert.equal(offline.health, 5)
  assert.equal(offline.coins, 80)
  assert.deepEqual(offline.workCareLog, live.workCareLog)
  assert.equal(offline.workCareLog[0].at, now + 60_000)
})

test('a clinic visit during catch-up uses the budget for its own day', t => {
  t.mock.method(Math, 'random', () => .99)
  const before = pet()
  const dawn = onlineDayStart(before.settledAt + 24 * 60 * 60_000)
  const now = dawn - 480_000
  const sick = { ...before, settledAt: now, workCareSpend: { day: onlineDayStart(now), coins: 70 },
    workAuto: { enabled: false, below: 200, since: now, until: dawn + 300_000,
      care: { ...defaultCompanionCare(), heal: true, budget: 70 } } }
  const next = settleCare(sick, dawn + 240_000)
  assert.equal(next.health, 5)
  assert.deepEqual(next.workCareSpend, { day: dawn, coins: 70 })
  assert.equal(next.workCareLog[0].at, dawn + 180_000)
  assert.equal(next.workCareLog[1].kind, 'clinic-budget')
})

test('manual prescriptions save the result with the dose and price, and display current health after an intervening revival', () => {
  const before = { ...pet(), health: 1, medicine: { '10001': 1, '60001': 1 } }
  const now = before.settledAt
  const worse = health.treat(before, '10001', false, now)
  const saved = JSON.parse(JSON.stringify(worse))
  assert.equal(saved.medicalReceipt.remedy, '10001')
  assert.equal(saved.medicalReceipt.before, 1)
  assert.equal(saved.medicalReceipt.after, 0)
  assert.equal(saved.medicalReceipt.cost, 0)
  assert.match(health.treatmentSummary(saved.medicalReceipt, 0), /需要急救/)
  assert.match(health.treatmentSummary(saved.medicalReceipt, 5), /已恢复健康/)
  assert.doesNotMatch(health.treatmentSummary(saved.medicalReceipt, 5), /需要急救/)
  const paid = { ...pet(), diagnosed: true }
  assert.equal(health.visitClinic(paid, health.diagnosis(paid), 'treat', now).save.medicalReceipt.cost, 60)
})

test('a closed life interval does not count toward age or today online', () => {
  const before = pet()
  const now = before.settledAt
  const dead = { ...before, health: 0, medicine: { '60001': 1 } }
  assert.equal(recordOnline(dead, now, now + 10_000), dead)
  const revived = health.treat(dead, '60001', false, now + 10_000)
  assert.equal(recordOnline(revived, now, now + 11_000).online.totalMs, 1000)
})

test('instant automatic revival retains all living minutes and applies only health', t => {
  t.mock.method(Math, 'random', () => 0)
  const before = pet()
  const now = before.settledAt
  const workAuto = { enabled: false, below: 200, since: now, until: now + 1200_000,
    care: { ...defaultCompanionCare(), revive: true } }
  const rescued = settleCare({ ...before, health: 1, medicine: { '60001': 1 }, workAuto }, now + 120_000)
  assert.equal(rescued.health, 5)
  assert.deepEqual(rescued.pendingRevival, { at: now + 60_000, automatic: true })
  assert.equal(rescued.strength, before.strength)
  assert.equal(recordOnline(rescued, now, now + 120_000).online.totalMs, 120_000)
  const dead = { ...before, health: 0, lifeChangedAt: now + 30_000, medicine: { '60001': 1 } }
  const revived = health.treat(dead, '60001', false, now + 90_000)
  assert.equal(recordOnline(revived, now, now + 120_000).online.totalMs, 60_000)
  assert.ok(revived.strength > before.strength)
})

test('online time excludes multiple closed emergency periods and is counted only once', () => {
  const before = { ...pet(), health: 1, medicine: { '10001': 2, '60001': 2 } }
  const now = before.settledAt
  const stopped = health.treat(before, '10001', false, now + 30_000)
  const revived = health.treat(stopped, '60001', false, now + 60_000)
  const stoppedAgain = health.treat({ ...revived, health: 1 }, '10001', false, now + 110_000)
  const restored = JSON.parse(JSON.stringify(health.treat(stoppedAgain, '60001', false, now + 140_000)))
  const accounted = recordOnline(restored, now, now + 180_000)
  assert.equal(accounted.online.totalMs, 120_000)
  assert.equal(recordOnline(accounted, now, now + 180_000), accounted)
  assert.deepEqual(accounted.deadPeriods, [])
})

test('a stale backpack choice cannot consume medication after health or stock changes', () => {
  const before = { ...pet(), medicine: { '20003': 2 } }
  const quote = health.medicineQuote(before, '20003')
  const changed = health.useBagMedicine(before, quote).save
  assert.equal(changed.health, 3)
  assert.equal(changed.medicine['20003'], 1)
  assert.equal(health.useBagMedicine(changed, quote).save, undefined)
  assert.equal(health.useBagMedicine({ ...before, medicine: { '20003': 1 } }, quote).save, undefined)
  assert.equal(health.useBagMedicine(changed, health.medicineQuote(changed, '20003')).save.health, 5)
})

test('companion treats an idle illness and separately opts into revival', t => {
  t.mock.method(Math, 'random', () => .99)
  const before = pet()
  const now = before.settledAt
  const workAuto = { enabled: false, below: 200, since: now, until: now + 1200_000,
    care: { ...defaultCompanionCare(), heal: true, budget: 90 } }
  const sick = { ...before, workAuto }
  const healed = settleCare(sick, now + 60_000)
  assert.equal(healed.health, 5)
  assert.equal(healed.coins, 30)
  assert.equal(healed.workCareSpend.coins, 70)
  assert.equal(healed.workCareLog[0].kind, 'treated')
  const dead = { ...sick, health: 0, medicine: { '60001': 1 } }
  assert.equal(settleCare(dead, now + 60_000).health, 0)
  const revived = settleCare({ ...dead, workAuto: { ...workAuto, care: { ...workAuto.care, revive: true } } }, now + 60_000)
  assert.equal(revived.health, 5)
  assert.equal(revived.medicine['60001'], 0)
  assert.equal(revived.coins, before.coins)
  assert.equal(revived.workCareLog[0].kind, 'revived')
})

test('unaffordable auto-revival keeps money and suppresses repeated failure logs', () => {
  const before = pet()
  const now = before.settledAt
  const dead = { ...before, health: 0, workAuto: { enabled: false, below: 200, since: now, until: now + 1200_000,
    care: { ...defaultCompanionCare(), revive: true } } }
  const failed = settleCare(dead, now + 60_000)
  assert.equal(failed.workCareLog.length, 1)
  assert.equal(failed.coins, before.coins)
  assert.equal(settleCare(failed, now + 120_000).workCareLog.length, 1)
  assert.equal(settleCare(failed, now + 660_000).workCareLog.length, 2)
})

test('stocked auto-revival works after the daily spending budget is lowered', () => {
  const before = pet()
  const now = before.settledAt
  const dead = { ...before, health: 0, medicine: { '60001': 1 }, workCareSpend: { day: onlineDayStart(now), coins: 90 },
    workAuto: { enabled: false, below: 200, since: now, until: now + 1200_000,
      care: { ...defaultCompanionCare(), budget: 0, revive: true } } }
  const next = settleCare(dead, now + 60_000)
  assert.equal(next.health, 5)
  assert.equal(next.workCareSpend.coins, 90)
  assert.equal(next.coins, before.coins)
})

test('the displayed diagnosis is charged once and survives a refresh', () => {
  const before = pet()
  const offer = health.diagnosis(before)
  const checked = health.visitClinic(before, offer, 'consult').save
  const restored = JSON.parse(JSON.stringify(checked))
  assert.equal(restored.coins, 90)
  assert.equal(restored.diagnosed, true)
  assert.equal(health.visitClinic(restored, offer, 'consult').save, undefined)
  const result = health.visitClinic(restored, health.diagnosis(restored), 'treat').save
  assert.equal(result.health, 5)
  assert.equal(result.coins, 30)
  assert.deepEqual(result.medicine, {})
  assert.equal(result.medicalReceipt.consultation, 10)
  assert.match(health.treatmentSummary(result.medicalReceipt, result.health), /诊费 10.*购药花费 60.*合计 70/)
})

test('clinic confirmation never uses a changed diagnosis or newly priced medicine', () => {
  const before = pet()
  assert.equal(health.visitClinic({ ...before, illness: 1 }, health.diagnosis(before), 'consult').save, undefined)
  const withStock = { ...before, diagnosed: true, medicine: { '10003': 1 } }
  const offer = health.diagnosis(withStock)
  assert.equal(health.visitClinic({ ...withStock, medicine: {} }, offer, 'treat').save, undefined)
  const healed = health.visitClinic(withStock, offer, 'treat').save
  assert.equal(healed.health, 5)
  assert.equal(healed.medicine['10003'], 0)
  assert.equal(healed.coins, before.coins)
})

test('an old clinic quote cannot act on a later episode of the same illness', t => {
  const first = { ...pet(), satiety: 0, cleanliness: 0, mood: 10, coins: 1000 }
  const at = first.settledAt
  const quote = health.diagnosis(first)
  const consulted = health.visitClinic(first, quote, 'consult', at + 1).save
  const healed = health.visitClinic(consulted, quote, 'treat', at + 2).save
  t.mock.method(Math, 'random', () => 0)
  const illAgain = settleCare(healed, at + 60_000)
  assert.equal(illAgain.health, first.health)
  assert.equal(health.diagnosis(illAgain).remedy, quote.remedy)
  assert.ok(health.visitClinic(illAgain, quote, 'consult', at + 60_001).error)
  const newQuote = health.diagnosis(illAgain)
  const newConsult = health.visitClinic(illAgain, newQuote, 'consult', at + 60_002).save
  assert.ok(health.visitClinic(newConsult, quote, 'treat', at + 60_003).error)
  assert.equal(health.visitClinic(newConsult, newQuote, 'treat', at + 60_003).save.health, 5)
})

test('failed companion rescue waits ten minutes before retrying with new stock', () => {
  const dead = { ...pet(), health: 0, coins: 0, medicine: {} }
  const at = dead.settledAt
  dead.workAuto = { enabled: false, below: 200, since: at, until: at + 3_600_000,
    care: { ...defaultCompanionCare(), revive: true, budget: 0 } }
  const blocked = settleCare(dead, at)
  assert.equal(blocked.workCareLog[0].kind, 'clinic-budget')
  const stocked = { ...blocked, medicine: { '60001': 1 } }
  const waiting = settleCare(stocked, at + 30_000)
  assert.equal(waiting.health, 0)
  assert.equal(waiting.medicine['60001'], 1)
  assert.equal(settleCare(waiting, at + 600_000).health, 5)
  assert.equal(health.treat(stocked, '60001', false, at + 30_000).health, 5)
})

test('burial freezes the current save and only that buried pet can be replaced', () => {
  const dead = { ...pet(), health: 0, lifeChangedAt: pet().settledAt, medicine: { '60001': 1 } }
  const at = dead.settledAt + 10
  assert.equal(health.buryPet(pet(), dead, at), undefined)
  assert.equal(health.buryPet({ ...dead, healthVersion: 2 }, dead, at), undefined)
  const buried = health.buryPet(dead, dead, at)
  assert.equal(buried.buriedAt, at)
  assert.equal(health.treat(buried, '60001', false, at + 100), undefined)
  assert.equal(settleCare(buried, at + 600_000), buried)
  assert.equal(health.canReadopt(buried, buried), true)
  assert.equal(health.canReadopt(dead, buried), false)
  assert.equal(health.canReadopt({ ...buried, bornAt: at }, buried), false)
})

test('a write from an old view only applies to the same active pet', () => {
  const shown = pet()
  const current = { ...shown, coins: 80 }
  assert.equal(careSaveForAction(shown, current), current)
  assert.equal(careSaveForAction(shown, { ...current, buriedAt: 123 }), undefined)
  assert.equal(careSaveForAction(shown, { ...current, bornAt: 123, hatching: true }), undefined)
  assert.equal(careSaveForAction(shown, { ...current, hatching: true }), undefined)
  assert.equal(careSaveForAction(shown, undefined), undefined)
})

test('manual revival saves an unplayed presentation without using another dose on acknowledgement', () => {
  const dead = { ...pet(), health: 0, medicine: { '60001': 1 } }
  const at = dead.settledAt + 1
  const rescued = health.treat(dead, '60001', false, at)
  assert.equal(rescued.pendingRevival.at, at)
  assert.equal(rescued.pendingRevival.automatic, false)
  assert.ok(rescued.pendingRevival.gains.includes('体力 +100'))
  assert.equal(rescued.revivalPresentedAt, undefined)
  const shown = health.acknowledgeRevival(rescued, at)
  assert.equal(shown.revivalPresentedAt, at)
  assert.equal(shown.pendingRevival, undefined)
  assert.equal(shown.medicine['60001'], 0)
  assert.equal(health.acknowledgeRevival(shown, at), shown)
})

test('unable to pay is non-mutating and emergency rescue has no consultation fee', () => {
  const poor = { ...pet(), coins: 9 }
  assert.equal(health.visitClinic(poor, health.diagnosis(poor), 'consult').save, undefined)
  const diagnosed = { ...poor, diagnosed: true }
  assert.equal(health.visitClinic(diagnosed, health.diagnosis(diagnosed), 'treat').save, undefined)
  const emergency = { ...pet(), health: 0, coins: 0, medicine: { '60001': 1, '10003': 1 } }
  assert.equal(health.treat(emergency, '10003', false), undefined)
  const checked = health.visitClinic(emergency, health.diagnosis(emergency), 'consult').save
  assert.equal(checked.coins, 0)
  const cured = health.visitClinic(checked, health.diagnosis(checked), 'treat').save
  assert.equal(cured.health, 5)
  assert.equal(cured.medicine['60001'], 0)
  assert.equal(cured.coins, 0)
})

test('the twelve diagnoses follow the three original illness progressions', () => {
  const cures = [
    ['10003', '20003', '30003', '40003'],
    ['10001', '30004', '20001', '30001'],
    ['10002', '20002', '30002', '40002'],
  ]
  for (const [illness, line] of cures.entries()) {
    for (const [step, id] of line.entries()) {
      const sick = { ...pet(), illness, health: 4 - step, medicine: { [id]: 1 } }
      const diagnosis = health.diagnosis(sick)
      assert.equal(diagnosis.remedy, id)
      assert.equal(diagnosis.consultation, (step + 1) * 10)
      assert.equal(health.treat(sick, id, false).health, 5)
    }
  }
  const before = { ...pet(), health: 1, diagnosed: true, medicine: { '10001': 1 } }
  const worse = health.treat(before, '10001', false)
  assert.equal(worse.health, 0)
  assert.equal(worse.diagnosed, false)
  assert.equal(worse.medicine['10001'], 0)
})
