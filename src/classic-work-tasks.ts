import { HolidayUtil } from 'lunar-typescript'
import { growthPerHour, growthProgress, moodCap, type CareSave } from './classic-care.ts'
import { beijingDate, beijingDayStart, savedTaskDay } from './classic-day.ts'
import { goodsById } from './classic-catalog.ts'
import { scaleIncome } from './classic-economy.ts'
import { addWorkGifts, type WorkGift } from './classic-work.ts'
import { claimTravelTask, travelTasksFor, travelTripsOn } from './classic-travel.ts'
import bonusPools from './classic-signin-pools.json' with { type: 'json' }

export type WorkTaskId = 'work-one' | 'work-three' | 'work-daily' | 'travel-daily' | 'holiday-toy'
type WorkTask = { id: WorkTaskId; name: string; target: number; coins: number; gifts: string[]; metric: 'count' | 'played' | 'travel' }
type DailyTask = { target: number; coins: number; gift?: string }
type IslandReward = { coins: number; gifts: string[] }
export type WorkTasks = {
  day: number
  clock?: 'beijing'
  count: number
  claimed: WorkTaskId[]
  bonus: string
  daily?: DailyTask
  travelDaily?: DailyTask
  holiday?: { name: string; gifts: string[] }
  played?: number
  island?: IslandReward
  islandTravel?: IslandReward
  board?: BoardState
  previousGameTime?: number
}

const dayMs = 86_400_000

export const workBonusIds = [...new Set(bonusPools.flat())]

function drawTaskGift() {
  const roll = Math.random()
  const pool = bonusPools[roll < .02 ? 0 : roll < .27 ? 1 : 2]!
  return pool[Math.floor(Math.random() * pool.length)]!
}

export function workTasksFor(save: CareSave, now: number): WorkTasks {
  const day = beijingDayStart(now)
  const previous = normalizeWorkTasks(save.workTasks)
  if (previous && previous.day > day) return previous
  const date = beijingDate(day)
  const calendar = HolidayUtil.getHoliday(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate())
  const holiday = calendar && !calendar.isWork() ? calendar.getName() : undefined
  const existing = previous?.day === day ? previous : undefined
  if (existing) {
    const needsGift = existing.daily && !existing.daily.gift && !existing.claimed.includes('work-daily')
    const needsHoliday = holiday && !existing.holiday
    if (!needsGift && !needsHoliday && existing.board) return existing
    const ready = { ...existing,
      daily: needsGift && existing.daily ? { ...existing.daily, gift: drawTaskGift() } : existing.daily,
      holiday: needsHoliday ? { name: holiday!, gifts: [drawTaskGift(), drawTaskGift()] } : existing.holiday }
    return { ...ready, board: ready.board ?? rollBoard(save, day, calendar ? !calendar.isWork() : [0, 6].includes(date.getUTCDay()), ready) }
  }
  const bonus = drawTaskGift()
  const off = calendar ? !calendar.isWork() : [0, 6].includes(date.getUTCDay())
  const board = rollBoard(save, day, off)
  const yesterday = previous?.day === day - dayMs ? previous.board : undefined
  if (yesterday?.gameReceipts) board.gameReceipts = yesterday.gameReceipts
  const daily = board.daily.find(task => task.activity === 'work')
  const travelDaily = board.daily.find(task => task.activity === 'travel')
  return { day, clock: 'beijing', count: 0, claimed: [], bonus, daily, travelDaily, previousGameTime: yesterday?.counts.gameTime,
    holiday: holiday ? { name: holiday, gifts: [drawTaskGift(), drawTaskGift()] } : undefined, board }
}

function normalizeWorkTasks(state?: WorkTasks): WorkTasks | undefined {
  return !state || state.clock === 'beijing' ? state : { ...state, day: savedTaskDay(state), clock: 'beijing' }
}

