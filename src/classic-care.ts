import { careGoods, goodsById, type CareCategory, type Good, type TimedCategory } from './classic-catalog.ts'
import { validMailbox, type PetMail } from './classic-mail.ts'
import { courseFor, validStudy, type Lesson, type LessonResult, type Subject } from './classic-study.ts'
import { addWorkGifts, appendWorkHistory, collectedGoods, companionActive, drawShiftGifts, finishShift, jobsById, shiftIdentity, shiftReceipt, validWork, workWage, type Shift, type ShiftResult, type WorkHistory } from './classic-work.ts'
import type { EconomyDifficulty } from './classic-economy.ts'
import { recordTaskAction, validWorkTasks, workTasksFor, type WorkTasks } from './classic-work-tasks.ts'
import type { WorkAuto } from './classic-work.ts'
import { addCareLog, defaultCompanionCare, selectCompanionSupply, validCareLog, type CareLogEntry, type CareSpend } from './classic-companion-care.ts'
import { queue, validCustody } from './classic-custody.ts'
import { signinDayStart, validSignin, type SigninState } from './classic-signin.ts'
import { beijingDayStart } from './classic-day.ts'
import { validPond, type PondState } from './classic-pond.ts'
import { validFarm, type FarmState } from './classic-farm.ts'
import { validEscape, type EscapeProgress } from './classic-escape.ts'
import { pinkGrowthBonus, pinkGrowthWindow, pinkStatus, validPinkDiamond, type PinkDiamond } from './classic-pink-diamond.ts'
import { earlyTripReturn, finishTrip, tripIdentity, tripMinutes, validTravel, type Trip, type TripResult, type TravelProgress } from './classic-travel.ts'
import { diagnosis, rollIllness, treat, validConsultationFee, validDeadPeriods, validTreatmentReceipt,
  type DeadPeriod, type RevivalPresentation, type TreatmentReceipt } from './classic-health.ts'
export { careGoods, goodsEffects, type CareCategory, type CareGood } from './classic-catalog.ts'

export type Egg = 'blue' | 'violet'
export type ProfileNameField = 'name' | 'ownerName'

export const eggs = [
  { id: 'blue', label: '蓝色企鹅蛋' },
  { id: 'violet', label: '紫色企鹅蛋' },
] as const

export const categories = [
  { id: 'food', label: '食品', icon: 'food.png', source: 'control/icons/weishi.png' },
  { id: 'clean', label: '清洁', icon: 'clean.png', source: 'control/icons/qingjie.png' },
  { id: 'toy', label: '玩具', icon: 'toy.png', source: 'control/icons/wanshua.png' },
] as const

type Counts = Partial<Record<string, number>>
export const starterInventory = { '10013006': 2, '102010001': 3, '10021008': 2, '10021005': 2, t0002: 1 } as const
export function careShortcuts(inventory: Counts, category: CareCategory) {
  const matching = careGoods.filter(good => good.category === category)
  const stocked = matching.filter(good => (inventory[good.id] ?? 0) > 0)
  if (stocked.length >= 3) return stocked.slice(0, 3)
  const empty = matching.filter(good => !inventory[good.id] && (Object.hasOwn(starterInventory, good.id) || Object.hasOwn(inventory, good.id)))
  return [...stocked, ...empty.slice(0, 3 - stocked.length)]
}

const birthMedicine = { '60001': 2, '50001': 1 }
export const timedCategories: TimedCategory[] = ['food', 'clean', 'toy', 'background']
type TimedEffect = { id: string; since?: number; until: number; expired?: true; growthSince?: number }
type GrowthWindow = { from: number; until: number; perHour: number }
export type GoodUseOptions = { replacement?: TimedEffect; quantity?: number }
export type GoodUseResult = { message: string } | { replacement: TimedEffect } | undefined

export interface CareSave {
  version: 1
  name: string
  ownerName?: string
  bornAt?: number
  hatching?: true
  intelligence?: number
  online?: { totalMs: number; todayMs: number; through: number; signinDay?: number; signinTodayMs?: number }
  egg: Egg
  satiety: number
  cleanliness: number
  mood: number
  growth: number
  amused?: number
  festivalTalk?: { day: string; count: number; answered?: true }
  mailbox?: PetMail[]
  archivedMailIds?: string[]
  diamonds?: number
  pinkDiamond?: PinkDiamond
  signin?: SigninState
  lessons?: Partial<Record<Subject, number>>
  lesson?: Lesson
  lessonResult?: LessonResult
  shift?: Shift
  shiftResult?: ShiftResult
  workHistory?: WorkHistory[]
  workDifficulty?: EconomyDifficulty
  workReceiptSeenAt?: number
  workReceiptSeenId?: number
  workTasks?: WorkTasks
  workAuto?: WorkAuto
  workCareSpend?: CareSpend
  workCareLog?: CareLogEntry[]
  workCareNotice?: string
  revivalPresentedAt?: number
  pendingRevival?: RevivalPresentation
  collectedGoods?: string[]
  custody?: queue.Custody
  trip?: Trip
  tripResult?: TripResult
  visits?: string[]
  travel?: TravelProgress
  pond?: PondState
  farm?: FarmState
  escape?: EscapeProgress
  pausedAt?: number
  settledAt: number
  charm: number
  strength: number
  inventory: Counts
  health: number
  lifeChangedAt?: number
  healthVersion?: number
  buriedAt?: number
  deadPeriods?: DeadPeriod[]
  medicalReceipt?: TreatmentReceipt
  illness: 0 | 1 | 2
  diagnosed: boolean
  clinicFeePaid?: number
  coins: number
  medicine: Counts
  timed?: Partial<Record<TimedCategory, TimedEffect>>
  pendingGrowthWindows?: GrowthWindow[]
}

