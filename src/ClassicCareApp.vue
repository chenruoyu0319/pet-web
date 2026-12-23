<script setup lang="ts">
import { computed, defineAsyncComponent, h, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import ClassicEggPreview from './ClassicEggPreview.vue'
import ClassicExam from './ClassicExam.vue'
import ClassicInventory from './ClassicInventory.vue'
import ClassicMailbox from './ClassicMailbox.vue'
import ClassicPond from './ClassicPond.vue'
import ClassicFarm from './ClassicFarm.vue'
import ClassicEscape from './ClassicEscape.vue'
import ClassicSignin from './ClassicSignin.vue'
import ClassicStudy from './ClassicStudy.vue'
import ClassicWork from './ClassicWork.vue'
import ClassicWorkTasks from './ClassicWorkTasks.vue'
import ClassicTaskReceipt from './ClassicTaskReceipt.vue'
import ClassicWorkCollection from './ClassicWorkCollection.vue'
import ClassicTravel from './ClassicTravel.vue'
import ClassicWorkAuto from './ClassicWorkAuto.vue'
import ClassicCustody from './ClassicCustody.vue'
import ClassicCompanionSupplies from './ClassicCompanionSupplies.vue'
import ClassicStatMeter from './ClassicStatMeter.vue'
import ClassicProfile from './ClassicProfile.vue'
import ClassicShop from './ClassicShop.vue'
import { goodsById, goodsImage, isCareGood, type Good, type GoodsCategory, type TimedCategory } from './classic-catalog'
import { purchaseGoods, type PurchaseLine } from './classic-shop'
import { facePoints, portraitFile, type ClassicAction, type FaceAction } from './classic-looks'
import { ClassicPet, preloadPetRuntime, type ClassicAppearance, type ClassicPose, type PetAction } from './classic-pet'
import { roomMenu, type MenuEntry, type MenuGroup } from './classic-menu'
import { acknowledgeRevival, buryPet, canReadopt, diagnosis, medicineQuote, medicineUseDescription, remedies, treatmentSummary, useBagMedicine, visitClinic,
  type ClinicQuote, type MedicineQuote, type Remedy } from './classic-health'
import { expiryLines, illnessSpeech, recoveryLine, revivalLine, reviveWhileAliveLine, speech, studyRejection, studySpeech, withOwner, workSpeech } from './classic-speech'
import { arrivalGreeting, petDay, type PetDay } from './classic-calendar'
import { beijingDayStart, savedTaskDay } from './classic-day'
import { autoPondCare, pondNews, pondState, ripePondFish, settlePond, takePondMaster, updatePond, type PondRequest, type PondResult } from './classic-pond'
import { autoFarmCare, farmNews, farmRipe, settleFarm, type FarmRequest, type FarmResult, updateFarm } from './classic-farm'
import { holdFarmView, withFarmView } from './classic-farm-presence'
import { escapeProgress, escapeRooms, updateEscape, type EscapeRequest, type EscapeResult } from './classic-escape'
import { openPinkDiamond, type PinkQuote, type PinkResult } from './classic-pink-diamond'
import { archivePetMails, deliverPetMail, deliverWelcomeMail, settleMailboxClaim, type MailAttachments } from './classic-mail'
import { claimSignin, claimSigninBirthday, signinStatus, type SigninQuote } from './classic-signin'
import { courseFor, studyAvailability, studyBlock, type Subject } from './classic-study'
import { autoStartWork, autoWorkStatus, beginShift, buyWorkAuto, companionActive, defaultWorkAuto, finishShift, jobsById, receiptRead, shiftIdentity, workBlock, workGains, workRequirements, workWage, type ShiftResult } from './classic-work'
import type { EconomyDifficulty } from './classic-economy'
import { careLogText, validCompanionCare, type CareLogEntry, type CompanionCare } from './classic-companion-care'
import { custodyBlock, queue, tickCustody, validCustody } from './classic-custody'
import { beginTrip, claimTravelSouvenir, claimTravelTask, finishTour, finishTrip, markTripPresented, prepareTravelDay, travelBlock,
  travelEncounter, travelPhoto, travelTasksFor, travelTripsOn, tripIdentity, tripResultIdentity } from './classic-travel'
import { claimBoardTask, claimIslandTravel, claimIslandWork, recordTaskAction, settleCompanionRound, settleTaskGame, taskBoardFor, workTasksFor,
  type CompanionRound, type GameCheckpoint, type GameReward, type TaskActivity, type TaskTab } from './classic-work-tasks'
import type { WorkGift } from './classic-work'
import { examCourse, gradeExam, prepareExam, type ExamPaper } from './classic-exam'
import {
  categories, careGains, careSaveForAction, companionExam, createCareSave, defaultOwner, eggs, goodsEffects, growthProgress, moodCap, readCareSave, recordOnline,
  saveKey, settleCare, setGrowthPaused, careGoods, careNeed, careShortcuts, timedCategories, timedGood, useGood, validPetName, writeCareSave,
  onlineDayStart, stopActivitiesForHealth,
  replacementRequired, replacementText, timedReplacement, type GoodUseOptions, type GoodUseResult,
  type CareCategory, type CareSave, type Egg, type CareGood, type ProfileNameField,
} from './classic-care'

const ClassicGameHall = defineAsyncComponent({
  loader: () => import('./ClassicGameHall.vue'),
  loadingComponent: () => h('p', { role: 'status' }, '正在打开游戏大厅…'),
  timeout: 15_000,
  // After a new build the old page may still reference a removed chunk.
  errorComponent: () => h('div', { role: 'alert' }, [
    h('p', '游戏大厅加载失败。可以继续照料企鹅，或刷新小屋后再试。'),
    h('button', { type: 'button', class: 'secondary', onClick: () => location.reload() }, '刷新小屋'),
  ]),
})

const artAvailable = import.meta.env.VITE_PET_ART
const artRoot = import.meta.env.BASE_URL + '__classic-pet/'
const adoptionScenery = artRoot + 'adopt-snow.png'
const motionKey = 'penguin-classic:motion'
const soundKey = 'penguin-classic:sound'
const hotspotKey = 'penguin-classic:hotspots'
const quietKey = 'penguin-classic:quiet'
const systemMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
const systemStill = ref(systemMotion.matches)
const motion = ref<'play' | 'system' | 'still'>('play')
const muted = ref(false)
const quiet = ref(false)
const hotspots = ref<'hover' | 'visible' | 'off'>('hover')
const stillMotion = computed(() => motion.value === 'still' || (motion.value === 'system' && systemStill.value))
const pet = ref<CareSave>()
const hatching = computed(() => pet.value?.hatching === true)
const growthPaused = computed(() => pet.value?.pausedAt !== undefined)
const name = ref('')
const invalidName = computed(() => !!name.value && !validPetName(name.value))
const egg = ref<Egg>()
const category = ref<CareCategory>('food')
const busy = ref(false)
const loaded = ref(false)
const saveIssue = ref('')
const artFailed = ref(false)
const artReady = ref(false)
const error = ref('')
const notice = ref<{ category: CareCategory; message: string }>()
type SceneResponse = 'chat' | 'doctor' | 'festival' | 'mail' | 'mail-claim' | 'exam' | 'work' | 'travel-souvenir' | 'pond' | 'farm' | CareCategory
interface SceneCue {
  id: number
  text: string
  reply?: string
  response?: SceneResponse
  examSubject?: Subject
  souvenirTripId?: number
  tripStartId?: number
  tripReturnId?: number
  medicalHealth?: number
  pondMaster?: true
  mailId?: string
  item?: string
  image?: string
  gains?: string[]
  moodGain?: number
  rewardImages?: string[]
  tone?: 'warning'
}
type RoomReaction = { action: PetAction; cue: Omit<SceneCue, 'id'> }
type ActionFeedback = { action: PetAction; cue?: RoomReaction['cue']; cueAtEnd?: boolean; onDone?: () => void }
const reactionOrder = ['dying', 'sick', 'tripReturn', 'tripStart', 'study', 'work', 'postcard', 'workStart', 'companionCare',
  'pause', 'growth', 'mood', 'need', ...timedCategories, 'mail', 'mailClaim', 'purchase'] as const
const sceneCue = ref<SceneCue>()
const moodFloat = ref<{ id: number; amount: string }>()
const calendarDay = ref<PetDay>()
const roomReactions = ref<Partial<Record<typeof reactionOrder[number], RoomReaction>>>({})
const roomNow = ref(Date.now())
const awayTrip = ref<number>()
const departing = computed(() => !!pet.value?.trip && awayTrip.value !== tripIdentity(pet.value.trip))
const arrival = ref<'tapping' | 'loading' | 'playing' | 'retry' | 'saving' | 'save-error'>()
const hatchTapGoal = 5
const hatchTaps = ref(0)
const hatchShellPosition = computed(() => {
  const lastFrame = hatchTapGoal - 1
  return `${Math.min(hatchTaps.value, lastFrame) / lastFrame * 100}% 0`
})
const host = ref<HTMLDivElement>()
const bubble = ref<HTMLDivElement>()
const sidebar = ref<HTMLElement>()
const roomHeading = ref<HTMLHeadingElement>()
const panelHeading = ref<HTMLHeadingElement>()
const signinButton = ref<HTMLButtonElement>()
const prescriptionHeading = ref<HTMLHeadingElement>()
const medicalFeedback = ref<HTMLElement>()
const inventory = ref<InstanceType<typeof ClassicInventory>>()
const shop = ref<InstanceType<typeof ClassicShop>>()
const profile = ref<InstanceType<typeof ClassicProfile>>()
const studyPanel = ref<InstanceType<typeof ClassicStudy>>()
const workPanel = ref<InstanceType<typeof ClassicWork>>()
const travelPanel = ref<InstanceType<typeof ClassicTravel>>()
const studyFromJob = ref<string>()
const collection = ref<{ job?: string }>()
const workEntryButton = ref<HTMLButtonElement>()
const examPanel = ref<InstanceType<typeof ClassicExam>>()
const section = ref<MenuGroup['id']>('care')
const medicalView = ref<'medicine' | 'doctor'>()
const panel = ref<MenuEntry>()
const panelNotice = ref('')
const mailNotice = ref('')
const mailEntryButton = ref<HTMLButtonElement>()
const pondEntryButton = ref<HTMLButtonElement>()
const farmEntryButton = ref<HTMLButtonElement>()
const roomEntryButton = ref<HTMLButtonElement>()
let releaseFarmView: (() => void) | undefined
let openingFarm = false
const mailReceipt = ref<{ title: string; dialogue: string; rewards: MailAttachments }>()
const focusedMail = ref<string>()
const studyNotice = ref('')
const workNotice = ref('')
const workTaskNotice = ref('')
const taskEntryButton = ref<HTMLButtonElement>()
const taskReceipt = ref<{ title: string; gifts: WorkGift[]; focus?: HTMLElement }>()
const islandNotice = ref('')
const workAutoNotice = ref('')
const custodyNotice = ref('')
const tripNotice = ref('')
const activeCourse = computed(() => pet.value?.lesson && courseFor(pet.value, pet.value.lesson.subject))
const activeJob = computed(() => pet.value?.shift && jobsById.get(pet.value.shift.job))
const dayToday = computed(() => beijingDayStart(roomNow.value))
const tasksToday = computed(() => {
  const state = pet.value?.workTasks
  return state && savedTaskDay(state) === dayToday.value ? state : undefined
})
const tripsToday = computed(() => pet.value ? travelTripsOn(pet.value, dayToday.value) : 0)
const unreadWork = computed(() => pet.value?.shiftResult && !receiptRead(pet.value, pet.value.shiftResult))
const unclaimedMail = computed(() => pet.value?.mailbox?.filter(mail => !mail.claimed).length ?? 0)
const ripeFish = computed(() => pet.value ? ripePondFish(pondState(pet.value), roomNow.value).length : 0)
const ripeCrops = computed(() => pet.value?.farm ? farmRipe(pet.value.farm, roomNow.value) : 0)
let checkingHarvestNews = false
const confirmingRevive = ref<MedicineQuote>()
const confirmingBurial = ref<CareSave>()
const confirmingReadopt = ref<CareSave>()
const adoptionHeading = ref<HTMLHeadingElement>()
const farewellHeading = ref<HTMLHeadingElement>()
const treatmentStartHealth = ref<number>()
const treatmentPending = computed(() => treatmentStartHealth.value !== undefined)
const displayHealth = computed(() => treatmentStartHealth.value ?? pet.value?.health ?? 5)
const lastTreatment = computed(() => {
  const current = pet.value
  if (current?.medicalReceipt && !treatmentPending.value) return treatmentSummary(current.medicalReceipt, current.health)
})
const pendingCare = ref<{ good: CareGood; replacement: NonNullable<GoodUseOptions['replacement']> }>()
const medical = computed(() => pet.value && diagnosis(pet.value))
const medicineStock = computed(() => remedies.filter(good => (pet.value?.medicine[good.id] ?? 0) > 0))
const selectedCategory = computed(() => categories.find(entry => entry.id === category.value))
const quickGoods = computed(() => careShortcuts(pet.value?.inventory ?? {}, category.value))
const activeEffects = computed(() => {
  const current = pet.value
  const now = Math.max(roomNow.value, Date.now())
  return current ? timedCategories.flatMap(key => {
    const effect = current.timed?.[key]
    if (!effect || effect.expired) return []
    const good = timedGood(current, key, now)
    return good ? [{ key, good, minutes: Math.ceil((effect.until - now) / 60_000) }] : []
  }) : []
})
const equippedBackdrop = computed(() => activeEffects.value.find(effect => effect.key === 'background')?.good)
const scenery = computed(() => equippedBackdrop.value ? goodsImage(equippedBackdrop.value) : imagePath('terrace.png'))
const portraitBackdrop = computed(() => equippedBackdrop.value?.id !== 'b0000000' ? goodsImage(equippedBackdrop.value) : undefined)
const menu = computed(() => roomMenu.find(entry => entry.id === section.value))
const categoryStock = computed(() => {
  const counts = { food: 0, clean: 0, toy: 0 }
  const inventory = pet.value?.inventory
  if (inventory) {
    for (const good of careGoods) counts[good.category] += inventory[good.id] ?? 0
  }
  return counts
})
const progress = computed(() => growthProgress(pet.value?.growth ?? 0))
const careStats = computed(() => pet.value ? [
  { key: 'satiety', label: '饱食', value: pet.value.satiety, max: progress.value.cap, category: 'food', shortcut: '食品' },
  { key: 'cleanliness', label: '清洁', value: pet.value.cleanliness, max: progress.value.cap, category: 'clean', shortcut: '清洁用品' },
  { key: 'mood', label: '心情', value: pet.value.mood, max: moodCap, category: 'toy', shortcut: '玩具' },
  { key: 'health', label: '健康', value: displayHealth.value, max: 5, category: 'medicine', shortcut: displayHealth.value === 0 ? '急救' : '药品背包' },
] as const : [])
// The reference sizes run from 146 to 164. Apply that ratio to the room's responsive size.
const petGrowthScale = computed(() => (144 + 2 * Math.min(progress.value.level, 10)) / 146)
const appearance = computed<ClassicAppearance | undefined>(() => pet.value
  ? `${pet.value.egg}-${progress.value.stage}` : undefined)
const pose = computed<ClassicPose>(() => {
  if (pet.value?.health === 0 && !roomReactions.value.dying) return 'dead'
  if (progress.value.stage !== 'adult') return 'stand'
  return moodPose(pet.value?.mood ?? 0)
})
const stageLabel = computed(() => ({ egg: '蛋期', young: '幼年', adult: '成年' })[progress.value.stage])
const actionRunning = ref(false)
const resting = ref(false)
const amuseShortcut = ref<HTMLButtonElement>()
const showAmuseHelp = ref(false)
const amuseHelp = ref<HTMLElement>()
function interactionBlock(current?: CareSave) {
  if (!current || current.hatching || current.buriedAt !== undefined) return '等企鹅破壳后再来。'
  if (!current.health) return '企鹅需要急救，恢复后再来。'
  if (current.lesson) return '企鹅在上课，等下课再来。'
  if (current.shift) return '企鹅在打工，等下班再来。'
  if (current.trip) return '企鹅在旅行，等回家再来。'
  return ''
}
const gameBlock = computed(() => interactionBlock(pet.value))
const pokeBlock = computed(() => gameBlock.value || (resting.value ? '企鹅正在休息，叫醒后就能互动。' : ''))
const fallbackPoke = computed(() => !artAvailable || !appearance.value || hotspots.value === 'off')
const canRest = computed(() => progress.value.stage === 'adult' && pet.value?.health === 5
  && !growthPaused.value && !pet.value.lesson && !pet.value.shift && !pet.value.trip && artReady.value && !stillMotion.value && !actionRunning.value && !busy.value)
const pokePoints = computed(() => appearance.value && !pokeBlock.value && !actionRunning.value
  && !fallbackPoke.value && (artReady.value || stillMotion.value || artFailed.value)
  ? facePoints(appearance.value, pose.value) : [])
let player: ClassicPet | undefined
let hatchPlayer: ClassicPet | undefined
let timer: number | undefined
let idleTimer: number | undefined
let cueTimer: number | undefined
let moodFloatTimer: number | undefined
let moodFloatId = 0
let sceneVersion = 0
let presentingRevival = false
const feedbackQueue: ActionFeedback[] = []
let playingFeedback = false
let lastLeadAt = -Infinity
let lastSickAt = -Infinity
let mounted = false
let visibleSince: number | undefined
let lastStudyNoticeAt: number | undefined
let lastWorkNotice: number | undefined
let lastCareNotice: string | undefined
let lastTripNotice: number | undefined
let lastTripStart: number | undefined
let showingTripArrival = false
let activityTabIcon: HTMLLinkElement | undefined
let roomEntryPending = false
const idleActions = ['play', 'play-two', 'play-three'] as const
let lastIdleAction: ClassicAction | undefined
const roomSpeech = { ...speech, ...studySpeech }
const lastSpeech = new Map<keyof typeof roomSpeech, number>()
const careActions = { food: 'eat', clean: 'clean', toy: 'greet' } as const

function pickSpeech(group: keyof typeof roomSpeech) {
  const lines = roomSpeech[group]
  const previous = lastSpeech.get(group) ?? -1
  const next = Math.floor(Math.random() * (lines.length - Number(previous >= 0)))
  const index = previous >= 0 && next >= previous ? next + 1 : next
  lastSpeech.set(group, index)
  return lines[index]!
}

function moodPose(mood: number) {
  return mood >= 800 ? 'happy' : mood >= 500 ? 'stand' : mood >= 200 ? 'upset' : 'sad'
}

function clearCue() {
  window.clearTimeout(cueTimer)
  sceneCue.value = undefined
}

function expireSpeech() {
  if (sceneCue.value?.reply && bubble.value?.matches(':hover, :focus-within')) {
    cueTimer = window.setTimeout(expireSpeech, 1000)
  } else {
    clearCue()
    playRoomReaction()
  }
}

function showCue(cue: Omit<SceneCue, 'id'> | undefined, id: number) {
  clearCue()
  if (!cue) return
  if (cue.moodGain && artAvailable) showMoodGain(cue.moodGain)
  if (cue.tripReturnId !== undefined) void acknowledgeTripReturn(cue.tripReturnId)
  const allowed = withQuietPreference(cue)
  if (!allowed.text && !allowed.item) return
  sceneCue.value = { id, ...allowed }
  cueTimer = window.setTimeout(expireSpeech, cue.response === 'exam' ? 180_000 : cue.item ? 8000 : 5000)
}

function withQuietPreference(cue: Omit<SceneCue, 'id'>): Omit<SceneCue, 'id'> {
  if (!quiet.value || cue.tone === 'warning' || cue.response === 'doctor' || cue.response === 'mail'
    || cue.response === 'food' || cue.response === 'clean' || cue.response === 'exam' || cue.response === 'travel-souvenir'
    || cue.response === 'pond' || cue.response === 'farm') return cue
  return { ...cue, text: '', reply: undefined }
}

function clearMoodGain() {
  window.clearTimeout(moodFloatTimer)
  moodFloat.value = undefined
}

function showMoodGain(gain: number) {
  const amount = Number(gain.toFixed(1))
  if (!artAvailable || !mounted || document.hidden || amount <= 0) return
  clearMoodGain()
  moodFloat.value = { id: ++moodFloatId, amount: String(amount) }
  moodFloatTimer = window.setTimeout(clearMoodGain, 1600)
}

function welcome(current: CareSave) {
  if (!mounted || !artAvailable || document.hidden) return
  const [text, reply] = pickSpeech('first')
  showCue({ text: withOwner(text, current), reply }, ++sceneVersion)
}

function scheduleIdle() {
  window.clearTimeout(idleTimer)
  if (!mounted || !artAvailable || !pet.value?.health || document.hidden || actionRunning.value || hatching.value
    || pet.value.lesson || pet.value.shift || pet.value.trip) return
  // Reference pet.ts re-arms after returning to its standing pose.
  idleTimer = window.setTimeout(idle, 20_000 + Math.floor(Math.random() * 40_000))
}

function present(action: PetAction, cue?: Omit<SceneCue, 'id'>, cueAtEnd = false) {
  if (playingFeedback || feedbackQueue.length) {
    queueFeedback(action, cue, cueAtEnd)
    return
  }
  return playPresentation(action, cue, cueAtEnd)
}

function queueFeedback(action: PetAction, cue?: RoomReaction['cue'], cueAtEnd = false, onDone?: () => void) {
  if (!mounted || (!artAvailable && !cue?.item) || hatching.value) {
    onDone?.()
    return
  }
  feedbackQueue.push({ action, cue, cueAtEnd, onDone })
  drainFeedback()
}

function drainFeedback() {
  if (playingFeedback || !mounted || document.hidden) return
  const job = feedbackQueue.shift()
  if (!job) return playRoomReaction()
  playingFeedback = true
  resting.value = false
  void Promise.resolve(playPresentation(job.action, job.cue, job.cueAtEnd)).finally(async () => {
    try {
      if (mounted && player) await syncArtwork(true)
    } finally {
      playingFeedback = false
      job.onDone?.()
      drainFeedback()
    }
  })
}

function playPresentation(action: PetAction, cue?: RoomReaction['cue'], cueAtEnd = false, onPresented?: () => void) {
  const staticFeedback = cue && (cue.item || cue.tripStartId !== undefined || cue.tripReturnId !== undefined
    || cue.response === 'mail' || cue.response === 'mail-claim' || cue.response === 'pond' || cue.response === 'farm')
  if (!mounted || (!artAvailable && !staticFeedback && action !== 'revival') || document.hidden || hatching.value) return
  window.clearTimeout(idleTimer)
  const id = ++sceneVersion
  clearCue()
  let shown = false
  const show = () => {
    if (shown || sceneVersion !== id || !mounted || document.hidden) return
    shown = true
    if (cue?.medicalHealth !== undefined && pet.value?.health !== cue.medicalHealth) return
    showCue(cue, id)
    onPresented?.()
  }
  const active = player
  actionRunning.value = !!active
  if (cue?.tripStartId !== undefined) show()
  if (!active) {
    show()
    scheduleIdle()
    return
  }
  return active.play(action, true, cueAtEnd ? undefined : show).catch(() => {
    if (sceneVersion === id) recoverArtwork(active)
  }).finally(() => {
    if (sceneVersion !== id || !mounted) return
    show()
    actionRunning.value = false
    scheduleIdle()
    playRoomReaction()
  })
}

function restPet() {
  if (!canRest.value || !player || document.hidden) return false
  const nap = { clip: 'sleep', holdMs: 20_000 + Math.floor(Math.random() * 40_001) } as const
  const steps = pet.value?.egg === 'blue' ? [{ clip: 'lie-down' }, nap, { clip: 'get-up' }] as const : [nap]
  resting.value = true
  const played = present(steps)
  if (played) void played.finally(() => { resting.value = false })
  else resting.value = false
  return !!played
}

function wakePet(playGetUp = true) {
  if (!resting.value) return
  resting.value = false
  void present(playGetUp && pet.value?.egg === 'blue' && host.value?.dataset.clip === 'sleep' ? 'get-up' : [])
}

async function roomGreeting(action: 'enter' | 'greet', fallback: Omit<SceneCue, 'id'>) {
  const day = calendarDay.value
  const scene = sceneVersion
  let cue = fallback
  if (day?.greeting) {
    try {
      const greeted = await lockedForPet(current => {
        if (!current?.health || current.hatching || scene !== sceneVersion || document.hidden) return
        const history = current.festivalTalk?.day === day.key ? current.festivalTalk : undefined
        if ((history?.count ?? 0) >= (history?.answered ? 2 : 3)) return
        const updated = { ...current, festivalTalk: { ...history, day: day.key, count: (history?.count ?? 0) + 1 } }
        writeCareSave(updated)
        pet.value = updated
        return updated
      })
      if (greeted) cue = { text: withOwner(day.greeting, greeted), reply: '知道啦', response: 'festival' }
    } catch { /* The normal greeting is still available. */ }
  }
  if (scene === sceneVersion && !busy.value && !document.querySelector('dialog[open]')) void present(action, cue)
}

function needReaction(need: NonNullable<ReturnType<typeof careNeed>>, current: CareSave): RoomReaction {
  const [text, reply] = pickSpeech(need)
  const response = need === 'hungry' ? 'food' : need === 'dirty' ? 'clean' : 'work'
  const canOpenWork = need === 'poor' && growthProgress(current.growth).level >= 2
  return { action: need, cue: { text: withOwner(text, current), reply: canOpenWork ? '去打工' : reply,
    response: need === 'poor' && !canOpenWork ? undefined : response } }
}

function sickReaction(current: CareSave): RoomReaction | undefined {
  const symptom = illnessSpeech(current)?.[0]
  if (symptom) return { action: 'sick', cue: {
    text: withOwner(symptom, current), reply: '带你看病', response: 'doctor', tone: 'warning',
  } }
}

function dyingReaction(current: CareSave): RoomReaction {
  return { action: 'dying', cue: {
    text: withOwner('[host]，我要先走一步了……', current), reply: '带你去急救', response: 'doctor', tone: 'warning', medicalHealth: 0,
  } }
}

function queuePostcard(after: CareSave, mailId: string) {
  const postcard = after.mailbox?.find(mail => mail.id === mailId && !mail.claimed)
  const photo = postcard?.photoId && travelPhoto(postcard.photoId)
  const shot = photo && after.travel?.album?.find(item => item.id === photo.id)
  if (!postcard || !photo || !shot || panel.value?.id === 'mail') return
  roomReactions.value.postcard = { action: 'greet', cue: {
    text: withOwner(photo.b ? '[host]，我在路上遇到了旅游搭子，一起拍了张合照，寄到邮箱啦~'
      : `[host]，${shot.city}的明信片寄到邮箱啦，快去看看吧~`, after),
    reply: '这就去', response: 'mail', mailId: postcard.id,
  } }
}

function trackRoomChange(before: CareSave, after: CareSave) {
  if (sceneCue.value?.response === 'pond' && !sceneCue.value.pondMaster
    && (!after.health || after.pausedAt !== undefined || !ripePondFish(pondState(after), Date.now()).length)) clearCue()
  for (const key of ['mail', 'postcard'] as const) {
    const id = roomReactions.value[key]?.cue.mailId
    if (id && !after.mailbox?.some(mail => mail.id === id && !mail.claimed)) delete roomReactions.value[key]
  }
  const currentMail = sceneCue.value?.mailId
  if (currentMail && !after.mailbox?.some(mail => mail.id === currentMail && !mail.claimed)) clearCue()
  if (after.health && !after.hatching && panel.value?.id !== 'mail') {
    const arriving = after.mailbox?.filter(mail => !mail.claimed && !before.mailbox?.some(previous => previous.id === mail.id)) ?? []
    const postcard = arriving.find(mail => mail.photoId)
    if (postcard) queuePostcard(after, postcard.id)
    const gift = arriving.find(mail => !mail.photoId)
    if (gift) roomReactions.value.mail = { action: 'greet', cue: {
      text: withOwner('[host]，邮箱里来了新邮件，快去看看吧~', after), reply: '这就去', response: 'mail', mailId: gift.id,
    } }
  }
  if (before.hatching || after.hatching) return
  const pending = roomReactions.value
  if (after.health === 0) {
    if (before.health > 0) roomReactions.value = { dying: dyingReaction(after) }
    return
  }
  delete pending.dying
  if (after.health === 5) delete pending.sick
  else if (after.health < before.health) pending.sick = sickReaction(after)
  const need = after.health === 5 && after.pausedAt === undefined && !after.shift && !after.lesson && !after.trip ? careNeed(after) : undefined
  if (!need || (pending.need && pending.need.action !== need)) delete pending.need
  if (need && need !== careNeed(before) && Date.now() - lastLeadAt >= 3_600_000) pending.need = needReaction(need, after)

  for (const key of timedCategories) {
    const effect = after.timed?.[key]
    const previousEffect = before.timed?.[key]
    if (!effect?.expired) delete pending[key]
    if (effect?.expired && previousEffect && !previousEffect.expired && effect.until > before.settledAt) {
      const good = goodsById.get(effect.id)
      pending[key] = { action: 'greet', cue: { text: withOwner(expiryLines[key], after), item: good?.name, image: good && goodsImage(good), gains: ['持续效果已结束'] } }
    }
  }

  const previous = growthProgress(before.growth)
  const current = growthProgress(after.growth)
  if (current.stage !== 'adult' || after.health !== 5) delete pending.mood
  else if (previous.stage === 'adult' && moodPose(before.mood) !== moodPose(after.mood)) {
    const [text, reply] = pickSpeech(moodPose(after.mood))
    pending.mood = { action: 'greet', cue: { text: withOwner(text, after), reply } }
  }
  if (current.level < previous.level) delete pending.growth
  if (current.level <= previous.level) return
  const grew = previous.stage !== current.stage || pending.growth?.action === 'grow'
  const [text, reply] = pickSpeech(grew ? current.stage === 'adult' ? 'grewAdult' : 'grewYoung' : 'levelUp')
  pending.growth = {
    action: grew ? 'grow' : 'level-up',
    cue: { text: withOwner(text, after), reply },
  }
}

function playRoomReaction() {
  const current = pet.value
  if (!mounted || !current || current.buriedAt !== undefined || hatching.value || document.hidden || busy.value || playingFeedback || presentingRevival
    || actionRunning.value || showingTripArrival || resting.value || document.querySelector('dialog[open]')) return
  if (current.pendingRevival && !feedbackQueue.length && (!artAvailable || stillMotion.value || artReady.value || artFailed.value)) {
    void presentRevival(current)
    return
  }
  const next = reactionOrder.find(key => roomReactions.value[key]
    && (artAvailable || key === 'tripStart' || key === 'tripReturn' || key === 'postcard' || key === 'mail' || key === 'mailClaim'))
  const transition = next === 'tripStart' || next === 'tripReturn'
  if (!transition && (feedbackQueue.length || (current.trip && awayTrip.value !== undefined))) return
  if (artAvailable && (!host.value || (player && !host.value.dataset.ready))) return
  if (sceneCue.value && next !== 'dying') {
    const cue = sceneCue.value
    if (!transition || cue.tone === 'warning' || cue.response === 'exam' || cue.response === 'travel-souvenir') return
    clearCue()
  }
  if (next) {
    const reaction = roomReactions.value[next]!
    delete roomReactions.value[next]
    if (next === 'dying' && appearance.value) void player?.setPose('dead', appearance.value, false)
    if (next === 'sick') lastSickAt = Date.now()
    if (next === 'need') lastLeadAt = Date.now()
    if (next === 'tripStart') {
      const trip = current.trip
      if (trip) void Promise.resolve(playPresentation(reaction.action, reaction.cue)).finally(() => {
        if (pet.value?.trip && tripIdentity(pet.value.trip) === tripIdentity(trip)) awayTrip.value = tripIdentity(trip)
      })
    } else if (next === 'tripReturn') {
      awayTrip.value = undefined
      if (current.tripResult?.presented === true) return
      showingTripArrival = true
      const resultId = current.tripResult && tripResultIdentity(current.tripResult)
      void Promise.resolve(stillMotion.value || !artAvailable ? undefined : playPresentation('enter')).finally(() => {
        showingTripArrival = false
        const result = pet.value?.tripResult
        if (mounted && result && tripResultIdentity(result) === resultId && result.presented !== true) {
          if (document.hidden) roomReactions.value.tripReturn = reaction
          else void Promise.resolve(playPresentation(reaction.action, reaction.cue)).finally(() => {
            const latest = pet.value?.tripResult
            if (document.hidden && latest?.presented === false && tripResultIdentity(latest) === resultId) {
              roomReactions.value.tripReturn = reaction
            }
          })
        }
        playRoomReaction()
      })
    } else present(reaction.action, reaction.cue)
  } else if (checkHarvestNews(current)) {
    return
  } else if (artAvailable && roomEntryPending && !current.lesson && !current.shift && !current.trip) {
    roomEntryPending = false
    if (current.health > 0) {
      const [text, reply] = Math.random() < .5 ? arrivalGreeting(new Date()) : pickSpeech('entered')
      void roomGreeting('enter', { text: withOwner(text, current), reply })
    }
  }
}

function checkHarvestNews(current: CareSave) {
  const now = Date.now()
  if (checkingHarvestNews || sceneCue.value || (!current.pond?.autoMaster && !pondNews(current, now) && !farmNews(current, now))) return false
  checkingHarvestNews = true
  void lockedForPet(latest => {
    if (document.hidden || busy.value || document.querySelector('dialog[open]') || sceneCue.value) return
    const master = latest.pond?.autoMaster
    const award = master ? takePondMaster(latest, master) : undefined
    const now = Date.now()
    const news = award && master ? { save: award, count: master, master: true } : pondNews(latest, now) ?? farmNews(latest, now)
    if (!news) return
    writeCareSave(news.save)
    pet.value = news.save
    return news
  }, current).then(news => {
    if (!news || !mounted) return
    if ('master' in news) {
      void present('greet', { text: withOwner('[host]，贴心宝贝帮忙收鱼，我们达成了「养鱼大师」！', news.save),
        reply: '去看看', response: 'pond', pondMaster: true, item: '养鱼大师',
        image: artAvailable ? artRoot + 'profile-pond-master.svg' : undefined, gains: [`已达成 ${news.count} 次`] })
    } else if ('ripe' in news) {
      const details = [news.ripe && `${news.ripe} 块田可以收获`, news.stressed && `${news.stressed} 块田需要照料`].filter(Boolean).join('，')
      void present('greet', { text: withOwner(`[host]，农场有${details}～`, news.save), reply: '去看看', response: 'farm' })
    } else {
      void present('greet', { text: withOwner(`[host]，池塘里有 ${news.count} 尾鱼可以收了！`, news.save),
        reply: '去看看', response: 'pond' })
    }
  }).catch(() => { /* Try again on the next room update. */ }).finally(() => { checkingHarvestNews = false })
  return true
}

function idle() {
  const current = pet.value
  if (!current?.health || current.lesson || current.shift || current.trip || document.hidden) return
  if (busy.value || sceneCue.value || document.querySelector('dialog[open]')) return scheduleIdle()
  if (!resting.value && reactionOrder.some(key => roomReactions.value[key])) {
    playRoomReaction()
    return scheduleIdle()
  }
  const now = Date.now()
  if (current.health < 5) {
    if (growthPaused.value) return scheduleIdle()
    const reaction = sickReaction(current)
    if (!reaction || now - lastSickAt < 600_000) return scheduleIdle()
    lastSickAt = now
    return present(reaction.action, reaction.cue)
  }
  const need = growthPaused.value ? undefined : careNeed(current)
  if (need && now - lastLeadAt >= 3_600_000) {
    lastLeadAt = now
    const reaction = needReaction(need, current)
    return present(reaction.action, reaction.cue)
  }
  if (canRest.value && Math.random() < .1 && restPet()) return
  // Like the reference with desktop roaming off, play is more frequent than small talk.
  if (Math.random() < .8 && host.value?.dataset.ready && !stillMotion.value) {
    const actions = idleActions.filter(action => action !== lastIdleAction)
    lastIdleAction = actions[Math.floor(Math.random() * actions.length)]!
    return present(lastIdleAction)
  }
  const [text, reply] = pickSpeech('smallTalk')
  const day = calendarDay.value
  if (day && Math.random() < .3) {
    const remark = day.remarks[Math.floor(Math.random() * day.remarks.length)] ?? text
    return void roomGreeting('greet', { text: withOwner(remark, current), reply, response: 'chat' })
  }
  void present('greet', { text: withOwner(text, current), reply, response: 'chat' })
}

async function answerCue(cue: SceneCue, event: MouseEvent) {
  if (sceneCue.value?.id !== cue.id) return
  const trigger = event.currentTarget
  clearCue()
  if (trigger instanceof HTMLElement && document.activeElement === trigger) roomHeading.value?.focus({ preventScroll: true })
  if (cue.response === 'doctor') return openMedicine('doctor', true)
  if (cue.response === 'work') return showWork()
  if (cue.response === 'travel-souvenir' && cue.souvenirTripId !== undefined) return collectTrip({ souvenir: cue.souvenirTripId })
  if (cue.response === 'exam' && cue.examSubject) {
    await showStudy()
    studyPanel.value?.selectSubject(cue.examSubject)
    return openStudyExam(cue.examSubject)
  }
  if (cue.response === 'mail') return showMailbox(cue.mailId)
  if (cue.response === 'pond' || cue.response === 'farm') return showHarvestArea(cue.response)
  if (cue.response === 'food' || cue.response === 'clean') {
    selectSection('care')
    selectCategory(cue.response)
  }
  if (cue.response !== 'chat' && cue.response !== 'festival') return
  try {
    const gain = await lockedForPet(current => {
      if (cue.response === 'festival') {
        if (!current?.festivalTalk || current.festivalTalk.day !== calendarDay.value?.key) return
        const updated = { ...current, festivalTalk: { ...current.festivalTalk, answered: true as const } }
        writeCareSave(updated)
        pet.value = updated
        return
      }
      if (current?.health !== 5) return
      const latest = settleCare(current, Date.now())
      if (latest.health !== 5) return
      const mood = Math.min(moodCap, latest.mood + 5 + Math.floor(Math.random() * 11))
      const updated = { ...latest, mood }
      writeCareSave(updated)
      pet.value = updated
      return updated.mood - latest.mood
    })
    if (gain) showMoodGain(gain)
  } catch (failure) {
    error.value = errorMessage(failure, '这次互动没有保存，请重试')
  }
}

async function pokePet(action: FaceAction, event: MouseEvent, fallback = false) {
  if (busy.value || actionRunning.value || pokeBlock.value
    || (fallback ? !fallbackPoke.value : !pokePoints.value.some(([key]) => key === action))) return
  const focused = event.currentTarget === document.activeElement
  busy.value = true
  try {
    const result = await lockedForPet(saved => {
      const now = Date.now()
      const current = settleCare(saved, now)
      if (interactionBlock(current) || resting.value) return
      const mood = Math.min(moodCap, current.mood + 5 + Math.floor(Math.random() * 11))
      const amused = Math.min(Number.MAX_SAFE_INTEGER, (current.amused ?? 0) + 1)
      const updated = { ...recordTaskAction(current, 'amuse', now), mood, amused }
      writeCareSave(updated)
      pet.value = updated
      return { first: amused === 1, gain: mood - current.mood }
    })
    if (!result) return
    if (!fallback && focused && event.detail === 0) roomHeading.value?.focus({ preventScroll: true })
    const cue = {
      text: '', item: result.first ? '解锁逗宠成就' : '逗逗企鹅',
      image: result.first && artAvailable ? artRoot + 'profile-amused.svg' : undefined,
      gains: [result.gain > 0 ? `心情 +${Number(result.gain.toFixed(1))}` : '心情已满'],
      moodGain: result.gain,
    }
    if (artAvailable) present(action, cue)
    else showCue(cue, ++sceneVersion)
  } catch {
    error.value = '这次互动没有保存，请重试。'
  } finally {
    busy.value = false
  }
}

function imagePath(name: string) {
  return import.meta.env.BASE_URL + '__classic-pet/care-' + name
}

function portraitPath(look: ClassicAppearance) {
  return import.meta.env.BASE_URL + '__classic-pet/' + portraitFile(look) + '?v=2'
}

function menuImage(icon: string) {
  return import.meta.env.BASE_URL + '__classic-pet/menu-' + icon
}

function menuHint(id: MenuEntry['id']) {
  const current = pet.value
  if (!current) return ''
  switch (id) {
    case 'study': return activeCourse.value ? '正在上课' : '选课与考试'
    case 'work': return activeJob.value ? '正在打工' : unreadWork.value ? '查看结算' : '挑选工作'
    case 'travel': return current.trip ? '旅行中' : '出发与相簿'
    case 'doctor': return displayHealth.value === 5 ? '身体健康' : displayHealth.value ? '身体不适' : '需要急救'
    case 'pond': {
      const fish = pondState(current).fish.length
      return ripeFish.value ? `${ripeFish.value} 尾可收获` : fish ? `养了 ${fish} 尾鱼` : '放养鱼苗'
    }
    case 'farm': {
      const crops = current.farm?.plots.filter(plot => plot.crop && !plot.crop.harvested).length
      return ripeCrops.value ? `${ripeCrops.value} 块田可收获` : crops ? `种了 ${crops} 块田` : '播种与收获'
    }
    case 'games': return '陪企鹅玩一局'
    case 'room': return `通关 ${escapeProgress(current).cleared} / ${escapeRooms.length}`
    case 'community': return '百货店委托 · 旅行委托'
    case 'mail': return unclaimedMail.value ? `${unclaimedMail.value} 封待处理` : '信件与明信片'
    case 'tasks': {
      const daily = taskBoardFor(current, 'daily', roomNow.value)
      const done = daily.filter(task => task.claimed || task.done >= task.target).length
      return daily.length ? `今日完成 ${done} / ${daily.length}` : '查看活动任务'
    }
    case 'signin': return signinStatus(current, roomNow.value).signed ? '今日已签到' : '今日未签到'
    case 'settings': return growthPaused.value ? '成长已暂停' : '偏好与托管'
  }
}

function syncSystemMotion(event: MediaQueryListEvent) {
  systemStill.value = event.matches
}

function updateMotion(event: Event) {
  if (!(event.target instanceof HTMLSelectElement)) return
  const choice = event.target.value
  if (choice !== 'play' && choice !== 'system' && choice !== 'still') return
  motion.value = choice
  saveSetting(motionKey, choice)
}

function updateSound(event: Event) {
  if (!(event.target instanceof HTMLInputElement)) return
  muted.value = !event.target.checked
  player?.setMuted(muted.value)
  saveSetting(soundKey, muted.value ? 'off' : 'on')
}

function updateHotspots(event: Event) {
  if (!(event.target instanceof HTMLSelectElement)) return
  const choice = event.target.value
  if (choice !== 'off' && choice !== 'hover' && choice !== 'visible') return
  hotspots.value = choice
  saveSetting(hotspotKey, choice)
}

function updateQuiet(event: Event) {
  if (!(event.target instanceof HTMLInputElement)) return
  quiet.value = event.target.checked
  saveSetting(quietKey, quiet.value ? 'on' : 'off')
  const current = sceneCue.value
  if (!quiet.value || !current) return
  const allowed = withQuietPreference(current)
  if (allowed.text || allowed.item) sceneCue.value = { ...allowed, id: current.id }
  else {
    clearCue()
    playRoomReaction()
  }
}

function saveSetting(key: string, choice: string) {
  try {
    localStorage.setItem(key, choice)
  } catch (failure) {
    error.value = errorMessage(failure, '此次设置会在刷新后恢复默认。')
  }
}

async function changeGrowthPause(pausing: boolean) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    const updated = await lockedForPet(saved => {
      if (saved.hatching || pausing === (saved.pausedAt !== undefined)) return
      const now = Date.now()
      const withOnline = pausing && visibleSince !== undefined ? recordOnline(saved, visibleSince, now) : saved
      const next = setGrowthPaused(withOnline, pausing, now)
      writeCareSave(next)
      pet.value = next
      return next
    })
    if (!updated) return
    pendingCare.value = undefined
    if (resting.value) wakePet(false)
    const text = pausing ? '[host]，成长计时暂停了。' : '[host]，我又可以慢慢长大啦。'
    roomReactions.value.pause = { action: 'greet', cue: { text: withOwner(text, updated), reply: '好的' } }
  } catch (failure) {
    error.value = errorMessage(failure, '养成状态没有保存，请重试。')
  } finally {
    busy.value = false
  }
}

