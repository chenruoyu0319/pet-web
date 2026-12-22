<script setup lang="ts">
import Phaser from 'phaser'
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { cleanPet, dirtCareTicks, feedPet, hungerCareTicks, hungryThreshold, localGrowthProgress, playWithPet, settlePet } from './pet-state'
import { loadPet, petStorageKey, savePet } from './pet-storage'
import { RoomScene } from './room-scene'
import { ClassicPet, type ClassicAppearance, type ClassicPose } from './classic-pet'
import SocialPanel from './SocialPanel.vue'
import ActivityPanel from './ActivityPanel.vue'
import DailyCarePanel from './DailyCarePanel.vue'
import MilestonePanel from './MilestonePanel.vue'
import InventoryPanel from './InventoryPanel.vue'
import ShopPanel from './ShopPanel.vue'
import WalletHistoryPanel from './WalletHistoryPanel.vue'
import CollectionsPanel from './CollectionsPanel.vue'
import RotationPanel from './RotationPanel.vue'
import MemoryPanel from './MemoryPanel.vue'
import RoomFurniture from './RoomFurniture.vue'
import RoomLook from './RoomLook.vue'
import ReminderPanel from './ReminderPanel.vue'
import { accountApi, accountSessionChanged, ApiError, keepPending, setAccountContext, type Account, type ActivityKind, type FurnitureLayout, type InventoryItem,
  type PetReturnReview, type ReminderPreferences, type RoomSettings, type ServerPetState } from './account-api'
import { pendingOperation } from './pending-operation'
import GuestImportPanel from './GuestImportPanel.vue'
import FirstDayPanel from './FirstDayPanel.vue'
import PlazaScene from './PlazaScene.vue'
import PondPanel from './PondPanel.vue'

const host = ref<HTMLDivElement | null>(null)
const openedAt = Date.now()
const guest = ref(loadPet(openedAt))
const guestIntroKey = 'pet-reborn:guest-first-care'
const guestIntro = ref(readGuestIntro())
const account = ref<Account>()
const serverPet = ref<ServerPetState>()
const inventory = ref<InventoryItem[]>([])
const inventoryRevision = ref(0)
const homeFurniture = ref<FurnitureLayout>()
const homeSettings = ref<RoomSettings>()
const careRevision = ref(0)
const activityRevision = ref(0)
const walletRevision = ref(0)
const exchangeBusy = ref(false)
const giftBusy = ref(false)
const activityClaimBusy = ref(false)
const activityRewardReady = ref<ActivityKind>()
const activityPanel = ref<InstanceType<typeof ActivityPanel>>()
const dailyPanel = ref<InstanceType<typeof DailyCarePanel>>()
const socialPanel = ref<InstanceType<typeof SocialPanel>>()
const desktopLayout = window.matchMedia('(min-width: 980px)')
const sideScroll = ref<HTMLDivElement>()
const memoryPanel = ref<InstanceType<typeof MemoryPanel>>()
const plazaOpen = ref(false)
const plazaEntrance = ref<HTMLButtonElement>()
const panelById = {
  'pet-overview': 'overview',
  'pet-daily-care': 'overview',
  'pet-activities': 'activities',
  'pet-games': 'activities',
  'pet-inventory': 'inventory',
  'pet-social': 'social',
  'pet-friend-list': 'social',
  'pet-live-room': 'social',
  'pet-pond': 'pond',
} as const
type SidePanel = (typeof panelById)[keyof typeof panelById]
const sidePanel = ref<SidePanel>('overview')
const activityNotice = ref('')
const guestReview = ref<PetReturnReview>()
const accountReview = ref<PetReturnReview>()
const returnReview = computed(() => {
  const review = account.value ? accountReview.value : guestReview.value
  if (review?.readyActivity && (activityRewardReady.value === review.readyActivity
    || (review.readyActivity === 'rest' && reminders.value?.rest === false))) return { ...review, readyActivity: null }
  return review
})
const activityLabels = { work: '打工', study: '学习', travel: '旅行', rest: '休息' }
const state = computed(() => serverPet.value ?? guest.value)
const growthProgress = computed(() => serverPet.value?.growthProgress ?? localGrowthProgress(state.value.growth))
const stageLabels = { young: '幼年', growing: '成长期', mature: '成熟期' }
const stageGreetings = { young: '企鹅歪了歪头', growing: '企鹅开心地跳了两下', mature: '企鹅向你鞠了个躬' }
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
const reducedMotion = ref(motionPreference.matches)
const petFeedback = ref('')
const reminders = ref<ReminderPreferences>()
const accountBusy = ref(true)
const sessionLoaded = ref(false)
const accountError = ref('')
const sessionNotice = ref('')
const online = ref(navigator.onLine)
const username = ref('')
const password = ref('')
const adoptionName = ref('小企鹅')
const adoptionEgg = ref<NonNullable<Account['eggChoice']>>('violet')
const ready = ref(false)
const classicAvailable = import.meta.env.VITE_PET_ART
const skinKey = 'pet-reborn:penguin-skin'
type PenguinSkin = 'classic' | 'original'
const penguinSkin = ref<PenguinSkin>(readSkin())
const classicHost = ref<HTMLDivElement | null>(null)
const classicVisible = ref(false)
const classicLoading = ref(false)
const skinMessage = ref('')
const actions = [
  { id: 'feed', label: '喂食', running: '喂食中…', message: '企鹅正在吃点心', apply: feedPet, animate: 'playFeeding' },
  { id: 'clean', label: '清洁', running: '清洁中…', message: '正在给企鹅洗澡', apply: cleanPet, animate: 'playCleaning' },
  { id: 'play', label: '玩耍', running: '玩耍中…', message: '企鹅正在玩球', apply: playWithPet, animate: 'playWithBall' },
] as const

type CareAction = typeof actions[number]
const activeAction = ref<CareAction['id']>()
const careDisabled = computed(() => !ready.value || accountBusy.value || exchangeBusy.value || giftBusy.value
  || activityClaimBusy.value || classicLoading.value || Boolean(activeAction.value))
const homeAction = computed(() => {
  if (pendingCare.value) return 'confirm-care'
  if (activityPanel.value?.homeClaimPending) return 'claim'
  if (activityPanel.value?.homeStartPending) return 'confirm-start'
  if (activityRewardReady.value && (activityRewardReady.value !== 'rest' || reminders.value?.rest !== false)) return 'claim'
  if (state.value.satiety <= hungryThreshold && reminders.value?.hunger !== false) return 'feed'
  if (state.value.dirty && reminders.value?.cleanliness !== false) return 'clean'
  if (dailyPanel.value?.homeProgress?.rewardReady) return 'daily-reward'
  if (activityPanel.value?.runningKind && (activityPanel.value.runningKind !== 'rest' || reminders.value?.rest !== false)) return 'running'
  if (dailyPanel.value?.homeProgress && !dailyPanel.value.homeProgress.claimed) return 'daily'
})
const resting = computed(() => activityPanel.value?.resting ?? false)
const classicPose = computed<ClassicPose>(() => resting.value ? 'sleep' : state.value.mood === 'happy' ? 'happy' : 'stand')
const classicAppearance = computed<ClassicAppearance>(() => {
  if (!account.value?.eggChoice) return 'violet-adult'
  const phase = { young: 'egg', growing: 'young', mature: 'adult' } as const
  return `${account.value.eggChoice}-${phase[growthProgress.value.stage]}`
})
const visibleStage = computed(() => account.value?.eggChoice
  ? { young: '蛋期', growing: '幼年', mature: '成年' }[growthProgress.value.stage] : stageLabels[growthProgress.value.stage])