export const saveKey = 'penguin-classic:care:v1'

export function careSaveForAction(shown: CareSave | undefined, current: CareSave | undefined) {
  if (!shown || !current || shown.buriedAt !== undefined || current.buriedAt !== undefined
    || shown.bornAt !== current.bornAt || shown.egg !== current.egg || shown.hatching !== current.hatching) return
  return current
}
export const moodCap = 1000
export const defaultOwner = '主人'

export function createCareSave(name: string, egg: Egg, now: number): CareSave {
  const initialTrait = () => Math.round(5 + Math.random() * 45)
  return {
    version: 1, name, ownerName: defaultOwner, bornAt: now, egg, satiety: 1100, cleanliness: 1100,
    mood: moodCap, growth: 0, settledAt: now, intelligence: initialTrait(), charm: initialTrait(), strength: initialTrait(),
    inventory: { ...starterInventory },
    health: 5, illness: 0, diagnosed: false, coins: 5000, medicine: { ...birthMedicine },
  }
}

export function validPetName(name: string) {
  return Boolean(name.trim()) && [...name].length <= 16 && !/\p{Cc}/u.test(name)
}

function growthThreshold(level: number) {
  return 100 * level + 25 * level * (level + 1) * (2 * level + 1) / 6
}

export function growthProgress(growth: number) {
  let level = 1
  while (growth >= growthThreshold(level)) level += 1
  const start = growthThreshold(level - 1)
  const nextGrowth = growthThreshold(level)
  return { level, progress: growth - start, target: nextGrowth - start, nextGrowth,
    cap: 1000 + 100 * Math.min(level, 70), stage: level >= 16 ? 'adult' : level >= 5 ? 'young' : 'egg' } as const
}

export function timedGood(save: CareSave, category: TimedCategory, now: number) {
  const effect = save.timed?.[category]
  return effect && (effect.since ?? 0) <= now && effect.until > now ? goodsById.get(effect.id) : undefined
}

export function timedReplacement(save: CareSave, good: Good, now: number): TimedEffect | undefined {
  if (!good.minutes || good.category === 'medicine' || good.category === 'nums') return
  const effect = save.timed?.[good.category]
  if (effect && !effect.expired && timedGood(save, good.category, now)) return { ...effect }
}

export function replacementRequired(save: CareSave, good: Good, now: number, confirmed?: TimedEffect) {
  const effect = timedReplacement(save, good, now)
  if (effect && (!confirmed || effect.id !== confirmed.id || effect.since !== confirmed.since || effect.until !== confirmed.until)) return effect
}

export function replacementText(save: CareSave, good: Good, now: number, confirmed: TimedEffect) {
  const changed = replacementRequired(save, good, now, confirmed)
  if (changed) return `当前道具已换成${goodsById.get(changed.id)?.name}，请重新确认。`
  if (!timedReplacement(save, good, now)) return `原效果已结束，使用${good.name}会开启新的持续效果。`
  return `使用${good.name}会替换正在生效的${goodsById.get(confirmed.id)?.name}。`
}

export function careNeed(save: CareSave) {
  if (save.satiety < 300) return 'hungry'
  if (save.cleanliness < 300) return 'dirty'
  if (save.coins < 200) return 'poor'
}

export function statBand(value: number, maximum: number) {
  const ratio = value / maximum
  return ratio > .6 ? 'good' : ratio > .2 ? 'low' : 'critical'
}

export function growthPerHour(mood: number, save?: CareSave, now = Date.now()) {
  if (mood <= 0 || save?.pausedAt !== undefined || save?.health === 0) return 0
  const base = mood >= 800 ? 80 : mood >= 500 ? 72 : mood >= 200 ? 56 : 40
  const bonus = save?.timed ? timedCategories.reduce((sum, key) => sum + (timedGood(save, key, now)?.growth ?? 0), 0) : 0
  const pink = save && pinkStatus(save, now).active ? pinkGrowthBonus : 0
  return (base + bonus + pink) * (companionActive(save?.workAuto, now) ? 1.1 : 1)
}

function growthWindow(effect: TimedEffect | undefined, from: number, until: number): GrowthWindow[] {
  if (!effect) return []
  const perHour = goodsById.get(effect.id)?.growth ?? 0
  const start = Math.max(from, effect.growthSince ?? effect.since ?? 0)
  const end = Math.min(until, effect.until)
  return end > start && perHour > 0 ? [{ from: start, until: end, perHour }] : []
}

type Needs = Pick<CareSave, 'satiety' | 'cleanliness' | 'mood' | 'health' | 'strength' | 'lesson' | 'shift' | 'trip'>

export function careFatigue(needs: Needs, cap: number, level: number) {
  const need = (ratio: number) => ratio < .2 ? 2 : ratio < .5 ? 1 : 0
  const relief = level < 10 ? (needs.strength > 500 ? 2 : 0) : needs.strength > 50000 ? 4 : needs.strength > 5000 ? 2 : 0
  const base = (needs.health < 5 ? 2 : 0) + (needs.mood < 200 ? 3 : needs.mood < 500 ? 2 : 0)
    + need(needs.satiety / cap) + need(needs.cleanliness / cap)
  return base ? Math.max(0, base + (needs.lesson || needs.shift || needs.trip ? 2 : 0) - relief) : 0
}