watch(section, () => sidebar.value?.scrollTo(0, 0), { flush: 'post' })

function selectSection(choice: MenuGroup['id']) {
  if (section.value === choice) sidebar.value?.scrollTo(0, 0)
  section.value = choice
  panel.value = undefined
  showAmuseHelp.value = false
}

function selectCategory(choice: CareCategory) {
  category.value = choice
  pendingCare.value = undefined
  medicalView.value = undefined
  confirmingBurial.value = undefined
}

async function openMedicine(choice: 'medicine' | 'doctor', focus = false) {
  const current = pet.value
  const entering = section.value !== 'care' || medicalView.value !== choice
  section.value = 'care'
  medicalView.value = choice
  panelNotice.value = ''
  confirmingRevive.value = undefined
  if (entering) confirmingBurial.value = undefined
  if (entering && choice === 'doctor' && current?.health === 5 && !current.trip) {
    queueFeedback('greet', { text: withOwner('[host]，我现在很健康，今天不用看病哦。', current), reply: '好的' })
  }
  if (focus) {
    await nextTick()
    panelHeading.value?.focus()
  }
}

function openInventory(event: MouseEvent) {
  if (event.currentTarget instanceof HTMLElement) {
    notice.value = undefined
    error.value = ''
    void inventory.value?.open(category.value, event.currentTarget)
  }
}