let greetingClassic: ClassicPet | undefined
const roomHint = computed(() => {
  if (activeAction.value) return ''
  if (resting.value) {
    if (reminders.value?.rest === false) return ''
    return activityRewardReady.value === 'rest' ? '睡够啦' : '正在休息'
  }
  if (state.value.satiety <= hungryThreshold && reminders.value?.hunger !== false) return '饿啦，想吃点心'
  if (state.value.dirty && reminders.value?.cleanliness !== false) return '想洗个澡'
  return ''
})
const message = ref('')
let game: Phaser.Game | undefined
let room: RoomScene | undefined
let classic: ClassicPet | undefined
let disposed = false
let guestReturnReady = false
let settlementTimer: number | undefined
let careVersion = 0
let returnInFlight: symbol | undefined
let sessionRefreshPending = false
const pendingCare = ref<{ petId: string; action: CareAction['id']; requestId: string; itemCode?: string }>()
const sessionTabKey = 'pet-reborn:session-revision'

onMounted(() => {
  if (!host.value) return
  void reviewGuestReturn().finally(() => { guestReturnReady = true })
  void restoreAccount()
  settlementTimer = window.setInterval(syncTime, 30000)
  window.addEventListener('focus', syncOnFocus)
  window.addEventListener('hashchange', syncPanelFromLocation)
  document.addEventListener('visibilitychange', syncVisibleTab)
  window.addEventListener('storage', syncOtherTab)
  window.addEventListener(accountSessionChanged, refreshSession)
  window.addEventListener('online', connectionChanged)
  window.addEventListener('offline', connectionChanged)
  motionPreference.addEventListener('change', updateMotion)
  syncPanelFromLocation()
  room = new RoomScene(state.value.dirty, () => {
    if (!disposed) {
      ready.value = true
      room?.syncDirt(state.value.dirty)
      room?.syncGrowth(growthProgress.value.stage)
      room?.setReducedMotion(reducedMotion.value)
      room?.setDirtReminder(reminders.value?.cleanliness ?? true)
      room?.setResting(resting.value)
    }
  }, greetPet)

  game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: host.value,
    width: 640,
    height: 360,
    transparent: true,
    pixelArt: true,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: room,
  })
})

watch([ready, penguinSkin], () => { void updateSkin() })

watch(() => account.value?.userId, (owner) => {
  if (!owner && (sidePanel.value === 'inventory' || sidePanel.value === 'social')) sidePanel.value = 'overview'
  else if (owner) syncPanelFromLocation()
})

onUnmounted(() => {
  disposed = true
  window.clearInterval(settlementTimer)
  window.removeEventListener('focus', syncOnFocus)
  window.removeEventListener('hashchange', syncPanelFromLocation)
  document.removeEventListener('visibilitychange', syncVisibleTab)
  window.removeEventListener('storage', syncOtherTab)
  window.removeEventListener(accountSessionChanged, refreshSession)
  window.removeEventListener('online', connectionChanged)
  window.removeEventListener('offline', connectionChanged)
  motionPreference.removeEventListener('change', updateMotion)
  classic?.destroy()
  game?.destroy(true)
})

watch([() => account.value?.userId, () => growthProgress.value.stage], ([owner, stage], [previousOwner, previousStage]) => {
  if (ready.value) room?.syncGrowth(stage)
  if (owner !== previousOwner) petFeedback.value = ''
  else if (stage !== previousStage && ready.value) petFeedback.value = `企鹅进入了${visibleStage.value}`
})

function updateMotion() {
  reducedMotion.value = motionPreference.matches
  if (reducedMotion.value) classic?.finishAnimation()
  if (ready.value) room?.setReducedMotion(reducedMotion.value)
}

watch(() => reminders.value?.cleanliness ?? true, enabled => {
  if (ready.value) room?.setDirtReminder(enabled)
})

watch(resting, value => { if (ready.value) room?.setResting(value) })

watch([classicPose, classicAppearance], ([pose, appearance]) => {
  const player = classic
  if (resting.value) player?.finishAnimation()
  void player?.setPose(pose, appearance).catch(() => failClassic(player, '原版姿态加载失败'))
})

function greetPet() {
  petFeedback.value = resting.value ? '企鹅还在休息' : stageGreetings[growthProgress.value.stage]
  const player = classic
  if (!player || !classicVisible.value || resting.value || activeAction.value || greetingClassic === player
    || reducedMotion.value || document.hidden) return
  greetingClassic = player
  void player.play('greet').catch(() => failClassic(player, '原版问候加载失败')).finally(() => {
    if (greetingClassic === player) greetingClassic = undefined
  })
}

function showClassic(visible: boolean) {
  classicVisible.value = visible
  room?.setClassicVisible(visible)
}

function panelForHash(hash: string): SidePanel | undefined {
  const id = hash.slice(1)
  return Object.hasOwn(panelById, id) ? panelById[id as keyof typeof panelById] : undefined
}

function syncPanelFromLocation() {
  const panel = panelForHash(location.hash)
  if (panel === 'pond') plazaOpen.value = true
  sidePanel.value = !account.value && (panel === 'inventory' || panel === 'social') ? 'overview' : panel ?? 'overview'
}

async function routePanelLink(event: MouseEvent) {
  if (!desktopLayout.matches || event.defaultPrevented || event.button !== 0
    || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
  const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="#"]')
  const panel = link && panelForHash(link.hash)
  if (!link || !panel) return
  event.preventDefault()
  sidePanel.value = panel
  if (location.hash !== link.hash) history.pushState(null, '', link.hash)
  await nextTick()
  if (link.closest('.home-shortcuts')) {
    if (sideScroll.value) sideScroll.value.scrollTop = 0
    return
  }
  const target = document.getElementById(link.hash.slice(1))
  target?.scrollIntoView({ block: 'nearest' })
  target?.focus({ preventScroll: true })
}

async function openSocial(action: 'showOwnGuestbook' | 'showTeamInvitations' | 'returnHome') {
  if (desktopLayout.matches && sidePanel.value !== 'social') history.pushState(null, '', '#pet-social')
  sidePanel.value = 'social'
  await nextTick()
  void socialPanel.value?.[action]()
}

