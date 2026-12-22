import regions from './data/china.json' with { type: 'json' }
import destinations from './data/travel.json' with { type: 'json' }
import photos from './data/album.json' with { type: 'json' }
import pools from './data/pool.json' with { type: 'json' }
import { petLuck, type CareSave } from './classic-care.ts'
import { beijingDayStart, savedTaskDay } from './classic-day.ts'
import { goodsById } from './classic-catalog.ts'
import { addWorkGifts, type WorkGift } from './classic-work.ts'

export const tripMinutes = 60
export const tourPrice = 8888
export const travelMap = regions
export const travelPhotos = photos
const photoImages = new Set((import.meta.env ? String(import.meta.env.VITE_TRAVEL_PHOTOS ?? '') : '').split(',').filter(Boolean))
const destinationsByName = new Map(destinations.map(p => [p.name, p.extraordinaryEncounter]))
const photosById = new Map(photos.map(photo => [photo.id, photo]))
const giftPools = pools.map(pool => pool.map(key => key.slice(1)).filter(id => goodsById.has(id)))
const maxCount = Number.MAX_SAFE_INTEGER
const count = (value: number) => Number.isSafeInteger(value) && value >= 0
const stamp = (value: number) => count(value) && value <= 8.64e15
const randomIndex = (length: number) => Math.round(Math.random() * (length - 1))

export type Trip = { id?: number; destination: string; startedAt: number; minutesDone: number }
export type TripResult = {
  tripId?: number
  destination: string
  status: 'finished' | 'early' | 'mood' | 'health' | 'stopped'
  endedAt: number
  encounter?: number
  moodGain?: number
  photoId?: string
  presented?: boolean
}
export type TravelShot = { id: string; city: string; at: number }
type Souvenir = { tripId: number; id: string; destination: string; claimed?: true }
type TravelDaily = { day: number; clock?: 'beijing'; trips: number; claimed: string[]; bonus: string[] }
export type TravelProgress = {
  counts?: Record<string, number>
  album?: TravelShot[]
  daily?: TravelDaily
  milestones?: string[]
  achievements?: number
  souvenirs?: Souvenir[]
}

export function tripIdentity(trip: Trip) { return trip.id ?? trip.startedAt }

export function tripResultIdentity(result: TripResult) { return result.tripId ?? result.endedAt }

export function markTripPresented(save: CareSave, id: number): CareSave {
  const result = save.tripResult
  if (!result || tripResultIdentity(result) !== id || result.presented !== false) return save
  return { ...save, tripResult: { ...result, presented: true } }
}

export function beginTrip(save: CareSave, now: number): Trip {
  return { id: Math.max(now, (save.tripResult?.tripId ?? -1) + 1), destination: destinations[randomIndex(destinations.length)]!.name,
    startedAt: now, minutesDone: 0 }
}

export function travelBlock(save: CareSave) {
  if (save.hatching) return '孵化后就可以去旅行。'
  if (save.health === 0) return '企鹅需要急救才能出发。'
  if (save.health < 5) return '等企鹅恢复健康再去旅行吧。'
  if (save.pausedAt !== undefined) return '恢复成长后就可以出发。'
  if (save.mood <= 0) return '企鹅现在没有心情去旅行。'
  if (save.shift) return '企鹅正在打工，等下班后再出发。'
  if (save.lesson) return '企鹅正在上课，等下课后再出发。'
  if (save.trip) return '企鹅已经在旅途中啦。'
}

export function travelCounts(save: CareSave) {
  return save.travel?.counts ?? Object.fromEntries((save.visits ?? []).map(name => [name, 1]))
}

export function travelPhoto(id: string) { return photosById.get(id) }
export function travelPhotoImage(id: string) {
  return photoImages.has(id) ? import.meta.env.BASE_URL + `__classic-pet/travel-photo-${id}.webp` : undefined
}

function photoFrom(album: TravelShot[], city: string, at: number): TravelShot | undefined {
  const recorded = new Set(album.map(shot => shot.id))
  const left = photos.filter(photo => !recorded.has(photo.id))
  const buddy = Math.random() < .4
  for (const kind of [buddy, !buddy]) {
    for (const location of [city, '']) {
      const same = left.filter(photo => photo.b === kind && photo.p === location)
      if (same.length) return { id: same[randomIndex(same.length)]!.id, city, at }
    }
  }
}

function drawGift(pool?: number) {
  const roll = pool === undefined ? Math.random() : 0
  const list = giftPools[pool ?? (roll <= .02 ? 0 : roll <= .27 ? 1 : 2)]!
  return list[Math.floor(Math.random() * list.length)]!
}

function travelDayFor(save: CareSave, now: number): TravelDaily {
  const day = beijingDayStart(now)
  const saved = save.travel?.daily
  if (saved) {
    const previous = savedTaskDay(saved)
    if (previous >= day) return saved.clock === 'beijing' ? saved : { ...saved, day: previous, clock: 'beijing' }
  }
  return { day, clock: 'beijing', trips: 0, claimed: [], bonus: [drawGift(), drawGift()] }
}