function openCareStat(choice: CareCategory | 'medicine', event: MouseEvent) {
  if (choice === 'medicine') return openMedicine(displayHealth.value === 0 ? 'doctor' : 'medicine', true)
  selectCategory(choice)
  openInventory(event)
}

function openShop(choice: GoodsCategory, from: HTMLElement, medicineId?: string) {
  error.value = ''
  void shop.value?.open(choice, from, medicineId)
}

async function medicineFromShop(id: string) {
  inventory.value?.close()
  await openMedicine('medicine', true)
  const row = document.getElementById(`medicine-${id}`)
  row?.scrollIntoView({ block: 'nearest' })
  row?.focus({ preventScroll: true })
}

async function purchase(items: PurchaseLine[]) {
  if (busy.value) return { ok: false, message: '请等当前操作结束。' }
  busy.value = true
  try {
    return await lockedForPet(current => {
      const now = Date.now()
      const latest = settleCare(current, now)
      const result = purchaseGoods(latest, items, now)
      roomNow.value = now
      const updated = result.ok ? result.save : latest
      if (updated !== current) writeCareSave(updated)
      pet.value = updated
      return result.ok ? { ok: true, message: `已花费 ${result.total} 元宝，${result.count} 件道具已入包。` }
        : { ok: false, message: result.error }
    })
  } catch (failure) {
    return { ok: false, message: errorMessage(failure, '购买没有保存，请重试。') }
  } finally {
    busy.value = false
  }
}

function thankForPurchase(checkout: boolean) {
  const current = pet.value
  if (!current?.health) return
  roomReactions.value.purchase = { action: 'greet', cue: {
    text: withOwner(checkout ? '谢谢[host],帮我清空了购物车~~' : '[host]，谢谢你给我买好东西~', current),
  } }
}

async function useShortcut(good: CareGood, replacement?: GoodUseOptions['replacement']) {
  if (!pet.value || busy.value || growthPaused.value) return
  const effect = !replacement && timedReplacement(pet.value, good, Date.now())
  if (effect) {
    pendingCare.value = { good, replacement: effect }
    return
  }
  const result = await use(good, undefined, { replacement })
  if (category.value !== good.category || medicalView.value) return
  pendingCare.value = result && 'replacement' in result ? { good, replacement: result.replacement } : undefined
}

function openProfile(event: MouseEvent) {
  syncVisible()
  if (event.currentTarget instanceof HTMLElement) void profile.value?.open(event.currentTarget)
}

async function renamePet(field: ProfileNameField, value: string) {
  const updatedName = value.trim()
  if (!validPetName(updatedName)) throw new Error('invalid profile name')
  await lockedForPet(current => {
    const updated = { ...current, [field]: updatedName }
    writeCareSave(updated)
    pet.value = updated
  })
}

async function openEntry(entry: MenuEntry, mailId?: string) {
  if (entry.id === 'doctor') return openMedicine('doctor', true)
  if (entry.id === 'farm') {
    if (openingFarm || panel.value?.id === 'farm') return
    openingFarm = true
    try {
      const release = await holdFarmView()
      if (!mounted) return release()
      releaseFarmView = release
    } catch (failure) {
      error.value = errorMessage(failure, '无法打开农场，请重试。')
      return
    } finally {
      openingFarm = false
    }
  }
  collection.value = undefined
  if (entry.id === 'mail') {
    delete roomReactions.value.mail
    delete roomReactions.value.postcard
    if (sceneCue.value?.response === 'mail') clearCue()
    mailNotice.value = ''
    mailReceipt.value = undefined
    focusedMail.value = mailId
  }
  if ((entry.id === 'pond' || entry.id === 'farm') && sceneCue.value?.response === entry.id) clearCue()
  if (entry.id === 'study') {
    studyNotice.value = ''
    studyFromJob.value = undefined
  }
  if (entry.id === 'work') {
    workNotice.value = ''
    if (sceneCue.value?.response === 'work') clearCue()
  }
  if (entry.id === 'tasks') {
    workTaskNotice.value = ''
    roomNow.value = Date.now()
    syncVisible()
  }
  if (entry.id === 'signin') roomNow.value = Date.now()
  if (entry.id === 'community') {
    islandNotice.value = ''
    syncVisible()
  }
  if (entry.id === 'settings') {
    workAutoNotice.value = ''
    custodyNotice.value = ''
  }
  if (entry.id === 'travel') tripNotice.value = ''
  panel.value = entry
  if (entry.id === 'farm') syncVisible()
  await nextTick()
  panelHeading.value?.focus()
}

async function closeSignin() {
  if (panel.value?.id === 'signin') panel.value = undefined
  await nextTick()
  signinButton.value?.focus({ preventScroll: true })
}

async function redeemSignin(request: SigninQuote | 'birthday') {
  if (busy.value) return request === 'birthday' ? {} : { error: '请等当前操作结束。' }
  busy.value = true
  try {
    const result = await lockedForPet(saved => {
      const now = Date.now()
      const settled = settleCare(saved, now)
      const current = visibleSince !== undefined && !document.hidden
        ? recordOnline(settled, Math.max(visibleSince, settled.bornAt ?? 0), now) : settled
      const awarded = request === 'birthday' ? claimSigninBirthday(current, now) : claimSignin(current, request, now)
      const next = awarded && 'save' in awarded ? awarded.save : current
      if (next !== saved) writeCareSave(next)
      roomNow.value = now
      pet.value = next
      return awarded
    })
    if (result && 'receipt' in result && result.receipt.goods.length && pet.value) {
      const line = {
        daily: '今天签到成功，还收到一颗钻石！',
        online: '我的在线礼包领到啦！',
        growth: '我抽到了成长值，已经放进背包啦！',
        birthday: '今天收到了生日小礼物！',
      }[result.receipt.kind]
      roomReactions.value.purchase = { action: 'greet', cue: { text: line, reply: '好的' } }
      return { receipt: result.receipt }
    }
    return result ?? {}
  } catch (failure) {
    return { error: errorMessage(failure, '奖励没有保存，请重试。') }
  } finally {
    busy.value = false
  }
}

async function showStudy(stop?: number) {
  selectSection('growth')
  const study = roomMenu.find(entry => entry.id === 'growth')?.entries.find(entry => entry.id === 'study')
  if (!study) return
  await openEntry(study)
  if (stop !== undefined) await studyPanel.value?.requestStop(stop)
}

async function showWork(stop?: number, job?: string) {
  selectSection('growth')
  const work = roomMenu.find(entry => entry.id === 'growth')?.entries.find(entry => entry.id === 'work')
  if (!work) return
  await openEntry(work)
  if (job) workPanel.value?.selectJob(job)
  if (stop !== undefined) await workPanel.value?.requestStop(stop)
}

async function studyForJob(subject: Subject, job: string) {
  await showStudy()
  studyFromJob.value = job
  await studyPanel.value?.focusSubject(subject)
}

async function returnToJob() {
  const job = studyFromJob.value
  studyFromJob.value = undefined
  await showWork(undefined, job)
}

async function openCollection(job?: string) {
  collection.value = { job }
  await nextTick()
  panelHeading.value?.focus()
}

async function closeCollection() {
  const job = collection.value?.job
  collection.value = undefined
  await nextTick()
  if (job) workPanel.value?.selectJob(job)
  panelHeading.value?.focus()
}

async function closeWork() {
  panel.value = undefined
  await nextTick()
  workEntryButton.value?.focus()
}

async function dismissTaskReceipt() {
  const focus = taskReceipt.value?.focus
  taskReceipt.value = undefined
  await nextTick()
  if (focus?.isConnected) focus.focus({ preventScroll: true })
  else if (panel.value?.id === 'tasks') document.getElementById('task-title')?.focus()
  else panelHeading.value?.focus()
  playRoomReaction()
}

async function closeTasks() {
  if (panel.value?.id !== 'tasks' || collection.value || taskReceipt.value) return
  panel.value = undefined
  await nextTick()
  taskEntryButton.value?.focus({ preventScroll: true })
  playRoomReaction()
}

async function openTaskActivity(activity: TaskActivity) {
  if (activity === 'study') return showStudy()
  if (activity === 'work') return showWork()
  if (activity === 'travel') return showTrip()
  if (activity === 'gameRound' || activity === 'gameTime') {
    selectSection('activities')
    const games = roomMenu.find(group => group.id === 'activities')?.entries.find(entry => entry.id === 'games')
    if (games) await openEntry(games)
    return
  }
  selectSection('care')
  if (activity === 'amuse') showAmuseHelp.value = !!pokeBlock.value
  else selectCategory(activity)
  await nextTick()
  if (activity === 'amuse') {
    const target = pokeBlock.value ? amuseHelp.value
      : amuseShortcut.value ?? document.querySelector<HTMLButtonElement>('.pet-poke')
    const focus = target ?? roomHeading.value
    focus?.focus({ preventScroll: true })
  } else document.querySelector<HTMLElement>('.care-tabs [aria-pressed="true"]')?.focus({ preventScroll: true })
}

async function applyGameResult(shown: CareSave, apply: (current: CareSave) => { save: CareSave; reward: GameReward }) {
  const { reward, changed } = await lockedForPet(saved => {
    const now = Date.now()
    const current = settleCare(saved, now)
    const { save: updated, reward } = apply(current)
    if (updated !== saved) writeCareSave(updated)
    pet.value = updated
    roomNow.value = now
    return { reward, changed: updated !== current }
  }, shown)
  if (changed && panel.value?.id === 'games' && (reward.coins || reward.mood || reward.growth)) {
    const gains = Object.entries({ 元宝: reward.coins, 心情: reward.mood, 成长: reward.growth })
      .filter(([, value]) => value > 0).map(([label, value]) => `${label} +${Number(value.toFixed(2))}`)
    queueFeedback('greet', { text: '和你一起玩，真开心！', item: '小游戏奖励', moodGain: reward.mood, gains })
  }
  return reward
}

function saveGameActivity(activity: GameCheckpoint, shown: CareSave) {
  return applyGameResult(shown, current => settleTaskGame(current, activity))
}

function saveCompanionGame(round: CompanionRound, shown: CareSave) {
  return applyGameResult(shown, current => settleCompanionRound(current, round))
}

async function showWorkSettings() {
  selectSection('tools')
  const settings = roomMenu.find(entry => entry.id === 'tools')?.entries.find(entry => entry.id === 'settings')
  if (!settings) return
  await openEntry(settings)
}

async function showMailbox(id?: string) {
  if (id?.startsWith('travel-photo-') && !pet.value?.mailbox?.some(mail => mail.id === id)) {
    const photoId = id.slice('travel-photo-'.length)
    if (pet.value?.travel?.album?.some(shot => shot.id === photoId)) return showTrip('album', photoId)
  }
  selectSection('tools')
  const mail = roomMenu.find(group => group.id === 'tools')?.entries.find(entry => entry.id === 'mail')
  if (mail) await openEntry(mail, id)
}

async function closeMailbox() {
  if (panel.value?.id !== 'mail') return
  panel.value = undefined
  await nextTick()
  mailEntryButton.value?.focus({ preventScroll: true })
  playRoomReaction()
}

async function openMailWallet() {
  await closeMailbox()
  const trigger = mailEntryButton.value
  if (trigger) await shop.value?.open('nums', trigger)
}

async function closePond() {
  if (panel.value?.id !== 'pond') return
  panel.value = undefined
  await nextTick()
  pondEntryButton.value?.focus({ preventScroll: true })
  playRoomReaction()
}

async function closeFarm() {
  if (panel.value?.id !== 'farm') return
  panel.value = undefined
  await nextTick()
  farmEntryButton.value?.focus({ preventScroll: true })
  syncVisible()
  playRoomReaction()
}

async function closeEscape() {
  if (panel.value?.id !== 'room') return
  panel.value = undefined
  await nextTick()
  roomEntryButton.value?.focus({ preventScroll: true })
  playRoomReaction()
}

async function takePondMasterInDialog(expected: number) {
  try {
    return await lockedForPet(current => {
      if (panel.value?.id !== 'pond' || document.hidden) return false
      const updated = takePondMaster(current, expected)
      if (!updated) return false
      writeCareSave(updated)
      pet.value = updated
      return true
    })
  } catch {
    return false
  }
}

async function showHarvestArea(id: 'pond' | 'farm') {
  selectSection('activities')
  const entry = roomMenu.find(group => group.id === 'activities')?.entries.find(item => item.id === id)
  if (entry) await openEntry(entry)
}

async function buyPink(quote: PinkQuote): Promise<PinkResult> {
  if (busy.value) return { error: '正在保存，请稍等。' }
  busy.value = true
  try {
    return await lockedForPet(saved => {
      const now = Date.now()
      const current = settleCare(saved, now)
      const result = openPinkDiamond(current, quote, now)
      const updated = 'save' in result ? result.save : current
      if (updated !== saved) writeCareSave(updated)
      pet.value = updated
      roomNow.value = now
      return result
    })
  } catch (failure) {
    return { error: errorMessage(failure, '粉钻状态没有保存，请重试。') }
  } finally {
    busy.value = false
  }
}

async function runPond(request: PondRequest): Promise<PondResult> {
  if (busy.value) return { error: '正在保存，请稍等。' }
  busy.value = true
  try {
    return await lockedForPet(saved => {
      const now = Date.now()
      const current = settlePond(settleCare(saved, now), now)
      const result = updatePond(current, request, now)
      const updated = 'save' in result ? result.save : current
      if (updated !== saved) writeCareSave(updated)
      pet.value = updated
      roomNow.value = now
      return result
    })
  } catch (failure) {
    return { error: errorMessage(failure, '池塘操作没有保存，请重试。') }
  } finally {
    busy.value = false
  }
}

async function runFarm(request: FarmRequest): Promise<FarmResult> {
  if (busy.value) return { error: '正在保存，请稍等。' }
  busy.value = true
  try {
    return await lockedForPet(saved => {
      const now = Date.now()
      const current = settleCare(saved, now)
      const result = updateFarm(current, request, now, Math.random, !document.hidden)
      const updated = 'save' in result ? result.save : settleFarm(current, now, !document.hidden)
      if (updated !== saved) writeCareSave(updated)
      pet.value = updated
      roomNow.value = now
      return result
    })
  } catch (failure) {
    return { error: errorMessage(failure, '农场操作没有保存，请重试。') }
  } finally {
    busy.value = false
  }
}

async function runEscape(request: EscapeRequest): Promise<EscapeResult> {
  if (busy.value) return { error: '正在保存，请稍等。' }
  busy.value = true
  try {
    return await lockedForPet(saved => {
      const now = Date.now()
      const current = settleCare(saved, now)
      const result = updateEscape(current, request, now)
      const updated = 'save' in result ? result.save : current
      if (updated !== saved) writeCareSave(updated)
      pet.value = updated
      roomNow.value = now
      return result
    })
  } catch (failure) {
    return { error: errorMessage(failure, '密室进度没有保存，请重试。') }
  } finally {
    busy.value = false
  }
}

async function showTrip(destination: 'map' | 'album' | 'tasks' = 'map', photoId?: string) {
  selectSection('growth')
  const entry = roomMenu.find(group => group.id === 'growth')?.entries.find(item => item.id === 'travel')
  if (!entry) return
  await openEntry(entry)
  if (destination === 'album') await travelPanel.value?.showAlbum(photoId)
  else travelPanel.value?.chooseTab(destination)
}

async function stopTripFromProfile(id: number) {
  await showTrip()
  await changeTrip(id)
}

async function openStudyExam(subject: Subject, trigger?: HTMLElement) {
  if (busy.value) return
  busy.value = true
  studyNotice.value = ''
  const reportError = (message: string) => {
    studyNotice.value = message
    examPanel.value?.reportRetryError(message)
  }
  try {
    const result = await lockedForPet(saved => {
      const now = Date.now()
      const current = settleCare(saved, now)
      const passed = !studyAvailability(current) && companionExam(current, subject, now)
      if (passed) {
        const updated = { ...current, ...passed, lessonResult: current.lessonResult?.subject === subject ? undefined : current.lessonResult }
        writeCareSave(updated)
        pet.value = updated
        return { promoted: courseFor(updated, subject).title }
      }
      if (current !== saved) writeCareSave(current)
      pet.value = current
      const paper = prepareExam(current, subject)
      return paper ? { paper } : { error: studyAvailability(current)?.message ?? '这门课还未达到升学条件。' }
    })
    if (result.paper || result.promoted) {
      if (sceneCue.value?.examSubject === subject) clearCue()
      if (roomReactions.value.study?.cue.examSubject === subject) delete roomReactions.value.study
      if (result.paper) await examPanel.value?.open(result.paper, trigger)
      else studyNotice.value = `贴心宝贝已通过考试，升入${result.promoted}。`
    } else reportError(result.error ?? '暂时无法开始考试。')
  } catch {
    reportError('暂时无法开始考试，请重试。')
  } finally {
    busy.value = false
  }
}

async function submitStudyExam(paper: ExamPaper, answers: readonly (string | null)[]) {
  if (busy.value) return { error: '考试正在结算。' }
  busy.value = true
  try {
    return await lockedForPet(saved => {
      const current = settleCare(saved, Date.now())
      const result = gradeExam(current, paper, answers)
      if ('save' in result) {
        writeCareSave(result.save)
        pet.value = result.save
        roomReactions.value.study = { action: 'greet', cue: { text: withOwner('[host],好开心啊，我终于升学了！~', result.save) } }
        studyNotice.value = `升学通过，已解锁${result.nextCourse}。`
        return { nextCourse: result.nextCourse }
      }
      if (current !== saved) writeCareSave(current)
      pet.value = current
      return result
    })
  } catch {
    return { error: '考试结果没有保存，请重试。' }
  } finally {
    busy.value = false
  }
}

async function changeLesson(request: { subject: Subject } | { startedAt: number }) {
  if (busy.value) return
  busy.value = true
  studyNotice.value = ''
  try {
    const response = await lockedForPet(saved => {
      const now = Date.now()
      const current = settleCare(saved, now)
      let next = current
      let blocked: ReturnType<typeof studyBlock>
      if ('subject' in request) {
        blocked = studyBlock(current, request.subject)
        if (!blocked) {
          next = { ...current, lesson: { subject: request.subject, startedAt: now, minutesDone: 0 }, lessonResult: undefined }
        }
      } else if (current.lesson?.startedAt === request.startedAt) {
        next = { ...current, lesson: undefined,
          lessonResult: { subject: current.lesson.subject, endedAt: now, status: 'stopped' } }
      }
      if (next !== saved) writeCareSave(next)
      pet.value = next
      return { next, blocked }
    })
    if (!response) return
    if (response.blocked) {
      const { reason, message } = response.blocked
      studyNotice.value = message
      if (reason === 'ill' || reason === 'mood' || reason === 'busy' || reason === 'paused') {
        present('greet', { text: withOwner(studyRejection[reason], response.next), reply: '好的' })
      } else if (reason === 'working') {
        present('greet', { text: message, reply: '好的' })
      } else if (reason === 'critical') {
        showCue({ text: '企鹅需要急救', reply: '去看病', response: 'doctor', tone: 'warning' }, sceneVersion)
      }
    } else if ('subject' in request && response.next.lesson) {
      resting.value = false
      const course = courseFor(response.next, response.next.lesson.subject)
      const room = 1_000_000 + Math.floor(Math.random() * 9_000_000)
      const text = `[host]，我被分配到${room}班学习${course.name},我放学就回来，不要太想念我哦~~~`
      present('greet', { text: withOwner(text, response.next), reply: '好的' })
    }
  } catch {
    studyNotice.value = '学习进度没有保存，请重试。'
  } finally {
    busy.value = false
  }
}

