import type { CareSave } from './classic-care.ts'
import { addCareLog } from './classic-companion-care.ts'
import { companionActive } from './classic-work.ts'
import { scaleIncome } from './classic-economy.ts'
import { beijingDate, beijingMidnight } from './classic-day.ts'

// Name, icon, purchase rank, seed price, hours, harvest experience, base yield, unit sale price.
const cropRows = [
  ['radish', '白萝卜', '🥬', 1, 80, 14, 10, 24, 18],
  ['apple', '苹果', '🍎', 1, 75, 20, 12, 24, 18],
  ['grape', '葡萄', '🍇', 1, 70, 17, 11, 24, 18],
  ['carrot', '胡萝卜', '🥕', 2, 90, 16, 12, 25, 20],
  ['peach', '桃子', '🍑', 2, 85, 16, 14, 25, 20],
  ['watermelon', '西瓜', '🍉', 2, 90, 19, 15, 25, 20],
  ['chili', '辣椒', '🌶️', 3, 110, 16, 16, 22, 22],
  ['potato', '土豆', '🥔', 3, 120, 17, 14, 22, 22],
  ['banana', '香蕉', '🍌', 3, 95, 20, 18, 22, 22],
  ['tomato', '西红柿', '🍅', 4, 110, 18, 18, 26, 24],
  ['eggplant', '茄子', '🍆', 4, 120, 20, 20, 26, 24],
  ['pea', '豌豆', '🫛', 4, 120, 20, 20, 26, 24],
  ['pineapple', '菠萝', '🍍', 4, 110, 28, 18, 26, 24],
  ['maize', '玉米', '🌽', 5, 105, 19, 22, 20, 28],
  ['pomelo', '柚子', '🍋', 5, 120, 22, 32, 20, 28],
  ['strawberry', '草莓', '🍓', 6, 130, 24, 26, 24, 18],
  ['pumpkin', '南瓜', '🎃', 7, 300, 22, 28, 28, 30],
  ['orange', '橘子', '🍊', 7, 160, 24, 26, 28, 30],
  ['pomegranate', '石榴', '🍒', 8, 170, 27, 20, 30, 32],
  ['coconut', '椰子', '🥥', 9, 190, 30, 28, 30, 35],
] as const
const hour = 3_600_000
const max = Number.MAX_SAFE_INTEGER
const maxDate = 8.64e15
const liveInterval = 5_000
export const farmReclaimCost = 10_000
export const farmCrops = cropRows.map(([id, name, icon, rank, price, hours, exp, baseYield, sale]) =>
  ({ id, name, icon, rank, price, hours, exp, baseYield, sale }))
export const farmCropById = new Map<string, typeof farmCrops[number]>(farmCrops.map(crop => [crop.id, crop]))
export const farmFertilizers = [
  { id: 'normal', name: '普通化肥', price: 500, hours: 2 },
  { id: 'fast', name: '快速化肥', price: 800, hours: 3.5 },
  { id: 'rapid', name: '急速化肥', price: 1000, hours: 5 },
] as const
const fertilizerById = new Map<string, typeof farmFertilizers[number]>(farmFertilizers.map(item => [item.id, item]))
export const farmProducts = [
  ...farmCrops.map(crop => ({ ...crop, stockId: crop.id, units: 1, category: 'seed' as const })),
  ...farmFertilizers.map(item => ({ ...item, stockId: item.id, units: 1, rank: 1, icon: '🧴', category: 'fertilizer' as const })),
  ...farmFertilizers.slice(1).map(item => ({ ...item, id: `${item.id}-pack`, name: `${item.name} 5+2 礼包`,
    price: item.price * 5, stockId: item.id, units: 7, rank: 1, icon: '📦', category: 'fertilizer' as const })),
]
const productsById = new Map(farmProducts.map(item => [item.id, item]))
export const farmHazards = { dry: '干旱', weeds: '杂草', insects: '虫害' } as const
type Hazard = keyof typeof farmHazards
const hazards = Object.keys(farmHazards) as Hazard[]
type Counts = Partial<Record<string, number>>
type Crop = { id: string; plantedAt: number; accelerated: number; hazards: Hazard[]; yield?: number; harvested?: true }
export type FarmPlot = { open: boolean; crop?: Crop; dry?: true }
export type FarmState = { plots: FarmPlot[]; bag: Counts; barn: Counts; rank: number; exp: number;
  revision: number; through: number; lastAutoAt?: number; reminder?: { at: number; fields: string[] } }
