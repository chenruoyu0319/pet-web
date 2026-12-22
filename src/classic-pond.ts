import fryData from './data/fries.json' with { type: 'json' }
import { growthProgress, onlineDayStart, type CareSave } from './classic-care.ts'
import { beijingDayStart } from './classic-day.ts'
import { scaleIncome } from './classic-economy.ts'
import { addCareLog } from './classic-companion-care.ts'
import { pinkStatus } from './classic-pink-diamond.ts'
import { companionActive } from './classic-work.ts'

export const fryCatalog = fryData
const fryById = new Map(fryCatalog.map(fry => [fry.fryid, fry]))
export const pondMaxCapacity = 5
export const pondModelIds = ['112', '113', '122', '123', '102', '103'] as const
export const pondFeedPrice = 10
export const pondMasterGoal = 1000
const hourMs = 3_600_000
const cap = Number.MAX_SAFE_INTEGER
const maxRevision = Math.floor(cap / pondMaxCapacity)
const reminderDelay = 30 * 60_000
const autoDelay = 5 * 60_000

export type PondFish = { id: number; fryId: number; slot: number; stockedAt: number; feedings: number }
export type PondState = {
  revision: number; through: number; harvested: number; fish: PondFish[]
  boost?: { day: number; used: number }
  reminder?: { at: number; ids: number[] }
  lastAutoAt?: number
  autoMaster?: number
}
type PondAction = { action: 'stock'; fryId: number; quantity: number }
  | { action: 'feed' | 'harvest' | 'release'; id: number }
  | { action: 'harvestAll' }
  | { action: 'boost' }
export type PondRequest = PondAction & { revision: number }
export type PondResult = { save: CareSave; message: string; slots: number[] } | { error: string }

const empty: PondState = { revision: 0, through: 0, harvested: 0, fish: [] }
export const pondState = (save: CareSave) => save.pond ?? empty
export const pondMasters = (state: PondState) => Math.floor(state.harvested / pondMasterGoal)
export const pondCapacity = (save: CareSave, now: number) => pinkStatus(save, now).active ? pondMaxCapacity : 3
export const pondModel = (egg: CareSave['egg'], level: number) =>
  pondModelIds[(level < 5 ? 0 : level < 8 ? 2 : 4) + (egg === 'blue' ? 0 : 1)]!

export function pondBoosts(save: CareSave, now: number) {
  const { active, level } = pinkStatus(save, now)
  const total = active ? level * 2 : 0
  const day = beijingDayStart(now)
  const boost = save.pond?.boost
  const used = boost?.day === day ? boost.used : boost && boost.day > day ? total : 0
  return { day, total, available: Math.max(0, total - used), used }
}

export function pondFishView(fish: PondFish, state: PondState, now: number) {
  const fry = fryById.get(fish.fryId)!
  const interval = fry.interval * 1000
  const age = Math.max(0, Math.max(now, state.through) - fish.stockedAt) + fish.feedings * hourMs
  const remaining = Math.max(0, 2 * interval - age)
  return { fry, age, remaining, stage: remaining === 0 ? '成熟' : age >= interval ? '成长中' : '鱼苗' }
}

export function settlePond(save: CareSave, now: number): CareSave {
  const state = save.pond
  if (!state || now <= state.through || !state.fish.some(fish => pondFishView(fish, state, state.through).remaining > 0)) return save
  return { ...save, pond: { ...state, through: now } }
}

export function fryRestriction(fry: typeof fryCatalog[number], level: number, member: boolean) {
  const conditions = []
  if (level < fry.level) conditions.push(`需要 Lv. ${fry.level}`)
  if (fry.flag === 1 && !member) conditions.push('仅粉钻可投放')
  return conditions.join('，')
}

export function ripePondFish(state: PondState, now: number) {
  return state.fish.filter(fish => pondFishView(fish, state, now).remaining === 0)
}

function fishSale(fish: PondFish[], save: CareSave) {
  const total = fish.reduce((sum, fish) => {
    const fry = fryById.get(fish.fryId)!
    return sum + fry.sell_price * fry.quantity
  }, 0)
  return Math.min(cap - save.coins, scaleIncome(total, save.workDifficulty))
}

