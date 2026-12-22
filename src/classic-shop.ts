import { pinkStatus } from './classic-pink-diamond.ts'
import { goodsStock, growthProgress, type CareSave } from './classic-care.ts'
import { goodsById, type Good, type GoodsCategory } from './classic-catalog.ts'

const feeding = ['food', 'clean', 'medicine'] as const
export const shopGroups = [
  { id: 'recommended', label: '推荐', categories: feeding },
  { id: 'feeding', label: '喂养', categories: feeding },
  { id: 'utility', label: '功能', categories: ['toy', 'nums'] },
  { id: 'dress', label: '装扮', categories: ['background'] },
] as const

export type ShopGroup = (typeof shopGroups)[number]
export type PurchaseLine = { id: string; quantity: number; unitPrice?: number }
export type PurchaseResult = { ok: true; save: CareSave; total: number; count: number } | { ok: false; error: string }

export function groupFor(category: GoodsCategory) {
  return category === 'background' ? shopGroups[3] : category === 'toy' || category === 'nums' ? shopGroups[2] : shopGroups[1]
}

export function shopPrice(good: Good, member: boolean) {
  const price = good.price ?? 0
  return member ? Math.round(price * .8) : price
}

export function purchaseRestriction(good: Good, level: number, member = false) {
  if (good.price === undefined) return '商城未出售'
  if (good.member && !member) return '仅粉钻可购买'
  if (good.level && good.level > level) return `需要 Lv. ${good.level}`
  return ''
}

export function purchaseGoods(save: CareSave, lines: readonly PurchaseLine[], now = Date.now()): PurchaseResult {
  const member = pinkStatus(save, now).active
  if (!lines.length) return { ok: false, error: '购物车里还没有商品。' }
  let total = 0
  let count = 0
  const level = growthProgress(save.growth).level
  const inventory = { ...save.inventory }
  const medicine = { ...save.medicine }
  for (const { id, quantity, unitPrice } of lines) {
    const good = goodsById.get(id)
    if (!good || good.price === undefined || !Number.isSafeInteger(quantity) || quantity < 1) {
      return { ok: false, error: '商品或数量无效。' }
    }
    const blocked = purchaseRestriction(good, level, member)
    if (blocked) return { ok: false, error: `${good.name} · ${blocked}` }
    const price = shopPrice(good, member)
    if (unitPrice !== undefined && price !== unitPrice) return { ok: false, error: '粉钻状态已变化，请核对新价格后再购买。' }
    count += quantity
    total += price * quantity
    const stock = good.category === 'medicine' ? medicine : inventory
    stock[id] = (stock[id] ?? goodsStock(save, good)) + quantity
    if (!Number.isSafeInteger(stock[id]) || !Number.isSafeInteger(total) || !Number.isSafeInteger(count)) {
      return { ok: false, error: '商品数量超出可结算范围。' }
    }
  }
  if (save.coins < total) return { ok: false, error: `元宝不足，还差 ${total - save.coins} 元宝。` }
  return { ok: true, save: { ...save, coins: save.coins - total, inventory, medicine }, total, count }
}