async function returnFromPlaza() {
  plazaOpen.value = false
  if (sidePanel.value === 'pond') {
    sidePanel.value = 'overview'
    history.replaceState(null, '', '#pet-overview')
  }
  await nextTick()
  game?.scale.refresh()
  plazaEntrance.value?.focus({ preventScroll: true })
}

async function openPlazaMemory() {
  sidePanel.value = 'activities'
  if (location.hash !== '#pet-games') history.pushState(null, '', '#pet-games')
  await nextTick()
  memoryPanel.value?.openPanel()
}

async function openPlazaPond() {
  sidePanel.value = 'pond'
  if (location.hash !== '#pet-pond') history.pushState(null, '', '#pet-pond')
  await nextTick()
  const panel = document.getElementById('pet-pond')
  panel?.scrollIntoView({ block: 'nearest' })
  panel?.focus({ preventScroll: true })
}

function readSkin(): PenguinSkin {
  if (!classicAvailable) return 'original'
  if (new URLSearchParams(window.location.search).get('classic') === '1') return 'classic'
  try {
    const saved = localStorage.getItem(skinKey)
    if (saved === 'classic' || saved === 'original') return saved
  } catch { /* The current tab can still choose a skin. */ }
  return import.meta.env.MODE === 'personal' ? 'classic' : 'original'
}

function selectSkin(skin: PenguinSkin) {
  penguinSkin.value = skin
  try { localStorage.setItem(skinKey, skin) } catch { /* The current tab retains the choice. */ }
}

async function updateSkin() {
  skinMessage.value = ''
  if (penguinSkin.value !== 'classic') {
    discardClassic()
    return
  }
  if (!ready.value || !classicHost.value || classic) return
  const player = new ClassicPet(classicHost.value)
  classic = player
  classicLoading.value = true
  try {
    await player.start(classicPose.value, classicAppearance.value)
    if (!disposed && classic === player) showClassic(true)
  } catch {
    failClassic(player, '原版素材加载失败')
  } finally {
    if (classic === player) classicLoading.value = false
  }
}

function failClassic(player: ClassicPet, reason: string) {
  if (disposed || classic !== player) return
  discardClassic()
  skinMessage.value = reason + '，当前显示原创企鹅。'
}

function discardClassic() {
  classic?.destroy()
  classic = undefined
  classicLoading.value = false
  if (!disposed) showClassic(false)
}

function settleGuest() {
  if (!guestReturnReady) return
  const next = settlePet(guest.value, Date.now())
  if (next !== guest.value) {
    guest.value = next
    savePet(next)
  }
}

async function reviewGuestReturn() {
  function settleSavedGuest() {
    if (disposed) return
    const now = Date.now()
    const previous = loadPet(now)
    const next = settlePet(previous, now)
    guest.value = next
    if (next.growth !== previous.growth || next.satiety !== previous.satiety) {
      guestReview.value = {
        growthGained: next.growth - previous.growth,
        satietyLost: previous.satiety - next.satiety,
        readyActivity: null,
      }
    }
    savePet(next)
    if (!account.value && ready.value) room?.syncDirt(next.dirty)
  }

  if (navigator.locks) {
    try {
      await navigator.locks.request(petStorageKey, settleSavedGuest)
      return
    } catch {
      // Use the same synchronous read and write if browser locking is unavailable.
    }
  }
  settleSavedGuest()
}

function syncOtherTab(event: StorageEvent) {
  if (event.storageArea !== localStorage) return
  if (event.key === guestIntroKey) guestIntro.value = readGuestIntro()
  if (event.key === sessionTabKey || event.key === null) refreshSession()
  if (event.key !== null && event.key !== petStorageKey) return
  guest.value = loadPet(Date.now())
  settleGuest()
  if (!account.value && ready.value && !activeAction.value) room?.syncDirt(guest.value.dirty)
}

function readGuestIntro() {
  try {
    const step = localStorage.getItem(guestIntroKey)
    if (step === 'welcome' || step === 'done' || step === 'dismissed') return step
    if (localStorage.getItem(petStorageKey) !== null) return 'dismissed'
    localStorage.setItem(guestIntroKey, 'welcome')
  } catch { /* Use the current tab. */ }
  return 'welcome'
}

function updateGuestIntro(step: 'done' | 'dismissed') {
  guestIntro.value = step
  try { localStorage.setItem(guestIntroKey, step) } catch { /* Use the current tab. */ }
}

function errorText(error: unknown) {
  return error instanceof ApiError ? error.message : '操作没有完成，请重试'
}

async function loadAccount(next: Account) {
  if (account.value?.userId !== next.userId) returnToGuest()
  setAccountContext(next.userId)
  const [review, bag] = await Promise.all([accountApi.reviewPetReturn(next.petId), accountApi.inventory()])
  if (disposed) return
  const { pet, ...summary } = review
  careVersion += 1
  pendingCare.value = pendingOperation<NonNullable<typeof pendingCare.value>>(next.userId, 'care').read()
  account.value = next
  serverPet.value = pet
  accountReview.value = summary
  setInventory(bag)
  message.value = ''
  if (ready.value) room?.syncDirt(pet.dirty)
}

function refreshSession() {
  if (disposed) return
  if (accountBusy.value) sessionRefreshPending = true
  else void restoreAccount()
}

function finishAccountChange() {
  if (disposed) return
  sessionLoaded.value = true
  accountBusy.value = false
  if (sessionRefreshPending) {
    sessionRefreshPending = false
    void restoreAccount()
  }
}

function announceSessionChange() {
  try {
    localStorage.setItem(sessionTabKey, crypto.randomUUID())
  } catch {
    // A tab that cannot use storage checks its account on focus.
  }
}

function connectionChanged() {
  online.value = navigator.onLine
  if (online.value) refreshSession()
}

async function restoreAccount() {
  accountBusy.value = true
  const previous = account.value?.userId
  try {
    const current = await accountApi.me()
    if (current.userId !== previous) {
      await loadAccount(current)
      sessionNotice.value = previous ? '已同步其他标签页切换的账号' : ''
    } else {
      sessionNotice.value = ''
    }
  } catch (failure) {
    if (disposed) return
    if (failure instanceof ApiError && failure.status === 401) {
      if (previous) {
        returnToGuest()
        sessionNotice.value = '账号会话已结束，请重新登录。未确认操作仍保留在原账号。'
      } else {
        setAccountContext()
      }
    } else {
      sessionNotice.value = '暂时无法确认登录状态，连接恢复后可重新检查'
    }
  } finally {
    finishAccountChange()
  }
  if (previous && previous === account.value?.userId && online.value) syncTime(true)
}