export function pondNews(save: CareSave, now: number) {
  const state = save.pond
  if (!state || !save.health || save.hatching || save.buriedAt !== undefined || save.pausedAt !== undefined) return
  if (state.reminder && now - state.reminder.at < reminderDelay) return
  const ids = ripePondFish(state, now).map(fish => fish.id)
  if (!ids.some(id => !state.reminder?.ids.includes(id))) return
  return { count: ids.length, save: { ...save, pond: { ...state, through: Math.max(now, state.through), reminder: { at: now, ids } } } }
}

export function takePondMaster(save: CareSave, expected: number) {
  if (!save.pond || save.pond.autoMaster !== expected) return
  return { ...save, pond: { ...save.pond, autoMaster: undefined } }
}

export function autoPondCare(save: CareSave, now: number): CareSave {
  const state = pondState(save)
  const settings = save.workAuto?.care
  if (!settings?.fish || !companionActive(save.workAuto, now)
    || save.hatching || save.buriedAt !== undefined || !save.health || save.pausedAt !== undefined
    || state.revision >= maxRevision || now < state.through || (state.lastAutoAt !== undefined && now - state.lastAutoAt < autoDelay)) return save
  const checked = { ...state, through: now, lastAutoAt: now }
  const day = onlineDayStart(now)
  const spent = save.workCareSpend?.day === day ? save.workCareSpend.coins : 0
  const ripe = ripePondFish(state, now)
  const earned = fishSale(ripe, save)
  const remaining = state.fish.filter(fish => !ripe.includes(fish))
  const limit = settings.fishFeed && (save.workCareSpend?.day ?? day) <= day
    ? Math.floor(Math.min(save.coins + earned, Math.max(0, settings.budget - spent)) / pondFeedPrice) : 0
  const fed = Math.min(remaining.length, limit)
  if (!ripe.length && !fed) return { ...save, pond: checked }
  const cost = fed * pondFeedPrice
  const fish = remaining.map((fish, index) => index < fed ? { ...fish, feedings: fish.feedings + 1 } : fish)
  const updated = { ...checked, fish, revision: state.revision + 1,
    harvested: Math.min(cap, state.harvested + ripe.length) }
  const masters = pondMasters(updated)
  if (masters > pondMasters(state)) updated.autoMaster = masters
  return { ...save, coins: save.coins + earned - cost, pond: updated,
    workCareSpend: cost ? { day, coins: spent + cost } : save.workCareSpend,
    workCareLog: addCareLog(save.workCareLog, { at: now, kind: 'pond', item: 'pond', harvested: ripe.length, earned, fed, cost }),
  }
}

