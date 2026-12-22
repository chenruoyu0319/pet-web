import rows from './classic-catalog.json' with { type: 'json' }

export type CareCategory = 'food' | 'clean' | 'toy'
export type GoodsCategory = CareCategory | 'medicine' | 'nums' | 'background'
export type TimedCategory = CareCategory | 'background'

export interface Good {
  id: string
  category: GoodsCategory
  name: string
  path?: string
  imageExtension?: '.png' | '.jpg'
  description?: string
  price?: number
  level?: number
  member?: boolean
  recommended?: boolean
  satiety?: number
  clean?: number
  mood?: number
  intelligence?: number
  charm?: number
  strength?: number
  minutes?: number
  growth?: number
  attribute?: 'yb' | 'diamond' | 'growth' | 'health'
  value?: number
}

export type CareGood = Good & { category: CareCategory }
export const isCareGood = (good: Good): good is CareGood =>
  good.category === 'food' || good.category === 'clean' || good.category === 'toy'

export const catalog = rows as readonly Good[]
export const goodsById = new Map(catalog.map(good => [good.id, good]))
export const careGoods = catalog.filter(isCareGood)
export const stockName: Record<GoodsCategory, string> = {
  food: '食物', clean: '清洁', medicine: '药品', toy: '玩具', nums: '属性', background: '背景',
}

export function goodsFile(good: Good) {
  return good.path ? `good-${good.id}${good.imageExtension ?? good.path.slice(good.path.lastIndexOf('.'))}` : undefined
}

export function goodsImage(good?: Good) {
  const file = good && goodsFile(good)
  return file ? import.meta.env.BASE_URL + '__classic-pet/' + file : undefined
}

export function goodsEffects(good: Good) {
  const fields: [string, number | undefined][] = [
    ['饱食', good.satiety], ['清洁', good.clean], ['心情', good.mood], ['智力', good.intelligence],
    ['魅力', good.charm], ['体力', good.strength],
  ]
  if (good.attribute === 'yb') fields.push(['元宝', good.value])
  if (good.attribute === 'diamond') fields.push(['钻石', good.value])
  if (good.attribute === 'growth') fields.push(['成长', good.value])
  if (good.attribute === 'health') fields.push(['健康', good.value])
  const effects = fields.filter(([, amount]) => amount)
    .map(([label, amount]) => `${label} ${amount! > 0 ? '+' : ''}${amount}`)
  if (good.minutes) effects.push(`持续 ${good.minutes} 分钟`)
  if (good.growth) effects.push(`期间成长 +${good.growth} / 小时`)
  return effects.join(' · ')
}