export const onlineDayStart = beijingDayStart

// Only pre-migration saves counted the current day using the browser's time zone.
export function legacyOnlineDayStart(now: number) {
  const day = new Date(now)
  day.setHours(6, 0, 0, 0)
  if (day.getTime() > now) day.setDate(day.getDate() - 1)
  return day.getTime()
}

export function petLuck(save: CareSave, now: number) {
  const { cap, level } = growthProgress(save.growth)
  const charm = [500, 5000, 50000].filter(threshold => save.charm > threshold).length
  const intelligence = [800, 8000, 80000].filter(threshold => (save.intelligence ?? 0) > threshold).length
  const pink = pinkStatus(save, now)
  const member = (companionActive(save.workAuto, now) ? 2 : 0) + (pink.active ? pink.level * 2 : 0)
  return Math.min(20, Math.max(0, 1 + charm + intelligence + member - Math.floor(careFatigue(save, cap, level) / 2)))
}

export function recordOnline(save: CareSave, start: number, end: number): CareSave {
  if (save.pausedAt !== undefined) return save
  const previous = save.online
  if (save.health === 0) end = Math.min(end, save.lifeChangedAt ?? start)
  const legacyRevival = save.health > 0 && save.deadPeriods === undefined ? save.lifeChangedAt ?? 0 : 0
  const from = Math.max(start, previous?.through ?? 0, legacyRevival)
  if (end <= from) return save
  const signinDay = signinDayStart(end)
  const previousSigninDay = previous?.signinDay ?? (previous && legacyOnlineDayStart(previous.through))
  const livingTime = (from: number) => end - from - (save.deadPeriods ?? []).reduce((total, [deadFrom, revivedAt]) =>
    total + Math.max(0, Math.min(end, revivedAt) - Math.max(from, deadFrom)), 0)
  const lived = livingTime(from)
  if (lived <= 0) return save
  const todayMs = (previousSigninDay === signinDay ? previous?.signinTodayMs ?? previous?.todayMs ?? 0 : 0)
    + livingTime(Math.max(from, signinDay))
  return {
    ...save,
    deadPeriods: save.deadPeriods?.filter(([, revivedAt]) => revivedAt > end),
    online: {
      through: end,
      totalMs: (previous?.totalMs ?? 0) + lived,
      todayMs,
      signinDay,
      signinTodayMs: todayMs,
    },
  }
}

export function companionExam(save: Pick<CareSave, 'lessons' | 'workAuto' | 'workCareLog' | 'health'>, subject: Subject, at: number) {
  if (save.health !== 5 || !save.workAuto?.care?.exam || !companionActive(save.workAuto, at)) return
  const course = courseFor(save, subject)
  if (course.key === 'xwzj' || course.done !== course.lessons) return
  return {
    lessons: { ...save.lessons, [subject]: course.offset + course.lessons + 1 },
    workCareLog: addCareLog(save.workCareLog, { at, kind: 'exam', item: subject, school: course.key, cost: 0 }),
  }
}