export function updatePond(save: CareSave, request: PondRequest, now: number): PondResult {
  if (save.hatching || save.buriedAt !== undefined) return { error: '当前存档无法操作池塘。' }
  const state = pondState(save)
  if (state.revision !== request.revision || state.revision >= maxRevision) return { error: '池塘已更新，请确认后再操作。' }
  const through = Math.max(state.through, now)
  const revision = state.revision + 1
  const commit = (fish: PondFish[], coins: number, message: string, slots: number[], harvested = state.harvested): PondResult =>
    ({ save: { ...save, coins, pond: { ...state, fish, revision, through, harvested } }, message, slots })
  const capacity = pondCapacity(save, now)
  const room = capacity - state.fish.length

  if (request.action === 'stock') {
    const { fryId, quantity } = request
    const fry = fryById.get(fryId)
    if (!fry) return { error: '这款鱼苗已下架。' }
    const restriction = fryRestriction(fry, growthProgress(save.growth).level, pinkStatus(save, now).active)
    if (restriction) return { error: restriction }
    if (room <= 0) return { error: '池塘没有空鱼位。' }
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > room) return { error: `请选择 1 至 ${room} 尾鱼苗。` }
    const cost = fry.price_yb * quantity
    if (save.coins < cost) return { error: `元宝不足，还差 ${cost - save.coins} 元宝。` }
    const slots = Array.from({ length: capacity }, (_, n) => n + 1)
      .filter(slot => !state.fish.some(fish => fish.slot === slot)).slice(0, quantity)
    const fish = slots.map((slot, i) => ({ id: (revision - 1) * pondMaxCapacity + i + 1, fryId, slot, stockedAt: through, feedings: 0 }))
    return commit([...state.fish, ...fish], save.coins - cost, `已投放 ${quantity} 尾${fry.name}，花费 ${cost} 元宝。`, slots)
  }

  if (request.action === 'boost') {
    const boost = pondBoosts(save, now)
    if (!boost.available) return { error: boost.total ? '今天的粉钻加速次数已用完。' : '开通粉钻后可以使用全塘加速。' }
    const growing = state.fish.filter(fish => pondFishView(fish, state, through).remaining)
    if (!growing.length) return { error: '池塘没有需要加速的鱼。' }
    const fish = state.fish.map(item => growing.includes(item) ? { ...item, feedings: item.feedings + 1 } : item)
    return { save: { ...save, pond: { ...state, fish, revision, through, boost: { day: boost.day, used: boost.used + 1 } } },
      message: `全塘加速 1 小时，今天还可用 ${boost.available - 1} 次。`, slots: growing.map(item => item.slot) }
  }

  if (request.action === 'harvestAll') {
    if (!state.fish.length) return { error: '池塘里没有鱼。' }
    const ripe = ripePondFish(state, through)
    if (!ripe.length) return { error: '还没有成熟的鱼。' }
    const coins = save.coins + fishSale(ripe, save)
    return commit(state.fish.filter(fish => !ripe.includes(fish)), coins,
      `收获 ${ripe.length} 尾成熟鱼，获得 ${coins - save.coins} 元宝。`, ripe.map(fish => fish.slot), Math.min(cap, state.harvested + ripe.length))
  }

  const fish = state.fish.find(item => item.id === request.id)
  if (!fish) return { error: '这尾鱼已经不在池塘里。' }
  const { fry, remaining } = pondFishView(fish, state, through)
  if (request.action === 'feed') {
    if (!remaining) return { error: '这尾鱼已经成熟，可以收获。' }
    if (save.coins < pondFeedPrice) return { error: '喂养需要 10 元宝，当前余额不足。' }
    return commit(state.fish.map(item => item === fish ? { ...fish, feedings: fish.feedings + 1 } : item),
      save.coins - pondFeedPrice, `已喂养${fry.name}，成长加速 1 小时。`, [fish.slot])
  }
  if (request.action === 'harvest' && remaining) return { error: '这尾鱼还没成熟。' }
  if (request.action === 'release' && !remaining) return { error: '这尾鱼已成熟，请选择收获。' }
  const value = remaining ? Math.floor(fry.price_yb / 2) : fry.sell_price * fry.quantity
  const coins = Math.min(cap, save.coins + scaleIncome(value, save.workDifficulty))
  return commit(state.fish.filter(item => item !== fish), coins,
    `已${remaining ? '放生' : '收获'}${fry.name}，获得 ${coins - save.coins} 元宝。`, [fish.slot],
    Math.min(cap, state.harvested + Number(remaining === 0)))
}

export function validPond(state: PondState | undefined) {
  const integer = (value: number, min: number, max: number) => Number.isSafeInteger(value) && value >= min && value <= max
  return state === undefined || !!state && integer(state.revision, 0, maxRevision)
    && integer(state.through, 0, 8.64e15) && integer(state.harvested, 0, cap)
    && Array.isArray(state.fish) && state.fish.length <= pondMaxCapacity
    && state.fish.every(fish => fish && integer(fish.id, 1, state.revision * pondMaxCapacity) && fryById.has(fish.fryId)
      && integer(fish.slot, 1, pondMaxCapacity) && integer(fish.stockedAt, 0, state.through) && integer(fish.feedings, 0, 8))
    && new Set(state.fish.map(fish => fish.id)).size === state.fish.length
    && new Set(state.fish.map(fish => fish.slot)).size === state.fish.length
    && (state.boost === undefined || !!state.boost && integer(state.boost.day, 0, state.through)
      && beijingDayStart(state.boost.day) === state.boost.day && integer(state.boost.used, 1, 14))
    && (state.reminder === undefined || !!state.reminder && integer(state.reminder.at, 0, state.through)
      && Array.isArray(state.reminder.ids) && state.reminder.ids.length > 0 && state.reminder.ids.length <= pondMaxCapacity
      && new Set(state.reminder.ids).size === state.reminder.ids.length && state.reminder.ids.every(id => integer(id, 1, state.revision * pondMaxCapacity)))
    && (state.lastAutoAt === undefined || integer(state.lastAutoAt, 0, state.through))
    && (state.autoMaster === undefined || integer(state.autoMaster, 1, pondMasters(state)))
}