async function changeWork(request: { job: string } | { shiftId: number }) {
  if (busy.value) return
  busy.value = true
  workNotice.value = ''
  try {
    const response = await lockedForPet(saved => {
      const now = Date.now()
      const current = settleCare(saved, now)
      let next = current
      let message = ''
      let started = false
      if ('job' in request) {
        const job = jobsById.get(request.job)
        message = workBlock(current) ?? ''
        if (!job) message = '这个岗位已经无法选择。'
        else if (!message) {
          const missing = workRequirements(current, job, growthProgress(current.growth).level).filter(item => !item.met)
          if (missing.length) message = `还需满足${missing.map(item => item.label + ' ' + item.target).join('、')}。`
          else {
            next = { ...current, shift: beginShift(current, job.id, now, 'manual') }
            started = true
          }
        }
      } else if (current.shift && shiftIdentity(current.shift) === request.shiftId) {
        next = finishShift(current, { job: current.shift.job, endedAt: now, status: 'stopped' })
      } else if (current.shift) message = '当前班次已变化，请重新确认。'
      if (next !== saved) writeCareSave(next)
      pet.value = next
      return { message, started }
    })
    workNotice.value = response.message
    if (response.started) {
      resting.value = false
      if (pet.value) present('greet', { text: withOwner('[host]，我开始工作了哦~', pet.value) })
    }
  } catch {
    workNotice.value = '打工进度没有保存，请重试。'
  } finally {
    busy.value = false
  }
}

async function updateWorkPreference(update: { seen: ShiftResult } | { difficulty: EconomyDifficulty }) {
  if (busy.value) return
  busy.value = true
  try {
    await lockedForPet(saved => {
      const current = settleCare(saved, Date.now())
      const next = 'seen' in update
        ? current.shiftResult?.endedAt === update.seen.endedAt && current.shiftResult.shiftId === update.seen.shiftId
          ? { ...current, workReceiptSeenAt: update.seen.endedAt, workReceiptSeenId: update.seen.shiftId } : current
        : { ...current, workDifficulty: update.difficulty }
      if (next !== saved) writeCareSave(next)
      pet.value = next
    })
  } catch {
    error.value = '打工设置没有保存，请重试。'
  } finally {
    busy.value = false
  }
}

function changeWorkDifficulty(event: Event) {
  const difficulty = (event.currentTarget as HTMLSelectElement).value
  if (difficulty === 'easy' || difficulty === 'standard') void updateWorkPreference({ difficulty })
}

async function updateWorkAuto(update: { enabled: boolean; below: number; selfCare: boolean } | { currency: 'coins' | 'diamonds'; units: number }
  | { care: CompanionCare }) {
  if (busy.value) return
  busy.value = true
  try {
    workAutoNotice.value = await lockedForPet(saved => {
      const now = Date.now()
      const current = settleCare(saved, now)
      const updated = 'currency' in update ? buyWorkAuto(current, update.currency, update.units, onlineDayStart(now), now)
        : ('care' in update ? validCompanionCare(update.care) : Number.isInteger(update.below) && update.below >= 1 && update.below <= 100_000)
          ? { ...current, workAuto: { ...(current.workAuto ?? defaultWorkAuto), ...update } } : undefined
      const next = updated ?? current
      if (next !== saved) writeCareSave(next)
      pet.value = next
      return updated ? '已保存。' : '余额不足，或数量无效。'
    })
  } catch {
    workAutoNotice.value = '自动打工设置没有保存，请重试。'
  } finally {
    busy.value = false
    syncVisible()
  }
}

async function updateCustody(custody: queue.Custody, expected?: queue.Custody) {
  if (busy.value) return
  busy.value = true
  try {
    custodyNotice.value = await lockedForPet(saved => {
      if (saved.hatching) return '当前存档不能设置托管。'
      if (JSON.stringify(saved.custody) !== JSON.stringify(expected)) {
        pet.value = saved
        return '托管进度已变化，请再试一次。'
      }
      const now = Date.now()
      const current = settleCare(saved, now)
      if (!validCustody({ custody }) || (custody.running && !companionActive(current.workAuto, now))) return '请检查队列或贴心宝贝有效期。'
      const next = { ...current, custody }
      writeCareSave(next)
      pet.value = next
      return ''
    })
  } catch {
    custodyNotice.value = '托管设置没有保存，请重试。'
  } finally {
    busy.value = false
    syncVisible()
  }
}

function pauseWorkQueue() {
  const custody = pet.value?.custody
  if (custody?.running) return updateCustody(queue.pause(custody), custody)
}

async function changeTrip(stop?: number) {
  if (busy.value) return
  busy.value = true
  try {
    tripNotice.value = await lockedForPet(saved => {
      const now = Date.now()
      const current = settleCare(saved, now)
      let next = current
      let notice = ''
      if (stop === undefined) {
        notice = travelBlock(current) ?? ''
        if (!notice) next = { ...current, trip: beginTrip(current, now) }
      } else if (current.trip && tripIdentity(current.trip) === stop) next = finishTrip(current, 'stopped', now)
      else notice = '这趟旅行已发生变化，请查看当前状态。'
      if (next !== saved) writeCareSave(next)
      pet.value = next
      return notice
    })
  } catch {
    tripNotice.value = '旅行进度没有保存，请重试。'
  } finally {
    busy.value = false
  }
}

function setTaskReceipt(reward: { title: string; gifts: WorkGift[] }, trigger?: EventTarget | null) {
  const focus = trigger instanceof HTMLElement ? trigger.closest('[data-task-id]')?.querySelector('h3') : undefined
  taskReceipt.value = { title: reward.title, gifts: reward.gifts, focus: focus ?? undefined }
}

async function collectTrip(request: { souvenir: number } | { task: string; period: number; trigger?: EventTarget | null } | { round: number }) {
  if (busy.value) return
  busy.value = true
  try {
    tripNotice.value = await lockedForPet(saved => {
      const now = Date.now()
      const current = prepareTravelDay(settleCare(saved, now), now)
      const updated = 'souvenir' in request ? claimTravelSouvenir(current, request.souvenir)
        : 'task' in request ? claimTravelTask(current, request.task, now, request.period)
          : request.round === (current.travel?.achievements ?? 0) ? finishTour(current) : undefined
      if ((updated ?? current) !== saved) writeCareSave(updated ?? current)
      pet.value = updated ?? current
      roomNow.value = now
      if (!updated) return '这次旅行奖励已发生变化，请查看当前进度。'
      if ('round' in request) return '旅行成就已点亮，可以开始新一轮收集。'
      if ('task' in request) {
        const task = travelTasksFor(updated, now).find(entry => entry.id === request.task)!
        setTaskReceipt(task, request.trigger)
        return ''
      }
      if ('souvenir' in request) {
        const entry = updated.travel?.souvenirs?.find(item => item.tripId === request.souvenir)
        const good = entry && goodsById.get(entry.id)
        if (good) queueFeedback('greet', { text: '带回物品~~', item: '旅游奇遇', image: goodsImage(good), gains: [`${good.name} × 1`] })
      }
      return '奖励已放进背包。'
    })
  } catch {
    tripNotice.value = '旅行奖励没有保存，请重试。'
  } finally {
    busy.value = false
  }
}

async function claimTaskReward(tab: TaskTab, id: string, period: number, trigger?: EventTarget | null) {
  if (busy.value) return
  busy.value = true
  workTaskNotice.value = ''
  try {
    const reward = await lockedForPet(saved => {
      const now = Date.now()
      const current = prepareTravelDay(settleCare(saved, now), now)
      const state = workTasksFor(current, now)
      const ready = state === current.workTasks ? current : { ...current, workTasks: state }
      const task = taskBoardFor(ready, tab, now).find(entry => entry.id === id)
      const claimed = claimBoardTask(ready, tab, id, period, now)
      const next = claimed ?? ready
      if (next !== saved) writeCareSave(next)
      pet.value = next
      roomNow.value = now
      return claimed ? task : undefined
    })
    if (!reward) {
      workTaskNotice.value = '任务尚未完成、已领取或已经更新。'
      return
    }
    setTaskReceipt(reward, trigger)
    roomReactions.value.purchase = { action: 'greet', cue: { text: `「${reward.title}」完成啦，奖励放进背包了！` } }
  } catch (failure) {
    workTaskNotice.value = errorMessage(failure, '任务奖励没有保存，请重试。')
  } finally {
    busy.value = false
  }
}

async function claimJobTask(id: 'island-work' | 'island-travel') {
  if (busy.value) return
  busy.value = true
  const expectedDay = tasksToday.value && savedTaskDay(tasksToday.value)
  try {
    islandNotice.value = await lockedForPet(saved => {
      if (saved.hatching) return '当前企鹅还不能领取任务。'
      const now = Date.now()
      const current = settleCare(saved, now)
      const state = workTasksFor(current, now)
      const prepared = state === current.workTasks ? current : { ...current, workTasks: state }
      const next = expectedDay === state.day
        ? id === 'island-work' ? claimIslandWork(prepared, now) : claimIslandTravel(prepared, now)
        : undefined
      const updated = next ?? prepared
      if (updated !== saved) writeCareSave(updated)
      pet.value = updated
      return next ? '已领取奖励。' : '任务尚未完成、已领取或已经更新。'
    })
  } catch {
    islandNotice.value = '任务奖励没有保存，请重试。'
  } finally {
    busy.value = false
  }
}

async function updateMailbox(action: 'claim' | 'archive', id?: string) {
  if (busy.value || hatching.value) return
  busy.value = true
  mailNotice.value = ''
  mailReceipt.value = undefined
  try {
    mailNotice.value = await lockedForPet(current => {
      const claim = action === 'claim' ? settleMailboxClaim(current, id) : undefined
      const updated = action === 'archive' ? archivePetMails(current, id) : claim?.save
      if (!updated) {
        pet.value = current
        return action === 'claim' ? '这封邮件已处理，或邮箱没有待处理的信件。' : '没有可删除的已处理邮件。'
      }
      writeCareSave(updated)
      pet.value = updated
      if (action === 'archive') {
        const count = (current.mailbox?.length ?? 0) - (updated.mailbox?.length ?? 0)
        return `已删除 ${count} 封已处理邮件。`
      }
      if (!claim) return ''
      const { claims, rewards } = claim
      const gifts = claims.filter(mail => !mail.photoId)
      const read = claims.length - gifts.length
      const credited = rewards.coins || rewards.diamonds || rewards.goods.length
      if (gifts.length) {
        const title = gifts.length === 1 ? `已领取「${gifts[0]!.title}」` : `已领取 ${gifts.length} 封邮件的附件`
        const dialogue = gifts.length === 1 ? withOwner(gifts[0]!.message || '收到邮箱礼物啦。', updated)
          : withOwner(`[host]，我们收到了 ${gifts.length} 份邮箱礼物。`, updated)
        mailReceipt.value = { title, dialogue, rewards }
        if (updated.health && credited) roomReactions.value.mailClaim = { action: 'greet', cue: {
          text: '',
          response: 'mail-claim', item: '邮箱礼物',
          gains: [rewards.coins ? `元宝 +${rewards.coins}` : '', rewards.diamonds ? `钻石 +${rewards.diamonds}` : '',
            rewards.goods.length ? `${rewards.goods.length} 种道具已入包` : ''].filter(Boolean),
        } }
      }
      return [
        gifts.length && !credited ? '余额或道具数量已达上限。' : '',
        read === 1 ? '明信片已标为已读。' : read > 1 ? `已将 ${read} 张明信片标为已读。` : '',
      ].filter(Boolean).join(' ')
    })
  } catch {
    mailNotice.value = '邮箱操作没有保存，请重试。'
  } finally {
    busy.value = false
  }
}

type MedicalRequest = { action: 'consult' | 'prescribed'; quote: ClinicQuote }
  | { action: 'medicine'; quote: MedicineQuote; confirmed?: boolean }

async function medicalAction(request: MedicalRequest) {
  if (busy.value || treatmentPending.value) return
  if (request.action === 'medicine' && request.quote.remedy === '60001' && request.quote.health && !request.confirmed) {
    confirmingRevive.value = request.quote
    return
  }
  confirmingRevive.value = undefined
  busy.value = true
  panelNotice.value = ''
  try {
    const outcome = await lockedForPet(current => {
      const now = Date.now()
      const latest = settleCare(current, now)
      let updated: CareSave | undefined
      let id: Remedy | undefined
      if (request.action === 'medicine') {
        id = request.quote.remedy
        const result = useBagMedicine(latest, request.quote, now)
        updated = result.save
        if (result.error) panelNotice.value = result.error
      } else {
        const result = visitClinic(latest, request.quote, request.action === 'consult' ? 'consult' : 'treat', now)
        updated = result.save
        if (result.error) panelNotice.value = result.error
        if (request.action === 'prescribed') id = request.quote.remedy
      }
      if (id && updated) updated = stopActivitiesForHealth(updated, now)
      if (updated || latest !== current) writeCareSave(updated ?? latest)
      if (id && updated && artAvailable && !stillMotion.value && !document.hidden
        && (latest.health === 0 || updated.health < latest.health)) treatmentStartHealth.value = latest.health
      pet.value = updated ?? latest
      if (id && updated) return { before: latest, after: updated, good: goodsById.get(id)! }
    })
    if (outcome) {
      const { before, after, good } = outcome
      if (before.health === 0) return
      const text = good.id === '60001' ? reviveWhileAliveLine
        : after.health === 5 ? recoveryLine : illnessSpeech(before)?.[1] ?? ''
      const delayed = treatmentPending.value
      const showResult = () => {
        treatmentStartHealth.value = undefined
        if (request.action !== 'medicine') void nextTick(() => medicalFeedback.value?.focus())
      }
      if (!delayed) showResult()
      queueFeedback('cure', {
        text: withOwner(text, after),
        item: good.name, image: goodsImage(good), medicalHealth: after.health,
        gains: careGains(before, after).split(' · ').filter(Boolean), tone: after.health < 5 ? 'warning' : undefined,
      }, after.health < before.health, delayed ? showResult : undefined)
    }
  } catch {
    treatmentStartHealth.value = undefined
    panelNotice.value = '这次操作没有保存，请重试。'
  } finally {
    busy.value = false
    if (request.action !== 'medicine') {
      await nextTick()
      if (panelNotice.value) medicalFeedback.value?.focus()
      else prescriptionHeading.value?.focus()
    }
  }
}

async function locked<T>(operation: () => T): Promise<T> {
  return navigator.locks ? navigator.locks.request(saveKey, operation) : operation()
}

const staleSaveMessage = '当前企鹅存档已变化，请重新打开对应页面。'

function lockedForPet<T>(operation: (current: CareSave) => T, shown = pet.value) {
  return locked(() => {
    const latest = readCareSave()
    const current = careSaveForAction(shown, latest)
    if (!current) {
      pet.value = latest
      throw new Error(staleSaveMessage)
    }
    return operation(current)
  })
}

async function farewell(action: 'bury' | 'readopt', shown: CareSave) {
  if (busy.value || treatmentPending.value) return
  busy.value = true
  error.value = ''
  panelNotice.value = ''
  try {
    const saved = await locked(() => {
      const current = readCareSave()
      if (!current) {
        pet.value = undefined
        return false
      }
      if (action === 'readopt') {
        if (!canReadopt(current, shown)) {
          pet.value = current
          return false
        }
        localStorage.removeItem(saveKey)
        pet.value = undefined
        name.value = ''
        egg.value = undefined
        return true
      }
      const now = Date.now()
      const latest = settleCare(current, now)
      const next = buryPet(latest, shown, now)
      if (next || latest !== current) writeCareSave(next ?? latest)
      pet.value = next ?? latest
      return !!next
    })
    if (!saved) {
      if (action === 'readopt') error.value = '存档已变化，请重新查看当前企鹅。'
      else panelNotice.value = '企鹅状态已变化，请查看当前医疗状态。'
    } else {
      await nextTick()
      const target = action === 'readopt' ? adoptionHeading.value : farewellHeading.value
      target?.focus()
    }
  } catch {
    error.value = '这次操作没有保存，请检查浏览器存储后重试。'
  } finally {
    confirmingBurial.value = undefined
    confirmingReadopt.value = undefined
    busy.value = false
  }
}

async function acknowledgeTripReturn(id: number) {
  try {
    await lockedForPet(saved => {
      const seen = markTripPresented(saved, id)
      if (seen !== saved) writeCareSave(seen)
      if (pet.value) pet.value = markTripPresented(pet.value, id)
    })
  } catch { /* Keep the feedback eligible for replay if its receipt could not be saved. */ }
}

function errorMessage(failure: unknown, fallback: string) {
  return failure instanceof Error && (failure.message === '新养成存档无法读取' || failure.message === staleSaveMessage) ? failure.message : fallback
}

async function sync(visiblePeriod?: { start: number; end: number }, resumed = false) {
  if (!mounted) return
  try {
    const now = new Date()
    const day = await petDay(now).catch(() => undefined)
    if (!mounted) return
    calendarDay.value = day
    await locked(async () => {
      const saved = readCareSave()
      if (!saved) {
        pet.value = undefined
        return
      }
      if (saved.buriedAt !== undefined) {
        pet.value = saved
        return
      }
      const update = (farmOpen: boolean) => {
        const tick = Date.now()
        const liveFarm = panel.value?.id === 'farm' && !document.hidden
        const petProgress = settlePond(prepareTravelDay(settleCare(saved, tick, { resumeTravel: resumed || !pet.value }), tick), tick)
        const care = !farmOpen || liveFarm ? settleFarm(petProgress, tick, liveFarm && !resumed) : petProgress
        const onlineSave = visiblePeriod && !care.hatching
          ? recordOnline(care, Math.max(visiblePeriod.start, care.bornAt ?? 0), visiblePeriod.end) : care
        const workTasks = onlineSave.hatching ? undefined : workTasksFor(onlineSave, tick)
        const prepared = workTasks === onlineSave.workTasks ? onlineSave : { ...onlineSave, workTasks }
        const inbox = prepared.mailbox?.length ? prepared : deliverWelcomeMail(prepared, now)
        const withMail = deliverPetMail(inbox, day, now)
        // Work already in progress settles offline. A new automatic shift starts only in a visible room.
        const level = growthProgress(withMail.growth).level
        let current = withMail
        if (!document.hidden && !busy.value) {
          // Like the reference, pond care checks the current pond once after the offline interval.
          current = tickCustody(autoPondCare(withMail, tick), level, tick)
          if (!farmOpen) current = autoFarmCare(current, tick)
          if (!(current.custody?.running && companionActive(current.workAuto, tick))) current = autoStartWork(current, level, tick)
        }
        if (current !== saved) writeCareSave(current)
        if (!pet.value) {
          lastStudyNoticeAt = saved.lessonResult?.endedAt
          lastWorkNotice = saved.shiftResult?.shiftId ?? saved.shiftResult?.endedAt
          lastCareNotice = saved.workCareLog?.[0] && companionNoticeId(saved.workCareLog[0])
          lastTripNotice = saved.tripResult && saved.tripResult.presented !== false ? tripResultIdentity(saved.tripResult) : undefined
          lastTripStart = saved.trip && tripIdentity(saved.trip)
          awayTrip.value = current.trip && tripIdentity(current.trip) === lastTripStart ? lastTripStart : undefined
          trackRoomChange(saved, current)
        }
        pet.value = current
        if (current.shift?.automatic && (!saved.shift || shiftIdentity(current.shift) !== shiftIdentity(saved.shift))) {
          resting.value = false
          roomReactions.value.workStart = { action: 'greet', cue: { text: withOwner('[host]，我开始工作了哦~', current) } }
        }
      }
      if (panel.value?.id === 'farm') update(true)
      else if (saved.farm) await withFarmView(update)
      else update(false)
    })
    saveIssue.value = ''
  } catch (failure) {
    saveIssue.value = errorMessage(failure, '无法同步养成存档，请检查浏览器存储空间和权限。')
  } finally {
    loaded.value = true
  }
}

function syncVisible() {
  const end = Date.now()
  const start = visibleSince
  visibleSince = document.hidden ? undefined : end
  void sync(start === undefined ? undefined : { start, end }, start === undefined && !document.hidden)
}

watch(() => panel.value?.id, id => {
  if (id === 'farm') return
  releaseFarmView?.()
  releaseFarmView = undefined
}, { flush: 'sync' })

const retiringPreviews = new Set<Promise<void>>()

function trackPreview(pending: Promise<void>) {
  retiringPreviews.add(pending)
  void pending.then(() => retiringPreviews.delete(pending))
}

function leaveEggSelection(element: Element, done: () => void) {
  if (!retiringPreviews.size) return done()
  // Show the room immediately, but keep loading SWFs connected until safe to detach.
  element.setAttribute('hidden', '')
  element.classList.remove('adopt', 'adopt--snow')
  void Promise.allSettled(retiringPreviews).then(() => done())
}