export function settleCare(save: CareSave, now: number, { resumeTravel = false } = {}): CareSave {
  if (save.hatching || save.buriedAt !== undefined) return save
  const minuteMs = 60_000
  const travelling = save.trip
  if (travelling && now < Math.max(save.settledAt, save.pausedAt ?? 0, travelling.startedAt + travelling.minutesDone * minuteMs)) {
    save = { ...save, settledAt: now, pausedAt: save.pausedAt === undefined ? undefined : now,
      trip: { ...travelling, id: tripIdentity(travelling), startedAt: Math.max(0, now - travelling.minutesDone * minuteMs) } }
  }
  if (((save.shift || save.trip) && save.health < 5) || (save.lesson && save.health === 0)) save = stopActivitiesForHealth(save, now)
  const elapsed = Math.floor((now - save.settledAt) / minuteMs)
  const nextActivityAt = (active?: Lesson | Shift | Trip) => active ? active.startedAt + (active.minutesDone + 1) * minuteMs : Infinity
  let timed = save.timed
  for (const key of timedCategories) {
    const effect = save.timed?.[key]
    if (effect && !effect.expired && effect.until <= now) timed = { ...timed, [key]: { ...effect, expired: true } }
  }
  if (save.pausedAt !== undefined || (elapsed < 1 && nextActivityAt(save.lesson ?? save.shift ?? save.trip) > now)) {
    return companionClinic(timed === save.timed ? save : { ...save, timed }, now)
  }
  const ticks = Math.min(elapsed, 1440)
  const resumedTripMinute = resumeTravel && save.trip
    ? Math.min(tripMinutes, Math.floor((now - save.trip.startedAt) / minuteMs)) : undefined
  let { mood, growth, satiety, cleanliness, health, healthVersion, illness, diagnosed, clinicFeePaid, lifeChangedAt, deadPeriods, pendingRevival } = save
  let { lesson, lessonResult, lessons, shift, shiftResult, workHistory, coins, intelligence, charm, strength } = save
  let { inventory, medicine, workTasks, trip, tripResult, visits, travel, mailbox, workCareSpend, workCareLog } = save
  const preferences = save.workAuto?.care ?? defaultCompanionCare()
  let { cap, level } = growthProgress(growth)
  let careTicks = 0
  const checkClinic = (at: number) => {
    if (health === 5 || shift || lesson || trip || !(health === 0 ? preferences.revive : preferences.heal)) return
    const clinic = companionClinic({ ...save, shift, lesson, trip, health, healthVersion, illness, diagnosed, clinicFeePaid, lifeChangedAt, deadPeriods, pendingRevival, coins,
      medicine, workCareSpend, workCareLog, growth, satiety, cleanliness, mood, intelligence, charm, strength }, at)
    ;({ health, healthVersion, lifeChangedAt, deadPeriods, pendingRevival, diagnosed, clinicFeePaid, coins, medicine, workCareSpend, workCareLog,
      satiety, cleanliness, mood, intelligence, charm, strength } = clinic)
  }
  while (true) {
    const careAt = careTicks < ticks ? save.settledAt + (careTicks + 1) * minuteMs : Infinity
    const activityAt = nextActivityAt(lesson ?? shift ?? trip)
    const tickAt = Math.min(careAt, activityAt)
    if (tickAt > now) break
    const careTick = tickAt === careAt
    const activityTick = tickAt === activityAt
    if (health === 0) {
      if (!careTick || !preferences.revive) break
      careTicks += 1
      checkClinic(tickAt)
      continue
    }
    const moodBefore = mood
    const extra = Number(activityTick)
    const moodCost = (careTick ? 1.5 : 0) + extra
    const needCost = (careTick ? 2.5 : 0) + extra
    mood = Math.max(0, mood - moodCost)
    const moodAfterCost = mood
    satiety = Math.max(0, satiety - needCost)
    cleanliness = Math.max(0, cleanliness - needCost)
    if (careTick) {
      careTicks += 1
      const companion = save.workAuto
      let credit: number
      if (mood === 0) {
        // store.ts returns before any bonuses when this tick exhausts the remaining mood.
        credit = 10 * minuteMs * Math.min(1, moodBefore / moodCost)
      } else {
        const from = tickAt - minuteMs
        const memberFrom = companion?.since ?? 0
        const memberUntil = companion?.until ?? 0
        const overlap = (start: number, end: number) => Math.max(0, Math.min(end, memberUntil) - Math.max(start, memberFrom))
        credit = growthPerHour(mood) * (minuteMs + .1 * overlap(from, tickAt))
        const windows = [...(save.pendingGrowthWindows ?? []), ...pinkGrowthWindow(save.pinkDiamond, from, tickAt),
          ...Object.values(timed ?? {}).flatMap(effect => growthWindow(effect, from, tickAt))]
        for (const window of windows) {
          const start = Math.max(from, window.from)
          const end = Math.min(tickAt, window.until)
          if (start < end) credit += window.perHour * (end - start + .1 * overlap(start, end))
        }
      }
      growth = Math.min(1e12, growth + credit / 3_600_000)
      if (growth >= growthThreshold(level)) ({ cap, level } = growthProgress(growth))
      const travelling = !!trip && trip.startedAt < tickAt
      const working = !!shift && shift.startedAt < tickAt
      const studying = !!lesson && lesson.startedAt < tickAt
      const enabled = travelling || working ? companion?.selfCare !== false : preferences.homeCare
      if (enabled && (moodAfterCost > 0 || !(travelling || working || studying)) && health === 5 && companionActive(companion, tickAt)) {
        const day = onlineDayStart(tickAt)
        const spent = (workCareSpend?.day ?? 0) > day ? preferences.budget : workCareSpend?.day === day ? workCareSpend.coins : 0
        const supply = selectCompanionSupply({ inventory, satiety, cleanliness, mood, coins }, preferences, cap, level, spent, pinkStatus(save, tickAt).active)
        const stock = supply?.cost ? { ...inventory, [supply.good.id]: 1 } : inventory
        const cared = supply && useGood({ ...save, health, settledAt: tickAt, inventory: stock, timed, satiety, cleanliness, mood, growth, charm, strength,
          intelligence, workTasks, coins: coins - supply.cost, pendingGrowthWindows: undefined }, supply.good, tickAt)
        if (cared && supply) {
          coins = cared.coins
          if (supply.cost) {
            workCareSpend = { day, coins: spent + supply.cost }
            if (working && shift) shift = { ...shift, careCost: (shift.careCost ?? 0) + supply.cost }
          }
          workCareLog = addCareLog(workCareLog, { at: tickAt, kind: supply.cost ? 'purchased' : 'used',
            item: supply.good.id, cost: supply.cost, activity: travelling ? 'travel' : working ? undefined : studying ? 'study' : 'home' })
          inventory = cared.inventory
          workTasks = cared.workTasks
          timed = cared.timed
          satiety = cared.satiety
          cleanliness = cared.cleanliness
          // Food and cleaning already include the reference's +20 in the Web catalog.
          mood = cared.mood
          charm = cared.charm
          strength = cared.strength
          intelligence = cared.intelligence
        }
      }
      const fatigue = careFatigue({ satiety, cleanliness, mood, health, strength,
        lesson: lesson && lesson.startedAt < tickAt ? lesson : undefined,
        shift: shift && shift.startedAt < tickAt ? shift : undefined,
        trip: trip && trip.startedAt < tickAt ? trip : undefined }, cap, level)
      if (fatigue && (health === 5 ? Math.random() < fatigue ** 2 / 100000
        : Math.round(Math.random() * (700 - fatigue * 50) * 8) < 5)) {
        if (health === 5) illness = rollIllness()
        health -= 1
        pendingRevival = undefined
        healthVersion = (healthVersion ?? 0) + 1
        if (health === 0) lifeChangedAt = tickAt
        diagnosed = false
        clinicFeePaid = undefined
      }
    }
    if (lesson && lesson.startedAt < tickAt) {
      const course = courseFor({ lessons }, lesson.subject)
      const done = lesson.minutesDone + extra
      let status: LessonResult['status'] | undefined
      if (health === 0) status = 'health'
      else if ((activityTick && moodBefore < moodCost) || (mood === 0 && done < course.minutes)) status = 'mood'
      else if (done >= course.minutes) status = 'finished'
      else if (activityTick && done > course.minutes - 5 && Math.floor(Math.random() * (Math.max(200, 3000 - (intelligence ?? 0) / 10) + 1)) <= 10) status = 'early'
      if (status) {
        if (status === 'finished' || status === 'early') {
          workTasks = recordTaskAction({ ...save, workTasks, lessonResult, satiety, cleanliness, mood, growth, coins }, 'study', tickAt).workTasks
          lessons = { ...lessons, [lesson.subject]: (lessons?.[lesson.subject] ?? 0) + 1 }
          if (course.attribute === 'intelligence') intelligence = Math.min(1e12, (intelligence ?? 0) + course.gain)
          else if (course.attribute === 'charm') charm = Math.min(1e12, charm + course.gain)
          else strength = Math.min(1e12, strength + course.gain)
        }
        const passed = (status === 'finished' || status === 'early')
          ? companionExam({ lessons, health, workAuto: save.workAuto, workCareLog }, lesson.subject, tickAt) : undefined
        if (passed) ({ lessons, workCareLog } = passed)
        lessonResult = { subject: lesson.subject, endedAt: tickAt, status, ...(passed && { autoPassed: true }) }
        lesson = undefined
      } else if (activityTick) {
        lesson = { ...lesson, minutesDone: done }
      }
    }
    if (shift && shift.startedAt < tickAt) {
      const job = jobsById.get(shift.job)!
      const done = shift.minutesDone + extra
      if (health < 5 || moodBefore < moodCost || (moodAfterCost === 0 && done < job.minutes)) {
        shiftResult = shiftReceipt(shift, { job: shift.job, endedAt: tickAt, status: health < 5 ? 'health' : 'mood' }, workHistory)
        shift = undefined
      } else if (done >= job.minutes) {
        const day = workTasksFor({ ...save, satiety, cleanliness, mood, growth, coins, workTasks }, tickAt)
        if (day.day === beijingDayStart(tickAt)) {
          workTasks = { ...day, count: Math.min(Number.MAX_SAFE_INTEGER, day.count + 1) }
        }
        const wage = Math.min(Number.MAX_SAFE_INTEGER - coins, workWage(job, save.workDifficulty))
        coins += wage
        const gifts = drawShiftGifts()
        const stock = addWorkGifts({ inventory, medicine }, gifts)
        inventory = stock.inventory
        medicine = stock.medicine
        if (job.gains.intelligence) intelligence = Math.min(1e12, (intelligence ?? 0) + job.gains.intelligence)
        if (job.gains.charm) charm = Math.min(1e12, charm + job.gains.charm)
        if (job.gains.strength) strength = Math.min(1e12, strength + job.gains.strength)
        shiftResult = shiftReceipt(shift, { job: shift.job, endedAt: tickAt, status: 'finished', wage, gifts }, workHistory)
        shift = undefined
      } else if (activityTick) {
        shift = { ...shift, minutesDone: done }
      }
      if (!shift && shiftResult) workHistory = appendWorkHistory({ workHistory, shiftResult: save.shiftResult }, shiftResult)
    }
    if (trip && trip.startedAt < tickAt) {
      const done = trip.minutesDone + extra
      const travelling = { ...save, mood, health, growth, satiety, cleanliness, intelligence, charm, strength, trip, tripResult, visits, travel, mailbox }
      const canEncounter = activityTick && (resumedTripMinute === undefined || done === resumedTripMinute)
      const status = health < 5 ? 'health' : (activityTick && moodBefore < moodCost) || (mood === 0 && done < tripMinutes) ? 'mood'
        : canEncounter && earlyTripReturn(travelling, done, tickAt) ? 'early' : done >= tripMinutes ? 'finished' : undefined
      if (status) {
        const returned = finishTrip(travelling, status, tickAt)
        ;({ mood, trip, tripResult, visits, travel, mailbox } = returned)
      } else if (activityTick) {
        trip = { ...trip, minutesDone: done }
      }
    }
    checkClinic(tickAt)
  }
  if (lesson && health === 0) {
    lessonResult = { subject: lesson.subject, endedAt: now, status: 'health' }
    lesson = undefined
  }
  const settledAt = save.settledAt + Math.max(0, elapsed) * minuteMs
  for (const key of timedCategories) {
    const effect = timed?.[key]
    if (effect && !effect.expired && effect.until <= now) timed = { ...timed, [key]: { ...effect, expired: true } }
  }
  const stillPending = save.pendingGrowthWindows?.filter(window => window.until > settledAt)
  return companionClinic({ ...save, mood, growth, satiety, cleanliness, health, healthVersion, illness, diagnosed, clinicFeePaid, lifeChangedAt, deadPeriods, pendingRevival, lessons, lesson, lessonResult,
    shift, shiftResult, workHistory, coins, intelligence, charm, strength, timed, inventory, medicine, workTasks, trip, tripResult, visits, travel, mailbox, workCareSpend, workCareLog,
    settledAt, pendingGrowthWindows: stillPending?.length ? stillPending : undefined }, now)
}