async function signIn(mode: 'login' | 'register') {
  if (accountBusy.value || activeAction.value) return
  if (username.value.length < 3 || password.value.length < 10) {
    accountError.value = '请输入用户名和至少 10 位的密码'
    return
  }
  if (mode === 'register' && !adoptionName.value.trim()) {
    accountError.value = '请给企鹅取个名字'
    return
  }
  accountBusy.value = true
  accountError.value = ''
  try {
    const credentials = { username: username.value, password: password.value }
    const next = await accountApi.signIn(mode, mode === 'register'
      ? { ...credentials, petName: adoptionName.value, eggChoice: adoptionEgg.value }
      : credentials)
    password.value = ''
    announceSessionChange()
    await loadAccount(next)
    sessionNotice.value = ''
  } catch (error) {
    if (!disposed) {
      accountError.value = errorText(error)
      if (keepPending(error) && !(error instanceof ApiError && error.code === 'LOGIN_FAILED')) {
        sessionRefreshPending = true
      }
    }
  } finally {
    finishAccountChange()
  }
}

function returnToGuest() {
  careVersion += 1
  returnInFlight = undefined
  setAccountContext()
  account.value = undefined
  serverPet.value = undefined
  pendingCare.value = undefined
  setInventory([])
  homeFurniture.value = undefined
  homeSettings.value = undefined
  reminders.value = undefined
  activityRewardReady.value = undefined
  activityNotice.value = ''
  accountReview.value = undefined
  exchangeBusy.value = false
  giftBusy.value = false
  activityClaimBusy.value = false
  message.value = ''
  petFeedback.value = ''
  settleGuest()
  if (ready.value) room?.syncDirt(guest.value.dirty)
}

async function signOut() {
  if (accountBusy.value || activeAction.value || exchangeBusy.value || giftBusy.value || activityClaimBusy.value) return
  accountBusy.value = true
  accountError.value = ''
  try {
    await accountApi.signOut()
    if (!disposed) {
      announceSessionChange()
      returnToGuest()
      message.value = ''
      sessionNotice.value = ''
    }
  } catch (error) {
    if (!disposed) accountError.value = errorText(error)
  } finally {
    finishAccountChange()
  }
}

function syncTime(reviewReturn = false) {
  if (document.hidden || accountBusy.value) return
  const current = account.value
  if (!current) {
    settleGuest()
    return
  }
  if (activeAction.value || activityClaimBusy.value || returnInFlight) return
  const version = ++careVersion
  const operation = reviewReturn ? Symbol() : undefined
  if (operation) returnInFlight = operation
  const request = reviewReturn
    ? accountApi.reviewPetReturn(current.petId).then(({ pet, ...review }) => ({ pet, review }))
    : accountApi.loadPet(current.petId).then(pet => ({ pet, review: undefined }))
  void request.then(({ pet, review }) => {
    if (!disposed && version === careVersion && !activeAction.value) {
      serverPet.value = pet
      if (ready.value) room?.syncDirt(pet.dirty)
      if (review && (review.growthGained || review.satietyLost)) accountReview.value = review
    }
  }, () => undefined).finally(() => {
    if (returnInFlight === operation) returnInFlight = undefined
  })
}

function syncOnFocus() {
  if (!account.value && online.value) refreshSession()
  else if (online.value) syncTime(true)
}

function syncVisibleTab() {
  if (document.hidden) {
    classic?.finishAnimation()
    return
  }
  if (account.value) {
    if (online.value) syncTime(true)
  } else if (guestReturnReady && !activeAction.value) {
    void reviewGuestReturn()
  }
}

function updateReadyActivity(kind: ActivityKind | undefined) {
  activityRewardReady.value = kind
  const summary = accountReview.value
  if (summary?.readyActivity && summary.readyActivity !== kind) {
    accountReview.value = { ...summary, readyActivity: null }
  }
}

function dismissReview() {
  if (account.value) accountReview.value = undefined
  else guestReview.value = undefined
}

async function claimAtHome() {
  const owner = account.value?.userId
  activityNotice.value = ''
  const result = await activityPanel.value?.claimFromHome()
  if (result && account.value?.userId === owner) activityNotice.value = result
}

async function saveServerCare(owner: Account, action: CareAction['id'], itemCode?: string) {
  const previous = pendingCare.value
  if (previous && (previous.action !== action || previous.itemCode !== itemCode)) {
    throw new ApiError(0, 'CARE_PENDING', '上一次照料结果未确认，请先重试那项操作')
  }
  const request = previous ?? { petId: owner.petId, action, itemCode, requestId: crypto.randomUUID() }
  const receipt = pendingOperation<typeof request>(owner.userId, 'care')
  pendingCare.value = request
  receipt.write(request)
  try {
    const result = await accountApi.care(request.petId, request.action, request.requestId, request.itemCode)
    const [pet, bag] = previous && account.value?.userId === owner.userId
      ? await Promise.all([accountApi.loadPet(owner.petId), accountApi.inventory()]) : [result.pet, result.inventory]
    receipt.write()
    if (!disposed && account.value?.userId === owner.userId) {
      pendingCare.value = undefined
      serverPet.value = pet
      setInventory(bag)
      careRevision.value += 1
    }
  } catch (error) {
    if (!keepPending(error)) {
      receipt.write()
      if (account.value?.userId === owner.userId) pendingCare.value = undefined
    }
    throw error
  }
}

async function retryCare() {
  const owner = account.value
  const request = pendingCare.value
  if (!owner || !request || accountBusy.value || activeAction.value || exchangeBusy.value || giftBusy.value || activityClaimBusy.value) return
  activeAction.value = request.action
  careVersion += 1
  try {
    await saveServerCare(owner, request.action, request.itemCode)
    if (account.value?.userId === owner.userId) {
      message.value = '已确认上次照料结果'
      room?.syncDirt(state.value.dirty)
    }
  } catch (failure) {
    if (account.value?.userId === owner.userId) message.value = errorText(failure)
  } finally {
    activeAction.value = undefined
  }
}

function applyGuestImport(pet: ServerPetState) {
  careVersion += 1
  serverPet.value = pet
  room?.syncDirt(pet.dirty)
}

function setInventory(items: InventoryItem[]) {
  inventory.value = items
  inventoryRevision.value += 1
}

function applyExchange(items: InventoryItem[]) {
  setInventory(items)
  walletRevision.value += 1
}

async function claimActivity(id: string, kind: ActivityKind) {
  const owner = account.value
  if (!owner || accountBusy.value || activeAction.value || exchangeBusy.value || giftBusy.value || activityClaimBusy.value) {
    throw new ApiError(0, 'PLEASE_RETRY', '请等当前操作完成后再领取')
  }
  activityClaimBusy.value = true
  careVersion += 1
  try {
    const result = await accountApi.claimActivity(id)
    if (kind === 'study' || kind === 'rest') {
      const pet = await accountApi.loadPet(owner.petId)
      if (!disposed && account.value?.userId === owner.userId) {
        serverPet.value = pet
        if (ready.value) room?.syncDirt(pet.dirty)
      }
    } else if (kind === 'travel') {
      const bag = await accountApi.inventory()
      if (!disposed && account.value?.userId === owner.userId) setInventory(bag)
    }
    if (!disposed && account.value?.userId === owner.userId) {
      activityRevision.value += 1
      if (kind === 'work') walletRevision.value += 1
    }
    return result
  } finally {
    if (!disposed && account.value?.userId === owner.userId) activityClaimBusy.value = false
  }
}