export type FarmPlotAction = 'plant' | 'water' | 'weed' | 'kill' | 'fertilize' | 'harvest' | 'clear' | 'reclaim'
export type FarmBatchAction = 'plant' | 'care' | 'harvest' | 'clear'
export type FarmAction = { action: 'buy'; id: string; quantity: number }
  | { action: 'sell'; id: string; quantity: number; expectedIncome?: number }
  | { action: 'plot'; mode: FarmPlotAction; index: number; id?: string }
  | { action: 'batch'; mode: FarmBatchAction; id?: string }
  | { action: 'sellAll'; expectedIncome?: number }
export type FarmRequest = FarmAction & { revision: number }
export type FarmResult = { save: CareSave; message: string; plots: number[] } | { error: string }

const empty: FarmState = { plots: Array.from({ length: 18 }, (_, index) => ({ open: index < 6 })),
  bag: {}, barn: {}, rank: 1, exp: 1, revision: 0, through: 0 }
export const farmState = (save: CareSave) => save.farm ?? empty

export function farmWeather(now: number) {
  const localHour = beijingDate(now).getUTCHours()
  if (localHour < 7 || localHour >= 18) return 'night'
  const day = Math.floor(beijingMidnight(now) / (24 * hour))
  return (Math.imul(day, 0x9e3779b1) >>> 31) === 0 ? 'rain' : 'sun'
}

const isDry = (plot: FarmPlot) => plot.dry || plot.crop?.hazards.includes('dry')
export function farmPlotHazards(plot: FarmPlot): Hazard[] {
  const cropIssues = plot.crop?.hazards.filter(issue => issue !== 'dry') ?? []
  return isDry(plot) ? ['dry', ...cropIssues] : cropIssues
}

function withHazards(plot: FarmPlot, issues: Hazard[]): FarmPlot {
  const dry = issues.includes('dry') || undefined
  const crop = plot.crop && { ...plot.crop, hazards: issues.filter(issue => issue !== 'dry') }
  return { ...plot, crop, dry }
}

export function farmPlotView(plot: FarmPlot, now: number) {
  const crop = plot.crop
  const item = crop && farmCropById.get(crop.id)!
  if (!crop || !item) return { item, stage: plot.open ? '空地' : '待开垦', remaining: 0, progress: 0 }
  const total = item.hours * hour
  const age = Math.max(0, now - crop.plantedAt) + crop.accelerated
  const progress = Math.min(1, age / total)
  const stage = crop.harvested ? '已收获' : ['播种', '发芽', '长叶', '开花', '结果', '成熟'][Math.floor(progress * 5)]!
  return { item, stage, remaining: Math.max(0, total - age), progress }
}

export function farmRipe(farm: FarmState, now: number) {
  return farm.plots.filter(plot => plot.crop && !plot.crop.harvested && !farmPlotView(plot, Math.max(now, farm.through)).remaining).length
}

export function farmNews(save: CareSave, now: number) {
  const farm = save.farm
  if (!farm || !save.health || save.hatching || save.pausedAt !== undefined || save.buriedAt !== undefined) return
  if (farm.reminder && now - farm.reminder.at < 30 * 60_000) return
  let ripe = 0
  let stressed = 0
  const fields = farm.plots.flatMap((plot, index) => {
    const crop = plot.crop
    if (!crop || crop.harvested) return []
    const key = `${index}:${crop.plantedAt}`
    if (!farmPlotView(plot, Math.max(now, farm.through)).remaining) {
      ripe++
      return [`${key}:ripe`]
    }
    const issues = farmPlotHazards(plot)
    if (!issues.length) return []
    stressed++
    return issues.map(hazard => `${key}:${hazard}`)
  })
  if (!fields.some(id => !farm.reminder?.fields.includes(id))) return
  return { ripe, stressed, save: { ...save, farm: { ...farm, reminder: { at: now, fields } } } }
}