export function setGrowthPaused(save: CareSave, paused: boolean, now: number): CareSave {
  const current = settleCare(save, now)
  if (current.hatching || paused === (current.pausedAt !== undefined)) return current
  if (paused) return { ...current, pausedAt: Math.max(now, current.settledAt) }
  const { pausedAt, lesson, shift, trip, ...resumed } = current
  const held = Math.max(0, now - pausedAt!)
  if (!held) return { ...resumed, lesson, shift, trip }
  const pending = [...(current.pendingGrowthWindows ?? []),
    ...pinkGrowthWindow(current.pinkDiamond, current.settledAt, pausedAt!),
    ...Object.values(current.timed ?? {}).flatMap(effect => growthWindow(effect, current.settledAt, pausedAt!)),
  ].map(({ from, until, perHour }) => ({ from: from + held, until: until + held, perHour }))
  const timed = current.timed && Object.fromEntries(Object.entries(current.timed).map(([category, effect]) => [category, {
    ...effect, growthSince: Math.max(now, effect.growthSince ?? effect.since ?? 0),
  }]))
  const pinkDiamond = resumed.pinkDiamond && { ...resumed.pinkDiamond, growthSince: Math.max(now, resumed.pinkDiamond.since ?? resumed.pinkDiamond.from) }
  return { ...resumed, timed, pinkDiamond, pendingGrowthWindows: pending.length ? pending : undefined, settledAt: resumed.settledAt + held,
    lesson: lesson && { ...lesson, startedAt: lesson.startedAt + held },
    shift: shift && { ...shift, id: shiftIdentity(shift), startedAt: shift.startedAt + held },
    trip: trip && { ...trip, id: tripIdentity(trip), startedAt: trip.startedAt + held } }
}