const dailyRules = {
  food: { title: '喂我吃东西', range: [2, 4], normal: '吃饱了才有力气长高。', needed: '肚子咕咕叫了，想吃点东西。' },
  clean: { title: '帮我洗香香', range: [1, 3], normal: '洗得干干净净，才好出去玩。', needed: '身上有点脏，想洗个澡。' },
  toy: { title: '陪我玩玩具', range: [2, 4], normal: '一起玩一会儿吧。', needed: '心情不太好，想玩会儿玩具。' },
  amuse: { title: '逗逗我', range: [10, 20], normal: '回小屋逗逗企鹅。', needed: '有点闷，逗我笑一笑吧。' },
  study: { title: '去上学', range: [1, 2], normal: '完成一节课程就会计入。', needed: '今天是上学日，该去上课了。' },
  travel: { title: '带我去旅游', range: [1, 2], normal: '等旅行结束回来再领。', needed: '放假啦，想出去走走。' },
  work: { title: '去打工', range: [1, 3], normal: '做完班次就能增加进度。', needed: '元宝快用完了，去做个班次吧。' },
  gameRound: { title: '玩小游戏', range: [2, 4], normal: '完成一局就会计入。', needed: '放假啦，一起玩几局吧。' },
  gameTime: { title: '玩小游戏', range: [5, 15], normal: '累计实际游玩时间。', needed: '心情不太好，陪我玩一会儿吧。' },
} as const

export type TaskActivity = keyof typeof dailyRules
type CountedAction = 'food' | 'clean' | 'amuse' | 'study'
type BoardDaily = DailyTask & { activity: TaskActivity; needed: boolean }
type BoardState = {
  daily: BoardDaily[]
  counts: Partial<Record<CountedAction | 'gameRound' | 'gameTime', number>>
  rewards: string[]
  claimed: string[]
  gameReceipts?: GameReceipt[]
}

const rand = (min: number, max: number) => min + Math.round(Math.random() * (max - min))
const studyDone = (save: CareSave, day: number) => {
  const lesson = save.lessonResult
  return lesson && beijingDayStart(lesson.endedAt) === day && (lesson.status === 'finished' || lesson.status === 'early') ? 1 : 0
}

function rollBoard(save: CareSave, day: number, off: boolean, legacy?: WorkTasks): BoardState {
  const { cap, level } = growthProgress(save.growth)
  const needs: Record<TaskActivity, boolean> = {
    food: save.satiety < cap / 2, clean: save.cleanliness < cap / 2,
    toy: save.mood < 500, amuse: save.mood < 500, study: !off, travel: off, work: save.coins < 500,
    gameRound: off, gameTime: save.mood < 500,
  }
  const pool = (Object.keys(dailyRules) as TaskActivity[])
    .filter(activity => activity === 'work' ? !legacy && level >= 2 : activity !== 'travel' || !legacy)
    .map(activity => ({ activity, weight: needs[activity] ? 3 : 1 }))
  const daily: BoardDaily[] = []
  if (legacy?.daily) daily.push({ ...legacy.daily, gift: legacy.daily.gift ?? drawTaskGift(), activity: 'work', needed: needs.work })
  if (legacy?.travelDaily) daily.push({ ...legacy.travelDaily, activity: 'travel', needed: needs.travel })
  while (daily.length < 4) {
    let draw = Math.random() * pool.reduce((total, entry) => total + entry.weight, 0)
    const index = pool.findIndex(entry => (draw -= entry.weight) < 0)
    const { activity } = pool.splice(index, 1)[0]!
    const [min, max] = dailyRules[activity].range
    daily.push({ activity, needed: needs[activity], target: rand(min, max),
      coins: rand(2, 5) * 10, gift: drawTaskGift() })
  }
  return { daily, counts: { study: studyDone(save, day) }, rewards: Array.from({ length: 4 }, drawTaskGift), claimed: [] }
}

export function recordTaskAction(save: CareSave, action: CountedAction, at: number): CareSave {
  const day = beijingDayStart(at)
  if (save.hatching || save.buriedAt !== undefined || (save.workTasks && savedTaskDay(save.workTasks) > day)) return save
  const state = workTasksFor(save, at)
  const board = state.board!
  const counts = { ...board.counts, [action]: Math.min(Number.MAX_SAFE_INTEGER, (board.counts[action] ?? 0) + 1) }
  return { ...save, workTasks: { ...state, board: { ...board, counts } } }
}

const minuteMs = 60_000
export const gameRoundMs = 30_000
export const gameRewardMinutes = 60
export const gameMinuteCoins = 5
export const gameMinuteMood = 2
export const companionRoundBeats = 10
export const companionRewardHits = 5
export const companionRewardMood = 55
export type GameActivity = { endedAt: number; elapsedMs: number; completed: boolean }
export type GameCheckpoint = GameActivity & { id: string }
export type CompanionRound = { id: string; endedAt: number; attempts: number; hits: number }
export type GameReward = { coins: number; mood: number; growth: number }
type GameReceipt = { id: string; reward: GameReward; kind?: 'companion' }
const gameReceiptLimit = 32
const validGameReceiptId = (id: string) => typeof id === 'string' && /^[a-z0-9-]{1,80}$/.test(id)

