import type { CareSave } from './classic-care.ts'
import { catalog, goodsById } from './classic-catalog.ts'
import { scaleIncome, type EconomyDifficulty } from './classic-economy.ts'
import { validCompanionCare, type CompanionCare } from './classic-companion-care.ts'
import { schools, studyAttributes, subjects, type Subject } from './classic-study.ts'

type Trait = keyof typeof studyAttributes
type Traits = Partial<Record<Trait, number>>
type Education = Partial<Record<Subject, number>>

type Job = {
  id: string
  name: string
  icon: string
  description: string
  level: number
  minutes: number
  wage: number
  gains: Traits
  education?: Education
  traits?: Traits
}

export const jobs: readonly Job[] = [
  { id: 'bz', name: '搬砖', icon: '🧱', description: '把一车砖料送到工地。', level: 2, minutes: 30, wage: 10, gains: { strength: 1 } },
  { id: 'nwg', name: '泥瓦工', icon: '🛠️', description: '在工地砌墙，检查每一道砖缝。', level: 4, minutes: 30, wage: 30, gains: { intelligence: 1, strength: 1 }, education: { labouring: 10 } },
  { id: 'hj', name: '花匠', icon: '🌷', description: '照看花圃，给新苗换盆。', level: 6, minutes: 30, wage: 40, gains: { charm: 10 }, education: { manner: 10 } },
  { id: 'yd', name: '园丁', icon: '🌱', description: '修整公园里的树篱和草坪。', level: 6, minutes: 30, wage: 60, gains: { intelligence: 10 }, education: { chinese: 10, art: 10 } },
  { id: 'mj', name: '木匠', icon: '🪚', description: '按图纸为小屋制作木家具。', level: 6, minutes: 30, wage: 80, gains: { intelligence: 10 }, education: { labouring: 10 } },
  { id: 'jz', name: '记者', icon: '🎙️', description: '采访街坊，记录社区新闻。', level: 6, minutes: 30, wage: 50, gains: { intelligence: 1 }, education: { chinese: 10 } },
  { id: 'ba', name: '保安', icon: '🛡️', description: '巡查场馆，协助访客入场。', level: 12, minutes: 30, wage: 100, gains: { strength: 10 }, education: { politics: 10, wushu: 10 } },
  { id: 'yy', name: '演员', icon: '🎭', description: '排练台词，在舞台上演出。', level: 12, minutes: 30, wage: 150, gains: { charm: 5, intelligence: 5, strength: 8 }, education: { manner: 31, labouring: 31 }, traits: { intelligence: 800, strength: 1000, charm: 800 } },
  { id: 'ls', name: '律师', icon: '⚖️', description: '整理卷宗，为委托人提供咨询。', level: 12, minutes: 30, wage: 170, gains: { charm: 5, intelligence: 8, strength: 5 }, education: { politics: 72 }, traits: { intelligence: 1500, strength: 900, charm: 900 } },
  { id: 'gs', name: '歌手', icon: '🎤', description: '为晚会排练独唱曲目。', level: 12, minutes: 30, wage: 190, gains: { intelligence: 5, strength: 5, charm: 8 }, education: { music: 31 }, traits: { intelligence: 1000, strength: 1000, charm: 1500 } },
  { id: 'mhj', name: '漫画家', icon: '✏️', description: '用分镜讲述小镇的日常故事。', level: 12, minutes: 30, wage: 210, gains: { intelligence: 9, strength: 6, charm: 6 }, education: { art: 31, labouring: 31 }, traits: { intelligence: 1800, strength: 1200, charm: 1200 } },
  { id: 'jc', name: '警察', icon: '🚓', description: '为社区值勤，帮助走失的访客。', level: 12, minutes: 30, wage: 230, gains: { intelligence: 9, strength: 6, charm: 6 }, education: { politics: 31, wushu: 72 }, traits: { intelligence: 1300, strength: 2000, charm: 1300 } },
  { id: 'cqz', name: '词曲者', icon: '🎼', description: '为乐团写一首新曲子。', level: 12, minutes: 30, wage: 250, gains: { intelligence: 6, strength: 6, charm: 9 }, education: { chinese: 31, music: 31 }, traits: { intelligence: 1300, strength: 1300, charm: 2000 } },
  { id: 'bj', name: '编辑', icon: '📝', description: '校对稿件，安排本期版面。', level: 12, minutes: 30, wage: 270, gains: { charm: 7, intelligence: 10, strength: 7 }, education: { chinese: 72 }, traits: { intelligence: 2400, strength: 1400, charm: 1400 } },
  { id: 'jl', name: '教练', icon: '🏅', description: '陪队员练习并记录成绩。', level: 14, minutes: 30, wage: 290, gains: { charm: 7, intelligence: 7, strength: 10 }, education: { pe: 72 }, traits: { charm: 1500, intelligence: 1500, strength: 2500 } },
  { id: 'jg', name: '教官', icon: '🎖️', description: '负责队列和集体训练。', level: 14, minutes: 30, wage: 300, gains: { strength: 10 }, education: { pe: 72 }, traits: { charm: 1500, intelligence: 1500, strength: 2000 } },
  { id: 'sys', name: '摄影师', icon: '📷', description: '记录集市里难忘的瞬间。', level: 14, minutes: 30, wage: 310, gains: { charm: 10, intelligence: 7, strength: 7 }, education: { art: 72 }, traits: { charm: 2600, intelligence: 1600, strength: 1600 } },
  { id: 'jzs', name: '建筑师', icon: '📐', description: '设计适合小镇的新建筑。', level: 14, minutes: 60, wage: 780, gains: { charm: 8, intelligence: 8, strength: 8 }, education: { art: 72, mathematics: 72 }, traits: { charm: 3000, intelligence: 3000, strength: 3000 } },
  { id: 'zhj', name: '指挥家', icon: '🎻', description: '带领乐团排练合奏。', level: 14, minutes: 60, wage: 780, gains: { charm: 8, intelligence: 8, strength: 8 }, education: { pe: 72, music: 72 }, traits: { charm: 3000, intelligence: 3000, strength: 3000 } },
  { id: 'zdx', name: '科研人员', icon: '🔬', description: '记录观察结果，整理实验报告。', level: 14, minutes: 80, wage: 1024, gains: { charm: 9, intelligence: 9, strength: 9 }, education: { chinese: 72, mathematics: 72, art: 72, pe: 72 }, traits: { charm: 4000, intelligence: 4000, strength: 4000 } },
  { id: 'wdj', name: '武道家', icon: '🥋', description: '演示基本功，指导学员练习。', level: 14, minutes: 60, wage: 900, gains: { charm: 8, intelligence: 8, strength: 9 }, education: { pe: 72, labouring: 72, wushu: 72 }, traits: { charm: 2500, intelligence: 2500, strength: 3500 } },
  { id: 'wrm', name: '万人迷', icon: '🌟', description: '参加社区见面会，回应观众提问。', level: 14, minutes: 60, wage: 900, gains: { charm: 9, intelligence: 8, strength: 8 }, education: { art: 72, music: 72, manner: 72 }, traits: { charm: 3500, intelligence: 2500, strength: 2500 } },
  { id: 'cww', name: '宠物王', icon: '👑', description: '主持庆典，为优胜者颁奖。', level: 16, minutes: 100, wage: 1800, gains: { charm: 10, intelligence: 10, strength: 10 }, education: { wushu: 168, politics: 168, manner: 168 }, traits: { charm: 12000, intelligence: 12000, strength: 12000 } },
  { id: 'spg', name: '公务员', icon: '🏛️', description: '办理社区事务，解答居民疑问。', level: 16, minutes: 120, wage: 2048, gains: { charm: 10, intelligence: 10, strength: 10 }, education: { chinese: 168, mathematics: 168, politics: 168, music: 168, art: 168, manner: 168, pe: 168, labouring: 168, wushu: 168 }, traits: { charm: 15000, intelligence: 15000, strength: 15000 } },
]