async function adopt() {
  const petName = name.value
  const choice = egg.value
  if (busy.value || !choice || !validPetName(petName)) return
  busy.value = true
  error.value = ''
  try {
    await locked(() => {
      const existing = readCareSave()
      if (existing) {
        pet.value = existing
        return
      }
      let adopted = createCareSave(petName, choice, Date.now())
      if (artAvailable) adopted.hatching = true
      else adopted = deliverWelcomeMail(adopted, new Date())
      writeCareSave(adopted)
      pet.value = adopted
    })
    await nextTick()
    roomHeading.value?.focus({ preventScroll: true })
  } catch (failure) {
    error.value = errorMessage(failure, '领养没有保存，请检查浏览器存储后重试')
  } finally {
    busy.value = false
  }
}

function value(number: number) {
  return Math.floor(number)
}

async function use(good: Good, from?: 'inventory' | 'shop', options: GoodUseOptions = {}): Promise<GoodUseResult> {
  if (busy.value || !pet.value || hatching.value) return
  const quantity = options.quantity ?? 1
  busy.value = true
  error.value = ''
  notice.value = undefined
  try {
    const result = await lockedForPet(saved => {
      const now = Date.now()
      const before = settleCare(saved, now)
      const replacement = replacementRequired(before, good, now, options.replacement)
      if (replacement) {
        if (before !== saved) writeCareSave(before)
        pet.value = before
        return { replacement }
      }
      const after = useGood(before, good, now, quantity)
      if (!after) {
        if (before !== saved) writeCareSave(before)
        pet.value = before
        return
      }
      writeCareSave(after)
      pet.value = after
      return { before, after }
    })
    if (!result) {
      error.value = pet.value?.health === 0 ? '请先治疗企鹅。'
        : growthPaused.value && isCareGood(good) ? '恢复成长后就可以使用这件道具。'
          : good.category === 'nums' ? '数量无效或库存已变化，请重新选择。' : '这件道具已用完'
      return
    }
    if (result.replacement) {
      if (options.replacement) error.value = '已生效的道具发生变化，请核对后重新确认。'
      return { replacement: result.replacement }
    }
    const { before, after } = result
    const detail = careGains(before, after)
    const duration = good.minutes ? `持续 ${good.minutes} 分钟` : ''
    const changes = [detail, duration].filter(Boolean).join(' · ')
    const message = `已使用${good.name} × ${quantity} · ${changes || (isCareGood(good) ? '对应状态已满' : '属性未变化')}`
    if (isCareGood(good)) {
      if (from) {
        shop.value?.close(false)
        inventory.value?.close(false)
        selectSection('care')
        selectCategory(good.category)
        await nextTick()
        roomHeading.value?.focus({ preventScroll: true })
      }
      notice.value = { category: good.category, message }
      const full = good.category === 'food' && after.satiety >= growthProgress(after.growth).cap * .85
      const [text] = pickSpeech(full ? 'full' : good.category)
      queueFeedback(careActions[good.category], {
        text: withOwner(text, after), item: good.name, image: goodsImage(good),
        gains: [...detail.split(' · '), duration].filter(Boolean), moodGain: after.mood - before.mood,
      })
    }
    return { message }
  } catch (failure) {
    error.value = errorMessage(failure, '这次照料没有保存，请重试')
  } finally {
    busy.value = false
  }
}

function recoverArtwork(active: ClassicPet) {
  if (player !== active || !mounted) return
  player.destroy()
  player = undefined
  artFailed.value = true
  artReady.value = false
}

async function completeHatching() {
  const original = pet.value
  if (!original?.hatching || arrival.value === 'saving') return
  arrival.value = 'saving'
  try {
    await locked(() => {
      const current = readCareSave()
      if (!current || current.bornAt !== original.bornAt || current.egg !== original.egg) return
      if (!current.hatching) {
        pet.value = current
        return
      }
      const { hatching: _, ...hatched } = current
      hatched.settledAt = Date.now()
      const now = new Date()
      const updated = deliverWelcomeMail(deliverPetMail(hatched, calendarDay.value, now), now)
      writeCareSave(updated)
      pet.value = updated
    })
    await nextTick()
    roomHeading.value?.focus({ preventScroll: true })
  } catch {
    arrival.value = 'save-error'
  }
}

function tapHatchShell() {
  if (arrival.value !== 'tapping' || !hatching.value || hatchTaps.value >= hatchTapGoal) return
  hatchTaps.value += 1
  if (hatchTaps.value === hatchTapGoal) void syncArtwork()
}

async function syncArtwork(afterFeedback = false) {
  const model = pet.value?.buriedAt === undefined ? appearance.value : undefined
  const pending = pet.value?.hatching ? pet.value : undefined
  if (player && Boolean(pending) !== (player === hatchPlayer)) {
    player.destroy()
    player = undefined
    hatchPlayer = undefined
    arrival.value = undefined
    artReady.value = false
  }
  if (!model || (stillMotion.value && !pending)) {
    player?.destroy()
    player = undefined
    artFailed.value = false
    artReady.value = false
    playRoomReaction()
    return
  }
  if (!mounted || !artAvailable || !host.value) return
  if (player) {
    if (player === hatchPlayer || (playingFeedback && !afterFeedback)) return
    const active = player
    try { await active.setPose(pose.value, model, !busy.value && !actionRunning.value) } catch { recoverArtwork(active) }
    playRoomReaction()
    return
  }
  if (pending && hatchTaps.value < hatchTapGoal) {
    if (arrival.value !== 'tapping') {
      arrival.value = 'tapping'
      welcome(pending)
    }
    return
  }
  const active = new ClassicPet(host.value, () => !stillMotion.value)
  active.setMuted(muted.value)
  player = active
  artFailed.value = false
  if (!pending) {
    try { await active.start(pose.value, model) } catch { recoverArtwork(active) }
    if (player === active) artReady.value = true
    playRoomReaction()
    return
  }

  hatchPlayer = active
  arrival.value = 'loading'
  try {
    await active.start(pose.value, model, () => {
      arrival.value = 'playing'
    })
    if (mounted && hatchPlayer === active && hatching.value) await completeHatching()
  } catch {
    if (hatchPlayer === active) {
      active.destroy()
      player = undefined
      hatchPlayer = undefined
      arrival.value = 'retry'
    }
  }
}

function syncFromTab(event: StorageEvent) {
  if (event.key === saveKey || event.key === null) void sync()
}

function onVisibility() {
  if (document.hidden) {
    clearCue()
    clearMoodGain()
    if (presentingRevival) {
      ++sceneVersion
      actionRunning.value = false
    }
    if (!hatching.value) player?.finishAnimation()
  }
  scheduleIdle()
  if (!document.hidden && feedbackQueue.length) drainFeedback()
  playRoomReaction()
  syncVisible()
}

watch([appearance, pose, host, stillMotion, hatching], () => { void syncArtwork() }, { flush: 'post' })
watch(pet, (current, before) => {
  const samePet = current && before && current.bornAt === before.bornAt && current.egg === before.egg
  if (!current || current.buriedAt !== undefined || (before && !samePet)) {
    roomReactions.value = {}
    taskReceipt.value = undefined
    mailReceipt.value = undefined
    feedbackQueue.length = 0
    awayTrip.value = undefined
    treatmentStartHealth.value = undefined
    clearCue()
    if (!current || !samePet || before?.buriedAt === undefined) {
      confirmingReadopt.value = undefined
      confirmingBurial.value = undefined
      panel.value = undefined
      selectSection('care')
      selectCategory('food')
    }
    if (!current || current.buriedAt !== undefined) {
      roomEntryPending = false
      return
    }
  }
  if (samePet) {
    trackRoomChange(before, current)
  } else {
    roomEntryPending = !current.hatching && current.health > 0
    if (!current.hatching && current.health === 0) roomReactions.value.dying = dyingReaction(current)
  }
}, { flush: 'sync' })
watch([busy, roomReactions, () => pet.value?.pendingRevival?.at], ([working, , revival], [wasWorking, , previousRevival]) => {
  if (previousRevival !== undefined && revival === undefined && treatmentStartHealth.value === 0) {
    treatmentStartHealth.value = undefined
    if (medicalView.value === 'doctor' && document.activeElement === document.body) void nextTick(() => medicalFeedback.value?.focus())
  }
  playRoomReaction()
  if (wasWorking && !working && !actionRunning.value && !hatching.value) void syncArtwork()
}, { deep: true, flush: 'post' })
function companionNoticeId(entry: CareLogEntry) {
  return `${entry.at}:${entry.kind}:${entry.item}:${entry.cost}:${entry.activity ?? ''}`
}

async function presentRevival(shown: CareSave) {
  const pending = shown.pendingRevival
  if (!pending) return
  presentingRevival = true
  let started = false
  let presented = false
  let saved = false
  const play = async () => {
    const current = await lockedForPet(save => save, shown)
    if (!mounted || document.hidden || current.pendingRevival?.at !== pending.at || document.querySelector('dialog[open]')) return
    roomEntryPending = false
    started = true
    const entry = pending.automatic && current.workAuto?.care?.notify
      ? current.workCareLog?.find(entry => entry.kind === 'revived' && entry.at === pending.at) : undefined
    const good = goodsById.get('60001')
    await playPresentation('revival', {
      text: withOwner(revivalLine, current), reply: '真高兴你回来了', medicalHealth: 5,
      ...(entry ? { item: '贴心宝贝 · 自动复活', image: goodsImage(good),
        gains: [entry.cost ? `元宝 −${entry.cost}` : '使用库存 · 0 元宝'] }
        : !pending.automatic ? { item: good?.name, image: goodsImage(good), gains: pending.gains } : {}),
    }, true, () => { presented = true })
    if (!presented) return
    await lockedForPet(latest => {
      const acknowledged = acknowledgeRevival(latest, pending.at)
      if (acknowledged !== latest) writeCareSave(acknowledged)
      pet.value = acknowledged
    }, shown)
    saved = true
  }
  try {
    if (navigator.locks) {
      await navigator.locks.request(saveKey + ':revival', { ifAvailable: true }, lock => lock ? play() : undefined)
    } else {
      await play()
    }
  } catch { /* Keep unfinished feedback pending for the next room update. */ }
  finally {
    presentingRevival = false
    if (saved || (started && !presented && !document.hidden)) playRoomReaction()
  }
}

watch(() => pet.value?.workCareLog?.[0], async entry => {
  if (!entry || entry.kind === 'revived' || entry.kind === 'pond' || !artAvailable || document.hidden || !pet.value?.workAuto?.care?.notify || Date.now() - entry.at > 60_000) return
  const id = companionNoticeId(entry)
  if (id === lastCareNotice) return
  try {
    const show = await locked(() => {
      const current = readCareSave()
      const newest = current?.workCareLog?.[0]
      if (!current?.workAuto?.care?.notify || !newest || companionNoticeId(newest) !== id) return false
      lastCareNotice = id
      if (current.workCareNotice === id) return false
      writeCareSave({ ...current, workCareNotice: id })
      return true
    })
    if (!show || !mounted) return
  } catch {
    return
  }
  if (entry.kind === 'exam') {
    roomReactions.value.study = { action: 'greet', cue: { text: careLogText(entry), reply: '好棒！' } }
    return
  }
  const title = { used: '使用道具', purchased: '补货照料', treated: '自动就医', farm: '农场照料',
    'clinic-budget': '就医预算不足', 'clinic-balance': '就医元宝不足' }
  const failed = entry.kind === 'clinic-budget' || entry.kind === 'clinic-balance'
  const good = goodsById.get(entry.item)
  const clip = (entry.kind === 'used' || entry.kind === 'purchased') && good && isCareGood(good)
    ? careActions[good.category] : entry.kind === 'treated' ? 'cure' : 'greet'
  const cue = { text: careLogText(entry), item: `贴心宝贝 · ${title[entry.kind]}`,
    image: goodsImage(goodsById.get(entry.item)),
    gains: failed ? ['等待处理'] : entry.cost ? [`元宝 −${entry.cost}`] : entry.kind === 'farm' ? ['田地已照料'] : ['使用库存 · 0 元宝'] }
  roomReactions.value.companionCare = { action: clip, cue }
})
watch(hatching, pending => {
  hatchTaps.value = 0
  if (!pending && !document.hidden) visibleSince = Date.now()
  scheduleIdle()
})
watch(growthPaused, () => {
  visibleSince = document.hidden ? undefined : Date.now()
  scheduleIdle()
})
watch(activeJob, () => scheduleIdle())
watch(pokeBlock, block => { if (!block) showAmuseHelp.value = false })
const activityIcon = computed(() => {
  const current = pet.value
  if (!artAvailable || !appearance.value || !current) return
  const frame = stillMotion.value ? 1 : 1 + Math.floor(roomNow.value / 5000) % 2
  if (displayHealth.value === 0) return `health-tab-${current.egg}-dead-${frame}.ico`
  if (growthPaused.value) return
  if (displayHealth.value < 5) return `health-tab-${current.egg}-ill-${frame}.ico`
  if (activeJob.value) return `work-tab-${appearance.value}.ico`
  if (pet.value?.trip) return `travel-tab-${appearance.value}.ico`
})
watch(activityIcon, file => {
  if (artAvailable && !activityTabIcon) {
    activityTabIcon = document.createElement('link')
    activityTabIcon.rel = 'icon'
    document.head.append(activityTabIcon)
  }
  if (activityTabIcon) activityTabIcon.href = artRoot + (file ?? 'menu-richang.png')
}, { immediate: true })
watch(() => pet.value?.trip && tripIdentity(pet.value.trip), id => {
  const current = pet.value
  if (current?.trip) {
    resting.value = false
    if (id !== lastTripStart) {
      lastTripStart = id
      roomReactions.value.tripStart = { action: 'exit', cue: {
        text: withOwner(`[host]，我开始去${current.trip.destination}了哦~`, current), reply: '好的', tripStartId: id,
      } }
    }
  }
  scheduleIdle()
})
watch(() => pet.value?.tripResult && tripResultIdentity(pet.value.tripResult), id => {
  const current = pet.value
  const result = current?.tripResult
  if (!current || !result || id === undefined || id === lastTripNotice || result.presented === true) return
  lastTripNotice = id
  if (result.tripId !== undefined && sceneCue.value?.tripStartId === result.tripId) clearCue()
  if (!current.trip) delete roomReactions.value.tripStart
  if (result.status === 'health') awayTrip.value = undefined
  if (result.status === 'health' && current.health === 0) {
    awayTrip.value = undefined
    void acknowledgeTripReturn(id)
    return
  }
  roomEntryPending = false
  if (result.photoId) queuePostcard(current, 'travel-photo-' + result.photoId)
  const encounter = travelEncounter(result)
  const returned = result.status === 'finished' || result.status === 'early'
  const [line, reply] = result.status === 'stopped' ? pickSpeech('overTripUp')
    : result.status === 'mood' ? pickSpeech('overTripUpFoMood0')
      : result.status === 'health' ? ['[host]，我身体不舒服，先回家休息了。', '好的']
        : encounter ? [`我从${result.destination}回来啦！${encounter.tolk}`, encounter.submitText] : pickSpeech('overTrip')
  roomReactions.value.tripReturn = { action: 'greet', cue: {
    text: withOwner(line, current), reply, tripReturnId: id,
    ...(returned ? { item: `${result.destination} · ${result.status === 'early' ? '奇遇' : '旅行归来'}`,
      gains: result.moodGain ? [`心情 +${Number(result.moodGain.toFixed(1))}`] : [], moodGain: result.moodGain } : {}),
    ...(result.status === 'early' && result.tripId !== undefined ? { response: 'travel-souvenir', souvenirTripId: result.tripId } : {}),
  } }
})
watch(() => pet.value?.shiftResult?.shiftId ?? pet.value?.shiftResult?.endedAt, receiptId => {
  const current = pet.value
  const result = current?.shiftResult
  if (!current || !result || receiptId === lastWorkNotice) return
  lastWorkNotice = receiptId
  if (!current.shift?.automatic) delete roomReactions.value.workStart
  workNotice.value = ''
  if (result.status === 'health' && current.health === 0) return
  const lines = result.status === 'health' ? [['[host]，我身体不舒服，先停工回来休息了。', '好的']] as const : workSpeech[result.status]
  const [text, reply] = lines[Math.floor(Math.random() * lines.length)]!
  const cue: RoomReaction['cue'] = { text: withOwner(text, current), reply }
  if (result.status === 'finished') {
    const job = jobsById.get(result.job)!
    const gifts = result.gifts ?? []
    cue.item = `${job.name}下班`
    cue.response = 'work'
    cue.rewardImages = gifts.flatMap(gift => goodsImage(goodsById.get(gift.id)) ?? [])
    cue.gains = [`元宝 +${result.wage ?? workWage(job)}`, workGains(job),
      ...gifts.map(gift => `${goodsById.get(gift.id)?.name} × ${gift.quantity}`)]
  }
  roomReactions.value.work = { action: 'greet', cue }
})
watch(() => pet.value?.lessonResult?.endedAt, endedAt => {
  const current = pet.value
  const result = current?.lessonResult
  if (!current || !result || endedAt === lastStudyNoticeAt || current.health === 0) return
  lastStudyNoticeAt = endedAt
  if (result.autoPassed && current.workAuto?.care?.notify) return
  if ((result.status === 'finished' || result.status === 'early') && examCourse(current, result.subject)) {
    roomReactions.value.study = { action: 'greet', cue: {
      text: withOwner('[host]，我要升学啦，我一定好好考试！', current), reply: '我要考试', response: 'exam', examSubject: result.subject,
    } }
    return
  }
  if (result.status !== 'health') {
    const [text, reply] = pickSpeech(result.status)
    roomReactions.value.study = { action: 'greet', cue: { text: withOwner(text, current), reply } }
  }
})
watch(() => pet.value?.health, (health, before) => {
  if (sceneCue.value?.medicalHealth !== undefined && sceneCue.value.medicalHealth !== health) clearCue()
  if (health !== 5 && resting.value) wakePet(false)
  if (health === 5 || before === 5) lastSickAt = -Infinity
  scheduleIdle()
})
onMounted(() => {
  mounted = true
  try {
    const choice = localStorage.getItem(motionKey)
    if (choice === 'system' || choice === 'still') motion.value = choice
    muted.value = localStorage.getItem(soundKey) === 'off'
    quiet.value = localStorage.getItem(quietKey) === 'on'
    const points = localStorage.getItem(hotspotKey)
    if (points === 'off' || points === 'visible') hotspots.value = points
  } catch { /* The save loader reports unavailable storage. */ }
  // Start while reading the save, including when a reload returns to an unbroken egg.
  if (artAvailable && !stillMotion.value) void preloadPetRuntime().catch(() => {})
  systemMotion.addEventListener('change', syncSystemMotion)
  syncVisible()
  scheduleIdle()
  timer = window.setInterval(() => {
    if (document.hidden) return
    roomNow.value = Date.now()
    if (panel.value?.id === 'farm' || pet.value?.lesson || pet.value?.shift || pet.value?.trip || pet.value?.custody?.running || Object.values(pet.value?.timed ?? {}).some(effect => !effect.expired)
      || roomNow.value - (visibleSince ?? 0) >= 30_000) syncVisible()
    playRoomReaction()
  }, 5000)
  window.addEventListener('storage', syncFromTab)
  window.addEventListener('focus', syncVisible)
  document.addEventListener('visibilitychange', onVisibility)
})
onUnmounted(() => {
  releaseFarmView?.()
  activityTabIcon?.remove()
  mounted = false
  window.clearInterval(timer)
  window.clearTimeout(idleTimer)
  clearCue()
  clearMoodGain()
  window.removeEventListener('storage', syncFromTab)
  window.removeEventListener('focus', syncVisible)
  systemMotion.removeEventListener('change', syncSystemMotion)
  document.removeEventListener('visibilitychange', onVisibility)
  player?.destroy()
})
</script>