export function recordTaskGame(save: CareSave, { endedAt, elapsedMs, completed }: GameActivity): CareSave {
  if (save.hatching || !save.health || save.buriedAt !== undefined || save.lesson || save.shift || save.trip
    || typeof completed !== 'boolean' || !Number.isSafeInteger(endedAt) || !Number.isSafeInteger(elapsedMs) || elapsedMs < 0 || elapsedMs > gameRoundMs) return save
  const day = beijingDayStart(endedAt)
  const state = workTasksFor(save, endedAt)
  if (state.day - day > dayMs) return save
  const todayMs = Math.min(elapsedMs, Math.max(0, endedAt - state.day))
  const yesterdayMs = Math.min(elapsedMs - todayMs, Math.max(0, endedAt - (state.day - dayMs)))
  const todayRound = completed && state.day === day
  if (!todayMs && !yesterdayMs && !todayRound) return save
  const board = state.board!
  const counts = { ...board.counts,
    gameRound: Math.min(Number.MAX_SAFE_INTEGER, (board.counts.gameRound ?? 0) + Number(todayRound)),
    gameTime: Math.min(Number.MAX_SAFE_INTEGER, (board.counts.gameTime ?? 0) + todayMs) }
  const previousGameTime = yesterdayMs ? Math.min(Number.MAX_SAFE_INTEGER, (state.previousGameTime ?? 0) + yesterdayMs) : state.previousGameTime
  return { ...save, workTasks: { ...state, previousGameTime, board: { ...board, counts } } }
}

function gameGrowthRate(save: CareSave, at: number) {
  if (save.pausedAt !== undefined) return 0
  if (save.mood === 0) return 10
  return growthPerHour(save.mood, save, at)
}

function grantGameReward(save: CareSave, id: string, gains: GameReward, kind?: GameReceipt['kind']) {
  const tasks = save.workTasks!
  const board = tasks.board!
  const coins = Math.min(Number.MAX_SAFE_INTEGER, save.coins + gains.coins)
  const mood = Math.min(moodCap, save.mood + gains.mood)
  const growth = Math.min(1e12, save.growth + gains.growth)
  const reward = { coins: coins - save.coins, mood: Math.min(gains.mood, mood - save.mood), growth: growth - save.growth }
  const gameReceipts = [...(board.gameReceipts ?? []).slice(1 - gameReceiptLimit), { id, reward, kind }]
  return { save: { ...save, coins, mood, growth, workTasks: { ...tasks, board: { ...board, gameReceipts } } }, reward }
}

export function settleTaskGame(save: CareSave, checkpoint: GameCheckpoint): { save: CareSave; reward: GameReward } {
  const empty = { coins: 0, mood: 0, growth: 0 }
  const previous = save.workTasks
  const receipts = previous?.board?.gameReceipts ?? []
  const receipt = receipts.find(item => item.id === checkpoint.id)
  if (receipt) return { save, reward: receipt.reward }
  if (!validGameReceiptId(checkpoint.id)) return { save, reward: empty }
  const next = recordTaskGame(save, checkpoint)
  if (next === save) return { save, reward: empty }

  const tasks = next.workTasks!
  const nextBoard = tasks.board!
  const previousDay = previous && savedTaskDay(previous)
  const sameDay = previousDay === tasks.day
  const beforeToday = sameDay ? previous?.board?.counts.gameTime : 0
  const beforeYesterday = sameDay ? previous?.previousGameTime : previousDay === tasks.day - dayMs ? previous?.board?.counts.gameTime : 0
  const rewardMinutes = (playedMs = 0) => Math.min(gameRewardMinutes, Math.floor(playedMs / minuteMs))
  const todayMinutes = rewardMinutes(nextBoard.counts.gameTime) - rewardMinutes(beforeToday)
  const yesterdayMinutes = rewardMinutes(tasks.previousGameTime) - rewardMinutes(beforeYesterday)
  const minutes = todayMinutes + yesterdayMinutes
  const growth = (gameGrowthRate(next, tasks.day - 1) * yesterdayMinutes + gameGrowthRate(next, checkpoint.endedAt) * todayMinutes) / 60
  return grantGameReward(next, checkpoint.id, { coins: scaleIncome(gameMinuteCoins, next.workDifficulty) * minutes, mood: gameMinuteMood * minutes, growth })
}

