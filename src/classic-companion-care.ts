import { schools, subjects, type Subject } from './classic-study.ts'
import { careGoods, goodsById, type CareCategory, type Good } from './classic-catalog.ts'
import { purchaseRestriction, shopPrice } from './classic-shop.ts'
import type { CareSave } from './classic-care.ts'

export type CompanionCare = {
  food: CarePreference
  clean: CarePreference
  toy: CarePreference
  restock: boolean
  budget: number
  homeCare?: boolean
  exam?: boolean
  heal?: boolean
  revive?: boolean
  notify?: boolean
  fish?: boolean
  fishFeed?: boolean
  farm?: boolean
}
type CarePreference = { below: number; id: string }
export type CareSpend = { day: number; coins: number }
const careLogKinds = ['used', 'purchased', 'treated', 'revived', 'clinic-budget', 'clinic-balance'] as const
export type CareLogEntry = { at: number; cost: number } & (
  { kind: typeof careLogKinds[number]; item: string; activity?: 'travel' | 'study' | 'home' }
  | { kind: 'exam'; item: Subject; school: string; activity?: undefined }
  | { kind: 'pond'; item: 'pond'; harvested: number; earned: number; fed: number; activity?: undefined }
  | { kind: 'farm'; item: 'farm'; harvested: number; produce: number; cleared: number; cared: number; planted: number; activity?: undefined }
)
const careLogLimit = 50
const nonnegative = (value: number) => Number.isSafeInteger(value) && value >= 0

export function addCareLog(log: CareLogEntry[] | undefined, entry: CareLogEntry) {
  return [entry, ...(log ?? [])].slice(0, careLogLimit)
}

export function validCareLog(log: CareLogEntry[] | undefined) {
  return log === undefined || Array.isArray(log) && log.length <= careLogLimit && log.every(entry =>
    !!entry && Number.isSafeInteger(entry.at) && entry.at >= 0 && entry.at <= 8.64e15
    && Number.isSafeInteger(entry.cost) && entry.cost >= 0
    && (entry.kind === 'exam' ? entry.cost === 0 && entry.activity === undefined && subjects.some(([id]) => id === entry.item)
      && schools.some(school => school.key === entry.school && school.key !== 'xwzj')
      : entry.kind === 'pond' ? entry.item === 'pond' && entry.activity === undefined
      && [entry.harvested, entry.earned, entry.fed].every(nonnegative)
      : entry.kind === 'farm' ? entry.item === 'farm' && entry.activity === undefined
        && [entry.harvested, entry.produce, entry.cleared, entry.cared, entry.planted].every(nonnegative)
      : careLogKinds.includes(entry.kind) && goodsById.has(entry.item) && (entry.activity === undefined || ['travel', 'study', 'home'].includes(entry.activity))))
}

export function careLogText(entry: CareLogEntry) {
  if (entry.kind === 'exam') {
    const name = subjects.find(([id]) => id === entry.item)![1]
    return `${schools.find(school => school.key === entry.school)!.label}${name}考试通过，升学啦！`
  }
  if (entry.kind === 'farm') return ['农场照料',
    entry.harvested && `收获 ${entry.harvested} 块地，共 ${entry.produce} 份作物`,
    entry.cleared && `清理 ${entry.cleared} 块地`, entry.cared && `照料 ${entry.cared} 块地`,
    entry.planted && `播种 ${entry.planted} 块地`,
  ].filter(Boolean).join(' · ')
  if (entry.kind === 'pond') return [
    entry.harvested ? `池塘收获 ${entry.harvested} 尾鱼，获得 ${entry.earned} 元宝` : '',
    entry.fed ? `喂养 ${entry.fed} 尾鱼，花费 ${entry.cost} 元宝` : '',
  ].filter(Boolean).join(' · ')
  const name = goodsById.get(entry.item)?.name
  const prefix = entry.activity === 'travel' ? '旅途中' : entry.activity === 'study' ? '学习时' : entry.activity === 'home' ? '在小屋' : ''
  if (entry.kind === 'used') return `${prefix}使用背包里的${name} × 1`
  if (entry.kind === 'purchased') return `${prefix}花 ${entry.cost} 元宝买了${name} × 1，并已使用`
  if (entry.kind === 'treated') return `带企鹅看病，使用${name} × 1，共花 ${entry.cost} 元宝`
  if (entry.kind === 'revived') return `使用还魂丹复活企鹅，共花 ${entry.cost} 元宝`
  if (entry.item === '60001') return entry.kind === 'clinic-budget' ? '今日照料预算不足，无法购买还魂丹' : '元宝不足，无法购买还魂丹'
  return entry.kind === 'clinic-budget' ? '今日照料预算不足，企鹅还需要看病' : '元宝不足，企鹅还需要看病'
}