<template>
  <main class="home" :data-still="stillMotion || undefined" @close.capture="playRoomReaction">
    <header class="banner"><h1>企鹅小屋</h1></header>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-if="pet && saveIssue" class="error" role="alert">{{ saveIssue }} <button class="secondary" type="button" @click="syncVisible">重试同步</button></p>
    <p v-if="!loaded" class="loading" role="status">正在读取养成存档…</p>
    <section v-else-if="!pet && saveIssue" class="adopt save-issue" role="alert">
      <h2>暂时无法进入小屋</h2>
      <p>{{ saveIssue }}</p>
      <p>请保留浏览器里的原存档，确认存储权限和可用空间后重试。</p>
      <button class="secondary" type="button" @click="syncVisible">重新读取</button>
    </section>
    <Transition :css="false" @leave="leaveEggSelection">
      <section v-if="loaded && !pet && !saveIssue" class="adopt" :class="{ 'adopt--snow': artAvailable }" aria-label="领养企鹅">
        <h2 id="adopt-title" ref="adoptionHeading" tabindex="-1">选一颗企鹅蛋</h2>
        <form @submit.prevent="adopt">
          <div class="eggs" :class="{ 'eggs-snow': artAvailable }" role="radiogroup" aria-labelledby="adopt-title">
            <img v-if="artAvailable" class="adopt-snow" :src="adoptionScenery" alt="" width="800" height="600" fetchpriority="high" />
            <label v-for="choice in eggs" :key="choice.id" :class="['egg', choice.id]">
              <ClassicEggPreview v-if="artAvailable" :look="`${choice.id}-egg`" :portrait="portraitPath(`${choice.id}-egg`)"
                :selected="egg === choice.id" :still="stillMotion" :muted="muted" @retiring="trackPreview" />
              <span class="egg-option">
                <input v-model="egg" type="radio" :value="choice.id" name="egg" />
                {{ choice.label }}
              </span>
            </label>
          </div>
          <div class="adopt-controls">
            <label class="pet-name">企鹅昵称
              <input v-model.trim="name" type="text" autocomplete="off" maxlength="32" required
                :aria-invalid="invalidName || undefined" :aria-describedby="invalidName ? 'adopt-name-error' : undefined" />
            </label>
            <button class="primary" type="submit" :disabled="busy || !egg || !validPetName(name)">{{ busy ? '领养中…' : '领养企鹅' }}</button>
            <p v-if="invalidName" id="adopt-name-error" role="status">请输入 1 至 16 个字符的昵称。</p>
          </div>
        </form>
      </section>
    </Transition>
    <section v-if="loaded && pet && pet.buriedAt !== undefined" class="adopt farewell" aria-labelledby="farewell-title" :data-still="stillMotion || undefined">
      <h2 id="farewell-title" ref="farewellHeading" tabindex="-1">和{{ pet.name }}道别</h2>
      <div class="farewell-scene" aria-hidden="true">
        <div class="farewell-horizon"></div>
        <img v-if="artAvailable && appearance" class="farewell-pet" :src="portraitPath(appearance)" alt="" width="140" height="140" />
        <div class="farewell-light"></div>
      </div>
      <p>{{ pet.name }}已安葬。</p>
      <div v-if="confirmingReadopt" class="farewell-confirm">
        <p>重新领养会清空{{ pet.name }}的存档，包括成长、背包和元宝。</p>
        <div class="feature-links">
          <button class="primary" type="button" :disabled="busy" @click="farewell('readopt', confirmingReadopt)">清空存档并重新选蛋</button>
          <button class="secondary" type="button" :disabled="busy" @click="confirmingReadopt = undefined">取消</button>
        </div>
      </div>
      <button v-else class="secondary" type="button" :disabled="busy" @click="confirmingReadopt = pet">重新领养</button>
    </section>
    <div v-else-if="loaded && pet" :key="`${pet.egg}:${pet.bornAt ?? 'legacy'}`" class="workspace">
      <section class="room" aria-label="养成小屋">
        <header class="room-header">
          <h2 ref="roomHeading" tabindex="-1">
            <strong v-if="hatching">{{ pet.name }}</strong>
            <button v-else class="profile-link" type="button" @click="openProfile">{{ pet.name }} <small>· 档案</small></button>
          </h2>
          <div class="room-status">
            <button v-if="fallbackPoke && !hatching && !pokeBlock" ref="amuseShortcut" class="secondary study-status"
              type="button" :aria-disabled="busy || actionRunning" @click="pokePet('poke-head', $event, true)">逗逗企鹅</button>
            <button v-if="activeCourse" class="secondary study-status" type="button" @click="showStudy()">
              <img v-if="artAvailable && !stillMotion && !growthPaused" :src="artRoot + 'study-status.gif'" alt="" width="20" height="20" />
              {{ growthPaused ? '学习已暂停' : '学习中' }}
            </button>
            <button v-else-if="activeJob" class="secondary study-status" type="button" @click="showWork()">
              <img v-if="artAvailable" :src="artRoot + (growthPaused || stillMotion ? 'work-status.png' : 'work-status.gif')"
                class="work-status-image" alt="" width="20" height="20" />
              {{ growthPaused ? '工作已暂停' : '工作中' }}
            </button>
            <button v-else-if="pet.trip" class="secondary study-status" type="button" @click="showTrip()">
              {{ growthPaused ? '旅行已暂停' : departing ? '准备出发' : '旅行中' }}
            </button>
            <span v-else-if="growthPaused">成长已暂停</span>
            <button v-if="unreadWork" class="secondary study-status" type="button" @click="showWork()">打工结算</button>
            <span>Lv. {{ progress.level }} · {{ stageLabel }}</span>
          </div>
        </header>
        <div class="stage" :data-arrival="hatching ? arrival ?? 'loading' : undefined" :data-travelling="awayTrip !== undefined || undefined">
          <div v-if="artAvailable && appearance" class="stage-frame" :data-still="(stillMotion && !hatching) || undefined">
            <img v-if="scenery" class="stage-scenery" :src="scenery" alt="" width="250" height="250" fetchpriority="high" />
            <span class="pet-shadow" aria-hidden="true" />
            <div class="pet-figure" :data-critical="displayHealth === 0 || undefined"
              :style="{ '--pet-growth-scale': petGrowthScale }">
              <div ref="host" class="avatar-player" aria-hidden="true" />
              <img class="avatar-portrait" :src="portraitPath(appearance)" alt="" width="140" height="140" fetchpriority="high" />
              <span v-if="hatching && (arrival === 'tapping' || arrival === 'loading' || arrival === 'retry')"
                class="hatch-egg-art" aria-hidden="true"
                :style="{ backgroundImage: `url(${artRoot}hatch-shell-${pet.egg}.png)`, backgroundPosition: hatchShellPosition }" />
              <button v-if="arrival === 'tapping'" class="hatch-egg-button" type="button"
                aria-label="敲蛋壳" aria-describedby="hatch-help" @click="tapHatchShell" />
              <button v-for="[action, label, x, y] in pokePoints" :key="action" class="pet-poke" type="button"
                :data-visible="hotspots === 'visible' || undefined"
                :aria-label="label" :title="label" :style="{ left: x + '%', top: y + '%' }" @click="pokePet(action, $event)">
                <img :src="artRoot + 'face-point.svg'" alt="" width="16" height="16" />
              </button>
              <button v-if="resting" class="pet-wake-button" type="button" aria-label="叫醒企鹅" @click="wakePet()" />
              <div v-if="moodFloat" :key="moodFloat.id" class="mood-float" role="status" :data-static="stillMotion || undefined">
                <span class="mood-float-label">心情 +{{ moodFloat.amount }}</span>
                <span aria-hidden="true" class="mood-float-art">
                  <img :src="artRoot + 'mood-laugh.svg'" alt="" width="25" height="22" />
                  <span>+</span>
                  <template v-for="(digit, index) in moodFloat.amount" :key="index">
                    <img v-if="digit !== '.'" :src="artRoot + `mood-${digit}.svg`" alt="" width="12" height="17" />
                    <span v-else>.</span>
                  </template>
                </span>
              </div>
            </div>
            <div v-if="sceneCue?.text" :key="sceneCue.id" ref="bubble" class="pet-need scene-bubble" :data-tone="sceneCue.tone">
              <p>{{ sceneCue.text }}</p>
              <button v-if="sceneCue.reply" class="scene-reply" type="button" @click="answerCue(sceneCue, $event)">{{ sceneCue.reply }}</button>
            </div>
            <div v-else-if="pet.health === 0 && !treatmentPending" class="pet-need scene-bubble" data-tone="warning">
              <p>企鹅需要急救</p>
              <button class="scene-reply" type="button" @click="openMedicine('doctor', true)">去看病</button>
            </div>
            <div v-if="sceneCue?.item" :key="`item-${sceneCue.id}`" class="scene-result" :data-tone="sceneCue.tone" aria-hidden="true">
              <img v-if="sceneCue.image" :src="sceneCue.image" alt="" width="34" height="34" />
              <div v-if="sceneCue.rewardImages?.length" class="scene-reward-images">
                <img v-for="image in sceneCue.rewardImages" :key="image" :src="image" alt="" width="34" height="34" />
              </div>
              <div>
                <strong>{{ sceneCue.item }}</strong>
                <ul v-if="sceneCue.gains?.length" class="scene-gains">
                  <li v-for="gain in sceneCue.gains" :key="gain">{{ gain }}</li>
                </ul>
                <span v-else-if="sceneCue.tripReturnId === undefined" class="scene-full">对应状态已满</span>
              </div>
            </div>
            <p v-if="artFailed" class="art-status" role="status">
              动画暂不可用 <button type="button" @click="syncArtwork()">重试</button>
            </p>
          </div>
          <div v-else>
            <div v-if="sceneCue?.text || sceneCue?.item" :key="sceneCue.id" ref="bubble" class="pet-need scene-bubble">
              <p>{{ sceneCue.text || sceneCue.item }}</p>
              <p v-if="sceneCue.gains?.length">{{ sceneCue.gains.join(' · ') }}</p>
              <button v-if="sceneCue.reply" class="scene-reply" type="button" @click="answerCue(sceneCue, $event)">{{ sceneCue.reply }}</button>
            </div>
            <p v-else class="art-status">{{ hatching ? '请在个人构建中完成孵化' : '原版角色素材由个人自用构建加载' }}</p>
          </div>
          <p v-if="awayTrip !== undefined && pet.trip" class="travel-away" role="status">{{ pet.trip.destination }} · {{ growthPaused ? '旅行已暂停' : '旅行中' }}</p>
        </div>
        <p v-if="showAmuseHelp && pokeBlock" ref="amuseHelp" class="amuse-help" tabindex="-1" role="status">
          {{ pokeBlock }} <button v-if="resting" class="secondary" type="button" @click="wakePet()">叫醒</button>
        </p>
      </section>
      <aside v-if="hatching" class="sidebar feature-panel" aria-label="孵化">
        <h2>孵化中</h2>
        <template v-if="arrival === 'tapping'">
          <p id="hatch-help">点点蛋壳，帮企鹅破壳。</p>
          <progress class="hatch-progress" :max="hatchTapGoal" :value="hatchTaps" aria-label="蛋壳裂开进度" />
        </template>
        <template v-else-if="arrival === 'retry'">
          <p role="alert">孵化动画暂时无法播放</p>
          <button class="primary" type="button" @click="syncArtwork()">重试孵化</button>
        </template>
        <template v-else-if="arrival === 'save-error'">
          <p role="alert">破壳进度未保存</p>
          <button class="primary" type="button" @click="completeHatching">重新保存</button>
        </template>
        <p v-else-if="arrival === 'loading'" role="status">正在准备破壳动画，首次加载可能需要一点时间…</p>
        <p v-else-if="artAvailable" role="status">{{ arrival === 'saving' ? '正在保存破壳进度…' : '正在破壳…' }}</p>
      </aside>
      <aside v-else ref="sidebar" class="sidebar" aria-label="小屋操作">
        <nav class="room-tabs" aria-label="小屋功能">
          <button v-for="entry in roomMenu" :key="entry.id" type="button"
            :aria-pressed="section === entry.id" @click="selectSection(entry.id)">
            <img v-if="artAvailable" :src="menuImage(entry.icon)" alt="" width="20" height="20" />
            {{ entry.label }}
          </button>
        </nav>
        <section v-if="section === 'care'" class="cabinet" aria-label="照料箱">
          <div v-if="growthPaused" class="health-alert">
            <span>成长已暂停</span>
            <button type="button" class="secondary" :disabled="busy" @click="changeGrowthPause(false)">恢复成长</button>
          </div>
          <div class="stats" aria-label="照料状态">
            <button v-for="stat in careStats" :key="stat.key" class="stat-link" type="button"
              :aria-label="`${stat.label} ${value(stat.value)} / ${stat.max}，打开${stat.shortcut}`"
              @click="openCareStat(stat.category, $event)">
              {{ stat.label }}
              <ClassicStatMeter :label="stat.label" :value="stat.value" :max="stat.max" :art="artAvailable" />
              <output :data-stat="stat.key">{{ value(stat.value) }} / {{ stat.max }}</output>
            </button>
          </div>
          <ul v-if="activeEffects.length" class="timed-effects" aria-label="持续效果">
            <li v-for="effect in activeEffects" :key="effect.key">
              <img v-if="artAvailable && goodsImage(effect.good)" :src="goodsImage(effect.good)" alt="" width="22" height="22" />
              <span>{{ effect.good.name }} · 剩余 {{ effect.minutes }} 分钟</span>
            </li>
          </ul>
          <div v-if="displayHealth < 5 && !medicalView && !treatmentPending" class="health-alert">
            <span>{{ displayHealth === 0 ? '企鹅需要急救' : '企鹅感觉不舒服' }}</span>
            <button class="secondary" type="button" @click="openMedicine('doctor', true)">去看病</button>
          </div>
          <nav class="care-tabs" aria-label="照料分类">
            <button v-for="entry in categories" :key="entry.id" type="button" :aria-pressed="!medicalView && category === entry.id"
              :aria-label="`${entry.label}，剩余 ${categoryStock[entry.id]} 件`" @click="selectCategory(entry.id)">
              <img v-if="artAvailable" :src="imagePath(entry.icon)" alt="" width="20" height="20" />
              {{ entry.label }}
              <span class="category-stock" aria-hidden="true">{{ categoryStock[entry.id] }}</span>
            </button>
            <button type="button" :aria-pressed="!!medicalView" @click="openMedicine('medicine')">
              <img v-if="artAvailable" :src="menuImage('zhibing.png')" alt="" width="20" height="20" /> 医疗
            </button>
          </nav>
          <section v-if="!medicalView" :aria-label="selectedCategory?.label">
            <ul class="items">
              <li v-for="good in quickGoods" :key="good.id" class="item">
                <div v-if="artAvailable && goodsImage(good)" class="item-picture"><img :src="goodsImage(good)" alt="" width="48" height="48" /></div>
                <div class="item-info">
                  <h3>{{ good.name }}</h3>
                  <p>{{ goodsEffects(good) }}</p>
                  <p class="quantity">库存 <output :aria-label="good.name + '库存'">{{ pet.inventory[good.id] ?? 0 }}</output></p>
                </div>
                <button class="primary" type="button" :aria-label="'使用' + good.name"
                  :disabled="busy || growthPaused || !pet.inventory[good.id] || pet.health === 0" @click="useShortcut(good)">{{ pet.inventory[good.id] ? '使用' : '已用完' }}</button>
              </li>
            </ul>
            <div v-if="pendingCare" class="health-alert">
              <p>{{ replacementText(pet, pendingCare.good, roomNow, pendingCare.replacement) }}</p>
              <button class="secondary" type="button" :disabled="busy || growthPaused" @click="useShortcut(pendingCare.good, pendingCare.replacement)">确认使用</button>
              <button class="secondary" type="button" @click="pendingCare = undefined">取消</button>
            </div>
            <div class="feature-links">
              <button class="secondary inventory-entry" type="button" @click="openInventory">查看全部{{ selectedCategory?.label }}</button>
              <button class="secondary" type="button" @click="openShop(category, $event.currentTarget as HTMLElement)">去购物</button>
            </div>
            <p class="feedback" role="status">{{ notice?.category === category ? notice.message : '' }}</p>
          </section>
          <section v-else class="feature-panel" aria-labelledby="medical-title">
            <h2 id="medical-title" ref="panelHeading" tabindex="-1">{{ medicalView === 'doctor' ? '看病' : '吃药' }}</h2>
            <div class="feature-links" aria-label="医疗操作">
              <button class="secondary" type="button" :aria-pressed="medicalView === 'medicine'" @click="openMedicine('medicine')">背包用药</button>
              <button class="secondary" type="button" :aria-pressed="medicalView === 'doctor'" @click="openMedicine('doctor')">去看病</button>
              <button class="secondary" type="button" :disabled="treatmentPending"
                @click="openShop('medicine', $event.currentTarget as HTMLElement,
                  medicalView === 'doctor' && pet.diagnosed && medical && !medical.stock ? medical.remedy : undefined)">
                {{ medicalView === 'doctor' && pet.diagnosed && medical && !medical.stock ? '去商城找处方药' : '去购物' }}
              </button>
            </div>
            <p v-if="treatmentPending" class="feedback" role="status">企鹅正在用药。</p>
            <template v-else-if="medicalView === 'doctor'">
              <p class="balance">元宝 {{ pet.coins }}</p>
              <section v-if="!medical" class="medical-card" data-health="5" aria-label="健康状态">
                <strong>企鹅现在很健康</strong>
                <span>健康 {{ pet.health }} / 5</span>
              </section>
              <section v-else-if="!pet.diagnosed" class="medical-card" :data-health="pet.health" aria-label="就诊费用">
                <h3>{{ pet.health === 0 ? '急救' : '健康检查' }}</h3>
                <p>{{ medical.consultation ? `诊费 ${medical.consultation} 元宝，确诊后查看用药方案。` : '急救免诊费，查看复活方案。' }}</p>
                <p v-if="pet.coins < medical.consultation" class="medical-warning">当前余额不足以支付诊费。</p>
                <button class="primary" type="button" :disabled="busy || pet.coins < medical.consultation"
                  @click="medicalAction({ action: 'consult', quote: medical })">{{ medical.consultation ? '确认看病' : '查看急救方案' }}</button>
              </section>
              <section v-else class="medical-card" :data-health="pet.health" aria-labelledby="prescription-heading">
                <h3 id="prescription-heading" ref="prescriptionHeading" tabindex="-1">诊断结果 · {{ pet.health === 0 ? '需要急救' : medical.condition }}</h3>
                <p>{{ medical.consultation ? `诊费 ${medical.consultation} 元宝已付` : '急救免诊费' }}</p>
                <div class="medicine-row">
                  <img v-if="artAvailable && goodsImage(medical.good)" :src="goodsImage(medical.good)" alt="" width="48" height="48" />
                  <div>
                    <p><strong>{{ medical.name }}</strong></p>
                    <p>{{ medicineUseDescription(medical.remedy) }}</p>
                    <p v-if="goodsEffects(medical.good)">{{ goodsEffects(medical.good) }}</p>
                    <p>{{ medical.stock ? `库存 ${medical.stock} · 本次使用 1 件` : `背包缺药 · 诊所购药 ${medical.cost} 元宝` }}</p>
                  </div>
                </div>
                <p v-if="pet.coins < medical.cost" class="medical-warning">当前余额不足以购买处方药。</p>
                <button class="primary" type="button" :disabled="busy || pet.coins < medical.cost"
                  @click="medicalAction({ action: 'prescribed', quote: medical })">{{ medical.stock ? '使用背包药品' : '购买并治疗' }}</button>
              </section>
            </template>
            <template v-else>
              <p v-if="!medical">企鹅现在很健康。</p>
              <p v-else-if="pet.health === 0">企鹅需要急救，可以使用还魂丹。</p>
              <p v-else>药不对症会降低健康。可以先去看病确认用药。</p>
              <div v-if="confirmingRevive" class="health-alert">
                <p>还魂丹也可在存活时使用。确认消耗一颗？</p>
                <button class="secondary" type="button" :disabled="busy" @click="medicalAction({ action: 'medicine', quote: confirmingRevive, confirmed: true })">确认使用</button>
                <button class="secondary" type="button" @click="confirmingRevive = undefined">取消</button>
              </div>
              <p v-if="!medicineStock.length">背包里没有药品。</p>
              <ul v-else class="medicine-list">
                <li v-for="good in medicineStock" :id="`medicine-${good.id}`" :key="good.id" class="medicine-row" tabindex="-1">
                  <img v-if="artAvailable" :src="goodsImage(good)" alt="" width="48" height="48" />
                  <div><p><strong>{{ good.name }}</strong></p>
                    <p>{{ medicineUseDescription(good.id) }}</p>
                    <p v-if="goodsEffects(good)">{{ goodsEffects(good) }}</p>
                    <p>库存 {{ pet.medicine[good.id] }}</p>
                  </div>
                  <button class="primary" type="button"
                    :disabled="busy || ((pet.health === 0 || pet.health === 5) && good.id !== '60001')"
                    :aria-label="'使用' + good.name" @click="medicalAction({ action: 'medicine', quote: medicineQuote(pet, good.id) })">使用</button>
                </li>
              </ul>
            </template>
            <section v-if="medicalView === 'doctor' && displayHealth === 0 && !treatmentPending" class="medical-farewell" aria-label="告别企鹅">
              <template v-if="confirmingBurial">
                <p>安葬后，{{ pet.name }}将结束养成，急救也会关闭。</p>
                <div class="feature-links">
                  <button class="secondary" type="button" :disabled="busy" @click="farewell('bury', confirmingBurial)">确认安葬</button>
                  <button class="secondary" type="button" :disabled="busy" @click="confirmingBurial = undefined">取消</button>
                </div>
              </template>
              <button v-else class="secondary" type="button" :disabled="busy" @click="confirmingBurial = pet">安葬企鹅</button>
            </section>
            <p v-if="panelNotice" ref="medicalFeedback" class="feedback" role="status" tabindex="-1">{{ panelNotice }}</p>
            <div v-else-if="lastTreatment" ref="medicalFeedback" class="feedback medical-receipt" role="status" tabindex="-1">
              <strong>最近一次用药</strong>
              <p>{{ lastTreatment }}</p>
            </div>
          </section>
        </section>
        <section v-else class="feature-panel" :aria-label="menu?.label">
          <template v-if="section === 'growth'">
            <div class="activity-state">
              <strong>当前活动</strong><span>{{ growthPaused ? '成长已暂停' : activeCourse ? activeCourse.title + ' · 学习中' : activeJob ? activeJob.name + ' · 工作中' : pet.trip ? pet.trip.destination + ' · 旅行中' : resting ? '正在休息' : '空闲' }}</span>
              <button v-if="resting" class="secondary" type="button" @click="wakePet()">叫醒</button>
              <button v-else-if="!activeCourse && !activeJob && !pet.trip && progress.stage === 'adult' && artAvailable && !stillMotion"
                class="secondary" type="button" :disabled="!canRest" @click="restPet()">休息一下</button>
            </div>
            <div class="stats activity-stats" aria-label="养成状态">
              <label>心情 <ClassicStatMeter label="心情" :value="pet.mood" :max="moodCap" :art="artAvailable" /><output>{{ value(pet.mood) }} / {{ moodCap }}</output></label>
              <label>健康 <ClassicStatMeter label="健康" :value="pet.health" :max="5" :art="artAvailable" /><output>{{ pet.health }} / 5</output></label>
            </div>
          </template>
          <nav class="room-menu" :data-section="section" :aria-label="`${menu?.label}功能`">
            <button v-for="entry in menu?.entries" :key="entry.id" class="room-entry" type="button"
              :data-entry="entry.id" :aria-label="entry.label" :aria-describedby="'menu-hint-' + entry.id"
              :ref="element => {
                if (entry.id === 'work') workEntryButton = element as HTMLButtonElement | undefined
                if (entry.id === 'signin') signinButton = element as HTMLButtonElement | undefined
                if (entry.id === 'tasks') taskEntryButton = element as HTMLButtonElement | undefined
                if (entry.id === 'mail') mailEntryButton = element as HTMLButtonElement | undefined
                if (entry.id === 'pond') pondEntryButton = element as HTMLButtonElement | undefined
                if (entry.id === 'farm') farmEntryButton = element as HTMLButtonElement | undefined
                if (entry.id === 'room') roomEntryButton = element as HTMLButtonElement | undefined
              }"
              :aria-pressed="panel?.id === entry.id" @click="openEntry(entry)">
              <span class="room-entry-icon" aria-hidden="true">
                <img v-if="artAvailable" :src="entry.id === 'tasks' ? artRoot + 'daily-task-icon.png' : menuImage(entry.icon)" alt="" width="32" height="32" />
                <template v-else>{{ entry.symbol }}</template>
              </span>
              <span class="room-entry-copy">
                <strong>{{ entry.label }}</strong>
                <small :id="'menu-hint-' + entry.id">{{ menuHint(entry.id) }}</small>
              </span>
              <span v-if="entry.id === 'mail' && unclaimedMail" class="room-entry-count" aria-hidden="true">{{ unclaimedMail }}</span>
              <span v-if="entry.id === 'pond' && ripeFish" class="room-entry-count" aria-hidden="true">{{ ripeFish }}</span>
              <span v-if="entry.id === 'farm' && ripeCrops" class="room-entry-count" aria-hidden="true">{{ ripeCrops }}</span>
            </button>
          </nav>
          <ClassicSignin v-if="panel?.id === 'signin'" :pet="pet" :now="roomNow" :art="artAvailable" :still="stillMotion" :busy="busy"
            :claim="redeemSignin" @close="closeSignin" />
          <ClassicWorkTasks v-else-if="panel?.id === 'tasks' && !collection" :pet="pet" :now="roomNow" :busy="busy"
            :notice="workTaskNotice" :art="artAvailable" @claim="claimTaskReward"
            @close="closeTasks" @clear="workTaskNotice = ''" @activity="openTaskActivity" @collection="openCollection()" />
          <ClassicMailbox v-else-if="panel?.id === 'mail'" :messages="pet.mailbox ?? []" :album="pet.travel?.album ?? []"
            :coins="pet.coins" :diamonds="pet.diamonds ?? 0" :art="artAvailable" :busy="busy" :notice="mailNotice"
            :owner="pet.ownerName ?? defaultOwner" :focus-id="focusedMail" :receipt="mailReceipt"
            @update="updateMailbox" @close="closeMailbox" @wallet="openMailWallet" />
          <ClassicPond v-else-if="panel?.id === 'pond'" :pet="pet" :art="artAvailable" :busy="busy" :update="runPond" :buy-pink="buyPink"
            :take-master="takePondMasterInDialog" :still="stillMotion" :muted="muted"
            :portrait="artAvailable && appearance ? portraitPath(appearance) : undefined" @close="closePond" />
          <ClassicFarm v-else-if="panel?.id === 'farm'" :pet="pet" :now="roomNow" :busy="busy" :still="stillMotion" :update="runFarm"
            :portrait="artAvailable && appearance ? portraitPath(appearance) : undefined" @close="closeFarm" />
          <ClassicEscape v-else-if="panel?.id === 'room'" :pet="pet" :now="roomNow" :busy="busy" :block="gameBlock" :still="stillMotion" :muted="muted"
            :update="runEscape" @close="closeEscape" />
          <div v-else-if="panel" class="unavailable">
            <h2 ref="panelHeading" tabindex="-1" :class="{ 'island-heading': panel.id === 'community' }">
              {{ collection ? '餐补图鉴' : panel.label }}
              <small v-if="panel.id === 'community'">每天北京时间 06:00 更新</small>
            </h2>
            <ClassicWorkCollection v-if="collection" :pet="pet" :art="artAvailable" @back="closeCollection" />
            <template v-else-if="panel.id === 'settings'">
              <div class="activity-state">
                <span>{{ growthPaused ? '成长已暂停' : '养成时间' }}</span>
                <button type="button" class="secondary" :disabled="busy || (!growthPaused && pet.health === 0)"
                  @click="changeGrowthPause(!growthPaused)">{{ growthPaused ? '恢复成长' : '暂停成长' }}</button>
              </div>
              <template v-if="artAvailable">
              <label class="motion-setting">企鹅动画
                <select :value="motion" @change="updateMotion">
                  <option value="play">播放原版动画</option>
                  <option value="system">跟随系统</option>
                  <option value="still">静态展示</option>
                </select>
              </label>
              <label class="motion-setting">互动提示
                <select :value="hotspots" @change="updateHotspots">
                  <option value="hover">指向时显示</option>
                  <option value="visible">始终显示</option>
                  <option value="off">关闭互动</option>
                </select>
              </label>
              <label class="motion-setting"><input type="checkbox" :checked="!muted" @change="updateSound" />企鹅音效</label>
              </template>
              <label class="motion-setting"><input type="checkbox" :checked="quiet" @change="updateQuiet" />气泡免打扰</label>
              <label class="motion-setting">经济难度
                <select :value="pet.workDifficulty ?? 'easy'" :disabled="busy" @change="changeWorkDifficulty">
                  <option value="easy">轻松 · 全额收入</option>
                  <option value="standard">标准 · 40% 收入</option>
                </select>
              </label>
              <p>影响打工工资、小游戏元宝和新系统邮件的礼金。商城价格和任务奖励按原来的数额计算。</p>
              <ClassicWorkAuto :settings="pet.workAuto" :coins="pet.coins" :diamonds="pet.diamonds ?? 0"
                :now="roomNow" :busy="busy" :notice="workAutoNotice" :status="autoWorkStatus(pet, progress.level, roomNow)"
                @settings="(enabled, below, selfCare) => updateWorkAuto({ enabled, below, selfCare })"
                @buy="(currency, units) => updateWorkAuto({ currency, units })" />
              <ClassicCompanionSupplies :pet="pet" :now="roomNow" :busy="busy" @save="(care) => updateWorkAuto({ care })" />
              <ClassicCustody :state="pet.custody" :busy="busy" :paused="growthPaused"
                :active="companionActive(pet.workAuto, roomNow)" :notice="custodyNotice"
                :blocked="custodyBlock(pet, progress.level)" @update="updateCustody" />
            </template>
            <ClassicGameHall v-else-if="panel.id === 'games'" :pet="pet" :block="gameBlock" :save="saveGameActivity" :still="stillMotion" :save-companion="saveCompanionGame"
              :rounds="tasksToday?.board?.counts.gameRound ?? 0" :played-ms="tasksToday?.board?.counts.gameTime ?? 0" />
            <template v-else-if="panel.id === 'community'">
              <section class="island-request" aria-label="周大饼的委托">
                <h3>周大饼 · 百货店委托</h3>
                <p>年轻人要勤快！今天去打一次工，回来我给你算工钱。</p>
                <div class="island-action">
                  <span>今日打工 {{ (tasksToday?.count ?? 0) > 0 ? 1 : 0 }} / 1 次</span>
                  <button v-if="!tasksToday?.count" class="secondary" type="button" @click="showWork()">去打工</button>
                  <button v-else class="primary" type="button" :disabled="busy || !!tasksToday?.island"
                    @click="claimJobTask('island-work')">{{ tasksToday?.island ? '已领取' : '交付委托' }}</button>
                </div>
                <p v-if="tasksToday?.island">获得 {{ tasksToday.island.coins }} 元宝</p>
                <p v-for="id in tasksToday?.island?.gifts" :key="id">
                  <img v-if="artAvailable && goodsImage(goodsById.get(id))" :src="goodsImage(goodsById.get(id))" alt="" width="24" height="24" />
                  {{ goodsById.get(id)?.name }} × 1
                </p>
              </section>
              <section class="island-request" aria-label="探险家琼斯的委托">
                <h3>探险家琼斯 · 旅行委托</h3>
                <p>岛外的世界更大！今天出门旅游一次，回来讲给我听。</p>
                <div class="island-action">
                  <span>今日旅行 {{ Math.min(tripsToday, 1) }} / 1 次</span>
                  <button v-if="!tripsToday" class="secondary" type="button" @click="showTrip()">去旅行</button>
                  <button v-else class="primary" type="button" :disabled="busy || !!tasksToday?.islandTravel"
                    @click="claimJobTask('island-travel')">{{ tasksToday?.islandTravel ? '已领取' : '交付旅行委托' }}</button>
                </div>
                <p v-if="tasksToday?.islandTravel">获得 {{ tasksToday.islandTravel.coins }} 元宝</p>
                <p v-for="id in tasksToday?.islandTravel?.gifts" :key="id">
                  <img v-if="artAvailable && goodsImage(goodsById.get(id))" :src="goodsImage(goodsById.get(id))" alt="" width="24" height="24" />
                  {{ goodsById.get(id)?.name }} × 1
                </p>
              </section>
              <p v-if="islandNotice" role="status">{{ islandNotice }}</p>
            </template>
            <ClassicStudy v-else-if="panel.id === 'study'" ref="studyPanel" :now="roomNow" :pet="pet" :art="artAvailable" :busy="busy"
              :notice="studyNotice" :from-job="studyFromJob && jobsById.get(studyFromJob)?.name" @return-to-job="returnToJob"
              @start="changeLesson({ subject: $event })" @stop="changeLesson({ startedAt: $event })" @exam="openStudyExam" />
            <ClassicWork v-else-if="panel.id === 'work'" ref="workPanel" :pet="pet" :level="progress.level" :busy="busy" :art="artAvailable"
              :notice="workNotice" :custody-notice="custodyNotice" @start="changeWork({ job: $event })" @stop="changeWork({ shiftId: $event })"
              @study="studyForJob" @settings="showWorkSettings" @collection="openCollection"
              @pause-queue="pauseWorkQueue" @dismiss="updateWorkPreference({ seen: $event })" @back="closeWork" />
            <ClassicTravel v-else-if="panel.id === 'travel'" ref="travelPanel" :pet="pet" :art="artAvailable" :now="roomNow" :busy="busy" :departing="departing"
              :notice="tripNotice" @start="changeTrip()" @stop="changeTrip" @due="syncVisible"
              @souvenir="collectTrip({ souvenir: $event })" @tour="collectTrip({ round: $event })"
              @task="(task, period, trigger) => collectTrip({ task, period, trigger })" @mail="showMailbox" />
            <p v-else>此功能尚未开放。</p>
          </div>
        </section>
      </aside>
      <template v-if="!hatching">
        <ClassicTaskReceipt v-if="taskReceipt" :title="taskReceipt.title" :gifts="taskReceipt.gifts" :art="artAvailable"
          @close="dismissTaskReceipt" />
        <ClassicExam ref="examPanel" :busy="busy" :grade="submitStudyExam" @retry="openStudyExam" />
        <ClassicInventory ref="inventory" :pet="pet" :now="roomNow" :art="artAvailable" :busy="busy" :notice="notice" :error="error"
          :use="(good, options) => use(good, 'inventory', options)" @shop="openShop" />
        <ClassicShop ref="shop" :still="stillMotion" :pet="pet" :now="roomNow" :art="artAvailable" :busy="busy" :error="error" :purchase="purchase"
          :use="(good, options) => use(good, 'shop', options)"
          :portrait="artAvailable && appearance ? portraitPath(appearance) : undefined"
          @medicine="medicineFromShop" @purchased="thankForPurchase" />
        <ClassicProfile ref="profile" :pet="pet" :portrait="artAvailable && appearance ? portraitPath(appearance) : undefined"
          :backdrop="portraitBackdrop" :stage-label="stageLabel" :save-name="renamePet" :now="roomNow" :busy="busy" :buy-pink="buyPink"
          @stop-study="showStudy" @stop-work="showWork" @stop-trip="stopTripFromProfile" @work-settings="showWorkSettings"
          @medical="openMedicine($event, true)" />
      </template>
    </div>
  </main>
