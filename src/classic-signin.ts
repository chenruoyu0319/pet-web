import { legacyOnlineDayStart, type CareSave } from './classic-care.ts'
import { pinkStatus } from './classic-pink-diamond.ts'
import { goodsById } from './classic-catalog.ts'
import { addWorkGifts, type WorkGift } from './classic-work.ts'
import { beijingDate as signinCalendarDate, beijingDayStart as signinDayStart, beijingMidnight as calendarDay,
  savedTaskDay } from './classic-day.ts'
import poolIds from './classic-signin-pools.json' with { type: 'json' }
import retiredIds from './classic-signin-retired.json' with { type: 'json' }

export const signinPools = poolIds.map(ids => ids.map(id => goodsById.get(id)!))
export const signinRetiredIds = new Set(retiredIds)
const giftWaitMs = 20 * 60_000
const historyLimit = 50
const birthdayFoods = '100010496 100010497 10011014 100010033 100010100 100010106 100010109 100010110 100010123 100010197 100010241 100010298 100010305 100010337 100010338 100010461 100010489 100010491 100010494'.split(' ')
const kinds = ['daily', 'online', 'growth', 'birthday'] as const
type ReceiptKind = typeof kinds[number]
export type SigninAction = Exclude<ReceiptKind, 'birthday'>
export type SigninReceipt = {
  kind: ReceiptKind
  goods: WorkGift[]
  diamonds: number
  cost: number
  digits?: string
  at?: number
}
export type SigninState = {
  day: number
  clock?: 'beijing'
  signed: number[]
  gifts: number
  nextGiftMs: number
  growthDigits?: string
  extraGrowthDigits?: string
  birthdayDate?: number
  history?: SigninReceipt[]
  birthday?: true // Legacy local-day marker.
  last?: SigninReceipt // Legacy receipt, saved without its exact claim time.
}

const nonnegative = (value: number) => Number.isSafeInteger(value) && value >= 0

export { signinCalendarDate, signinDayStart }

function validReceipt(receipt: SigninReceipt) {
  return !!receipt && kinds.includes(receipt.kind)
    && nonnegative(receipt.cost) && nonnegative(receipt.diamonds)
    && (receipt.at === undefined || nonnegative(receipt.at) && receipt.at <= 8.64e15)
    && (receipt.digits === undefined || typeof receipt.digits === 'string' && /^[0-5][0-9]{2}$/.test(receipt.digits))
    && Array.isArray(receipt.goods) && receipt.goods.length <= 2
    && receipt.goods.every(entry => entry && goodsById.has(entry.id) && nonnegative(entry.quantity) && entry.quantity > 0)
}

const validDraw = (digits: string) => typeof digits === 'string' && /^[0-5][0-9]{2}$/.test(digits) && digits !== '000'

export function validSignin(state?: SigninState) {
  if (state === undefined) return true
  if (!state || !nonnegative(state.day) || !Array.isArray(state.signed)
    || !state.signed.every((day, i) => nonnegative(day) && day <= state.day && (i === 0 || day > state.signed[i - 1]!))
    || !nonnegative(state.gifts) || !nonnegative(state.nextGiftMs) || state.nextGiftMs < giftWaitMs
    || (state.clock !== undefined && state.clock !== 'beijing')
    || (state.growthDigits !== undefined && !validDraw(state.growthDigits))
    || (state.extraGrowthDigits !== undefined && (!state.growthDigits || !validDraw(state.extraGrowthDigits)))
    || (state.birthday !== undefined && state.birthday !== true)
    || (state.birthdayDate !== undefined && (!nonnegative(state.birthdayDate) || state.birthdayDate > 8.64e15))) return false
  return (state.last === undefined || validReceipt(state.last))
    && (state.history === undefined || Array.isArray(state.history) && state.history.length <= historyLimit && state.history.every(validReceipt))
}

function normalizeSignin(state: SigninState | undefined): SigninState | undefined {
  if (!state || state.clock === 'beijing') return state
  const day = savedTaskDay(state)
  const signed = [...new Set(state.signed.map(day => savedTaskDay({ day })))]
  return { ...state, day, signed, clock: 'beijing',
    birthdayDate: state.birthday ? calendarDay(day) : state.birthdayDate }
}

export function signinHistory(save: CareSave): SigninReceipt[] {
  const state = save.signin
  return state?.history ?? (state?.last ? [state.last] : [])
}