export function goodsStock(save: CareSave, good: Good) {
  return (good.category === 'medicine' ? save.medicine : save.inventory)[good.id] ?? 0
}

export function applyGoodEffects(save: CareSave, good: Good): CareSave {
  const { cap } = growthProgress(save.growth)
  return {
    ...save,
    satiety: good.satiety ? Math.min(cap, save.satiety + good.satiety) : save.satiety,
    cleanliness: good.clean ? Math.min(cap, save.cleanliness + good.clean) : save.cleanliness,
    mood: good.mood ? Math.min(moodCap, save.mood + good.mood) : save.mood,
    intelligence: good.intelligence ? Math.min(1e12, (save.intelligence ?? 0) + good.intelligence) : save.intelligence,
    charm: Math.min(1e12, save.charm + (good.charm ?? 0)),
    strength: Math.min(1e12, save.strength + (good.strength ?? 0)),
  }
}

export function stopActivitiesForHealth(save: CareSave, now: number): CareSave {
  if (save.health === 0 && save.lesson) return { ...save, lesson: undefined,
    lessonResult: { subject: save.lesson.subject, endedAt: now, status: 'health' } }
  if (save.health < 5 && save.shift) return companionClinic(finishShift(save, { job: save.shift.job, endedAt: now, status: 'health' }), now)
  if (save.health < 5 && save.trip) return finishTrip(save, 'health', now)
  return save
}

function companionClinic(save: CareSave, now: number): CareSave {
  const settings = save.workAuto?.care
  const revival = save.health === 0
  if (!settings || !(revival ? settings.revive : settings.heal) || !companionActive(save.workAuto, now)
    || save.pausedAt !== undefined || save.lesson || save.shift || save.trip) return save
  const visit = diagnosis(save)
  if (!visit) return save
  if (save.workCareLog?.some(entry => (entry.kind === 'clinic-budget' || entry.kind === 'clinic-balance')
    && entry.at <= now && now - entry.at < 600_000)) return save
  const consultation = save.diagnosed ? 0 : visit.consultation
  const cost = consultation + visit.cost
  const day = onlineDayStart(now)
  const spent = save.workCareSpend?.day === day ? save.workCareSpend.coins : 0
  const futureSpend = (save.workCareSpend?.day ?? day) > day
  const blocked = cost > 0 && (futureSpend || spent + cost > settings.budget) ? 'clinic-budget' : cost > save.coins ? 'clinic-balance' : undefined
  if (blocked) {
    return { ...save, workCareLog: addCareLog(save.workCareLog, { at: now, kind: blocked, item: visit.remedy, cost: 0 }) }
  }
  const cured = treat({ ...save, coins: save.coins - consultation, diagnosed: true }, visit.remedy, true, now, { automatic: true })
  if (!cured) return save
  return { ...cured, workCareSpend: futureSpend ? save.workCareSpend : { day, coins: spent + cost },
    workCareLog: addCareLog(save.workCareLog, { at: now, kind: revival ? 'revived' : 'treated', item: visit.remedy, cost }) }
}