function advanceFarm(farm: FarmState, now: number, random: () => number, live = false): FarmState {
  if (now <= farm.through) return farm
  let changed = false
  const plots = farm.plots.map(plot => {
    const crop = plot.crop
    if (!crop || crop.yield !== undefined) return plot
    const item = farmCropById.get(crop.id)!
    const maturesAt = crop.plantedAt + item.hours * hour - crop.accelerated
    const exposure = Math.max(0, Math.min(now, maturesAt) - Math.max(farm.through, crop.plantedAt))
    const ripe = now >= maturesAt
    const previous = farmPlotHazards(plot)
    const chance = 1 - Math.exp(-exposure / (4 * hour))
    const issues = ripe && !(live && now - farm.through <= 3 * liveInterval) ? previous
      : hazards.filter(hazard => previous.includes(hazard) || random() < chance)
    if (issues.length === previous.length && !ripe) return plot
    const ripeYield = ripe ? Math.max(1, item.baseYield - 3 + Math.floor(random() * 6) - 2 * issues.length) : undefined
    changed = true
    return withHazards({ ...plot, crop: { ...crop, yield: ripeYield } }, issues)
  })
  return { ...farm, plots: changed ? plots : farm.plots, through: now, revision: farm.revision + Number(changed) }
}

export function settleFarm(save: CareSave, now: number, live = false): CareSave {
  const farm = save.farm
  if (!farm || !farm.plots.some(plot => plot.crop && plot.crop.yield === undefined)) return save
  if (now - farm.through < (live ? liveInterval : 60_000)
    && !farm.plots.some(plot => plot.crop && plot.crop.yield === undefined && !farmPlotView(plot, now).remaining)) return save
  const next = advanceFarm(farm, now, Math.random, live)
  return next === farm ? save : { ...save, farm: next }
}

const careTool = { water: 'dry', weed: 'weeds', kill: 'insects' } as const
const batchLabels = { harvest: '收获', care: '照料', clear: '清理', plant: '播种' } as const
const nothingToDo = { harvest: '没有成熟的作物。', care: '当前没有需要照料的田块。',
  clear: '没有已收获的作物可以清理。', plant: '没有空地或可用种子。' } as const

function farmChanges(state: FarmState, now: number, random: () => number) {
  const farm = { ...state, plots: [...state.plots], bag: { ...state.bag }, barn: { ...state.barn }, through: now }
  function addExp(exp: number) {
    farm.exp += exp
    while (farm.exp >= farm.rank * 100) farm.exp -= farm.rank++ * 100
  }
  function use(id: string) {
    const count = farm.bag[id] ?? 0
    if (!count) return false
    if (count === 1) delete farm.bag[id]
    else farm.bag[id] = count - 1
    return true
  }
  function changePlot(index: number, mode: FarmPlotAction | 'care' | 'autoCare', id?: string) {
    const plot = farm.plots[index]
    if (!plot?.open) return 0
    const crop = plot.crop
    if (mode === 'plant') {
      if ((crop && !crop.harvested) || !id || !farmCropById.has(id) || !use(id)) return 0
      farm.plots[index] = { open: true, dry: isDry(plot) || undefined, crop: { id, plantedAt: now, accelerated: 0, hazards: [] } }
      return 1
    }
    if (mode === 'water' || mode === 'weed' || mode === 'kill' || mode === 'care' || mode === 'autoCare') {
      const issues = farmPlotHazards(plot)
      const next = mode === 'care' || mode === 'autoCare' ? [] : issues.filter(hazard => hazard !== careTool[mode])
      const cured = issues.length - next.length
      if (!cured) return 0
      farm.plots[index] = withHazards(plot, next)
      addExp(mode === 'autoCare' ? 2 : cured * 2)
      return cured
    }
    if (!crop) return 0
    if (mode === 'clear') {
      farm.plots[index] = { open: true, dry: isDry(plot) || undefined }
      return 1
    }
    if (crop.harvested) return 0
    const item = farmCropById.get(crop.id)!
    if (mode === 'harvest') {
      const amount = crop.yield
      if (!amount || (farm.barn[crop.id] ?? 0) > max - amount) return 0
      farm.barn[crop.id] = (farm.barn[crop.id] ?? 0) + amount
      farm.plots[index] = { open: true, dry: isDry(plot) || undefined, crop: { ...crop, hazards: [], harvested: true } }
      addExp(item.exp)
      return amount
    }
    if (mode === 'fertilize') {
      const fertilizer = id && fertilizerById.get(id)
      if (!fertilizer || crop.yield !== undefined || !use(fertilizer.id)) return 0
      const accelerated = Math.min(item.hours * hour, crop.accelerated + fertilizer.hours * hour)
      const ripeYield = now - crop.plantedAt + accelerated >= item.hours * hour
        ? Math.max(1, item.baseYield - 3 + Math.floor(random() * 6) - farmPlotHazards(plot).length * 2) : undefined
      farm.plots[index] = { ...plot, crop: { ...crop, accelerated, yield: ripeYield } }
      return 1
    }
    return 0
  }
  function batch(mode: FarmBatchAction | 'autoCare', preferred?: string) {
    const plots: number[] = []
    let total = 0
    for (const [index, plot] of farm.plots.entries()) {
      if (mode === 'clear' && !plot.crop?.harvested) continue
      if (mode === 'plant' && plot.crop) continue
      const seed = mode === 'plant' ? preferred && farm.bag[preferred] && farmCropById.has(preferred) ? preferred
        : Object.keys(farm.bag).find(key => farmCropById.has(key)) : undefined
      const changed = changePlot(index, mode, seed)
      if (changed) {
        total += changed
        plots.push(index)
      }
    }
    return { plots, total }
  }
  return { farm, changePlot, batch }
}