export function signinStatus(save: CareSave, now: number) {
  const day = signinDayStart(now)
  const previous = normalizeSignin(save.signin)
  const state: SigninState = previous?.day === day ? previous
    : { day, clock: 'beijing', signed: previous?.signed ?? [], gifts: 0, nextGiftMs: giftWaitMs,
      birthdayDate: previous?.birthdayDate }
  const onlineDay = save.online?.signinDay ?? (save.online && legacyOnlineDayStart(save.online.through))
  const online = onlineDay === day ? save.online?.signinTodayMs ?? save.online?.todayMs ?? 0 : 0
  const available = !save.hatching && save.buriedAt === undefined && (previous?.day ?? day) <= day && (onlineDay ?? day) <= day
  const member = pinkStatus(save, now).active
  const draws = Number(!!state.growthDigits) + Number(!!state.extraGrowthDigits)
  const drawLimit = member ? 2 : 1
  return { day, state, online, available, member, draws, drawLimit, signed: state.signed.includes(day),
    remainingMs: Math.max(0, state.nextGiftMs - online), cost: state.gifts * 100 }
}

export function signinQuote(save: CareSave, action: SigninAction, now: number) {
  const status = signinStatus(save, now)
  return { action, day: status.day, gifts: status.state.gifts, cost: status.cost, draws: status.draws, member: status.member }
}

export type SigninQuote = ReturnType<typeof signinQuote>

function loot(random: () => number, tier?: number): WorkGift {
  if (tier === undefined) {
    const roll = random()
    tier = roll <= .02 ? 0 : roll <= .27 ? 1 : 2
  }
  const pool = signinPools[tier]!
  return { id: pool[Math.floor(random() * pool.length)]!.id, quantity: 1 }
}

function award(save: CareSave, state: SigninState, receipt: SigninReceipt, now: number) {
  receipt = { ...receipt, at: now }
  const history = signinHistory(save)
  const earned = receipt.goods.length || receipt.diamonds
  const next: CareSave = { ...save, ...addWorkGifts(save, receipt.goods),
    coins: save.coins - receipt.cost, diamonds: Math.min(Number.MAX_SAFE_INTEGER, (save.diamonds ?? 0) + receipt.diamonds),
    signin: { ...state, last: undefined, history: earned ? [receipt, ...history].slice(0, historyLimit) : history } }
  return { save: next, receipt }
}

export function claimSignin(save: CareSave, quote: SigninQuote, now: number, random = Math.random):
  { save: CareSave; receipt: SigninReceipt; error?: never } | { error: string } {
  const status = signinStatus(save, now)
  const { state } = status
  if (!status.available) return { error: '当前还不能领取签到奖励。' }
  if (status.day !== quote.day) return { error: '签到日已更新，请重新确认。' }
  if (quote.action === 'daily') {
    if (status.signed) return { error: '今日已经签到。' }
    const gift = loot(random)
    if (goodsById.get(gift.id)?.category === 'nums') gift.quantity = 20
    return award(save, { ...state, signed: [...state.signed, status.day] },
      { kind: 'daily', goods: [gift], diamonds: 1, cost: 0 }, now)
  }
  if (quote.action === 'online') {
    if (status.member !== quote.member || status.cost !== quote.cost || state.gifts !== quote.gifts) return { error: '礼包已变化，请重新确认。' }
    if (status.remainingMs) return { error: '在线时间还没达到领取条件。' }
    if (save.coins < status.cost) return { error: '元宝不足，无法领取本次礼包。' }
    const tier = Math.round(random() * (status.member ? 1000 : 10000)) < 2 ? 0 : state.gifts % 10 === 0 ? 1 : 2
    return award(save, { ...state, gifts: state.gifts + 1, nextGiftMs: status.online + giftWaitMs },
      { kind: 'online', goods: Array.from({ length: status.member ? 2 : 1 }, () => loot(random, tier)), diamonds: 0, cost: status.cost }, now)
  }
  if (quote.action !== 'growth' || status.draws !== quote.draws) return { error: '抽取次数已变化，请重新确认。' }
  if (status.draws >= status.drawLimit) return { error: '今天的成长值已抽完。' }
  const rand = (max: number) => Math.round(random() * max)
  const digits = String(rand(rand(rand(5)))) + rand(rand(9)) + rand(9)
  const value = Number(digits)
  const drawn = state.growthDigits ? { ...state, extraGrowthDigits: digits } : { ...state, growthDigits: digits }
  return award(save, value ? drawn : state,
    { kind: 'growth', goods: value ? [{ id: 'growth', quantity: value }] : [], diamonds: 0, cost: 0, digits }, now)
}

export function claimSigninBirthday(save: CareSave, now: number, random = Math.random) {
  const { available, state } = signinStatus(save, now)
  const date = calendarDay(now)
  if (!available || (state.birthdayDate ?? -1) >= date || save.bornAt === undefined || date <= calendarDay(save.bornAt)
    || (save.online?.totalMs ?? 0) <= 10 * 60_000
    || signinCalendarDate(now).getUTCDate() !== signinCalendarDate(save.bornAt).getUTCDate()) return
  const id = birthdayFoods[Math.round(random() * (birthdayFoods.length - 1))]!
  return award(save, { ...state, birthday: undefined, birthdayDate: date },
    { kind: 'birthday', goods: [{ id, quantity: 1 }], diamonds: 0, cost: 0 }, now)
}