export function useGood(save: CareSave, good: Good, now = Date.now(), quantity = 1): CareSave | undefined {
  const count = goodsStock(save, good)
  if (save.hatching || save.health === 0 || good.category === 'medicine'
    || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > count || (quantity !== 1 && good.category !== 'nums')) return
  if (save.pausedAt !== undefined && (good.category === 'food' || good.category === 'clean' || good.category === 'toy')) return
  if (good.category === 'food' || good.category === 'clean') save = recordTaskAction(save, good.category, now)
  const updated = { ...applyGoodEffects(save, good), inventory: { ...save.inventory, [good.id]: count - quantity } }
  if (good.category === 'toy') {
    const state = workTasksFor(save, now)
    if (state.day === beijingDayStart(now)) updated.workTasks = { ...state, played: Math.min(Number.MAX_SAFE_INTEGER, (state.played ?? 0) + 1) }
  }
  if (good.category === 'nums') {
    const amount = (good.value ?? 0) * quantity
    if (good.attribute === 'yb') updated.coins = Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, updated.coins + amount))
    if (good.attribute === 'diamond') updated.diamonds = Math.min(Number.MAX_SAFE_INTEGER, (updated.diamonds ?? 0) + amount)
    if (good.attribute === 'growth') updated.growth = Math.min(1e12, Math.max(0, updated.growth + amount))
    if (good.attribute === 'health') {
      updated.health = Math.min(5, Math.max(0, updated.health + amount))
      if (updated.health !== save.health) updated.healthVersion = (save.healthVersion ?? 0) + 1
      if (updated.health < 5) updated.pendingRevival = undefined
      if (updated.health > 0 && updated.health < 5 && save.health === 5) updated.illness = rollIllness()
      if (updated.health === 0) updated.lifeChangedAt = now
      updated.diagnosed = false
      updated.clinicFeePaid = undefined
      return stopActivitiesForHealth(updated, now)
    }
  } else if (good.minutes) {
    const previous = growthWindow(save.timed?.[good.category], save.settledAt, Math.min(now, save.pausedAt ?? now))
    if (previous.length) updated.pendingGrowthWindows = [...(save.pendingGrowthWindows ?? []), ...previous]
    updated.timed = { ...save.timed, [good.category]: { id: good.id, since: now, until: now + good.minutes * 60_000 } }
  }
  return updated
}

export function careGains(before: CareSave, after: CareSave) {
  const changes = [
    ['饱食', after.satiety - before.satiety], ['清洁', after.cleanliness - before.cleanliness],
    ['心情', after.mood - before.mood], ['魅力', after.charm - before.charm], ['体力', after.strength - before.strength],
    ['智力', (after.intelligence ?? 0) - (before.intelligence ?? 0)], ['元宝', after.coins - before.coins],
    ['钻石', (after.diamonds ?? 0) - (before.diamonds ?? 0)], ['成长', after.growth - before.growth], ['健康', after.health - before.health],
  ] as const
  return changes.filter(([, amount]) => amount)
    .map(([label, amount]) => `${label} ${amount > 0 ? '+' : ''}${Number(amount.toFixed(1))}`).join(' · ')
}

function nonnegative(value: unknown, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= max
}

export function readCareSave(): CareSave | undefined {
  const raw = localStorage.getItem(saveKey)
  if (raw === null) return
  try {
    return parseCareSave(raw)
  } catch {
    throw new Error('新养成存档无法读取')
  }
}