export function settleCompanionRound(save: CareSave, { id, endedAt, attempts, hits }: CompanionRound): { save: CareSave; reward: GameReward } {
  const empty = { coins: 0, mood: 0, growth: 0 }
  const receipt = save.workTasks?.board?.gameReceipts?.find(item => item.id === id)
  if (receipt) return { save, reward: receipt.reward }
  if (!validGameReceiptId(id) || growthProgress(save.growth).stage === 'egg'
    || !Number.isInteger(attempts) || attempts < 1 || attempts > companionRoundBeats
    || !Number.isInteger(hits) || hits < 0 || hits > attempts) return { save, reward: empty }
  const next = recordTaskGame(save, { endedAt, elapsedMs: 0, completed: true })
  if (next === save) return { save, reward: empty }
  const groups = Math.floor(hits / companionRewardHits)
  return grantGameReward(next, id, { coins: scaleIncome(1, next.workDifficulty) * groups, mood: groups * companionRewardMood, growth: 0 }, 'companion')
}

export function listWorkTasks(state: WorkTasks) {
  const tasks: WorkTask[] = [
    { id: 'work-one', name: '勤劳致富', target: 1, coins: 50, gifts: [], metric: 'count' },
    { id: 'work-three', name: '打工达人', target: 3, coins: 0, gifts: [state.bonus], metric: 'count' },
  ]
  if (state.daily) tasks.push({ id: 'work-daily', name: '今日任务 · 去打工', target: state.daily.target,
    coins: state.daily.coins, gifts: state.daily.gift ? [state.daily.gift] : [], metric: 'count' })
  if (state.travelDaily) tasks.push({ id: 'travel-daily', name: '今日任务 · 去旅游', target: state.travelDaily.target,
    coins: state.travelDaily.coins, gifts: state.travelDaily.gift ? [state.travelDaily.gift] : [], metric: 'travel' })
  if (state.holiday) tasks.push({ id: 'holiday-toy', name: `${state.holiday.name}快乐 · 玩玩具`, target: 5,
    coins: 100, gifts: state.holiday.gifts, metric: 'played' })
  return tasks
}

export function taskProgress(state: WorkTasks, task: WorkTask, trips: number) {
  return task.metric === 'travel' ? trips : state[task.metric] ?? 0
}

export function claimWorkTask(save: CareSave, id: WorkTaskId, now: number, toInventory = false) {
  const state = workTasksFor(save, now)
  if (state.day !== beijingDayStart(now) || state.claimed.includes(id)) return
  const task = listWorkTasks(state).find(entry => entry.id === id)
  if (!task || taskProgress(state, task, travelTripsOn(save, state.day)) < task.target) return
  const gifts = task.gifts.map(id => ({ id, quantity: 1 }))
  if (toInventory && task.coins) gifts.push({ id: 'yb', quantity: task.coins })
  return { ...save, ...addWorkGifts(save, gifts), coins: Math.min(Number.MAX_SAFE_INTEGER, save.coins + (toInventory ? 0 : task.coins)),
    workTasks: { ...state, claimed: [...state.claimed, id] } }
}

export const taskTabs = { daily: '今日任务', amuse: '逗逗我', growth: '学习打工', travel: '旅游任务' } as const
export type TaskTab = keyof typeof taskTabs
type BoardTask = {
  id: string
  title: string
  description: string
  activity: TaskActivity
  done: number
  target: number
  period: number
  claimed: boolean
  gifts: WorkGift[]
  legacy?: WorkTaskId
}

const fixedTasks = [
  ['amuse-5', '逗逗我', 5], ['amuse-10', '逗逗我 2', 10], ['amuse-15', '逗逗我 3', 15],
  ['amuse-20', '逗逗我 4', 20], ['amuse-25', '逗逗我 5', 25],
  ['study-one', '好好学习', 1], ['study-three', '勤学苦读', 3],
] as const
const itemGifts = (...ids: string[]): WorkGift[] => ids.map(id => ({ id, quantity: 1 }))