export function updateFarm(save: CareSave, request: FarmRequest, now: number, random = Math.random, live = false): FarmResult {
  if (save.hatching || save.buriedAt !== undefined) return { error: '当前存档无法操作农场。' }
  const current = farmState(save)
  if (current.revision !== request.revision || current.revision >= max - 1) return { error: '农场已更新，请确认田块或库存后再操作。' }
  const through = Math.max(current.through, now)
  const { farm, changePlot, batch } = farmChanges(advanceFarm(current, through, random, live), through, random)
  const success = (message: string, plots: number[] = [], coins = save.coins): FarmResult =>
    ({ save: { ...save, coins, farm: { ...farm, revision: current.revision + 1 } }, message, plots })

  if (request.action === 'buy') {
    const product = productsById.get(request.id)
    if (!product || !Number.isSafeInteger(request.quantity) || request.quantity < 1) return { error: '请选择商品和有效数量。' }
    if (farm.rank < product.rank) return { error: `农场达到 ${product.rank} 级后才能购买。` }
    const cost = product.price * request.quantity
    const count = (farm.bag[product.stockId] ?? 0) + request.quantity * product.units
    if (!Number.isSafeInteger(cost) || !Number.isSafeInteger(count) || save.coins < cost) return { error: '元宝不足或数量过多。' }
    farm.bag[product.stockId] = count
    return success(`购入${product.name} × ${request.quantity}，花费 ${cost} 元宝，已放入背包。`, [], save.coins - cost)
  }
  if (request.action === 'sell' || request.action === 'sellAll') {
    const all = request.action === 'sellAll'
    const rows = all ? Object.entries(farm.barn) : [[request.id, request.quantity] as const]
    let income = 0
    if (!rows.length) return { error: '仓库里没有可以出售的作物。' }
    for (const [id, count] of rows) {
      const item = farmCropById.get(id)
      const available = farm.barn[id] ?? 0
      if (!item || count === undefined || !Number.isSafeInteger(count) || count < 1 || count > available) return { error: '仓库库存已变化，请重新选择数量。' }
      income += count * item.sale
      if (count === available) delete farm.barn[id]
      else farm.barn[id] = available - count
    }
    income = scaleIncome(income, save.workDifficulty)
    if (!Number.isSafeInteger(income) || income > max - save.coins) return { error: '出售后将超过元宝上限，请减少数量。' }
    if (request.expectedIncome !== undefined && request.expectedIncome !== income) return { error: '出售金额已变化，请重新确认。' }
    return success(`出售成功，获得 ${income} 元宝。`, [], save.coins + income)
  }
  if (request.action === 'batch') {
    const { plots, total } = batch(request.mode, request.id)
    if (!plots.length) return { error: nothingToDo[request.mode] }
    return success(`${batchLabels[request.mode]} ${plots.length} 块地${request.mode === 'harvest' ? `，共 ${total} 份作物` : ''}。`, plots)
  }
  if (request.action !== 'plot') return { error: '无法识别农场操作。' }
  const { index, mode, id } = request
  const plot = farm.plots[index]
  if (!plot) return { error: '未找到这块田。' }
  if (mode === 'reclaim') {
    if (index !== farm.plots.findIndex(land => !land.open)) return { error: '请按地块顺序开垦。' }
    if (save.coins < farmReclaimCost) return { error: `开垦需要 ${farmReclaimCost} 元宝。` }
    farm.plots[index] = { open: true }
    return success(`已开垦 ${index + 1} 号田，花费 ${farmReclaimCost} 元宝。`, [index], save.coins - farmReclaimCost)
  }
  const amount = changePlot(index, mode, id)
  if (!amount) return { error: '田块状态或背包库存已变化，请确认后再操作。' }
  const labels = { plant: '已播种', water: '已浇水', weed: '已除草', kill: '已除虫', fertilize: '已施肥', harvest: `收获 ${amount} 份作物`, clear: '已清理' }
  return success(`${index + 1} 号田${labels[mode]}。`, [index])
}