export type WorkAuto = { enabled: boolean; below: number; until: number; lastAt?: number; since?: number; selfCare?: boolean; care?: CompanionCare }
export const defaultWorkAuto: WorkAuto = { enabled: false, below: 200, until: 0, selfCare: true }
export function companionActive(config: WorkAuto | undefined, time: number) {
  return !!config && (config.since ?? 0) <= time && time < config.until
}
type ShiftMode = 'manual' | 'automatic' | 'queued'
export type Shift = { job: string; startedAt: number; minutesDone: number; automatic?: true; id?: number; mode?: ShiftMode; careCost?: number }
export type WorkGift = { id: string; quantity: number }
export type ShiftResult = { job: string; endedAt: number; status: 'finished' | 'stopped' | 'mood' | 'health'; wage?: number; gifts?: WorkGift[]; shiftId?: number; mode?: ShiftMode; careCost?: number }
export type WorkHistory = ShiftResult | { job: string; startedAt: number; status: 'automatic' | 'queued' }
const historyLimit = 50
const isStamp = (stamp: number) => Number.isSafeInteger(stamp) && stamp >= 0 && stamp <= 8.64e15
const validShiftDetails = (mode?: ShiftMode, careCost?: number) =>
  (mode === undefined || ['manual', 'automatic', 'queued'].includes(mode))
  && (careCost === undefined || Number.isSafeInteger(careCost) && careCost >= 0)

