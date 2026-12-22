import { applyGoodEffects, careGains, type CareSave } from './classic-care.ts'
import { catalog, goodsById } from './classic-catalog.ts'

export const remedies = catalog.filter(good => good.category === 'medicine')
export type Remedy = string
export type TreatmentReceipt = { remedy: Remedy; at: number; before: number; after: number; cost: number; consultation?: number }
export type DeadPeriod = [from: number, until: number]
export type RevivalPresentation = { at: number; automatic: boolean; gains?: string[] }
const illnesses = [
  [['咳嗽', '10003'], ['支气管炎', '20003'], ['哮喘', '30003'], ['肺结核', '40003']],
  [['感冒', '10001'], ['发烧', '30004'], ['重感冒', '20001'], ['肺炎', '30001']],
  [['肚子胀', '10002'], ['胃炎', '20002'], ['胃溃疡', '30002'], ['胃癌', '40002']],
] as const

const prescribedConditions = new Map<string, string>(illnesses.flatMap(line => line.map(([condition, id]) => [id, condition] as const)))

export function medicineUseDescription(id: Remedy) {
  if (id === '60001') return '用于复活，也可在存活时确认使用。'
  const condition = prescribedConditions.get(id)
  return condition ? `对症处方 · ${condition}` : '当前病程暂无对应处方。'
}

export function rollIllness(): CareSave['illness'] {
  return Math.round(Math.random() * 2) as CareSave['illness']
}

export function validTreatmentReceipt(receipt?: TreatmentReceipt) {
  return receipt === undefined || !!receipt && goodsById.get(receipt.remedy)?.category === 'medicine'
    && Number.isSafeInteger(receipt.at) && receipt.at >= 0 && receipt.at <= 8.64e15
    && Number.isInteger(receipt.before) && receipt.before >= 0 && receipt.before <= 5
    && (receipt.after === 5 || (receipt.before > 0 && receipt.after === receipt.before - 1))
    && Number.isSafeInteger(receipt.cost) && receipt.cost >= 0
    && (receipt.consultation === undefined || validConsultationFee(receipt.consultation))
}

export function validConsultationFee(fee: number) {
  return Number.isInteger(fee) && fee >= 0 && fee <= 40 && fee % 10 === 0
}

export function validDeadPeriods(periods?: DeadPeriod[]) {
  return periods === undefined || Array.isArray(periods) && periods.every((period, i) => Array.isArray(period)
    && period.length === 2 && Number.isSafeInteger(period[0]) && Number.isSafeInteger(period[1])
    && period[0] >= (periods[i - 1]?.[1] ?? 0) && period[0] < period[1] && period[1] <= 8.64e15)
}

function closeDeadPeriod(save: CareSave, now: number): DeadPeriod[] {
  const from = save.lifeChangedAt ?? save.online?.through ?? save.bornAt ?? save.settledAt
  const periods = save.deadPeriods ?? []
  if (from >= now) return periods
  const result: DeadPeriod[] = []
  for (const [start, end] of [...periods, [from, now] as DeadPeriod].sort(([a], [b]) => a - b)) {
    const last = result.at(-1)
    if (last && last[1] >= start) last[1] = Math.max(last[1], end)
    else result.push([start, end])
  }
  return result
}

export function treatmentSummary(receipt: TreatmentReceipt, currentHealth: number) {
  const { before, after, cost, remedy, consultation } = receipt
  const name = goodsById.get(remedy)?.name
  const paid = cost > 0 ? `购药花费 ${cost} 元宝` : '使用背包里的 1 件药'
  const result = after === 5 ? (before === 0 ? '企鹅复活了' : before === 5 ? '已完成用药' : '用药后恢复健康')
    : after === 0 && currentHealth === 0 ? '药不对症，企鹅需要急救'
      : `药不对症，当时健康降至 ${after} / 5`
  const current = currentHealth === after ? '' : currentHealth === 5 ? ' · 企鹅现已恢复健康' : ` · 当前健康 ${currentHealth} / 5`
  const fees = consultation === undefined ? paid : `诊费 ${consultation} 元宝 · ${paid} · 合计 ${consultation + cost} 元宝`
  return `${name} · ${fees} · ${result}${current}`
}

export function medicineQuote(save: CareSave, remedy: Remedy) {
  return { remedy, bornAt: save.bornAt, egg: save.egg, health: save.health, illness: save.illness,
    stock: save.medicine[remedy] ?? 0, lastDoseAt: save.medicalReceipt?.at, lifeChangedAt: save.lifeChangedAt,
    healthVersion: save.healthVersion ?? 0 }
}

export type MedicineQuote = ReturnType<typeof medicineQuote>

export function useBagMedicine(save: CareSave, shown: MedicineQuote, now = Date.now()): { save?: CareSave; error?: string } {
  if (save.buriedAt !== undefined) return { error: '企鹅已安葬。' }
  const current = medicineQuote(save, shown.remedy)
  if (current.bornAt !== shown.bornAt || current.egg !== shown.egg || current.health !== shown.health
    || current.illness !== shown.illness || current.stock !== shown.stock || current.lastDoseAt !== shown.lastDoseAt
    || current.lifeChangedAt !== shown.lifeChangedAt || current.healthVersion !== shown.healthVersion) {
    return { error: '病情或药品库存有变化，请重新确认用药。' }
  }
  if (!current.stock) return { error: '这件药已经用完。' }
  if (save.health === 5 && shown.remedy !== '60001') return { error: '企鹅现在很健康，无需用这件药。' }
  if (save.health === 0 && shown.remedy !== '60001') return { error: '企鹅需要还魂丹才能复活。' }
  return { save: treat(save, shown.remedy, false, now) }
}