export function prepareTravelDay(save: CareSave, now: number): CareSave {
  if (save.hatching) return save
  const daily = travelDayFor(save, now)
  return daily === save.travel?.daily ? save : { ...save, travel: { ...save.travel, daily } }
}

export function earlyTripReturn(save: CareSave, minutes: number, now: number) {
  return minutes > 55 && Math.round(Math.random() * (1000 - petLuck(save, now) * 10)) <= 10
}

export function travelEncounter(result: TripResult) {
  return result.encounter === undefined ? undefined : destinationsByName.get(result.destination)?.[result.encounter]
}

export function finishTrip(save: CareSave, status: TripResult['status'], at: number): CareSave {
  if (!save.trip) return save
  const destination = save.trip.destination
  const tripId = tripIdentity(save.trip)
  const tripResult: TripResult = { tripId, destination, status, endedAt: at, presented: false }
  if (status !== 'finished' && status !== 'early') return { ...save, trip: undefined, tripResult }
  const encounters = destinationsByName.get(destination)!
  tripResult.encounter = randomIndex(encounters.length)
  const mood = Math.min(1000, save.mood + 20)
  tripResult.moodGain = mood - save.mood
  const before = travelCounts(save)
  const previous = before[destination] ?? 0
  const counts = { ...before, [destination]: Math.min(maxCount, previous + 1) }
  const current = save.travel
  const daily = travelDayFor(save, at)
  const album = current?.album ?? []
  const shot = photoFrom(album, destination, at)
  let mailbox = save.mailbox
  if (shot) {
    tripResult.photoId = shot.id
    const id = `travel-photo-${shot.id}`
    if (!save.archivedMailIds?.includes(id) && !mailbox?.some(mail => mail.id === id)) {
      mailbox = [{ id, receivedAt: at, photoId: shot.id, goods: [], coins: 0, diamonds: 0,
        title: photosById.get(shot.id)?.b ? `在${destination}遇到了旅游搭子！` : `来自${destination}的明信片`,
        message: '主人，照片已经收进「旅游 · 相簿」啦，随时可以翻看哦。' }, ...(mailbox ?? [])]
    }
  }
  const souvenirs = status === 'early'
    ? [{ tripId, id: drawGift(previous ? 2 : 1), destination }, ...(current?.souvenirs ?? [])]
    : current?.souvenirs
  const travel = { ...current, counts, daily: daily.day === beijingDayStart(at)
    ? { ...daily, trips: Math.min(maxCount, daily.trips + 1) } : daily,
    album: shot ? [...album, shot] : album, souvenirs }
  return { ...save, trip: undefined, tripResult, mood, visits: Object.keys(counts), travel, mailbox }
}

export function claimTravelSouvenir(save: CareSave, tripId: number): CareSave | undefined {
  const souvenir = save.travel?.souvenirs?.find(entry => entry.tripId === tripId && !entry.claimed)
  if (!souvenir) return
  return { ...save, ...addWorkGifts(save, [{ id: souvenir.id, quantity: 1 }]),
    travel: { ...save.travel, souvenirs: save.travel?.souvenirs?.map(entry => entry === souvenir ? { ...entry, claimed: true } : entry) } }
}

const cityTasks = [
  [5, '初行记', '从一封明信片开始，收集第一组城市足迹。', ['100010490']],
  [10, '漫游帖', '从江南走到塞北，把沿途的见闻收进相簿。', ['100010127']],
  [15, '寻踪录', '继续拜访各地，看看旅途中能遇见哪些旧故事。', ['100010239', '100010497']],
  [20, '探微志', '再点亮一些地点，留意各地的风物与习俗。', ['100010417', '100010499', '100020155']],
  [25, '越障行', '把地图上零散的足迹连成自己的旅行路线。', ['100020195', '100020198', '100020217'], 1024],
  [30, '奇旅帖', '继续随机出发，为计划之外的相遇留些时间。', ['100010485', '100020221', '100010353', 'b0000006', 'b0000015']],
  [35, '环游中国', '点亮这一轮地图上的全部地点，领取环游奖品。', ['100010486', '100020205', '100020240', 'b0000016', '60001'], 2048],
] as const
type TravelTask = {
  id: string
  title: string
  description: string
  period: number
  target: number
  done: number
  claimed: boolean
  gifts: WorkGift[]
}

export function travelTripsOn(save: CareSave, day: number) {
  const daily = save.travel?.daily
  return daily && savedTaskDay(daily) === day ? daily.trips : 0
}