export function shiftIdentity(shift: Shift) {
  return shift.id ?? shift.startedAt
}

export function beginShift(save: CareSave, job: string, now: number, mode: ShiftMode): Shift {
  return { job, startedAt: now, minutesDone: 0, id: Math.max(now, (save.shiftResult?.shiftId ?? -1) + 1),
    mode, careCost: 0, automatic: mode === 'manual' ? undefined : true }
}

export function shiftMode(shift: Shift, history: WorkHistory[] | undefined): ShiftMode | undefined {
  if (shift.mode) return shift.mode
  if (!shift.automatic) return 'manual'
  const started = history?.filter(entry => 'startedAt' in entry)
  return started?.find(entry => entry.job === shift.job && entry.startedAt === shiftIdentity(shift))?.status
}

export function shiftReceipt(shift: Shift, result: ShiftResult, history?: WorkHistory[]): ShiftResult {
  const mode = shiftMode(shift, history)
  return { ...result, shiftId: shiftIdentity(shift), ...(mode ? { mode } : {}),
    ...(shift.careCost === undefined ? {} : { careCost: shift.careCost }) }
}

export function receiptRead(save: CareSave, receipt: ShiftResult) {
  return save.workReceiptSeenId === undefined || receipt.shiftId === undefined
    ? save.workReceiptSeenAt === receipt.endedAt
    : save.workReceiptSeenId === receipt.shiftId
}

export function workReceiptDetails(result: ShiftResult) {
  const mode = result.mode && { manual: '手动上岗', automatic: '低余额自动打工', queued: '循环托管' }[result.mode]
  const wage = result.status === 'finished' ? result.wage : 0
  return [mode, result.careCost === undefined ? undefined : `班中照料支出 ${result.careCost} 元宝`,
    wage !== undefined && result.careCost !== undefined ? `净收入 ${wage - result.careCost} 元宝` : undefined].filter(Boolean).join(' · ')
}

export function workHistoryFor(save: Pick<CareSave, 'workHistory' | 'shiftResult'>) {
  return save.workHistory ?? (save.shiftResult ? [save.shiftResult] : [])
}

export function appendWorkHistory(save: Pick<CareSave, 'workHistory' | 'shiftResult'>, entry: WorkHistory) {
  return [entry, ...workHistoryFor(save)].slice(0, historyLimit)
}

export function finishShift(save: CareSave, result: ShiftResult): CareSave {
  if (save.shift) result = shiftReceipt(save.shift, result, save.workHistory)
  return { ...save, shift: undefined, shiftResult: result, workHistory: appendWorkHistory(save, result) }
}

export const jobsById = new Map(jobs.map(job => [job.id, job]))
const giftPools = {
  clean: catalog.filter(good => good.category === 'clean'),
  food: catalog.filter(good => good.category === 'food'),
  medicine: catalog.filter(good => good.category === 'medicine'),
}
export const shiftGiftIds = [...giftPools.food, ...giftPools.clean, ...giftPools.medicine].map(good => good.id)

export function collectedGoods(save: CareSave) {
  const known = new Set(save.collectedGoods)
  for (const id of [...Object.keys(save.inventory), ...Object.keys(save.medicine)]) if (goodsById.has(id)) known.add(id)
  for (const entry of workHistoryFor(save)) {
    if ('endedAt' in entry) for (const { id } of entry.gifts ?? []) known.add(id)
  }
  for (const mail of save.mailbox ?? []) {
    if (mail.claimed) for (const { id } of mail.goods) known.add(id)
  }
  for (const entry of save.workCareLog ?? []) if (entry.kind === 'treated') known.add(entry.item)
  return known
}

export function workWage(job: Job, difficulty?: EconomyDifficulty) {
  return scaleIncome(job.wage, difficulty)
}

export function drawShiftGifts(): WorkGift[] {
  const counts = new Map<string, number>()
  const total = Math.random() < .75 ? 1 : 2
  for (let index = 0; index < total; index += 1) {
    const draw = Math.random()
    const pool = giftPools[draw < .43 ? 'clean' : draw < .86 ? 'food' : 'medicine']
    const { id } = pool[Math.floor(Math.random() * pool.length)]!
    counts.set(id, (counts.get(id) ?? 0) + 1)
  }
  return Array.from(counts, ([id, quantity]) => ({ id, quantity }))
}