async function care(action: CareAction, item?: InventoryItem) {
  if (careDisabled.value || !room) return
  if (!account.value) settleGuest()
  if (!account.value && action.id === 'feed' && guest.value.satiety === 100) {
    message.value = '已经吃饱了'
    return
  }
  if (!account.value && action.id === 'clean' && !guest.value.dirty) {
    message.value = '已经很干净了'
    return
  }

  activeAction.value = action.id
  petFeedback.value = ''
  careVersion += 1
  const actionUserId = account.value?.userId
  let saved = true
  if (account.value) {
    const owner = account.value
    try {
      const code = item?.itemCode
      await saveServerCare(owner, action.id, code === 'food_basic' || code === 'soap_basic' ? undefined : code)
    } catch (error) {
      if (!disposed) {
        activeAction.value = undefined
        if (account.value?.userId === owner.userId) message.value = errorText(error)
      }
      return
    }
    if (disposed) return
    if (account.value?.userId !== owner.userId) {
      activeAction.value = undefined
      return
    }
  } else {
    guest.value = action.apply(guest.value)
    saved = savePet(guest.value)
    if (guestIntro.value === 'welcome') updateGuestIntro('done')
  }
  const feedback = { feed: '企鹅吃完了' + (item?.displayName ?? '点心'), clean: '企鹅洗干净了', play: '企鹅玩得很开心' }
  function finish() {
    if (disposed) return
    activeAction.value = undefined
    room?.syncDirt(state.value.dirty)
    if (account.value?.userId === actionUserId) {
      message.value = saved ? feedback[action.id] : '本次状态无法保存'
    }
  }
  if (motionPreference.matches || document.hidden) {
    if (motionPreference.matches) updateMotion()
    finish()
    return
  }
  const careMessage = item && action.id === 'feed' ? '企鹅正在吃' + item.displayName : action.message
  message.value = saved ? careMessage : '本次状态无法保存'
  const playRoomAction = () => {
    if (disposed) return
    showClassic(false)
    const complete = () => {
      if (disposed) return
      if (classic) showClassic(true)
      finish()
    }
    if (action.id === 'feed') room?.playFeeding(complete, item?.itemCode)
    else room?.[action.animate](complete)
  }

  if (classic) {
    const player = classic
    if (greetingClassic === player) player.finishAnimation()
    const clip = action.id === 'feed' ? 'eat' : action.id
    void player.play(clip).then(finish, () => {
      failClassic(player, '原版动作加载失败')
      playRoomAction()
    })
  } else {
    playRoomAction()
  }
}
</script>

