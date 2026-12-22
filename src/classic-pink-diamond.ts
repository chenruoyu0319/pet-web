import type { CareSave } from './classic-care.ts'
import { beijingDayStart } from './classic-day.ts'

const dayMs = 86_400_000
const levels = [0, 100, 300, 800, 1200, 2800, 5800]
export const pinkMonthlyCost = 10

export type PinkDiamond = { from: number; until: number; points: number; annual?: true; since?: number; growthSince?: number }
export type PinkQuote = { months: number; day: number; previousUntil: number }
export type PinkResult = { save: CareSave } | { error: string }

export const pinkGrowthBonus = 10

// Membership days reset at 06:00. A partial care minute only earns the part actually covered.
export function pinkGrowthWindow(state: PinkDiamond | undefined, start: number, end: number) {
  if (!state) return []
  const from = Math.max(start, state.growthSince ?? state.since ?? state.from)
  const until = Math.min(end, state.until)
  return until > from ? [{ from, until, perHour: pinkGrowthBonus }] : []
}

export function pinkStatus(save: Pick<CareSave, 'pinkDiamond'>, now: number) {
  const day = beijingDayStart(now)
  const state = save.pinkDiamond
  const active = !!state && now >= (state.since ?? state.from) && day < state.until
  const points = state ? Math.min(Number.MAX_SAFE_INTEGER, state.points
    + Math.max(0, Math.min(state.until, day) - state.from) / dayMs * 20) : 0
  const level = levels.filter(threshold => points >= threshold).length
  return { active, points, level, next: levels[level], until: state?.until ?? 0, annual: active && !!state?.annual }
}

export function pinkQuote(save: CareSave, months: number, now: number): PinkQuote {
  return { months, day: beijingDayStart(now), previousUntil: save.pinkDiamond?.until ?? 0 }
}

export function openPinkDiamond(save: CareSave, quote: PinkQuote, now: number): PinkResult {
  const { months, day, previousUntil } = quote
  if (save.hatching || save.buriedAt !== undefined) return { error: '当前存档无法开通粉钻。' }
  if (!Number.isInteger(months) || months < 1 || months > 12) return { error: '请选择 1 至 12 个月。' }
  const status = pinkStatus(save, now)
  if (day !== beijingDayStart(now) || previousUntil !== status.until || now < (save.pinkDiamond?.since ?? save.pinkDiamond?.from ?? 0)) {
    return { error: '粉钻状态已更新，请重新确认。' }
  }
  const cost = months * pinkMonthlyCost
  const balance = save.diamonds ?? 0
  if (balance < cost) return { error: `钻石不足，还差 ${cost - balance} 颗。` }
  const until = (status.active ? status.until : day) + (months === 12 ? 365 : months * 30) * dayMs
  const annual = months === 12 || status.annual ? true : undefined
  if (status.active && save.pinkDiamond) {
    return { save: { ...save, diamonds: balance - cost, pinkDiamond: { ...save.pinkDiamond, until, annual } } }
  }
  const last = pinkGrowthWindow(save.pinkDiamond, save.settledAt, save.pausedAt ?? now)
  return { save: { ...save, diamonds: balance - cost,
    pendingGrowthWindows: last.length ? [...(save.pendingGrowthWindows ?? []), ...last] : save.pendingGrowthWindows,
    pinkDiamond: { from: day, since: now, until, points: status.points, annual } } }
}

export function validPinkDiamond(state?: PinkDiamond) {
  if (state === undefined) return true
  const day = (value: number) => Number.isSafeInteger(value) && value >= 0 && value <= 8.64e15 && beijingDayStart(value) === value
  return !!state && day(state.from) && day(state.until) && state.until > state.from
    && (state.since === undefined || Number.isSafeInteger(state.since) && state.since >= state.from && state.since < state.until)
    && (state.growthSince === undefined || Number.isSafeInteger(state.growthSince) && state.growthSince >= (state.since ?? state.from) && state.growthSince <= 8.64e15)
    && Number.isSafeInteger(state.points) && state.points >= 0 && (state.annual === undefined || state.annual === true)
}