export function addWorkGifts(save: Pick<CareSave, 'inventory' | 'medicine'>, gifts: readonly WorkGift[]) {
  const inventory = { ...save.inventory }
  const medicine = { ...save.medicine }
  for (const { id, quantity } of gifts) {
    const stock = goodsById.get(id)?.category === 'medicine' ? medicine : inventory
    stock[id] = Math.min(Number.MAX_SAFE_INTEGER, (stock[id] ?? 0) + quantity)
  }
  return { inventory, medicine }
}

export function workRequirements(save: CareSave, job: Job, level: number) {
  const requirements: { label: string; target: string; met: boolean; subject?: Subject }[] = [{ label: '等级', target: `Lv. ${job.level}`, met: level >= job.level }]
  for (const [key, target] of Object.entries(job.traits ?? {})) {
    const trait = key as Trait
    requirements.push({ label: studyAttributes[trait], target: `${save[trait] ?? 0} / ${target}`, met: (save[trait] ?? 0) >= target })
  }
  for (const [subject, name] of subjects) {
    const threshold = job.education?.[subject]
    if (!threshold) continue
    const school = schools[schools.findIndex(entry => entry.offset === threshold) - 1]!
    requirements.push({ label: '学历', target: school.label + name, met: (save.lessons?.[subject] ?? 0) >= threshold, subject })
  }
  return requirements
}

export function workBlock(save: CareSave) {
  if (save.hatching) return '孵化后就可以打工。'
  if (save.health === 0) return '企鹅需要急救才能继续打工。'
  if (save.health !== 5) return '等企鹅恢复健康再去打工吧。'
  if (save.pausedAt !== undefined) return '恢复成长后就可以打工。'
  if (save.mood <= 0) return '企鹅现在没有心情打工。'
  if (save.lesson) return '企鹅正在上课，等下课再去打工。'
  if (save.shift) return '企鹅已经在打工了，等下班再选岗位。'
  if (save.trip) return '企鹅正在旅行，回来后再打工。'
}

function autoWorkPlan(save: CareSave, level: number, now: number): { job: Job } | { reason: string } {
  const config = save.workAuto
  if (!config?.enabled) return { reason: '低余额自动打工已关闭。' }
  if (!companionActive(config, now)) return { reason: '贴心宝贝当前未开通或已到期。' }
  if (save.coins >= config.below) return { reason: '余额达到设定的门槛，暂时无需打工。' }
  if (save.custody?.running) return { reason: '循环托管优先，低余额安排排在其后。' }
  const blocked = workBlock(save)
  if (blocked) return { reason: blocked }
  const afterStart = (config.lastAt ?? -Infinity) + 600_000
  const afterStop = save.shiftResult?.status !== 'finished' ? (save.shiftResult?.endedAt ?? -Infinity) + 600_000 : -Infinity
  const wait = Math.ceil((Math.max(afterStart, afterStop) - now) / 60_000)
  if (wait > 0) return { reason: `自动安排冷却中，约 ${wait} 分钟后可再安排。` }
  const job = jobs.reduce<Job | undefined>((best, candidate) => {
    const rate = workWage(candidate, save.workDifficulty) / candidate.minutes
    if (best && rate <= workWage(best, save.workDifficulty) / best.minutes) return best
    return workRequirements(save, candidate, level).every(item => item.met) ? candidate : best
  }, undefined)
  return job ? { job } : { reason: '目前没有符合等级、属性和学历要求的岗位。' }
}

export function autoWorkStatus(save: CareSave, level: number, now: number) {
  const plan = autoWorkPlan(save, level, now)
  return 'reason' in plan ? plan.reason : `小屋空闲时可自动安排「${plan.job.name}」。`
}

export function autoStartWork(save: CareSave, level: number, now: number) {
  const plan = autoWorkPlan(save, level, now)
  if ('reason' in plan) return save
  const { job } = plan
  return { ...save, workAuto: { ...save.workAuto!, lastAt: now },
    workHistory: appendWorkHistory(save, { job: job.id, startedAt: now, status: 'automatic' }),
    shift: beginShift(save, job.id, now, 'automatic') }
}