export function taskBoardFor(save: CareSave, tab: TaskTab, now: number): BoardTask[] {
  if (tab === 'travel') return travelTasksFor(save, now).map(task => ({ ...task, activity: 'travel' }))
  const state = normalizeWorkTasks(save.workTasks)
  const board = state?.board
  if (!state || !board || state.day !== beijingDayStart(now)) return []
  const trips = travelTripsOn(save, state.day)
  const count = (activity: TaskActivity) => activity === 'work' ? state.count
    : activity === 'travel' ? trips : activity === 'toy' ? state.played ?? 0
      : activity === 'gameTime' ? Math.floor((board.counts.gameTime ?? 0) / minuteMs) : board.counts[activity] ?? 0
  const row = (id: string, title: string, description: string, activity: TaskActivity, target: number, gifts: WorkGift[]): BoardTask => ({
    id, title, description, activity, done: count(activity), target, gifts, period: state.day, claimed: board.claimed.includes(id),
  })
  const previous = (id: WorkTaskId, description: string) => {
    const task = listWorkTasks(state).find(task => task.id === id)
    if (!task) return []
    const activity = task.metric === 'travel' ? 'travel' : task.metric === 'played' ? 'toy' : 'work'
    return [{
      ...row(task.id, task.name, description, activity, task.target, [
        ...itemGifts(...task.gifts), ...(task.coins ? [{ id: 'yb', quantity: task.coins }] : []),
      ]),
      legacy: id, claimed: state.claimed.includes(id),
    }]
  }
  if (tab === 'daily') return [
    ...board.daily.flatMap(task => {
      const rule = dailyRules[task.activity]
      const description = task.needed ? rule.needed : rule.normal
      if (task.activity === 'work') return previous('work-daily', description)
      if (task.activity === 'travel') return previous('travel-daily', description)
      const title = task.activity === 'gameRound' ? `玩 ${task.target} 局小游戏`
        : task.activity === 'gameTime' ? `陪我玩小游戏 ${task.target} 分钟` : `${rule.title}${task.target}次`
      return [row('daily-' + task.activity, title, description, task.activity, task.target,
        [...itemGifts(task.gift!), { id: 'yb', quantity: task.coins }])]
    }),
    ...previous('holiday-toy', '节日加做一项，陪企鹅玩五次玩具。'),
  ]
  const gifts = [itemGifts('102010001'), itemGifts('10012002'), itemGifts('10013004'), itemGifts(board.rewards[0]!),
    itemGifts(...board.rewards.slice(1, 3)), itemGifts('102010001'), itemGifts(board.rewards[3]!)]
  const rows = fixedTasks.map(([id, title, target], index) => row(id, title, index < 5 ? '回小屋逗逗企鹅。' : '完成课程后计入当天进度。',
    index < 5 ? 'amuse' : 'study', target, gifts[index]!))
  return tab === 'amuse' ? rows.slice(0, 5)
    : [...rows.slice(5), ...previous('work-one', '今天完成一个班次。'), ...previous('work-three', '今天完成三个班次。')]
}

export function claimBoardTask(save: CareSave, tab: TaskTab, id: string, period: number, now: number): CareSave | undefined {
  if (save.hatching || save.buriedAt !== undefined) return
  const task = taskBoardFor(save, tab, now).find(entry => entry.id === id)
  if (!task || task.period !== period || task.claimed || task.done < task.target) return
  if (tab === 'travel') return claimTravelTask(save, id, now, period)
  if (task.legacy) return claimWorkTask(save, task.legacy, now, true)
  const state = normalizeWorkTasks(save.workTasks)!
  return { ...save, ...addWorkGifts(save, task.gifts),
    workTasks: { ...state, board: { ...state.board!, claimed: [...state.board!.claimed, task.id] } } }
}

export function claimIslandWork(save: CareSave, now: number) {
  return claimIslandReward(save, now, 'island')
}

export function claimIslandTravel(save: CareSave, now: number) {
  return claimIslandReward(save, now, 'islandTravel')
}

function claimIslandReward(save: CareSave, now: number, kind: 'island' | 'islandTravel') {
  const state = workTasksFor(save, now)
  if (state.day !== beijingDayStart(now)) return
  const done = kind === 'islandTravel' ? travelTripsOn(save, state.day) : state.count
  if (done < 1 || state[kind]) return
  const coins = 50 + 10 * Math.floor(Math.random() * 11)
  const gifts = Math.random() < .3 ? [drawTaskGift()] : []
  return { ...save, ...addWorkGifts(save, gifts.map(id => ({ id, quantity: 1 }))),
    coins: Math.min(Number.MAX_SAFE_INTEGER, save.coins + coins), workTasks: { ...state, [kind]: { coins, gifts } } }
}

function validIslandReward(reward: IslandReward) {
  return !!reward && Number.isInteger(reward.coins) && reward.coins >= 50 && reward.coins <= 150 && reward.coins % 10 === 0
    && Array.isArray(reward.gifts) && reward.gifts.length <= 1 && reward.gifts.every(gift => goodsById.has(gift))
}