</template>

<style>
:root {
  font-family: "Microsoft YaHei", system-ui, sans-serif;
  color: #303044;
  background: #282739;
  color-scheme: light;
}
body { margin: 0; }
html:has(dialog:modal) { overflow: hidden; }
.sidebar :is(.work-auto, .custody, .supplies-settings) :is(select, input[type="number"]) {
  box-sizing: border-box; min-height: 33px; padding: 3px 6px; border: 1px solid #bea588;
  border-radius: 5px; background: #fffdf7; color: inherit;
}
.sidebar :is(.work-auto, .custody, .supplies-settings, .motion-setting) input[type="checkbox"] {
  width: 16px; height: 16px; margin: 3px 2px; accent-color: #654b70; vertical-align: middle;
}
button, input, select { font: inherit; }
dialog { overscroll-behavior: contain; scroll-padding-block: 4.5rem; }
dialog[open] :is(.shop-close, .inventory-close) {
  flex: none; width: 40px; height: 40px; padding: 0; font-size: 1.45rem; line-height: 1;
  border-color: #c4a682; background: #f8ecd3;
}
dialog[open] :is(.shop-close, .inventory-close):hover { background: #fff8e9; }
.home[data-still] .meter-fill { transition: none; }
button { cursor: pointer; }
button:disabled { cursor: default; }
:focus-visible { outline: 3px solid #ac5a48; outline-offset: 3px; }
.home {
  --gutter: clamp(12px, 1.9vw, 28px);
  box-sizing: border-box;
  max-width: 1680px;
  width: calc(100% - 2 * var(--gutter));
  margin: var(--gutter) auto;
  border: 1px solid #7d728a;
  border-radius: 12px;
  background: #39344a;
}
#app:has(.adopt) { display: grid; align-items: center; min-height: 100svh; }
.home:has(.adopt) { --gutter: clamp(9px, min(1.9vw, 3svh), 28px); max-width: 1100px; }
.home:has(.adopt--snow) { max-width: calc(clamp(644px, 126svh, 1280px) + 2 * var(--gutter) + 2px); }
.banner { padding: 15px var(--gutter); color: #fff2da; background: #464059; border-radius: 11px 11px 0 0; }
h1, h2, h3, p { margin: 0; }
h1 { font-size: 1.35rem; }
h2 { font-size: 1.15rem; }
h3 { font-size: 1.05rem; }
.workspace {
  display: grid;
  grid-template-columns: minmax(0, 1fr) clamp(342px, 32vw, 500px);
  align-items: stretch;
  gap: var(--gutter);
  padding: var(--gutter);
}
.room, .sidebar, .adopt { border: 1px solid #aa927d; border-radius: 8px; background: #fff2d9; min-width: 0; }
.timed-effects { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 10px; padding: 0; list-style: none; }
.timed-effects li { display: flex; align-items: center; gap: 5px; padding: 3px 7px; border: 1px solid #dbc1a3; border-radius: 5px; background: #fff9eb; font-size: .85rem; }
.timed-effects img { object-fit: contain; }
.room { display: flex; flex-direction: column; }
.adopt { margin: var(--gutter); padding: clamp(16px, min(4vw, 4svh), 38px); }
.save-issue { display: grid; gap: 12px; justify-items: center; text-align: center; }
.adopt h2 { text-align: center; font-size: clamp(1.45rem, 2.5vw, 2rem); }
.farewell { text-align: center; }
.farewell-scene {
  position: relative; isolation: isolate; overflow: hidden;
  width: min(100%, 35rem); height: clamp(150px, 28svh, 245px); margin: 16px auto;
  border: 1px solid #a4898f; border-radius: 8px;
  background: linear-gradient(180deg, #4d4a68, #8f7f99 60%, #e7b99d);
}
.farewell-horizon {
  position: absolute; inset: 69% -10% -45%; border-radius: 50% 50% 0 0;
  background: linear-gradient(#66627b, #48465e);
}
.farewell-pet {
  position: absolute; left: 50%; bottom: 22%; width: clamp(70px, 14svh, 112px); height: auto;
  translate: -50% 0; animation: farewell-pet 1.45s ease-in forwards;
}
.farewell-light {
  position: absolute; left: 50%; bottom: 50%; width: 9px; aspect-ratio: 1;
  border-radius: 50%; translate: -50% 0; background: #fff4d5;
  box-shadow: 0 0 18px 7px #ffdbaf91;
  animation: farewell-light 1.45s ease-out both;
}
@keyframes farewell-pet {
  0%, 20% { opacity: 1; }
  100% { opacity: 0; transform: translateY(6px); }
}
@keyframes farewell-light {
  0%, 30% { opacity: 0; transform: translateY(16px) scale(.7); }
  100% { opacity: 1; transform: translateY(0) scale(1); }
}
.farewell[data-still] .farewell-light { animation: none; }
.farewell[data-still] .farewell-pet { display: none; }
@media (prefers-reduced-motion: reduce) {
  .farewell-light { animation: none; }
  .farewell-pet { display: none; }
}
.farewell-confirm .feature-links { justify-content: center; }
.adopt form { display: grid; gap: clamp(16px, 3svh, 28px); margin: clamp(14px, 3svh, 26px) auto 0; max-width: 52rem; }
.adopt--snow { padding: 0; border: 0; background: transparent; color: #fff2d9; }
.adopt--snow h2 { line-height: 1.2; }
.adopt--snow form { max-width: none; gap: clamp(10px, 1.8svh, 18px); margin-top: clamp(12px, 2.3svh, 20px); }
.eggs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(8px, 2.5vw, 24px); }
.egg {
  --egg-border: #b59bc7;
  --egg-accent: #774c91;
  --egg-light: #f9effe;
  --egg-base: #eddef5;
  display: grid;
  gap: 6px;
  justify-items: center;
  align-content: center;
  min-height: 92px;
  padding: clamp(8px, 1.8vw, 18px);
  border: 1px solid var(--egg-border);
  border-radius: 12px;
  background: radial-gradient(ellipse at 50% 34%, var(--egg-light), var(--egg-base));
  cursor: pointer;
}
.egg.blue { --egg-border: #9fafc7; --egg-accent: #46638a; --egg-light: #f0f8fd; --egg-base: #dce8f5; }
.egg:hover, .egg:has(:checked) { border-color: var(--egg-accent); }
.egg:has(:checked) { box-shadow: inset 0 0 0 1px var(--egg-accent), 0 3px 8px #43344b16; }
.egg:has(:focus-visible) { outline: 3px solid #ac5a48; outline-offset: 3px; }
.egg-option { display: inline-flex; gap: 6px; align-items: center; justify-content: center; font-size: clamp(.87rem, 1.4vw, 1.06rem); font-weight: 650; }
.egg-option input { margin: 0; accent-color: var(--egg-accent); cursor: pointer; }
.eggs-snow {
  --ice-floor: 74%;
  position: relative;
  box-sizing: border-box;
  overflow: hidden;
  min-height: clamp(214px, min(61svh, calc(100svh - 334px)), 640px);
  padding-inline: 19%;
  border: 1px solid #8bb1c4;
  border-radius: 12px;
  background: #b7dfed;
  color: #303044;
}
.adopt-snow {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center var(--ice-floor);
  pointer-events: none;
}
.eggs-snow .egg { position: relative; min-height: 0; padding: 0; border: 0; outline: 0; box-shadow: none; background: none; }
.eggs-snow .egg-preview {
  position: absolute;
  left: 50%;
  bottom: calc(100% - var(--ice-floor));
  width: clamp(130px, 38svh, 398px);
  aspect-ratio: 1;
  transform: translate(-50%, 8.6%);
  pointer-events: none;
}
.eggs-snow .egg-option {
  position: absolute;
  top: calc(var(--ice-floor) + 7px);
  left: 50%;
  transform: translateX(-50%);
  box-sizing: border-box;
  min-height: 36px;
  padding: 4px clamp(6px, 1vw, 12px);
  border: 1px solid var(--egg-border);
  border-radius: 7px;
  background: var(--egg-light);
  box-shadow: 0 2px 6px #24425235;
  white-space: nowrap;
}
.eggs-snow .egg:hover .egg-option, .eggs-snow .egg:has(:checked) .egg-option { border-color: var(--egg-accent); }
.eggs-snow .egg:has(:checked) .egg-option { background: var(--egg-base); box-shadow: 0 0 0 1px var(--egg-accent); }
.eggs-snow .egg:has(:focus-visible) .egg-option { outline: 3px solid #ac5a48; outline-offset: 2px; }
.adopt-controls { display: grid; width: min(100%, 33rem); margin-inline: auto; grid-template-columns: minmax(0, 1fr) auto; gap: 8px 12px; align-items: end; }
.adopt--snow .adopt-controls { box-sizing: border-box; padding: 12px clamp(11px, 1.5vw, 18px); border: 1px solid #aa927d; border-radius: 8px; background: #fff2d9; color: #303044; }
.pet-name { display: grid; gap: 6px; font-weight: 650; }
.pet-name input { box-sizing: border-box; min-width: 0; width: 100%; min-height: 48px; padding: 8px 12px; border: 1px solid #ad937c; border-radius: 6px; background: #fffaf0; color: inherit; font-weight: 400; }
.pet-name input[aria-invalid="true"] { border-color: #a24c3a; }
#adopt-name-error { grid-column: 1 / -1; color: #842f25; font-size: .88rem; }
.loading { color: #fff2da; padding: 16px; }
.adopt .primary { min-height: 48px; padding-inline: 22px; font-weight: 650; }
.room-header { display: flex; flex: none; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 16px; }
.room-header h2 { overflow-wrap: anywhere; }
.profile-link { padding: 3px 0; border: 0; border-radius: 3px; color: inherit; background: transparent; text-align: left; }
.profile-link small { color: #5e516d; font-size: .85em; white-space: nowrap; }
.profile-link:hover { text-decoration: underline; text-underline-offset: 3px; }
.room-header span { flex-shrink: 0; padding: 3px 9px; border: 1px solid #dbbf9c; border-radius: 4px; color: #5e516d; font-size: .93rem; }
.room-status { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 5px; }
.study-status { min-height: 32px; font-size: .92rem; }
.work-status-image { object-fit: contain; image-rendering: pixelated; }
.scene-reward-images { display: flex; flex-wrap: wrap; gap: 4px; }
.scene-reward-images img { object-fit: contain; image-rendering: pixelated; }
@media (prefers-reduced-motion: reduce) { .study-status img { display: none; } }
.stage {
  --stage-height: clamp(350px, calc(100dvh - 4 * var(--gutter) - 140px), 770px);
  position: relative;
  flex: 1;
  min-block-size: var(--stage-height);
  overflow: hidden;
  border-top: 1px solid #b7b8b0;
  border-radius: 0 0 7px 7px;
  background: #e8dfd2;
}
.stage-frame {
  --pet-floor: 73%;
  position: absolute;
  inset: clamp(14px, 3.5vh, 32px) max(6%, calc((100% - 644px) / 2));
  overflow: hidden;
  border: 1px solid #b49588;
  border-radius: 8px;
  background: #d8e4dd;
  box-shadow: 0 0 0 7px #f5ecdc, 0 14px 24px #51412e25;
}
.stage[data-travelling] .pet-figure, .stage[data-travelling] .pet-shadow { visibility: hidden; }
.travel-away {
  position: absolute;
  bottom: clamp(18px, 5%, 38px);
  left: 50%;
  transform: translateX(-50%);
  max-width: 90%;
  padding: 5px 9px;
  border: 1px solid #c7a88b;
  border-radius: 6px;
  background: #fff7e5;
  color: #523e50;
  text-align: center;
}
.island-heading, .island-action { display: flex; align-items: center; justify-content: space-between; gap: 6px; flex-wrap: wrap; }
.island-heading small { color: #6c594e; font-size: .87rem; font-weight: 400; }
.island-request { display: grid; gap: 7px; padding: 12px; border: 1px solid #dec7a8; border-radius: 8px; background: #fff9eb; }
.island-request p { line-height: 1.5; }
.island-request img { vertical-align: middle; }
.island-action { font-size: .95rem; font-variant-numeric: tabular-nums; }
.island-action button { min-width: 7.75em; min-height: 40px; margin-left: auto; }
.amuse-help { margin: 0; padding: 8px 14px; background: #fff3d9; }
.stage-scenery {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.pet-shadow {
  position: absolute;
  top: var(--pet-floor);
  left: 50%;
  width: min(18%, 112px);
  height: 17px;
  transform: translate(-50%, -45%);
  border-radius: 50%;
  background: #51364f48;
  filter: blur(5px);
}
.pet-figure {
  position: absolute;
  top: var(--pet-floor);
  left: 50%;
  width: calc(min(80%, 350px, calc(var(--stage-height) * .78)) * var(--pet-growth-scale, 1));
  aspect-ratio: 1;
  /* The original 140px portraits all end on row 127. */
  transform: translate(-50%, -91.4%);
  pointer-events: none;
}
@media (prefers-reduced-motion: no-preference) {
  .stage-frame:not([data-still]) .pet-figure { transition: width .25s ease-out; }
}
.avatar-player, .avatar-portrait {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.avatar-player:not([data-ready]) { opacity: 0; }
.avatar-player[data-ready] + .avatar-portrait { visibility: hidden; }
.pet-figure[data-critical] .avatar-portrait { filter: saturate(.4); }
.stage[data-arrival] .avatar-portrait, .stage[data-arrival] .pet-shadow { visibility: hidden; }
.hatch-egg-art {
  position: absolute;
  inset: 0;
  background-size: 500% 100%;
  background-repeat: no-repeat;
}
.hatch-egg-button, .pet-wake-button {
  position: absolute;
  inset: 43% 30% 9%;
  border: 0;
  border-radius: 50%;
  background: transparent;
  cursor: pointer;
  pointer-events: auto;
  touch-action: manipulation;
}
.hatch-egg-button:focus-visible, .pet-wake-button:focus-visible { outline: 3px solid #644775; outline-offset: 4px; }
.pet-poke {
  position: absolute;
  translate: -50% -50%;
  width: clamp(19px, 8%, 30px);
  aspect-ratio: 1;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 50%;
  background: transparent;
  pointer-events: auto;
  touch-action: manipulation;
}
.pet-poke[data-visible="true"] { border-color: #6a5378; background: #fff8eb94; }
.pet-poke img { position: absolute; left: 50%; top: 50%; translate: -50% -50%; pointer-events: none; opacity: 0; }
.pet-poke[data-visible="true"] img, .pet-poke:focus-visible img { opacity: 1; }
.mood-float { position: absolute; z-index: 3; left: 50%; top: 16%; translate: -50% -50%; pointer-events: none; }
.mood-float-art { display: flex; align-items: center; gap: 1px; font: 700 1.22rem/1 system-ui; color: #96334a; filter: drop-shadow(0 0 2px #fff5dc); }
.mood-float-art img { object-fit: contain; }
.mood-float-label { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.mood-float:not([data-static]) { animation: mood-float 1.6s ease-out both; }
@keyframes mood-float { 0% { transform: translateY(8px); opacity: 0; } 20% { opacity: 1; } 74% { opacity: 1; } 100% { transform: translateY(-28px); opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .mood-float:not([data-static]) { animation: none; } }
@media (hover: hover) {
  .pet-poke { transition: border-color 120ms, background-color 120ms; }
  .pet-poke:hover { border-color: #6a5378; background: #fff8eb94; transition-delay: 300ms; }
  .pet-poke:hover img { animation: hotspot-in .1s .3s both; }
}
@keyframes hotspot-in { to { opacity: 1; } }
.hatch-progress { width: min(100%, 240px); accent-color: #6a5378; }
.stage:not([data-arrival]) .avatar-player[data-clip="first"] { opacity: 0; }
.stage:not([data-arrival]) .avatar-player[data-clip="first"] + .avatar-portrait { visibility: visible; }
.stage-frame[data-still] .avatar-player[data-ready] { opacity: 0; }
.stage-frame[data-still] .avatar-player[data-ready] + .avatar-portrait { visibility: visible; }
.art-status {
  position: absolute;
  right: 7px;
  bottom: 7px;
  padding: 3px 5px 3px 8px;
  border: 1px solid #c5ac98;
  border-radius: 5px;
  background: #fff6e9;
  color: #5e516d;
  font-size: .8rem;
}
.art-status button { min-height: 28px; padding: 2px 7px; border: 1px solid #b49588; border-radius: 4px; background: #f1e1cb; color: #513f57; }
.scene-bubble, .scene-result {
  position: absolute;
  left: 50%;
  translate: -50% 0;
  box-sizing: border-box;
  width: max-content;
  max-width: calc(100% - 24px);
  border: 1px solid #bd9b81;
  background: #fff8eb;
  box-shadow: 0 3px 10px #4a342d30;
  font-size: .95rem;
  overflow-wrap: anywhere;
}
.scene-bubble {
  top: clamp(8px, 4%, 24px);
  max-width: min(23rem, calc(100% - 24px));
  padding: 8px 12px;
  border-radius: 10px;
  text-align: center;
  line-height: 1.45;
  animation: scene-bubble-in .2s ease-out both;
}
.stage-frame[data-still] :is(.scene-bubble, .scene-result) { animation: none; }
.scene-bubble::after {
  position: absolute;
  bottom: -5px;
  left: calc(50% - 5px);
  width: 8px;
  height: 8px;
  border-right: 1px solid #bd9b81;
  border-bottom: 1px solid #bd9b81;
  background: inherit;
  content: '';
  transform: rotate(45deg);
}
.scene-reply { margin-top: 5px; min-height: 25px; padding: 1px 9px; border: 1px solid #d4bb9d; border-radius: 5px; background: #f6e8d0; color: inherit; }
.scene-reply:hover { background: #efe0f1; }
.scene-result {
  bottom: clamp(7px, 3.5%, 20px);
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 10px;
  border-radius: 9px;
  animation: scene-result-in .3s .16s ease-out both;
  pointer-events: none;
}
.scene-result img { flex: none; object-fit: contain; image-rendering: pixelated; }
.scene-gains { display: flex; flex-wrap: wrap; gap: 3px 5px; list-style: none; margin: 3px 0 0; padding: 0; }
.scene-gains li { padding: 1px 5px; border-radius: 4px; background: #e8f0de; color: #325040; font-size: .84rem; }
.scene-result[data-tone="warning"] .scene-gains li { background: #f6e2d5; color: #803b32; }
.scene-bubble[data-tone="warning"] { color: #803b32; }
.scene-full { display: block; font-size: .84rem; color: #5e516d; }
@keyframes scene-bubble-in { from { opacity: 0; transform: translateY(-4px); } }
@keyframes scene-result-in { from { opacity: 0; transform: translateY(7px); } }
@media (prefers-reduced-motion: reduce) {
  .scene-bubble, .scene-result { animation: none; }
}
.secondary { display: inline-flex; align-items: center; justify-content: center; gap: 5px; min-height: 38px; padding: 4px 9px; border: 1px solid #d7bb9c; border-radius: 5px; color: inherit; background: #fff9eb; }
.secondary:hover, .secondary[aria-pressed="true"] { border-color: #8e7391; background: #f0e4f3; }
.room-tabs { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 3px; padding: 5px 8px 0; border-radius: 7px 7px 0 0; background: #ebd9b8; }
.room-tabs button { display: inline-flex; align-items: center; justify-content: center; gap: 4px; min-height: 46px; padding: 4px 0; border: 0; border-bottom: 3px solid transparent; color: inherit; background: transparent; font-size: 1.04rem; }
.room-tabs button:hover { color: #644875; }
.room-tabs button[aria-pressed="true"] { border-bottom-color: #644875; color: #513f57; font-weight: 650; }
.room-tabs img, .feature-links img, .secondary img { object-fit: contain; image-rendering: pixelated; }
.stats { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 11px 18px; margin: 0 0 12px; font-size: .95rem; }
.stats label, .stat-link { display: grid; grid-template-columns: auto 1fr; align-items: center; gap: 3px 5px; }
.stat-link { border: 0; border-radius: 4px; padding: 3px 2px; background: transparent; color: inherit; text-align: left; font: inherit; }
.stat-link:hover { background: #eedfbe; }
.stat-link:focus-visible { outline: 2px solid #674b76; outline-offset: 2px; }
.stats .stat-meter { grid-column: 1 / -1; grid-row: 2; }
.stats output { grid-column: 2; grid-row: 1; justify-self: end; color: #5e516d; font-variant-numeric: tabular-nums; white-space: nowrap; }
.health-alert { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; margin-bottom: 10px; color: #813b34; font-size: .94rem; }
.feature-panel { display: grid; gap: 12px; padding: 14px; }
.sidebar.feature-panel { align-content: start; }
@media (min-width: 901px) {
  /* A long inventory, class list or settings page must not resize the pet scene. */
  .workspace > .sidebar:not(.feature-panel) {
    contain: size;
    min-height: 0;
    overflow: auto;
    scroll-padding-block: 64px 16px;
    scrollbar-width: thin;
    scrollbar-color: #b69c86 #fff2d9;
  }
  .room-tabs { position: sticky; top: 0; z-index: 3; border-bottom: 1px solid #dac4a9; }
  .sidebar :is(.feature-panel, .unavailable, .supplies-settings, .work-auto, .custody) { min-width: 0; grid-template-columns: minmax(0, 1fr); }
  .sidebar :is(select, input) { max-width: 100%; box-sizing: border-box; }
}
@media (min-width: 901px) and (max-width: 1170px) {
  .cabinet, .sidebar > .feature-panel { padding: 10px; }
  .sidebar .stats { column-gap: 10px; font-size: .89rem; }
  .sidebar .care-tabs button { gap: 2px; font-size: .9rem; }
  .sidebar .care-tabs img { width: 16px; height: 16px; }
  .sidebar .category-stock { min-width: 1rem; }
}
.cabinet .feature-panel { padding: 12px 0 0; }
.feature-panel > .primary { justify-self: start; }
.feature-panel .feedback { margin: 0; }
.feature-links { display: flex; flex-wrap: wrap; gap: 6px; }
.room-menu { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.room-entry {
  position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 9px; min-width: 0; min-height: clamp(130px, 19svh, 174px); padding: 12px 6px;
  color: inherit; line-height: 1.35; border-radius: 11px; border: 1px solid #d9bb94;
  background: linear-gradient(#fffcf3, #fff6e3); box-shadow: 0 2px 0 #e9d4af;
}
.room-entry-icon {
  display: grid; place-items: center; flex: none; width: 54px; height: 54px;
  border-radius: 50%; background: #f9e8c7; box-shadow: inset 0 1px 3px #84562525, 0 1px white;
  font-size: 1.8rem; line-height: 1;
}
.room-entry-icon img { object-fit: contain; }
.room-entry:is([data-entry="study"], [data-entry="pond"], [data-entry="signin"]) .room-entry-icon { background: #dcf1f6; }
.room-entry:is([data-entry="travel"], [data-entry="farm"], [data-entry="tasks"]) .room-entry-icon { background: #e2f0d4; }
.room-entry:is([data-entry="doctor"], [data-entry="room"], [data-entry="mail"]) .room-entry-icon { background: #fbe2d9; }
.room-entry-copy { display: grid; gap: 4px; }
.room-entry-copy strong { font-size: 1.16rem; }
.room-entry-copy small { font-size: .91rem; color: #6c594e; font-variant-numeric: tabular-nums; }
.room-entry-count {
  position: absolute; top: 9px; right: 10px; min-width: 1.45em; padding: 1px 4px; box-sizing: border-box;
  font-size: .84rem; font-weight: 650; border-radius: 12px; color: white; background: #ab4835;
}
.room-entry[data-entry="community"] {
  grid-column: 1 / -1; flex-direction: row; justify-content: flex-start; gap: 14px;
  text-align: left; min-height: 88px; padding-inline: 18px;
}
.room-entry[data-entry="community"]::after {
  content: ""; width: 9px; height: 9px; border: solid #96745c; border-width: 2px 2px 0 0;
  transform: rotate(45deg); margin: 0 5px 0 auto;
}
.room-entry:is(:hover, :focus-visible, [aria-pressed="true"]) {
  border-color: #9879a2; background: #f5ebf7; box-shadow: 0 2px 0 #dbbedc; color: #543760;
}
.room-entry:active { box-shadow: inset 0 2px 4px #60337520; }
@media (max-width: 900px), (max-height: 660px) {
  .room-menu { gap: 9px; }
  .room-entry { min-height: 110px; padding-block: 9px; gap: 6px; }
  .room-entry-icon { width: 42px; height: 42px; font-size: 1.55rem; }
  .room-entry-icon img { width: 27px; height: 27px; }
  .room-entry-copy strong { font-size: 1.05rem; }
  .room-entry-copy small { font-size: .84rem; }
  .room-entry[data-entry="community"] { gap: 10px; min-height: 72px; padding-inline: 12px; }
  .room-entry-count { top: 4px; right: 4px; font-size: .76rem; }
}
/* Only in-panel pages need a smaller switcher. Modal windows keep their launch targets in place. */
.room-menu:has(+ .unavailable) {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 56px), 1fr)); gap: 6px;
}
.room-menu:has(+ .unavailable) .room-entry {
  grid-column: auto; flex-direction: column; justify-content: center; gap: 3px;
  min-height: 64px; padding: 5px 1px; border-radius: 7px; box-shadow: none;
}
.room-menu:has(+ .unavailable) .room-entry-icon {
  width: 23px; height: 23px; background: none; box-shadow: none; font-size: 1.25rem;
}
.room-menu:has(+ .unavailable) img { width: 22px; height: 22px; }
.room-menu:has(+ .unavailable) strong { font-size: .95rem; font-weight: 550; }
.room-menu:has(+ .unavailable) small, .room-menu:has(+ .unavailable) .room-entry::after { display: none; }
.room-menu:has(+ .unavailable) .room-entry-count { top: 2px; right: 2px; font-size: .72rem; }
.sidebar > .feature-panel .unavailable { row-gap: 9px; }
.sidebar .supplies-settings p { color: #5e516d; font-size: .94rem; line-height: 1.5; }
.activity-state { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; padding-bottom: 8px; border-bottom: 1px solid #e0c9a7; }
.activity-state span, .unavailable p { color: #5e516d; }
.activity-stats { margin: 0; }
.unavailable { display: grid; gap: 5px; padding-top: 10px; border-top: 1px solid #e0c9a7; }
.motion-setting { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.motion-setting select { min-height: 38px; padding: 3px 6px; border: 1px solid #d7bb9c; border-radius: 5px; background: #fff9eb; color: inherit; font: inherit; }
.balance { color: #5e516d; font-size: .93rem; }
.medicine-list { list-style: none; display: grid; gap: 8px; padding: 0; margin: 0; }
.medical-farewell { margin-top: 16px; padding-top: 12px; border-top: 1px solid #dbc4a9; }
.medical-farewell p { margin: 0 0 8px; }
.medical-card { display: grid; gap: 8px; padding: 12px; border: 1px solid #dbc4a9; border-radius: 7px; background: #fff9eb; }
.medical-card[data-health="5"] { background: #e8f0df; border-color: #b7c7aa; }
.medical-card[data-health="0"] { background: #fff1e6; border-color: #d4a38e; }
.medical-card :is(h3, p), .medicine-row p { margin: 0; }
.medical-card > button { justify-self: start; }
.medical-warning { color: #823c33; }
.medical-receipt p { margin: 4px 0 0; }
.medicine-row { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; padding: 8px; border: 1px solid #dbc4a9; border-radius: 6px; background: #fff9eb; font-size: .94rem; }
.medicine-row div { flex: 1; min-width: 90px; }
.medicine-row img { object-fit: contain; }
.cabinet { padding: 14px; }
.care-tabs { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 3px; padding: 4px; background: #ebd9b8; border-radius: 6px; }
.care-tabs button { display: inline-flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 3px; padding: 4px 1px; min-height: 44px; border: 1px solid transparent; border-radius: 5px; color: inherit; background: transparent; font-size: .96rem; }
.care-tabs button[aria-pressed="true"] { border-color: #8e7391; background: #fff7e7; font-weight: 650; }
.care-tabs button:not([aria-pressed="true"]):hover { background: #f7e9cf; }
.category-stock { min-width: 1.25rem; padding: 1px 3px; border-radius: 4px; background: #e3cda6; color: #513f57; font-size: .82rem; text-align: center; font-variant-numeric: tabular-nums; }
.cabinet img { object-fit: contain; image-rendering: pixelated; }
.items { list-style: none; display: grid; gap: 8px; margin: 0; padding: 10px 0; }
.item { display: flex; gap: 10px; align-items: center; padding: 8px; border: 1px solid #dbc4a9; border-radius: 6px; background: #fff9eb; }
.item-picture { display: grid; flex: 0 0 54px; min-height: 54px; place-items: center; border-radius: 5px; background: #f2e2c9; }
.item-info { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.item-info p { margin-top: 3px; font-size: .94rem; line-height: 1.4; }
.quantity { color: #5e516d; }
.primary { border: 1px solid #775771; border-radius: 5px; background: #5b4765; color: #fff8eb; padding: 5px 10px; min-height: 42px; white-space: nowrap; }
.primary:not(:disabled):hover { background: #6e5479; }
.primary:disabled { background: #e5dccf; color: #545061; border-color: #b9a998; }
.feedback { margin: 0 10px 10px; padding: 7px 9px; border: 1px solid #b7c8aa; border-radius: 5px; background: #e9f1df; color: #334f40; font-size: .94rem; }
.feedback:empty { display: none; }
.cabinet .feedback { margin: 8px 0 0; }
.error { margin: 10px 14px; padding: 8px 10px; background: #fee9d6; color: #842f25; border-radius: 5px; }
@media (max-height: 700px) {
  .home:has(.adopt--snow) { --gutter: clamp(9px, 2svh, 14px); }
  .home:has(.adopt--snow) .banner { padding-block: 10px; }
  .adopt--snow .adopt-controls { padding-block: 9px; }
  .eggs-snow { min-height: clamp(214px, min(58svh, calc(100svh - 275px)), 408px); }
}
@media (max-width: 900px) {
  .workspace { grid-template-columns: 1fr; }
  .stage { --stage-height: clamp(270px, 51svh, 460px); }
  .eggs-snow { min-height: clamp(214px, 58vw, 390px); }
  .eggs-snow .egg-preview { width: clamp(130px, 33vw, 280px); }
}
@media (max-width: 480px) {
  .home { --gutter: 9px; }
  .eggs-snow { min-height: clamp(214px, 36svh, 280px); padding-inline: 10%; }
  .eggs-snow .egg-preview { width: clamp(130px, 24vw, 182px); }
  .adopt-controls { grid-template-columns: minmax(0, 1fr); }
  #adopt-name-error { grid-row: 2; }
  .stage { --stage-height: clamp(245px, 36svh, 345px); }
  .stage-frame { inset: 12px; }
  .stats { column-gap: 12px; }
  .room-header { flex-wrap: wrap; gap: 6px 10px; padding: 8px 12px; }
  .room-status { margin-left: auto; }
  .sidebar :is(select, input) { max-width: 100%; box-sizing: border-box; }
  .primary { min-height: 44px; }
}
@media (max-width: 340px) {
  .eggs-snow { padding-inline: 5%; }
  .cabinet { padding: 10px; }
  .stats { column-gap: 8px; font-size: .76rem; }
  .room-tabs img, .care-tabs img { width: 16px; height: 16px; }
}
</style>