<template>
  <main class="shell" @click="routePanelLink">
    <header class="title-bar">
      <h1>企鹅小屋</h1>
      <div v-if="account" class="account-bar">
        <span>{{ account.nickname }}</span>
        <button type="button" :disabled="accountBusy || Boolean(activeAction) || exchangeBusy || giftBusy || activityClaimBusy" @click="signOut">退出账号</button>
      </div>
    </header>

    <div class="play-area">
      <section class="stage-column" aria-label="企鹅游戏区">
        <section class="status-bar" aria-label="宠物状态">
          <div class="satiety">
            <label for="satiety">饱食度</label>
            <progress id="satiety" :value="state.satiety" max="100" />
            <output aria-label="当前饱食度">{{ state.satiety }} / 100</output>
          </div>
          <div>心情 <strong>{{ state.mood === 'happy' ? '开心' : '普通' }}</strong></div>
          <div class="growth-summary">
            <strong aria-label="成长等级">Lv. {{ growthProgress.level }} · {{ visibleStage }}</strong>
            <progress aria-label="升级进度" :value="growthProgress.pointsIntoLevel" :max="growthProgress.pointsPerLevel" />
            <span><output aria-label="成长点数">{{ state.growth }}</output> 成长点</span>
          </div>
        </section>
        <div v-if="classicAvailable" class="skin-picker">
          <label>企鹅形象
            <select :value="penguinSkin" :disabled="Boolean(activeAction)" @change="selectSkin(($event.target as HTMLSelectElement).value as PenguinSkin)">
              <option value="classic">{{ account?.eggChoice ? '原版 · 领养形象' : '原版 · 紫围巾成年 MM' }}</option>
              <option value="original">原创 · 圆脸企鹅</option>
            </select>
          </label>
          <button v-if="skinMessage" type="button" @click="updateSkin">重试原版</button>
          <p v-if="classicLoading || skinMessage" role="status">{{ classicLoading ? '原版企鹅加载中…' : skinMessage }}</p>
        </div>
        <RoomLook v-show="!plazaOpen" class="room" :settings="homeSettings" role="group" aria-label="企鹅房间，点击企鹅可以互动">
          <div ref="host" class="game" />
          <div v-if="classicAvailable" v-show="classicVisible" ref="classicHost" class="classic-pet"
            aria-hidden="true" data-clip="stand" />
          <RoomFurniture v-if="homeFurniture" :layout="homeFurniture" />
          <p v-if="roomHint" class="room-hint" aria-hidden="true">{{ roomHint }}</p>
        </RoomLook>
        <PlazaScene v-if="plazaOpen" @home="returnFromPlaza" @memory="openPlazaMemory" @pond="openPlazaPond" />

        <footer class="care-bar">
          <div class="care-actions">
            <button
              v-for="action in actions"
              :key="action.id"
              type="button"
              :disabled="careDisabled"
              @click="care(action)"
            >
              {{ activeAction === action.id ? action.running : action.label }}
            </button>
          </div>
          <button type="button" class="pet-greeting" :disabled="!ready || accountBusy || Boolean(activeAction)"
            @click="room?.showAffection()">和企鹅打招呼</button>
          <button v-if="!plazaOpen" ref="plazaEntrance" type="button" :disabled="!ready || Boolean(activeAction)"
            @click="plazaOpen = true">去小广场</button>
          <p v-if="message" role="status">{{ message }}</p>
          <p v-if="petFeedback" role="status">{{ petFeedback }}</p>
          <ul aria-label="当前需求" aria-live="polite" class="care-needs">
            <template v-if="reminders?.hunger !== false">
              <li v-if="state.hungryTicks >= hungerCareTicks"><strong>持续饥饿</strong>，喂到饱食度超过 {{ hungryThreshold }} 即可恢复</li>
              <li v-else-if="state.satiety <= hungryThreshold">企鹅饿了，想吃点心</li>
            </template>
            <template v-if="reminders?.cleanliness !== false">
              <li v-if="state.dirtyTicks >= dirtCareTicks"><strong>污渍积久了</strong>，清洁后即可恢复</li>
              <li v-else-if="state.dirty">企鹅需要清洁</li>
            </template>
            <li v-if="account && activityRewardReady && (activityRewardReady !== 'rest' || reminders?.rest !== false)"><a href="#pet-activities">{{
              activityRewardReady === 'rest' ? '休息结束，可以叫醒企鹅' : '活动奖励待领取'
            }}</a></li>
          </ul>
        </footer>
      </section>
      <aside class="side-console" aria-label="小屋面板">
        <nav class="home-shortcuts" aria-label="小屋快捷入口">
          <a class="overview-link" href="#pet-overview" :aria-current="sidePanel === 'overview' ? 'true' : undefined">小屋</a>
          <a :href="account ? '#pet-activities' : '#pet-games'" :aria-current="sidePanel === 'activities' ? 'true' : undefined">活动</a>
          <a v-if="account" href="#pet-inventory" :aria-current="sidePanel === 'inventory' ? 'true' : undefined">背包</a>
          <a v-if="account" href="#pet-social" :aria-current="sidePanel === 'social' ? 'true' : undefined">好友</a>
          <a v-if="plazaOpen" href="#pet-pond" :aria-current="sidePanel === 'pond' ? 'true' : undefined">鱼塘</a>
        </nav>
        <nav v-if="account && socialPanel && (socialPanel.incomingCount || socialPanel.incomingCooperation || socialPanel.unreadNotes || socialPanel.visitContext)"
          class="social-home" aria-label="串门与社交待办">
          <a v-if="socialPanel.incomingCount" href="#pet-friend-list">好友申请 {{ socialPanel.incomingCount }}</a>
          <button v-if="socialPanel.incomingCooperation" type="button" @click="openSocial('showTeamInvitations')">处理合作邀请 {{ socialPanel.incomingCooperation }}</button>
          <button v-if="socialPanel.unreadNotes" type="button" @click="openSocial('showOwnGuestbook')">查看留言 · {{ socialPanel.unreadNotes }} 未读</button>
          <a v-if="socialPanel.visitContext" href="#pet-live-room">{{ socialPanel.visitContext }}</a>
          <button v-if="socialPanel.visitContext" type="button" @click="openSocial('returnHome')">返回自己的小屋</button>
        </nav>
        <div ref="sideScroll" class="side-scroll">
          <div v-if="plazaOpen && sidePanel === 'pond'" id="pet-pond" class="side-pane" tabindex="-1">
            <PondPanel v-if="account" :key="account.userId" :user-id="account.userId" @inventory="setInventory" />
            <p v-else class="guest-save-note">登录后可以在鱼塘养鱼，成熟的鱼会存入背包。</p>
          </div>
          <div v-if="!online || sessionNotice" class="account-access" role="status">
            <p>{{ online ? sessionNotice : '网络已断开。账号操作可能需要在恢复连接后确认。' }}</p>
            <button v-if="online && accountBusy === false" type="button" @click="refreshSession">重新检查账号</button>
          </div>

          <details v-if="!account" class="account-access">
            <summary>登录或注册账号</summary>
            <form class="account-form" @submit.prevent="signIn('login')">
              <label>用户名 <input v-model.trim="username" autocomplete="username" required minlength="3" maxlength="32" /></label>
              <label>密码 <input v-model="password" type="password" autocomplete="current-password" required minlength="10" maxlength="72" /></label>
              <button type="submit" :disabled="accountBusy || Boolean(activeAction)">登录</button>
              <fieldset class="adoption-options">
                <legend>新账号领养企鹅</legend>
                <div>
                  <button type="button" :aria-pressed="adoptionEgg === 'violet'" @click="adoptionEgg = 'violet'">紫色企鹅蛋</button>
                  <button type="button" :aria-pressed="adoptionEgg === 'blue'" @click="adoptionEgg = 'blue'">蓝色企鹅蛋</button>
                </div>
                <label>企鹅昵称 <input v-model.trim="adoptionName" autocomplete="off" maxlength="16" /></label>
              </fieldset>
              <button type="button" :disabled="accountBusy || Boolean(activeAction)" @click="signIn('register')">注册</button>
            </form>
            <p v-if="accountError" role="alert">{{ accountError }}</p>
          </details>
          <p v-else-if="accountError" class="account-access" role="alert">{{ accountError }}</p>
          <section id="pet-overview" class="side-pane" :data-panel-active="sidePanel === 'overview'" tabindex="-1" aria-label="小屋概览">
            <p v-if="account?.petName" class="pet-profile" aria-label="宠物档案">
              <strong>{{ account.petName }}</strong> · {{ account.eggChoice === 'blue' ? '蓝色企鹅蛋' : '紫色企鹅蛋' }}领养
            </p>
            <section v-if="account && (homeAction || dailyPanel?.homeProgress || activityNotice)" class="home-priority" aria-label="小屋待办">
              <a v-if="dailyPanel?.homeProgress" href="#pet-daily-care" aria-label="今日照料进度">
                今日照料 {{ dailyPanel.homeProgress.completed }}/{{ dailyPanel.homeProgress.total }}{{ dailyPanel.homeProgress.claimed ? ' · 已领奖' : '' }}
              </a>
              <button v-if="homeAction === 'confirm-care'" type="button" :disabled="careDisabled || !online" @click="retryCare">确认上次照料结果</button>
              <button v-else-if="homeAction === 'claim'" type="button" :disabled="!activityPanel?.homeClaimAvailable || !online" @click="claimAtHome">
                {{ activityPanel?.homeClaimPending ? '确认上次活动领奖' : activityRewardReady === 'rest' ? '叫醒企鹅' : '领取已完成活动' }}
              </button>
              <button v-else-if="homeAction === 'confirm-start'" type="button" :disabled="activityPanel?.homeStartBusy || !online"
                @click="activityPanel?.retryStart()">确认上次活动启动</button>
              <button v-else-if="homeAction === 'feed'" type="button" :disabled="careDisabled || !online" @click="care(actions[0])">给企鹅喂食</button>
              <button v-else-if="homeAction === 'clean'" type="button" :disabled="careDisabled || !online" @click="care(actions[1])">给企鹅清洁</button>
              <button v-else-if="homeAction === 'daily-reward'" type="button" :disabled="dailyPanel?.busy || !online" @click="dailyPanel?.claim()">领今日照料奖励</button>
              <a v-else-if="homeAction === 'running' && activityPanel?.runningKind" href="#pet-activities">{{ activityLabels[activityPanel.runningKind] }}进行中</a>
              <p v-if="activityNotice" role="status">{{ activityNotice }}</p>
            </section>

            <FirstDayPanel v-if="account" :key="account.userId" :user-id="account.userId"
              :care-revision="careRevision" :activity-revision="activityRevision" :run-id="activityPanel?.runId"
              :care-disabled="careDisabled" :claim-available="Boolean(activityPanel?.homeClaimAvailable)"
              @feed="care(actions[0])" @claim="claimAtHome" />
            <section v-else-if="sessionLoaded && guestIntro !== 'dismissed'" class="first-care" aria-label="游客首次照料">
              <p role="status">{{ guestIntro === 'welcome' ? '先喂企鹅一口点心吧。' : '企鹅记住了第一次照料。' }}</p>
              <button v-if="guestIntro === 'welcome'" type="button" :disabled="careDisabled" @click="care(actions[0])">喂一口点心</button>
              <button type="button" @click="updateGuestIntro('dismissed')">收起游客提示</button>
            </section>

            <section v-if="!accountBusy && returnReview && (returnReview.growthGained || returnReview.satietyLost || returnReview.readyActivity)"
              class="return-review" aria-label="离线回顾">
              <h2>离线回顾</h2>
              <ul>
                <li v-if="returnReview.growthGained">增加 {{ returnReview.growthGained }} 成长点</li>
                <li v-if="returnReview.satietyLost">饱食度减少 {{ returnReview.satietyLost }}</li>
                <li v-if="returnReview.readyActivity">{{ activityLabels[returnReview.readyActivity] }}已完成</li>
              </ul>
              <button v-if="!account && state.satiety <= hungryThreshold" type="button"
                :disabled="careDisabled" @click="care(actions[0])">给企鹅喂食</button>
              <button type="button" @click="dismissReview">收起回顾</button>
            </section>
            <DailyCarePanel v-if="account" ref="dailyPanel" :key="account.userId" :care-revision="careRevision" :activity-revision="activityRevision"
              @claimed="walletRevision += 1" />
            <MilestonePanel v-if="account" :key="account.userId" :growth="state.growth" :activity-revision="activityRevision" :care-revision="careRevision"
              @claimed="walletRevision += 1" />
            <ReminderPanel v-if="account" :key="account.userId" @updated="reminders = $event" />
            <GuestImportPanel v-if="account && serverPet" :key="account.userId" :account="account" :guest="guest" :current="serverPet"
              :disabled="accountBusy || Boolean(activeAction)" @imported="applyGuestImport" />
            <p v-if="sessionLoaded && !account && guestIntro === 'dismissed'" class="guest-save-note">单机存档保存在当前浏览器。</p>
          </section>
          <div class="side-pane" :data-panel-active="sidePanel === 'activities'">
            <ActivityPanel v-if="account" ref="activityPanel" :key="account.userId" :user-id="account.userId" :wallet-revision="walletRevision" :activity-revision="activityRevision"
              :level="growthProgress.level"
              :inventory="inventory" :claim-activity="claimActivity"
              :claim-disabled="accountBusy || exchangeBusy || giftBusy || activityClaimBusy || Boolean(activeAction)"
              @reward-ready="updateReadyActivity" />
            <div id="pet-games" tabindex="-1">
              <MemoryPanel v-if="sessionLoaded" ref="memoryPanel" :key="account?.userId ?? 'memory-guest'" :user-id="account?.userId"
                @rewarded="walletRevision += 1" />
            </div>
          </div>
          <div v-if="account" class="side-pane" :data-panel-active="sidePanel === 'inventory'">
            <InventoryPanel v-if="account" :key="account.userId" :inventory="inventory"
              :care-disabled="careDisabled"
              @use-supply="care($event.itemCode === 'soap_basic' ? actions[1] : actions[0], $event)" />
            <CollectionsPanel v-if="account" :key="account.userId" :inventory-revision="inventoryRevision" @claimed="walletRevision += 1" />
            <RotationPanel v-if="account" :key="account.userId" :activity-revision="activityRevision" @claimed="walletRevision += 1" />
            <ShopPanel v-if="account" :key="account.userId" :user-id="account.userId" :wallet-revision="walletRevision" :inventory="inventory"
              :disabled="accountBusy || giftBusy || activityClaimBusy || Boolean(activeAction)" @purchased="applyExchange" @exchanging="exchangeBusy = $event" />
            <WalletHistoryPanel v-if="account" :key="account.userId" :wallet-revision="walletRevision" />
          </div>
          <div v-if="account" class="side-pane" :data-panel-active="sidePanel === 'social'">
            <SocialPanel v-if="account" ref="socialPanel" :key="account.userId" :account="account" :inventory="inventory" :inventory-revision="inventoryRevision"
              :wallet-revision="walletRevision" :care-revision="careRevision"
              :activity-revision="activityRevision"
              :gift-disabled="accountBusy || exchangeBusy || activityClaimBusy || Boolean(activeAction)"
              @home-furniture="homeFurniture = $event" @gifting="giftBusy = $event" @gift-inventory="setInventory"
              @home-settings="homeSettings = $event"
              @rewarded="walletRevision += 1" />
          </div>
        </div>
      </aside>
    </div>
  </main>