export function travelTasksFor(save: CareSave, now: number): TravelTask[] {
  const day = beijingDayStart(now)
  const saved = save.travel?.daily
  const daily = saved && savedTaskDay(saved) === day ? saved : undefined
  const done = daily?.trips ?? 0
  const distinct = Object.keys(travelCounts(save)).length
  return [
    { id: 'daily-1', title: '每日 1 游', description: '今天完成一次旅行。', period: day, target: 1, done, claimed: !!daily?.claimed.includes('daily-1'),
      gifts: [{ id: '102010001', quantity: 1 }] },
    { id: 'daily-5', title: '每日 5 游', description: '今天完成五次旅行，重复到访也计入。', period: day, target: 5, done, claimed: !!daily?.claimed.includes('daily-5'),
      gifts: (daily?.bonus ?? []).map(id => ({ id, quantity: 1 })) },
    ...cityTasks.map(([target, title, description, items, coins]) => {
      const id = `cities-${target}`
      const gifts: WorkGift[] = items.map(id => ({ id, quantity: 1 }))
      if (coins) gifts.push({ id: 'yb', quantity: coins })
      return { id, title, description, period: save.travel?.achievements ?? 0, target, done: distinct,
        claimed: !!save.travel?.milestones?.includes(id), gifts }
    }),
  ]
}

export function claimTravelTask(save: CareSave, id: string, now: number, expectedPeriod: number): CareSave | undefined {
  const task = travelTasksFor(save, now).find(entry => entry.id === id)
  if (!task || task.period !== expectedPeriod || task.claimed || task.done < task.target) return
  const travel = { ...save.travel }
  if (travel.daily && id.startsWith('daily-')) travel.daily = { ...travel.daily, day: task.period, clock: 'beijing', claimed: [...travel.daily.claimed, id] }
  else travel.milestones = [...(travel.milestones ?? []), id]
  return { ...save, ...addWorkGifts(save, task.gifts), travel }
}

export function finishTour(save: CareSave): CareSave | undefined {
  if (save.coins < tourPrice || Object.keys(travelCounts(save)).length !== destinations.length) return
  return { ...save, coins: save.coins - tourPrice, visits: [],
    travel: { ...save.travel, counts: {}, milestones: [], achievements: Math.min(maxCount, (save.travel?.achievements ?? 0) + 1) } }
}

export function validTravel(save: Partial<CareSave>) {
  const { trip, tripResult, visits, travel } = save
  if (trip !== undefined && (!trip || !destinationsByName.has(trip.destination) || save.shift || save.lesson || save.hatching
    || !stamp(trip.startedAt) || trip.id !== undefined && !stamp(trip.id) || !count(trip.minutesDone) || trip.minutesDone >= tripMinutes)) return false
  if (tripResult !== undefined && (!tripResult || !destinationsByName.has(tripResult.destination) || !stamp(tripResult.endedAt)
    || tripResult.tripId !== undefined && !stamp(tripResult.tripId)
    || tripResult.encounter !== undefined && (!count(tripResult.encounter) || !travelEncounter(tripResult))
    || tripResult.photoId !== undefined && !photosById.has(tripResult.photoId)
    || tripResult.presented !== undefined && typeof tripResult.presented !== 'boolean'
    || tripResult.moodGain !== undefined && (!Number.isFinite(tripResult.moodGain) || tripResult.moodGain < 0 || tripResult.moodGain > 20)
    || !['finished', 'early', 'mood', 'health', 'stopped'].includes(tripResult.status))) return false
  if (visits !== undefined && (!Array.isArray(visits) || !visits.every(name => destinationsByName.has(name)) || new Set(visits).size !== visits.length)) return false
  if (travel === undefined) return true
  if (!travel || typeof travel !== 'object' || Array.isArray(travel)) return false
  const { counts, album, daily, milestones, achievements, souvenirs } = travel
  return (counts === undefined || !!counts && typeof counts === 'object' && !Array.isArray(counts)
    && Object.entries(counts).every(([place, visits]) => destinationsByName.has(place) && count(visits) && visits > 0))
    && (album === undefined || Array.isArray(album) && album.length <= photos.length && album.every(shot =>
      !!shot && photosById.has(shot.id) && destinationsByName.has(shot.city) && stamp(shot.at))
      && new Set(album.map(shot => shot.id)).size === album.length)
    && (daily === undefined || !!daily && stamp(daily.day)
      && (daily.clock === undefined || daily.clock === 'beijing' && beijingDayStart(daily.day) === daily.day) && count(daily.trips)
      && validClaimIds(daily.claimed, ['daily-1', 'daily-5']) && Array.isArray(daily.bonus)
      && daily.bonus.length === 2 && daily.bonus.every(id => goodsById.has(id)))
    && (milestones === undefined || validClaimIds(milestones, cityTasks.map(([target]) => `cities-${target}`)))
    && (achievements === undefined || count(achievements))
    && (souvenirs === undefined || Array.isArray(souvenirs) && souvenirs.every(entry => !!entry && stamp(entry.tripId)
      && destinationsByName.has(entry.destination) && goodsById.has(entry.id) && [undefined, true].includes(entry.claimed))
      && new Set(souvenirs.map(entry => entry.tripId)).size === souvenirs.length)
}

function validClaimIds(ids: string[], allowed: string[]) {
  return Array.isArray(ids) && ids.every(id => allowed.includes(id)) && new Set(ids).size === ids.length
}