function validBoard(board: BoardState) {
  if (!board || !Array.isArray(board.daily) || board.daily.length !== 4
    || !board.counts || typeof board.counts !== 'object' || Array.isArray(board.counts)
    || !Object.entries(board.counts).every(([key, count]) => ['food', 'clean', 'amuse', 'study', 'gameRound', 'gameTime'].includes(key)
      && Number.isSafeInteger(count) && count >= 0)
    || !Array.isArray(board.rewards) || board.rewards.length !== 4 || !board.rewards.every(id => goodsById.has(id))) return false
  const receipts = board.gameReceipts
  if (receipts !== undefined && (!Array.isArray(receipts) || receipts.length > gameReceiptLimit
    || !receipts.every(item => {
      if (!item || !validGameReceiptId(item.id) || !item.reward || (item.kind !== undefined && item.kind !== 'companion')) return false
      const { coins, mood, growth } = item.reward
      const companion = item.kind === 'companion'
      return Number.isSafeInteger(coins) && coins >= 0 && coins <= (companion ? 2 : gameMinuteCoins * 2)
        && Number.isFinite(mood) && mood >= 0 && mood <= (companion ? companionRewardMood * 2 : gameMinuteMood * 2)
        && Number.isFinite(growth) && growth >= 0 && growth <= (companion ? 0 : 1e12)
    })
    || new Set(receipts.map(item => item.id)).size !== receipts.length)) return false
  if (!board.daily.every(task => {
    if (!task || !Object.hasOwn(dailyRules, task.activity) || !goodsById.has(task.gift ?? '')
      || ![20, 30, 40, 50].includes(task.coins) || typeof task.needed !== 'boolean') return false
    const [min, max] = dailyRules[task.activity].range
    return Number.isInteger(task.target) && task.target >= min && task.target <= max
  }) || new Set(board.daily.map(task => task.activity)).size !== board.daily.length) return false
  const ids = new Set([...fixedTasks.map(([id]) => id), ...board.daily
    .filter(task => task.activity !== 'work' && task.activity !== 'travel').map(task => 'daily-' + task.activity)])
  return Array.isArray(board.claimed) && new Set(board.claimed).size === board.claimed.length && board.claimed.every(id => ids.has(id))
}

export function validWorkTasks(tasks: WorkTasks | undefined) {
  return tasks === undefined || !!tasks && Number.isSafeInteger(tasks.day) && Math.abs(tasks.day) <= 8.64e15
    && (tasks.clock === undefined || tasks.clock === 'beijing' && beijingDayStart(tasks.day) === tasks.day)
    && Number.isSafeInteger(tasks.count) && tasks.count >= 0 && goodsById.has(tasks.bonus)
    && (tasks.previousGameTime === undefined || Number.isSafeInteger(tasks.previousGameTime) && tasks.previousGameTime >= 0)
    && (tasks.daily === undefined || !!tasks.daily && [1, 2, 3].includes(tasks.daily.target) && [20, 30, 40, 50].includes(tasks.daily.coins)
      && (tasks.daily.gift === undefined || goodsById.has(tasks.daily.gift)))
    && (tasks.travelDaily === undefined || !!tasks.travelDaily && [1, 2].includes(tasks.travelDaily.target)
      && [20, 30, 40, 50].includes(tasks.travelDaily.coins) && goodsById.has(tasks.travelDaily.gift ?? ''))
    && (tasks.played === undefined || Number.isSafeInteger(tasks.played) && tasks.played >= 0)
    && (tasks.holiday === undefined || !!tasks.holiday && typeof tasks.holiday.name === 'string' && Array.isArray(tasks.holiday.gifts)
      && tasks.holiday.gifts.length === 2 && tasks.holiday.gifts.every(gift => goodsById.has(gift)))
    && (tasks.island === undefined || tasks.count >= 1 && validIslandReward(tasks.island))
    && (tasks.islandTravel === undefined || validIslandReward(tasks.islandTravel))
    && (tasks.board === undefined || validBoard(tasks.board))
    && Array.isArray(tasks.claimed) && new Set(tasks.claimed).size === tasks.claimed.length
    && tasks.claimed.every(id => listWorkTasks(tasks).some(task => task.id === id
      && (task.metric === 'travel' || taskProgress(tasks, task, 0) >= task.target)))
}