export const carePreferences = [
  { category: 'food', label: '饱食', stat: 'satiety', effect: 'satiety' },
  { category: 'clean', label: '清洁', stat: 'cleanliness', effect: 'clean' },
  { category: 'toy', label: '心情', stat: 'mood', effect: 'mood' },
] as const

export const defaultCompanionCare = (): CompanionCare => ({
  food: { below: 60, id: '' }, clean: { below: 60, id: '' }, toy: { below: 60, id: '' },
  restock: false, budget: 500,
})

const buyableCare = careGoods.filter(good => good.price !== undefined && good.price > 0)
type Supplies = Pick<CareSave, 'inventory' | 'satiety' | 'cleanliness' | 'mood' | 'coins'>

export function selectCompanionSupply(save: Supplies, settings: CompanionCare, cap: number, level: number, spent: number, member = false) {
  for (const { category, stat, effect } of carePreferences) {
    const max = category === 'toy' ? 1000 : cap
    const current = save[stat]
    const { below, id } = settings[category]
    if (current >= max * below / 100) continue
    const deficit = max - current
    const chosen = goodsById.get(id)
    if (chosen?.category === category && save.inventory[id] && (chosen[effect] ?? 0) > 0) return { good: chosen, cost: 0 }
    let best: Good | undefined
    let overflow: Good | undefined
    for (const [id, count] of Object.entries(save.inventory)) {
      const good = goodsById.get(id)
      const gain = good?.[effect] ?? 0
      if (!count || good?.category !== category || gain <= 0) continue
      if (gain <= deficit && gain > (best?.[effect] ?? 0)) best = good
      if (gain > deficit && gain < (overflow?.[effect] ?? Infinity)) overflow = good
    }
    const available = best ?? overflow
    if (available) return { good: available, cost: 0 }
    if (!settings.restock) continue
    const remaining = Math.min(save.coins, settings.budget - spent)
    let bestBuy: Good | undefined
    let ratio = Infinity
    for (const good of buyableCare) {
      const gain = good[effect] ?? 0
      const price = shopPrice(good, member)
      if (good.category !== category || gain <= 0 || price > remaining || purchaseRestriction(good, level, member)) continue
      if (price / gain >= ratio) continue
      bestBuy = good
      ratio = price / gain
    }
    if (bestBuy) return { good: bestBuy, cost: shopPrice(bestBuy, member) }
  }
}

export function validCompanionCare(settings: CompanionCare | undefined) {
  return settings === undefined || !!settings && typeof settings.restock === 'boolean'
    && (settings.homeCare === undefined || typeof settings.homeCare === 'boolean')
    && (settings.exam === undefined || typeof settings.exam === 'boolean')
    && (settings.heal === undefined || typeof settings.heal === 'boolean')
    && (settings.revive === undefined || typeof settings.revive === 'boolean')
    && (settings.notify === undefined || typeof settings.notify === 'boolean')
    && (settings.fish === undefined || typeof settings.fish === 'boolean')
    && (settings.fishFeed === undefined || typeof settings.fishFeed === 'boolean')
    && (settings.farm === undefined || typeof settings.farm === 'boolean')
    && Number.isSafeInteger(settings.budget) && settings.budget >= 0 && settings.budget <= 10_000_000
    && carePreferences.every(({ category }) => validPreference(settings[category], category))
}

function validPreference(value: CarePreference, category: CareCategory) {
  return !!value && Number.isInteger(value.below) && value.below >= 0 && value.below <= 100
    && typeof value.id === 'string' && (value.id === '' || goodsById.get(value.id)?.category === category)
}