export function autoFarmCare(save: CareSave, now: number): CareSave {
  const state = save.farm
  if (!state || !save.workAuto?.care?.farm || !companionActive(save.workAuto, now)
    || save.hatching || save.pausedAt !== undefined || save.buriedAt !== undefined || !save.health
    || now < state.through || now - (state.lastAutoAt ?? -Infinity) < 5 * 60_000 || state.revision >= max - 1) return save
  const { farm, batch } = farmChanges(advanceFarm(state, now, Math.random), now, Math.random)
  const harvest = batch('harvest')
  const cleared = batch('clear').plots.length
  const cared = batch('autoCare').plots.length
  const planted = batch('plant').plots.length
  farm.lastAutoAt = now
  if (!(harvest.total || cleared || cared || planted)) return { ...save, farm }
  farm.revision = state.revision + 1
  return { ...save, farm, workCareLog: addCareLog(save.workCareLog, { at: now, cost: 0, kind: 'farm', item: 'farm',
    harvested: harvest.plots.length, produce: harvest.total, cleared, cared, planted }) }
}

export function validFarm(state: FarmState | undefined) {
  const int = (value: unknown, min: number, limit = max) => typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= limit
  const validCounts = (counts: Counts, validId: (id: string) => boolean) => !!counts && typeof counts === 'object' && !Array.isArray(counts)
    && Object.entries(counts).every(([id, count]) => validId(id) && int(count, 1))
  return state === undefined || !!state && int(state.revision, 0) && int(state.through, 0, maxDate)
    && int(state.rank, 1, 20_000_000) && int(state.exp, 0, state.rank * 100 - 1)
    && (state.lastAutoAt === undefined || int(state.lastAutoAt, 0, state.through))
    && (state.reminder === undefined || !!state.reminder && int(state.reminder.at, 0, maxDate)
      && Array.isArray(state.reminder.fields) && state.reminder.fields.length > 0 && state.reminder.fields.length <= 54
      && state.reminder.fields.every(id => typeof id === 'string' && /^\d{1,2}:\d{1,16}:(ripe|dry|weeds|insects)$/.test(id)))
    && validCounts(state.bag, id => farmCropById.has(id) || fertilizerById.has(id))
    && validCounts(state.barn, id => farmCropById.has(id))
    && Array.isArray(state.plots) && state.plots.length === 18 && state.plots.every((plot, index, rows) => {
      if (!plot || typeof plot.open !== 'boolean' || (plot.dry !== undefined && (!plot.open || plot.dry !== true))
        || (index < 6 && !plot.open) || (index > 0 && plot.open && !rows[index - 1]?.open)) return false
      const crop = plot.crop
      return crop === undefined || !!crop && plot.open && farmCropById.has(crop.id)
        && int(crop.plantedAt, 0, state.through) && int(crop.accelerated, 0, farmCropById.get(crop.id)!.hours * hour)
        && Array.isArray(crop.hazards) && crop.hazards.every(hazard => hazards.includes(hazard)) && new Set(crop.hazards).size === crop.hazards.length
        && (crop.yield === undefined || int(crop.yield, 1, farmCropById.get(crop.id)!.baseYield + 2))
        && (crop.harvested === undefined || crop.harvested === true && crop.yield !== undefined)
    })
}