export function buyWorkAuto(save: CareSave, currency: 'coins' | 'diamonds', units: number, day: number, now = day) {
  if (save.hatching || !Number.isInteger(units) || units < 1 || units > 30) return
  const cost = currency === 'coins' ? units * 300 : units
  const balance = save[currency] ?? 0
  if (balance < cost) return
  const config = save.workAuto ?? defaultWorkAuto
  const until = Math.max(config.until, day) + units * (currency === 'coins' ? 1 : 3) * 86_400_000
  return { ...save, [currency]: balance - cost, workAuto: { ...config, until, since: companionActive(config, now) ? config.since : now } }
}

export function workGains(job: Job) {
  return Object.entries(job.gains).map(([key, value]) => `${studyAttributes[key as Trait]} +${value}`).join(' · ')
}

export function workResultText(result: ShiftResult) {
  const job = jobsById.get(result.job)!
  if (result.status === 'finished') return `${job.name}下班了 · 元宝 +${result.wage ?? job.wage} · ${workGains(job)}`
  if (result.status === 'mood') return `${job.name}已中止。企鹅的心情耗尽，本次没有工资和属性奖励。`
  if (result.status === 'health') return `${job.name}已中止。请先照顾企鹅，本次没有工资和属性奖励。`
  return `${job.name}已停止，本次没有工资和属性奖励。`
}

export function validWork(save: Partial<CareSave>) {
  const { shift, shiftResult, workDifficulty, workReceiptSeenAt, workAuto, workHistory } = save
  if (shift !== undefined) {
    const job = shift && jobsById.get(shift.job)
    if (!job || !shift || save.lesson || save.hatching || !isStamp(shift.startedAt) || !Number.isInteger(shift.minutesDone)
      || shift.minutesDone < 0 || shift.minutesDone >= job.minutes
      || (shift.automatic !== undefined && shift.automatic !== true)
      || (shift.id !== undefined && !isStamp(shift.id)) || !validShiftDetails(shift.mode, shift.careCost)) return false
  }
  if (workDifficulty !== undefined && workDifficulty !== 'easy' && workDifficulty !== 'standard') return false
  if (workReceiptSeenAt !== undefined && !isStamp(workReceiptSeenAt)) return false
  if (save.workReceiptSeenId !== undefined && !isStamp(save.workReceiptSeenId)) return false
  if (workAuto !== undefined && (!workAuto || typeof workAuto.enabled !== 'boolean' || !Number.isSafeInteger(workAuto.below)
    || workAuto.below < 1 || workAuto.below > 100_000 || !isStamp(workAuto.until)
    || (workAuto.lastAt !== undefined && !isStamp(workAuto.lastAt))
    || (workAuto.since !== undefined && (!isStamp(workAuto.since) || workAuto.since >= workAuto.until))
    || (workAuto.selfCare !== undefined && typeof workAuto.selfCare !== 'boolean') || !validCompanionCare(workAuto.care))) return false
  if (workHistory !== undefined && (!Array.isArray(workHistory) || workHistory.length > historyLimit || !workHistory.every(entry =>
    entry && (entry.status === 'automatic' || entry.status === 'queued'
      ? jobsById.has(entry.job) && isStamp(entry.startedAt) : validShiftResult(entry as ShiftResult))))) return false
  return shiftResult === undefined || validShiftResult(shiftResult)
}

function validShiftResult(shiftResult: ShiftResult) {
  return !!shiftResult && jobsById.has(shiftResult.job) && isStamp(shiftResult.endedAt)
    && (shiftResult.shiftId === undefined || isStamp(shiftResult.shiftId)) && validShiftDetails(shiftResult.mode, shiftResult.careCost)
    && ['finished', 'stopped', 'mood', 'health'].includes(shiftResult.status)
    && (shiftResult.wage === undefined || shiftResult.status === 'finished' && Number.isSafeInteger(shiftResult.wage) && shiftResult.wage >= 0)
    && (shiftResult.gifts === undefined || shiftResult.status === 'finished' && Array.isArray(shiftResult.gifts)
      && shiftResult.gifts.length >= 1 && shiftResult.gifts.length <= 2
      && shiftResult.gifts.every(gift => gift && ['food', 'clean', 'medicine'].includes(goodsById.get(gift.id)?.category ?? '')
        && Number.isInteger(gift.quantity) && gift.quantity >= 1 && gift.quantity <= 2)
      && new Set(shiftResult.gifts.map(gift => gift.id)).size === shiftResult.gifts.length
      && shiftResult.gifts.reduce((sum, gift) => sum + gift.quantity, 0) <= 2)
}