export function diagnosis(save: CareSave) {
  if (save.health === 5 || save.buriedAt !== undefined) return
  const [condition, remedy] = save.health === 0
    ? ['死亡', '60001'] as const : illnesses[save.illness][4 - save.health]!
  const good = goodsById.get(remedy)!
  const stock = save.medicine[remedy] ?? 0
  return { condition, remedy, good, name: good.name, stock, bornAt: save.bornAt, egg: save.egg, healthVersion: save.healthVersion ?? 0,
    consultation: save.health === 0 ? 0 : (5 - save.health) * 10,
    cost: stock ? 0 : Math.round((good.price ?? 50) * 1.2) }
}

export type ClinicQuote = NonNullable<ReturnType<typeof diagnosis>>

export function visitClinic(save: CareSave, shown: ClinicQuote, step: 'consult' | 'treat', now = Date.now()): { save?: CareSave; error?: string } {
  if (save.hatching) return { error: '孵化后就可以就诊。' }
  if (save.buriedAt !== undefined) return { error: '企鹅已安葬。' }
  const current = diagnosis(save)
  if (!current) return { error: '企鹅现在很健康，无需就诊。' }
  if (current.bornAt !== shown.bornAt || current.egg !== shown.egg
    || current.healthVersion !== shown.healthVersion || current.remedy !== shown.remedy || current.consultation !== shown.consultation) {
    return { error: '企鹅的病情已变化，请查看当前诊费和处方。' }
  }
  if (step === 'consult') {
    if (save.diagnosed) return { error: '诊费已支付，可以继续治疗。' }
    if (save.coins < current.consultation) return { error: '元宝不足，无法支付诊费。' }
    return { save: { ...save, coins: save.coins - current.consultation, diagnosed: true, clinicFeePaid: current.consultation } }
  }
  if (!save.diagnosed) return { error: '处方已失效，请重新诊断。' }
  if (current.cost !== shown.cost || Boolean(current.stock) !== Boolean(shown.stock)) {
    return { error: '药品库存或购药费用有变化，请重新确认。' }
  }
  if (save.coins < current.cost) return { error: '元宝不足，无法购买这次治疗需要的药品。' }
  return { save: treat(save, current.remedy, true, now) }
}

export function treat(save: CareSave, remedy: Remedy, prescribed: boolean, now = Date.now(), { automatic = false } = {}): CareSave | undefined {
  const result = diagnosis(save)
  const good = goodsById.get(remedy)
  if (save.hatching || save.buriedAt !== undefined || good?.category !== 'medicine' || (save.health === 0 && remedy !== '60001')) return
  if (!result && (prescribed || remedy !== '60001')) return
  const stock = save.medicine[remedy] ?? 0
  const cost = prescribed ? result?.cost ?? 0 : 0
  if (prescribed ? (!save.diagnosed || remedy !== result?.remedy || save.coins < cost) : !stock) return
  const health = remedy === result?.remedy || remedy === '60001' ? 5 : save.health - 1
  const updated: CareSave = { ...(automatic ? save : applyGoodEffects(save, good)), health, coins: save.coins - cost, diagnosed: false, clinicFeePaid: undefined,
    healthVersion: (save.healthVersion ?? 0) + 1,
    medicalReceipt: automatic ? save.medicalReceipt : { remedy, at: now, before: save.health, after: health, cost, consultation: save.clinicFeePaid },
    deadPeriods: save.health === 0 ? closeDeadPeriod(save, now) : save.deadPeriods,
    lifeChangedAt: (health === 0) !== (save.health === 0) ? now : save.lifeChangedAt,
    settledAt: save.health === 0 && save.pausedAt === undefined ? now : save.settledAt,
    medicine: stock ? { ...save.medicine, [remedy]: stock - 1 } : save.medicine }
  updated.pendingRevival = save.health === 0
    ? { at: now, automatic, ...(automatic ? {} : { gains: careGains(save, updated).split(' · ').filter(Boolean) }) }
    : health === 5 ? save.pendingRevival : undefined
  return updated
}

export function acknowledgeRevival(save: CareSave, at: number): CareSave {
  if (save.pendingRevival?.at !== at) return save
  return { ...save, pendingRevival: undefined, revivalPresentedAt: at }
}

function sameLife(save: CareSave, shown: CareSave) {
  return save.bornAt === shown.bornAt && save.egg === shown.egg && (save.healthVersion ?? 0) === (shown.healthVersion ?? 0)
    && save.lifeChangedAt === shown.lifeChangedAt
}

export function buryPet(save: CareSave, shown: CareSave, now: number): CareSave | undefined {
  if (save.health !== 0 || shown.health !== 0 || save.hatching || save.buriedAt !== undefined || !sameLife(save, shown)) return
  return { ...save, buriedAt: now, diagnosed: false, clinicFeePaid: undefined }
}

export function canReadopt(save: CareSave, shown: CareSave) {
  return save.buriedAt !== undefined && save.buriedAt === shown.buriedAt && sameLife(save, shown)
}