function parseCareSave(raw: string): CareSave {
  const save = JSON.parse(raw) as Partial<CareSave> | null
  if (!save || save.version !== 1 || typeof save.name !== 'string' || !validPetName(save.name)
    || (save.egg !== 'blue' && save.egg !== 'violet')
    || !nonnegative(save.satiety, 8000) || !nonnegative(save.cleanliness, 8000)
    || !nonnegative(save.mood, moodCap) || !nonnegative(save.growth, 1e12) || !nonnegative(save.settledAt, Number.MAX_SAFE_INTEGER)
    || !nonnegative(save.charm, 1e12) || !nonnegative(save.strength, 1e12)
    || !save.inventory || typeof save.inventory !== 'object' || Array.isArray(save.inventory)
    || !Object.values(save.inventory).every(count => nonnegative(count, Number.MAX_SAFE_INTEGER) && Number.isInteger(count))) {
    throw new Error('新养成存档无法读取')
  }
  const { health = 5, illness = 0, diagnosed = false, coins = 5000, medicine = { ...birthMedicine } } = save
  const { ownerName, bornAt, hatching, intelligence, online, timed, amused, festivalTalk, mailbox, diamonds } = save
  if (!nonnegative(health, 5) || !Number.isInteger(health) || (illness !== 0 && illness !== 1 && illness !== 2)
    || (save.healthVersion !== undefined && (!Number.isSafeInteger(save.healthVersion) || save.healthVersion < 0))
    || (save.buriedAt !== undefined && (health !== 0 || hatching || !nonnegative(save.buriedAt, 8.64e15)))
    || (save.revivalPresentedAt !== undefined && !nonnegative(save.revivalPresentedAt, 8.64e15))
    || (save.pendingRevival !== undefined && (!save.pendingRevival || health !== 5 || hatching
      || !nonnegative(save.pendingRevival.at, 8.64e15) || save.pendingRevival.at !== save.lifeChangedAt
      || typeof save.pendingRevival.automatic !== 'boolean'
      || (save.pendingRevival.gains !== undefined && (!Array.isArray(save.pendingRevival.gains)
        || !save.pendingRevival.gains.every(gain => typeof gain === 'string' && gain.length <= 80)))))
    || (save.lifeChangedAt !== undefined && !nonnegative(save.lifeChangedAt, 8.64e15))
    || !validDeadPeriods(save.deadPeriods)
    || !validTreatmentReceipt(save.medicalReceipt)
    || (save.clinicFeePaid !== undefined && (!diagnosed || !validConsultationFee(save.clinicFeePaid)))
    || (save.workCareNotice !== undefined && (typeof save.workCareNotice !== 'string' || save.workCareNotice.length > 140))
    || typeof diagnosed !== 'boolean' || !nonnegative(coins, Number.MAX_SAFE_INTEGER) || !Number.isInteger(coins)
    || !medicine || typeof medicine !== 'object' || Array.isArray(medicine)
    || !Object.entries(medicine).every(([id, count]) => goodsById.get(id)?.category === 'medicine'
      && nonnegative(count, Number.MAX_SAFE_INTEGER) && Number.isInteger(count))
    || (timed !== undefined && (!timed || typeof timed !== 'object' || Array.isArray(timed)
      || !Object.entries(timed).every(([key, effect]) => effect && goodsById.get(effect.id)?.category === key
        && timedCategories.some(category => category === key) && nonnegative(effect.until, 8.64e15)
      && (effect.since === undefined || nonnegative(effect.since, effect.until))
      && (effect.growthSince === undefined || nonnegative(effect.growthSince, 8.64e15))
      && (effect.expired === undefined || effect.expired === true))))
    || (save.pendingGrowthWindows !== undefined && (!Array.isArray(save.pendingGrowthWindows)
      || !save.pendingGrowthWindows.every(window => window && nonnegative(window.from, 8.64e15)
        && nonnegative(window.until, 8.64e15) && window.until > window.from && nonnegative(window.perHour, 1e6))))
    || (ownerName !== undefined && (typeof ownerName !== 'string' || !validPetName(ownerName)))
    || (bornAt !== undefined && !nonnegative(bornAt, 8.64e15))
    || (hatching !== undefined && hatching !== true)
    || (save.pausedAt !== undefined && (!nonnegative(save.pausedAt, 8.64e15) || save.pausedAt < save.settledAt! || hatching))
    || (amused !== undefined && (!nonnegative(amused, Number.MAX_SAFE_INTEGER) || !Number.isInteger(amused)))
    || (mailbox !== undefined && !validMailbox(mailbox))
    || (save.archivedMailIds !== undefined && (!Array.isArray(save.archivedMailIds)
      || !save.archivedMailIds.every(id => typeof id === 'string' && id.length > 0)
      || new Set(save.archivedMailIds).size !== save.archivedMailIds.length
      || mailbox?.some(mail => save.archivedMailIds!.includes(mail.id))))
    || !validStudy(save) || !validWork(save) || !validWorkTasks(save.workTasks) || !validCustody(save) || !validTravel(save)
    || !validPond(save.pond) || !validFarm(save.farm) || !validEscape(save.escape)
    || !validPinkDiamond(save.pinkDiamond) || !validCareLog(save.workCareLog)
    || !validSignin(save.signin)
    || (save.collectedGoods !== undefined && (!Array.isArray(save.collectedGoods) || save.collectedGoods.length > goodsById.size
      || !save.collectedGoods.every(id => goodsById.has(id)) || new Set(save.collectedGoods).size !== save.collectedGoods.length))
    || (save.workCareSpend !== undefined && (!save.workCareSpend || !Number.isSafeInteger(save.workCareSpend.day)
      || !Number.isSafeInteger(save.workCareSpend.coins) || save.workCareSpend.coins < 0 || save.workCareSpend.coins > 10_000_000))
    || (diamonds !== undefined && (!nonnegative(diamonds, Number.MAX_SAFE_INTEGER) || !Number.isInteger(diamonds)))
    || (festivalTalk !== undefined && (!festivalTalk || typeof festivalTalk.day !== 'string'
      || !/^\d{4,6}-\d{2}-\d{2}$/.test(festivalTalk.day) || ![1, 2, 3].includes(festivalTalk.count)
      || (festivalTalk.answered !== undefined && festivalTalk.answered !== true)))
    || (intelligence !== undefined && !nonnegative(intelligence, 1e12))
    || (online !== undefined && (!online || !nonnegative(online.through, 8.64e15)
      || !nonnegative(online.totalMs, 8.64e15) || !nonnegative(online.todayMs, online.totalMs)
      || ((online.signinDay === undefined) !== (online.signinTodayMs === undefined))
      || (online.signinDay !== undefined && (online.signinDay !== signinDayStart(online.through)
        || !nonnegative(online.signinTodayMs, online.totalMs)))))) {
    throw new Error('新养成存档无法读取')
  }
  return { ...save as CareSave, health, illness, diagnosed, coins, medicine }
}

export function writeCareSave(save: CareSave) {
  const raw = JSON.stringify({ ...save, collectedGoods: [...collectedGoods(save)] })
  // Refuse a snapshot the next launch could not restore. Keep the prior entry intact.
  parseCareSave(raw)
  localStorage.setItem(saveKey, raw)
}