</template>

<style>
:root {
  color-scheme: light;
  background: #ede5d7;
  color: #373349;
  font-family: system-ui, "Microsoft YaHei", sans-serif;
}

body {
  margin: 0;
}

.shell {
  width: min(704px, calc(100% - 32px));
  margin: clamp(20px, 7vh, 72px) auto;
  border: 2px solid #51475b;
  background: #fff3dc;
  box-shadow: 5px 5px #c4b4a4;
}

.title-bar {
  padding: 12px 20px;
  background: #574b6b;
  color: #fff3dc;
}

.home-shortcuts {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 14px;
  padding: 5px 20px;
  background: #f8e9cd;
}
.home-shortcuts a { display: inline-flex; align-items: center; min-height: 32px; color: #57436b; }
.guest-save-note { margin: 0; padding: 10px 12px; font-size: .875rem; }
.home-priority { display: flex; flex-wrap: wrap; gap: 4px 12px; align-items: center; padding: 0 12px; font-size: .875rem; }
.home-priority a { display: inline-flex; align-items: center; color: #57436b; min-height: 36px; }
.home-priority button { min-height: 36px; font: inherit; }
.home-priority p { margin: 0; }
.social-home { display: flex; flex-wrap: wrap; gap: 4px 12px; align-items: center; padding: 0 12px; font-size: .875rem; }
.social-home a { display: inline-flex; align-items: center; min-height: 36px; color: #57436b; }
.social-home button { min-height: 36px; font: inherit; }
.first-care {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 12px;
  align-items: center;
  padding: 4px 12px;
  color: #57436b;
  font-size: .875rem;
}
.first-care p { margin: 0; }
.first-care button, .first-care a { min-height: 36px; font: inherit; }
.first-care a { display: inline-flex; align-items: center; color: inherit; }

@media (min-width: 900px) {
  .shell { margin-block: 24px; }
  .title-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 20px; }
  .title-bar .account-bar { margin-block-start: 0; }
}

@media (min-width: 980px) {
  :root { background: #292633; }
  .shell {
    width: min(1240px, calc(100% - 48px));
    margin: 24px auto;
    border: 1px solid #665b70;
    border-radius: 14px;
    background: #3a3447;
    box-shadow: 0 20px 52px #17131d7d;
  }
  .title-bar {
    padding: 15px 20px;
    border-radius: 13px 13px 0 0;
    background: #433b51;
  }
  .account-access {
    margin: 0;
    padding: 7px 12px;
    border-block-end: 1px solid #e0caa9;
    background: #f5e8d2;
  }
  .account-access p { margin-block: 4px 6px; }
  .play-area {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(288px, 29%);
    align-items: start;
    gap: 14px;
    padding: 14px;
  }
  .stage-column, .side-console {
    min-inline-size: 0;
    overflow: hidden;
    border: 1px solid #bfa58e;
    border-radius: 9px;
    background: #fff3dc;
  }
  .stage-column .status-bar {
    padding: 9px 14px;
    gap: 6px 14px;
    border-width: 1px;
    background: #faead1;
  }
  .stage-column .skin-picker { padding: 3px 12px; }
  .stage-column .care-bar { padding: 9px 12px 11px; gap: 8px 14px; min-height: 60px; }
  .home-shortcuts {
    gap: 5px;
    padding: 8px;
    border-block-end: 1px solid #bfa58e;
    background: #ecdabb;
  }
  .home-shortcuts a {
    flex: 1 1 auto;
    justify-content: center;
    border-radius: 5px;
    padding-inline: 7px;
    text-decoration: none;
    font-weight: 600;
  }
  .home-shortcuts a[aria-current="true"] { background: #51435e; color: #fff3dc; }
  .home-shortcuts a:focus-visible { outline: 2px solid #744164; outline-offset: 2px; }
  .side-scroll {
    max-block-size: max(260px, calc(100vh - 185px));
    overflow: auto;
    overscroll-behavior: contain;
    overflow-wrap: anywhere;
  }
  .side-pane[data-panel-active="false"] { display: none; }
  .side-pane > section, .side-pane > details { min-inline-size: 0; }
  .social-home { padding-block: 4px; border-block-end: 1px solid #e0caa9; }
}

.account-bar,
.account-form {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.account-bar {
  margin-top: 8px;
}

.account-access {
  padding: 12px 20px;
}

.account-form {
  margin-top: 10px;
}

.adoption-options { flex-basis: 100%; min-width: 0; margin: 0; padding: 6px 8px; border: 1px solid #bfa58e; }
.adoption-options div { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 6px; }
.adoption-options button { min-height: 32px; max-width: 100%; font: inherit; }
.adoption-options button[aria-pressed="true"] { background: #51435e; color: #fff3dc; }
.pet-profile { padding: 6px 12px; margin: 0; font-size: .875rem; }

.account-form input {
  width: min(135px, 100%);
  font: inherit;
}

h1 {
  margin: 0;
  font-size: 1.125rem;
  letter-spacing: 0.08em;
}

.status-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 20px;
  padding: 12px 20px;
  border-block-end: 2px solid #51475b;
  font-size: 0.875rem;
}

.growth-summary,
.satiety {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px 10px;
}

progress {
  width: clamp(56px, 20vw, 126px);
  height: 12px;
  appearance: none;
  border: 1px solid #635464;
  background: #fcead1;
  accent-color: #65856d;
}

progress::-webkit-progress-bar {
  background: #fcead1;
}

progress::-webkit-progress-value {
  background: #65856d;
}

progress::-moz-progress-bar {
  background: #65856d;
}

output {
  font-variant-numeric: tabular-nums;
}

.room {
  position: relative;
}

.room-hint {
  position: absolute;
  inset: 12px 12px auto auto;
  pointer-events: none;
  margin: 0;
  padding: 4px 9px;
  border: 1px solid #947960;
  background: #fff3dc;
  font-size: .875rem;
}

.classic-pet {
  position: absolute;
  left: 50%;
  top: 79.4%;
  width: 26%;
  aspect-ratio: 1;
  transform: translate(-50%, -90%);
  pointer-events: none;
}

.skin-picker { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; padding: 0 12px; font-size: .875rem; }
.skin-picker select, .skin-picker button { min-height: 36px; max-width: 100%; font: inherit; }
.skin-picker p { margin: 0; }

.game {
  position: relative;
  aspect-ratio: 16 / 9;
}

.game canvas {
  display: block;
  image-rendering: pixelated;
}

.care-bar {
  display: flex;
  align-items: center;
  gap: 16px;
  min-height: 72px;
  padding: 12px 20px;
  flex-wrap: wrap;
  box-sizing: border-box;
  border-block-start: 2px solid #51475b;
}

.care-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.care-needs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  flex-basis: 100%;
  padding: 0;
  margin: 0;
  list-style: none;
}

.care-needs:empty { display: none; }

.return-review {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  padding: 8px 20px;
  border-block-start: 1px solid #a58e78;
}
.return-review h2 { margin: 0; font-size: 1rem; }
.return-review ul { display: flex; flex-wrap: wrap; gap: 4px 16px; margin: 0; padding: 0; list-style: none; }
.return-review button { font: inherit; min-height: 30px; margin-inline-start: auto; }

.care-bar button {
  min-width: 92px;
  min-height: 40px;
  padding: 6px 16px;
  border: 2px solid #51475b;
  background: #e8bb84;
  color: #373349;
  box-shadow: 2px 2px #51475b;
  font: inherit;
  font-weight: 650;
  cursor: pointer;
}

.care-bar button:disabled {
  background: #ead9bc;
  box-shadow: none;
  cursor: default;
}

.care-bar button:focus-visible {
  outline: 2px solid #744164;
  outline-offset: 3px;
}

.care-bar p {
  margin: 0;
  font-size: 0.875rem;
}

@media (max-width: 480px) {
  .shell {
    width: calc(100% - 20px);
    margin-block: 12px;
    overflow-wrap: anywhere;
  }

  .shell :is(button, select, summary, input:not([type='checkbox'])) {
    min-height: 44px;
    max-width: 100%;
    box-sizing: border-box;
  }

  .shell :is(input, textarea, select) { font-size: 16px; }
  .shell summary { align-content: center; }
  .status-bar, .care-bar { padding-inline: 12px; }
  .home-shortcuts { padding-inline: 12px; }
  .home-shortcuts a { min-height: 44px; }
  .home-priority a, .home-priority button { min-height: 44px; }
  .social-home a, .social-home button { min-height: 44px; }
  .first-care button, .first-care a { min-height: 44px; }
  .care-actions { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); width: 100%; }
  .care-actions button { min-width: 0; padding-inline: 4px; }
}
</style>
