<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import ClassicEscapeAvatar from './ClassicEscapeAvatar.vue'
import { growthProgress, type CareSave } from './classic-care'
import { goodsById } from './classic-catalog'
import { escapeAdmission, escapeContinueCost, escapeDirections, escapeEventOpen, escapeEventStones, escapeEventTitle, escapeFunds, escapeGiftItems, escapeHealth,
  escapeLighting, escapeMysteryBlocksTitle, escapeMysteryCoins, escapeMysteryStones, escapePointGifts, escapeProgress, escapeRayActive, escapeRelics, escapeRooms,
  escapeStageGift, escapeStageGiftReady, escapeTitle, escapeTitleGoal, escapeTools, escapeToolTarget, moveEscape, startEscapeBoard, tickEscape, useEscapeTool,
  type EscapeAction, type EscapeBoard, type EscapeDirection, type EscapeRequest, type EscapeResult, type EscapeTool } from './classic-escape'
import { createEscapeAudio } from './classic-escape-audio'
import { claimEscapeView, escapeViewLock, type EscapeViewLease } from './classic-escape-presence'

const props = defineProps<{ pet: CareSave; now: number; block: string; busy: boolean; still: boolean; muted: boolean;
  update: (request: EscapeRequest) => Promise<EscapeResult> }>()
const emit = defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement>()
const title = ref<HTMLHeadingElement>()
const content = ref<HTMLDivElement>()
const map = ref<HTMLDivElement>()
const alertHeading = ref<HTMLHeadingElement>()
const promptHeading = ref<HTMLHeadingElement>()
const screen = ref<'home' | 'levels' | 'play' | 'rewards'>('home')
const overlay = ref<'rules' | 'exit' | 'pause' | 'abandon' | 'continue' | 'tip' | 'pickup' | 'resume' | 'exchange' | 'gift' | 'event'>()
const offer = ref<{ level: number; cost: number; day: number; revision: number }>()
type ExchangeAction = Extract<EscapeAction, { action: 'exchangePoints' | 'exchangeMystery' }>
const exchangeQuote = ref<{ request: ExchangeAction; revision: number }>()
const pickup = ref<EscapeTool>()
const fieldHint = ref('')
const notice = ref('')
const error = ref(false)
const pending = ref(false)
const board = ref<EscapeBoard>()
const sessionRevision = ref<number>()
const outcomeNeedsSave = ref(false)
const mutedHere = ref(false)
const playingOutcome = ref(false)
const openedItems = ref<ReturnType<typeof escapeGiftItems>>()
const stageGiftLevel = ref<number>()
const ownsView = ref(false)
const checkingView = ref(true)
const presenceNotice = ref('')
const audio = createEscapeAudio()
let presence: EscapeViewLease | undefined
let presenceCheck = 0
let lastTick = 0
let lastMove = -Infinity
let ticker: ReturnType<typeof setInterval> | undefined
let outcomeTimer: ReturnType<typeof setTimeout> | undefined

const progress = computed(() => escapeProgress(props.pet))
const attempt = computed(() => progress.value.attempt)
const first = computed(() => escapeAdmission(props.pet, props.now, 1))
const relics = computed(() => escapeRelics(progress.value))
const titleReady = computed(() => relics.value >= escapeTitleGoal && !progress.value.title)
const eventReady = computed(() => escapeEventOpen(props.now) && !progress.value.eventTitle && escapeFunds(progress.value, 'relics') >= escapeEventStones)
const unclaimedStages = computed(() => escapeRooms.filter(entry => escapeStageGiftReady(progress.value, entry.level)))
const mysteryPayment = computed(() => escapeFunds(progress.value, 'relics') >= escapeMysteryStones ? 'relics' : 'coins')
const giftAvailable = computed(() => stageGiftLevel.value === undefined ? !!progress.value.sealedGift : escapeStageGiftReady(progress.value, stageGiftLevel.value))
const giftName = computed(() => stageGiftLevel.value === undefined ? '密室礼盒' : stageGiftLevel.value === escapeRooms.length ? '终章礼盒' : `第 ${stageGiftLevel.value} 关礼盒`)
const exchangePrice = computed(() => {
  const request = exchangeQuote.value?.request
  if (!request) return ''
  if (request.action === 'exchangePoints') return `${request.points} 探险积分`
  return request.payment === 'relics' ? `${escapeMysteryStones} 颗爱情石` : `${escapeMysteryCoins} 元宝`
})
const room = computed(() => attempt.value ? escapeRooms[attempt.value.level - 1] : undefined)
const lighting = computed(() => room.value && board.value ? escapeLighting(room.value, board.value) : undefined)
const guardTarget = computed(() => room.value && board.value?.owned.includes('gauntlet') && !board.value.used.includes('gauntlet')
  && !board.value.cloaked ? escapeToolTarget(room.value, board.value) : undefined)
const petStage = computed(() => growthProgress(props.pet.growth).stage)
const seconds = computed(() => board.value ? Math.max(0, Math.ceil((board.value.timeLimit - board.value.elapsed) / 1000))
  : attempt.value?.lastSeconds ?? (attempt.value?.reason === 'time' ? 0 : undefined))
const playing = computed(() => screen.value === 'play' && attempt.value?.phase === 'playing' && !!board.value
  && ownsView.value && !overlay.value && !props.block && !pending.value && !board.value.outcome)
const soundOff = computed(() => props.muted || mutedHere.value)
const pickupTool = computed(() => escapeTools.find(item => item.id === pickup.value))
const canSubmit = computed(() => ownsView.value && !props.busy && !pending.value)
const reasons = { white: '被白光照到了', amber: '被黄光照到了', caught: '撞上了巡灯', time: '本关时间用完了', laser: '碰到了机关射线' } as const
const directionKeys = { ArrowUp: 'up', ArrowRight: 'right', ArrowDown: 'down', ArrowLeft: 'left' } as const
const directionLabels = { up: ['↑', '向上'], right: ['→', '向右'], down: ['↓', '向下'], left: ['←', '向左'] } as const

onMounted(() => {
  dialog.value?.showModal()
  title.value?.focus()
  ticker = setInterval(tick, 100)
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('pagehide', releasePresence)
  window.addEventListener('pageshow', onPageShow)
  window.addEventListener('storage', onPresenceStorage)
  void checkPresence()
})

onBeforeUnmount(() => {
  clearInterval(ticker)
  clearTimeout(outcomeTimer)
  audio.close()
  document.removeEventListener('visibilitychange', onVisibility)
  window.removeEventListener('pagehide', releasePresence)
  window.removeEventListener('pageshow', onPageShow)
  window.removeEventListener('storage', onPresenceStorage)
  releasePresence()
})
watch(soundOff, off => audio.mute(off), { immediate: true })

watch(() => progress.value.revision, revision => {
  if (!pending.value && screen.value === 'play' && revision !== sessionRevision.value) {
    clearTimeout(outcomeTimer)
    playingOutcome.value = false
    board.value = undefined
    overlay.value = undefined
    screen.value = 'levels'
    error.value = true
    notice.value = '另一页面已更新密室进度，请从当前存档继续。'
  }
})

async function focusAlert() {
  await nextTick()
  const heading = offer.value || overlay.value ? promptHeading.value : alertHeading.value
  heading?.focus()
}

function openOverlay(value: typeof overlay.value) {
  overlay.value = value
  void focusAlert()
}

function stopOverlay() {
  overlay.value = undefined
  lastTick = performance.now()
  void nextTick(() => {
    const target = screen.value === 'play' && board.value ? map.value : title.value
    target?.focus({ preventScroll: true })
  })
}

async function checkPresence() {
  if (presence?.held()) return
  const check = ++presenceCheck
  checkingView.value = true
  presenceNotice.value = ''
  try {
    const acquired = await claimEscapeView()
    if (check !== presenceCheck) {
      acquired?.release()
      return
    }
    presence = acquired
    ownsView.value = acquired?.held() ?? false
    if (!ownsView.value) losePresence()
  } catch {
    if (check === presenceCheck) losePresence('暂时无法确认密室使用状态，请重新检查。')
  } finally {
    if (check === presenceCheck) checkingView.value = false
  }
}

function releasePresence() {
  presenceCheck++
  presence?.release()
  presence = undefined
  ownsView.value = false
  checkingView.value = false
}

function losePresence(message = '另一标签页正在使用密室。关闭那里的密室后，可以重新检查。') {
  releasePresence()
  presenceNotice.value = message
  if (screen.value === 'play') {
    clearTimeout(outcomeTimer)
    playingOutcome.value = false
    showLevels()
  }
}

function onPageShow(event: PageTransitionEvent) {
  if (event.persisted) void checkPresence()
}

function onPresenceStorage(event: StorageEvent) {
  if ((event.key === escapeViewLock || event.key === null) && presence && !presence.held()) losePresence()
}

function onVisibility() {
  lastTick = performance.now()
  if (document.hidden && playing.value) openOverlay('pause')
}

function showLevels() {
  screen.value = 'levels'
  board.value = undefined
  overlay.value = undefined
  offer.value = undefined
  void focusAlert()
}

function close() {
  if (pending.value || playingOutcome.value) return
  if (offer.value) offer.value = undefined
  else if (overlay.value) stopOverlay()
  else if (screen.value === 'play') openOverlay('exit')
  else emit('close')
}

function toggleAudio() {
  mutedHere.value = !mutedHere.value
  if (!soundOff.value) audio.activate()
}

function prepare(level: number) {
  const admission = escapeAdmission(props.pet, props.now, level)
  notice.value = ''
  offer.value = { level, cost: admission.cost, day: admission.day, revision: progress.value.revision }
  void focusAlert()
}

async function showBoard(withTip = false) {
  offer.value = undefined
  overlay.value = undefined
  outcomeNeedsSave.value = false
  playingOutcome.value = false
  fieldHint.value = ''
  screen.value = 'play'
  sessionRevision.value = progress.value.revision
  board.value = attempt.value?.phase === 'playing' && room.value ? startEscapeBoard(room.value) : undefined
  lastTick = performance.now()
  lastMove = -Infinity
  await nextTick()
  if (content.value) content.value.scrollTop = 0
  if (board.value) {
    if (withTip) openOverlay('tip')
    else map.value?.focus({ preventScroll: true })
  }
  else void focusAlert()
}

async function submit(action: EscapeAction, revision = progress.value.revision) {
  if (!canSubmit.value) return false
  if (!presence?.held()) {
    losePresence('密室使用状态已失效，请重新检查。')
    return false
  }
  pending.value = true
  try {
    const result = await props.update({ ...action, revision })
    error.value = 'error' in result
    if ('error' in result) {
      notice.value = result.error
      return false
    }
    notice.value = result.message ?? ''
    sessionRevision.value = escapeProgress(result.save).revision
    await nextTick()
    return true
  } finally {
    pending.value = false
  }
}

async function begin() {
  const quote = offer.value
  if (!quote) return
  if (!soundOff.value) audio.activate()
  if (await submit({ action: 'begin', level: quote.level, day: quote.day, offer: quote.cost }, quote.revision)) await showBoard(true)
  else offer.value = undefined
}

async function playNext(action: 'retry' | 'advance' | 'continue') {
  if (!soundOff.value) audio.activate()
  if (await submit({ action })) await showBoard(action === 'advance')
  else overlay.value = undefined
}

function selectCheckpoint() {
  if (attempt.value?.phase === 'playing') openOverlay('resume')
  else void showBoard()
}

async function resumeCheckpoint() {
  if (!soundOff.value) audio.activate()
  if (await submit({ action: 'resume' })) await showBoard()
  else stopOverlay()
}

async function exitAdventure() {
  if (await submit({ action: 'abandon' }, sessionRevision.value ?? progress.value.revision)) emit('close')
  else if (!attempt.value) emit('close')
}

function showRewards() {
  notice.value = ''
  screen.value = 'rewards'
  void focusAlert()
}

function askExchange(request: ExchangeAction) {
  exchangeQuote.value = { request, revision: progress.value.revision }
  openOverlay('exchange')
}

async function exchange() {
  const quote = exchangeQuote.value
  if (!quote) return
  const exchanged = await submit(quote.request, quote.revision)
  exchangeQuote.value = undefined
  if (exchanged) showGift()
  else stopOverlay()
}

function showGift(level?: number) {
  stageGiftLevel.value = level
  openedItems.value = undefined
  openOverlay('gift')
}

async function openGift() {
  const level = stageGiftLevel.value
  const gift = progress.value.sealedGift
  if (level === undefined && !gift) return
  const items = level !== undefined ? escapeStageGift(level) : gift ? escapeGiftItems(gift) : []
  if (!soundOff.value) audio.activate()
  if (await submit(level === undefined ? { action: 'openGift' } : { action: 'openStageGift', level })) {
    openedItems.value = items
    audio.cue('pickup')
    void focusAlert()
  }
}

async function claimEventTitle() {
  if (await submit({ action: 'eventTitle' })) stopOverlay()
}

async function abandon() {
  if (await submit({ action: 'abandon' })) showLevels()
}

async function reportOutcome() {
  if (!board.value?.outcome || sessionRevision.value === undefined || !canSubmit.value) return
  const saved = await submit({ action: 'result', outcome: board.value.outcome, seconds: seconds.value ?? 0,
    relics: board.value.picked.length }, sessionRevision.value)
  if (saved) {
    outcomeNeedsSave.value = false
    if (!playingOutcome.value) finishOutcome()
  } else if (progress.value.revision !== sessionRevision.value) {
    outcomeNeedsSave.value = false
    showLevels()
  } else outcomeNeedsSave.value = true
}

function finishOutcome() {
  board.value = undefined
  void focusAlert()
}

function apply(next: EscapeBoard) {
  const item = next.owned.find(id => !board.value?.owned.includes(id))
  board.value = next
  if (next.outcome) {
    outcomeNeedsSave.value = true
    audio.cue(next.outcome === 'clear' ? 'clear' : 'hit')
    if (!props.still && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      playingOutcome.value = true
      outcomeTimer = setTimeout(() => {
        playingOutcome.value = false
        if (!outcomeNeedsSave.value) finishOutcome()
      }, 740)
    }
    void reportOutcome()
  } else if (item) {
    pickup.value = item
    audio.cue('pickup')
    openOverlay('pickup')
  }
}

function tick() {
  const now = performance.now()
  const elapsed = Math.max(0, now - lastTick)
  lastTick = now
  if (!playing.value || document.hidden || !board.value || !room.value) return
  apply(tickEscape(room.value, board.value, board.value.elapsed + elapsed))
  if (playing.value && board.value) audio.ambient(board.value.elapsed)
}

function move(direction: EscapeDirection) {
  const now = performance.now()
  if (!playing.value || !board.value || !room.value || now - lastMove < 100) return
  lastMove = now
  fieldHint.value = board.value.cloaked ? '隐身时停留原地，再按空格可移动。' : ''
  apply(moveEscape(room.value, board.value, direction))
}

function useTool(tool: EscapeTool) {
  if (!playing.value || !board.value || !room.value) return
  const next = useEscapeTool(room.value, board.value, tool)
  if (next === board.value) {
    if (board.value.owned.includes(tool) && !board.value.used.includes(tool)) {
      fieldHint.value = board.value.cloaked ? '请先解除隐身。'
        : tool === 'stopper' ? '走到标有 S 的机关控制点再使用。' : '移到巡灯相邻的一格再使用。'
    }
    return
  }
  fieldHint.value = ''
  audio.cue('tool')
  apply(next)
}

function handleKey(event: KeyboardEvent) {
  if (!playing.value || event.altKey || event.ctrlKey || event.metaKey) return
  const direction = directionKeys[event.key as keyof typeof directionKeys]
  const key = event.code === 'Space' || event.key === ' ' ? 'Space' : event.key.toUpperCase()
  const tool = escapeTools.find(item => item.key === key)
  if (direction || tool) event.preventDefault()
  if (direction) move(direction)
  if (tool && !event.repeat) useTool(tool.id)
}
</script>

<template>
  <dialog ref="dialog" class="escape-dialog" aria-labelledby="escape-title" @cancel.prevent="close" @keydown="handleKey">
    <header class="escape-header">
      <div><span class="escape-lamp" aria-hidden="true">◈</span><h2 id="escape-title" ref="title" tabindex="-1">密室探险</h2></div>
      <span v-if="screen !== 'play'" class="escape-wallet">{{ pet.coins }} 元宝</span>
      <button type="button" class="escape-sound" :disabled="muted" :aria-pressed="!soundOff" @click="toggleAudio">{{ soundOff ? '声音关' : '声音开' }}</button>
      <button class="escape-close" type="button" aria-label="关闭密室" @click="close">×</button>
    </header>
    <div ref="content" class="escape-content" :data-still="still || undefined">
      <p v-if="block" class="escape-notice" role="status">{{ block }}</p>
      <div v-if="!ownsView" class="escape-checkpoint">
        <p role="status">{{ checkingView ? '正在检查密室使用状态…' : presenceNotice }}</p>
        <button v-if="!checkingView" type="button" @click="checkPresence">重新检查</button>
      </div>
      <p v-if="notice && overlay !== 'gift'" class="escape-notice" :data-error="error || undefined" :role="error ? 'alert' : 'status'">{{ notice }}</p>

      <section v-if="screen === 'home'" class="escape-home" :inert="!!overlay">
        <div class="escape-door" aria-hidden="true"><span>◈</span><i /><i /></div>
        <div class="escape-intro">
          <h3>巡灯密室</h3>
          <p>穿过巡灯的照射范围，找到每层出口。途中可以收集遗物，提高通关积分。</p>
          <p class="escape-progress">通关 {{ progress.cleared }} / {{ escapeRooms.length }} · 今日首关免费 {{ first.free }} 次</p>
          <p>爱情石 {{ escapeFunds(progress, 'relics') }} 颗 · 探险积分 {{ escapeFunds(progress, 'points') }}</p>
          <p v-if="progress.title" class="escape-award">已获得「{{ escapeTitle }}」</p>
          <div class="escape-actions">
            <button class="escape-primary" type="button" @click="showLevels">选择关卡</button>
            <button type="button" @click="openOverlay('rules')">游戏规则</button>
            <button type="button" @click="showRewards">{{ progress.sealedGift || unclaimedStages.length ? '奖励兑换 · 有待开礼盒' : '奖励兑换' }}</button>
            <button v-if="titleReady" type="button" :disabled="!canSubmit"
              @click="submit({ action: 'title' })">领取称号</button>
          </div>
        </div>
      </section>

      <section v-else-if="screen === 'levels'" class="escape-levels" :inert="!!overlay || !!offer">
        <div class="escape-heading"><h3 ref="alertHeading" tabindex="-1">选择关卡</h3><span>今日首关免费 {{ first.free }} 次 · 06:00 更新</span></div>
        <div v-if="attempt" class="escape-checkpoint">
          <div><strong>第 {{ attempt.level }} 关 · {{ room?.name }}</strong>
            <p v-if="attempt.phase === 'playing'">
              {{ !ownsView ? '本次探险进度已保留。' : attempt.resumed ? '本关的中断重开机会已用完，可以结束本次探险。' : '还有一次中断重开机会，从本关入口开始，沿用本次入场资格。' }}
            </p>
            <p v-else>已保存{{ attempt.phase === 'clear' ? '过关' : '失利' }}结果。</p>
          </div>
          <div class="escape-actions">
            <button class="escape-primary" type="button" :disabled="!!block || !canSubmit || (attempt.phase === 'playing' && attempt.resumed)" @click="selectCheckpoint">继续探险</button>
            <button type="button" :disabled="!canSubmit" @click="openOverlay('abandon')">结束本次</button>
          </div>
        </div>
        <div class="escape-level-grid">
          <button v-for="entry in escapeRooms" :key="entry.level" class="escape-level" type="button"
            :disabled="!!attempt || !!block || !canSubmit || entry.level > progress.cleared + 1" @click="prepare(entry.level)">
            <strong>{{ entry.name }}</strong><small>第 {{ entry.level }} 关</small>
            <small>{{ entry.seconds }} 秒</small>
            <span>{{ progress.best[entry.level - 1] ? `最高 ${progress.best[entry.level - 1]} 分` : entry.level > progress.cleared + 1 ? '待解锁' : '可挑战' }}</span>
          </button>
        </div>
        <button type="button" @click="screen = 'home'">回到入口</button>
      </section>

      <section v-else-if="screen === 'rewards'" class="escape-levels" :inert="!!overlay">
        <div class="escape-heading"><h3 ref="alertHeading" tabindex="-1">奖励兑换</h3><span>爱情石 {{ escapeFunds(progress, 'relics') }} 颗 · 可用积分 {{ escapeFunds(progress, 'points') }}</span></div>
        <div v-if="progress.sealedGift" class="escape-checkpoint">
          <div><strong>待开的密室礼盒</strong><p>打开后领取礼包内容。</p></div>
          <button class="escape-primary" type="button" @click="showGift()">查看礼盒</button>
        </div>
        <details v-if="unclaimedStages.length" class="escape-checkpoint escape-stage-gifts">
          <summary>首通礼盒 · {{ unclaimedStages.length }} 个待领取</summary>
          <div class="escape-actions">
            <button v-for="entry in unclaimedStages" :key="entry.level" type="button" @click="showGift(entry.level)">
              {{ entry.level === escapeRooms.length ? '终章礼盒' : `第 ${entry.level} 关礼盒` }}
            </button>
          </div>
        </details>
        <div class="escape-point-gifts" aria-label="积分礼盒">
          <article v-for="tier in escapePointGifts" :key="tier.points" class="escape-checkpoint escape-point-gift">
            <h4>{{ tier.points }} 分礼盒</h4>
            <ul class="escape-reward-items"><li v-for="[id, count] in tier.items" :key="id">{{ goodsById.get(id)?.name }} × {{ count }}</li></ul>
            <button type="button" :disabled="!!progress.sealedGift || !canSubmit || escapeFunds(progress, 'points') < tier.points"
              @click="askExchange({ action: 'exchangePoints', points: tier.points })">兑换 {{ tier.points }} 分礼盒</button>
          </article>
        </div>
        <div class="escape-checkpoint">
          <div><strong>神秘礼盒</strong><p>{{ mysteryPayment === 'relics' ? `需要 ${escapeMysteryStones} 颗爱情石。` : `爱情石不足 ${escapeMysteryStones} 颗，可用 ${escapeMysteryCoins} 元宝兑换。` }}</p></div>
          <button type="button" :disabled="!!progress.sealedGift || !canSubmit || (mysteryPayment === 'coins' && pet.coins < escapeMysteryCoins)"
            @click="askExchange({ action: 'exchangeMystery', payment: mysteryPayment })">兑换神秘礼盒</button>
        </div>
        <div class="escape-checkpoint">
          <div><strong>{{ escapeEventTitle }}</strong><p>北京时间 8 月 27 日开放。花费 {{ escapeEventStones }} 颗爱情石，每个存档限领一次。</p></div>
          <button type="button" :disabled="!eventReady || !canSubmit" @click="openOverlay('event')">{{ progress.eventTitle ? '已领取' : '领取活动称号' }}</button>
        </div>
        <div class="escape-checkpoint">
          <div><strong>{{ escapeTitle }}</strong><p>累计收录 {{ relics }} / {{ escapeTitleGoal }} 颗爱情石</p></div>
          <button type="button" :disabled="!titleReady || !canSubmit" @click="submit({ action: 'title' })">{{ progress.title ? '已领取' : '领取称号' }}</button>
        </div>
        <button type="button" @click="screen = 'home'">回到入口</button>
      </section>

      <section v-else-if="room && attempt" class="escape-play" :inert="!!overlay">
        <div class="escape-heading"><h3>第 {{ room.level }} 关 · {{ room.name }}</h3><button type="button" @click="close">离开关卡</button></div>
        <div class="escape-hud">
          <span>时间 <strong>{{ seconds === undefined ? '—' : `${seconds} 秒` }}</strong></span>
          <span>积分 <strong>{{ attempt.score + (board?.picked.length ?? 0) * 25 }}</strong></span>
          <span>体力 <strong>{{ attempt.health }} / {{ escapeHealth }}</strong></span>
        </div>
        <template v-if="board">
          <div class="escape-board" ref="map" tabindex="0" role="img" :data-outcome="playingOutcome ? board.outcome === 'clear' ? 'clear' : 'hit' : undefined"
            :aria-label="`${room.name}地图，出口在${Math.floor(room.exit / room.width) + 1}行${room.exit % room.width + 1}列，当前位置${Math.floor(board.position / room.width) + 1}行${board.position % room.width + 1}列`"
            :style="{ '--room-columns': room.width }">
            <span v-for="(cell, index) in room.cells" :key="index" class="escape-tile" :data-cell="cell"
              :data-light="lighting?.lamps.get(index)" :data-guard="lighting?.guards.has(index) || undefined"
              :data-laser="board.used.includes('lens') && room.lasers.includes(index) ? (escapeRayActive(room, index, board.elapsed) ? 'active' : 'idle') : undefined"
              :data-stop="index === room.stopControl && !board.used.includes('stopper') || undefined"
              :data-player="board.position === index || undefined" aria-hidden="true">
              <span v-for="light in lighting?.lights.get(index)" :key="light.id" class="escape-beam" :data-light-color="light.type"
                :data-direction="light.direction" :data-stopped="light.stopped || undefined" :data-distance="light.distance" />
              <i v-if="board.position === index && !lighting?.guards.has(index)" :key="`${index}-${board.direction}`" class="escape-marker" :data-cloaked="board.cloaked || undefined"
                :data-direction="board.direction">{{ board.cloaked ? '◒' : '▴' }}</i>
              <span v-else-if="lighting?.guards.has(index)" class="escape-sentries">
                <i v-for="guard in lighting.guards.get(index)" :key="guard.id" class="escape-sentry" :data-guard-color="guard.type"
                  :data-direction="guard.direction" :data-aimed="guardTarget === guard.id || undefined" :data-stopped="guard.stopped || undefined"><span>▲</span></i>
              </span>
              <i v-else-if="cell === 'E'" class="escape-exit">出口</i>
              <i v-else-if="cell === 'S'">入口</i>
              <i v-else-if="cell === 'R' && !board.picked.includes(index)" class="escape-relic">◆</i>
              <i v-else-if="room.items.some(item => item.tile === index && !board?.owned.includes(item.id))" class="escape-item">◇</i>
              <i v-else-if="index === room.stopControl && !board.used.includes('stopper')" class="escape-stop">S</i>
            </span>
            <div v-if="playingOutcome" class="escape-board-callout">
              <ClassicEscapeAvatar :skin="pet.egg" :stage="petStage" :result="board.outcome === 'clear' ? 'clear' : 'hit'" :animate="!still" />
              <strong>{{ board.outcome === 'clear' ? '出口开启' : '失去 1 点体力' }}</strong>
            </div>
          </div>
          <div class="escape-controls">
            <div class="escape-tools" aria-label="道具">
              <button v-for="item in escapeTools" :key="item.id" :disabled="!playing || !board.owned.includes(item.id) || board.used.includes(item.id)" type="button"
                :aria-keyshortcuts="item.key" @click="useTool(item.id)">
                <strong>{{ item.icon }} {{ item.name }} <kbd>{{ item.label }}</kbd></strong>
                <small>{{ board.used.includes(item.id) ? '已使用' : item.id === 'cloak' && board.cloaked ? '隐身中 · 原地躲避' : board.owned.includes(item.id) ? '可使用' : room.items.some(pick => pick.id === item.id) ? '待拾取' : '本关无需此道具' }}</small>
              </button>
            </div>
            <div class="escape-directions" aria-label="移动">
              <button v-for="direction in escapeDirections" :key="direction" :disabled="!playing" type="button"
                :aria-label="directionLabels[direction][1]" @click="move(direction)">{{ directionLabels[direction][0] }}</button>
            </div>
          </div>
          <p v-if="fieldHint" class="escape-field-hint" role="status">{{ fieldHint }}</p>
          <button v-if="outcomeNeedsSave" type="button" :disabled="!canSubmit || playingOutcome" @click="reportOutcome">{{ pending || playingOutcome ? '正在结算' : '重新保存结果' }}</button>
          <button v-else type="button" :disabled="!playing" @click="openOverlay('pause')">暂停</button>
        </template>
        <section v-else-if="attempt.phase === 'hit'" class="escape-result">
          <ClassicEscapeAvatar :skin="pet.egg" :stage="petStage" result="hit" :animate="false" />
          <h3 ref="alertHeading" tabindex="-1">{{ reasons[attempt.reason ?? 'caught'] }}</h3>
          <p>{{ attempt.health ? `消耗 1 点体力，剩余 ${attempt.health} 点。` : `体力耗尽，可以续关恢复至 ${escapeHealth} 点。` }}</p>
          <div class="escape-actions">
            <button v-if="attempt.health" class="escape-primary" type="button" :disabled="!!block || !canSubmit" @click="playNext('retry')">重试本关</button>
            <button v-else class="escape-primary" type="button" :disabled="!!block || !canSubmit || pet.coins < escapeContinueCost"
              @click="openOverlay('continue')">续关 · {{ escapeContinueCost }} 元宝</button>
            <button type="button" @click="showLevels">返回关卡</button>
          </div>
        </section>
        <section v-else-if="attempt.phase === 'clear'" class="escape-result">
          <ClassicEscapeAvatar :skin="pet.egg" :stage="petStage" result="clear" :animate="false" />
          <h3 ref="alertHeading" tabindex="-1">{{ room.level === escapeRooms.length ? '已经抵达最深处' : '通关成功' }}</h3>
          <p>本关获得 {{ attempt.lastScore }} 分 · 最高 {{ progress.best[room.level - 1] }} 分 · 爱情石 {{ escapeFunds(progress, 'relics') }} 颗</p>
          <div class="escape-actions">
            <button v-if="escapeStageGiftReady(progress, room.level)" class="escape-primary" type="button" @click="showGift(room.level)">
              {{ room.level === escapeRooms.length ? '领取终章礼盒' : '领取首通礼盒' }}
            </button>
            <button v-if="room.level < escapeRooms.length" :disabled="!!block || !canSubmit" @click="playNext('advance')">进入下一关</button>
            <button v-if="titleReady" type="button" :disabled="!canSubmit" @click="submit({ action: 'title' })">领取称号</button>
            <button type="button" :disabled="!canSubmit" @click="abandon">返回关卡</button>
          </div>
        </section>
      </section>

      <section v-if="offer" class="escape-prompt" role="group" aria-label="入场确认">
        <h3 ref="promptHeading" tabindex="-1">第 {{ offer.level }} 关 · {{ escapeRooms[offer.level - 1]?.name }}</h3>
        <p>{{ offer.cost ? `入场费用 ${offer.cost} 元宝` : '使用一次今日免费机会' }}，从 {{ escapeHealth }} 点体力开始。</p>
        <div class="escape-actions">
          <button class="escape-primary" type="button" :disabled="!!block || !canSubmit || pet.coins < offer.cost" @click="begin">确认入场</button>
          <button type="button" @click="offer = undefined">取消</button>
        </div>
      </section>

      <section v-if="overlay" class="escape-prompt" role="group" aria-label="密室操作">
        <template v-if="overlay === 'rules'">
          <h3 ref="promptHeading" tabindex="-1">游戏规则</h3>
          <ul>
            <li>用方向键或画面下方的按钮移动。走到出口通关，沿途拾取的爱情石计入本关成绩。</li>
            <li>道具在关内拾取。空格切换隐身，可原地避开白光和机关射线。黄光和巡灯本体仍需避开。</li>
            <li>A 近身击退一盏巡灯。在标有 S 的机关控制点使用定身按钮，可定住同组巡灯 20 秒。D 显出机关射线。三件道具各用一次。</li>
            <li>前 3 关 60 秒，第 4–6 关 120 秒，第 7–10 关 180 秒。关前提示和拾取说明期间暂停计时。</li>
            <li>每次被发现或超时扣 1 点体力，可以重试本关。体力耗尽后可以用元宝续关。</li>
            <li>普通用户每天首关免费一次，粉钻两次。通过一关后，继续深入无需另付入场费用。</li>
            <li>每次通关都能累计积分。爱情石按各关最高收集数量增加，积分和爱情石可分别兑换礼盒。</li>
            <li>首次通关有专属礼盒，可以在结算页领取，也可以稍后到兑换台打开。</li>
          </ul>
          <button type="button" @click="stopOverlay">关闭规则</button>
        </template>
        <template v-else-if="overlay === 'tip' && room">
          <h3 ref="promptHeading" tabindex="-1">第 {{ room.level }} 关 · {{ room.name }}</h3>
          <p>本关 {{ room.seconds }} 秒。绕开光束，前往出口。{{ room.items.length ? '经过 ◇ 可以拾取本关道具。' : '留意巡灯照向转动的方向。' }}</p>
          <button class="escape-primary" type="button" @click="stopOverlay(); audio.cue('enter')">开始本关</button>
        </template>
        <template v-else-if="overlay === 'pickup' && pickupTool">
          <h3 ref="promptHeading" tabindex="-1">拾取{{ pickupTool.name }}</h3>
          <p>{{ pickupTool.label }} · {{ pickupTool.detail }}</p>
          <button class="escape-primary" type="button" @click="stopOverlay">返回游戏</button>
        </template>
        <template v-else-if="overlay === 'exchange' && exchangeQuote">
          <h3 ref="promptHeading" tabindex="-1">确认兑换</h3>
          <p>使用 {{ exchangePrice }}，兑换一个{{ exchangeQuote.request.action === 'exchangePoints' ? '积分礼盒' : '神秘礼盒' }}。</p>
          <p v-if="exchangeQuote.request.action === 'exchangeMystery' && exchangeQuote.request.payment === 'relics' && escapeMysteryBlocksTitle(progress)"
            class="escape-notice" data-error role="status">本次兑换后，即使收齐所有爱情石，也无法攒够领取「{{ escapeEventTitle }}」所需的 {{ escapeEventStones }} 颗。取消可保留领取机会。</p>
          <div class="escape-actions">
            <button class="escape-primary" type="button" :disabled="!canSubmit || !!progress.sealedGift" @click="exchange">确认兑换</button>
            <button type="button" @click="stopOverlay">取消</button>
          </div>
        </template>
        <template v-else-if="overlay === 'gift'">
          <h3 ref="promptHeading" tabindex="-1">{{ openedItems ? '礼盒已打开' : giftName }}</h3>
          <div class="escape-gift" :data-opened="!!openedItems || undefined" aria-hidden="true"><span>◆</span></div>
          <template v-if="openedItems">
            <p role="status">奖励已放进背包。</p>
            <ul class="escape-reward-items"><li v-for="[id, count] in openedItems" :key="id">{{ goodsById.get(id)?.name }} × {{ count }}</li></ul>
          </template>
          <p v-else-if="giftAvailable">礼盒已保存，可以稍后打开。</p>
          <p v-else>当前没有待开的礼盒。</p>
          <p v-if="error && notice" class="escape-notice" data-error role="alert">{{ notice }}</p>
          <div class="escape-actions">
            <button v-if="!openedItems && giftAvailable" class="escape-primary" type="button" :disabled="!canSubmit" @click="openGift">打开礼盒</button>
            <button type="button" @click="stopOverlay">{{ openedItems || !giftAvailable ? '完成' : '稍后打开' }}</button>
          </div>
        </template>
        <template v-else-if="overlay === 'event'">
          <h3 ref="promptHeading" tabindex="-1">领取{{ escapeEventTitle }}</h3>
          <p>交出 {{ escapeEventStones }} 颗爱情石，称号会记在企鹅档案上。</p>
          <div class="escape-actions">
            <button class="escape-primary" type="button" :disabled="!eventReady || !canSubmit" @click="claimEventTitle">确认领取</button>
            <button type="button" @click="stopOverlay">取消</button>
          </div>
        </template>
        <template v-else>
          <h3 ref="promptHeading" tabindex="-1">{{ overlay === 'pause' ? '已暂停' : overlay === 'continue' ? '确认续关' : overlay === 'exit' ? '返回小屋？' : overlay === 'resume' ? '恢复中断的探险' : '结束本次探险？' }}</h3>
          <p v-if="overlay === 'exit'">主动退出会结束本次挑战。未通关的收集品不会结算，已解锁关卡和已到账积分会保留。</p>
          <p v-if="overlay === 'resume'">使用本关唯一一次中断重开机会，从第 {{ attempt?.level }} 关入口开始，保留剩余体力和已结算积分。</p>
          <p v-if="overlay === 'abandon'">清除本次探险进度，已解锁关卡和最高分会保留。</p>
          <p v-if="overlay === 'continue'">支付 {{ escapeContinueCost }} 元宝，恢复全部 {{ escapeHealth }} 点体力并重试本关。</p>
          <div class="escape-actions">
            <button v-if="overlay === 'pause'" class="escape-primary" type="button" :disabled="!!block" @click="stopOverlay">继续本关</button>
            <button v-else-if="overlay === 'exit'" class="escape-primary" type="button" :disabled="!canSubmit" @click="exitAdventure">退出探险</button>
            <button v-else-if="overlay === 'resume'" class="escape-primary" type="button" :disabled="!!block || !canSubmit" @click="resumeCheckpoint">重开本关</button>
            <button v-else-if="overlay === 'continue'" class="escape-primary" type="button" :disabled="!!block || !canSubmit || pet.coins < escapeContinueCost" @click="playNext('continue')">确认续关</button>
            <button v-else class="escape-primary" type="button" :disabled="!canSubmit" @click="abandon">确认结束</button>
            <button v-if="overlay !== 'pause'" type="button" @click="stopOverlay">取消</button>
          </div>
        </template>
      </section>
    </div>
  </dialog>
</template>

<style scoped>
.escape-dialog { padding: 0; width: min(940px, calc(100vw - 24px)); max-height: calc(100dvh - 24px); border-radius: 14px; border: 1px solid #626b72; background: #252930; color: #f7edd7; box-shadow: 0 25px 80px #0a0a16aa; }
.escape-dialog[open] { display: flex; flex-direction: column; overflow: hidden; }
.escape-dialog::backdrop { background: #14141bd1; }
.escape-dialog button { background: #353b47; color: #f9ecd1; border: 1px solid #707482; border-radius: 7px; font: inherit; padding: 7px 12px; min-height: 38px; cursor: pointer; }
.escape-dialog button:disabled { opacity: .57; cursor: default; }
.escape-dialog .escape-primary { background: #edbf74; border-color: #eac882; color: #261b22; font-weight: 650; }
.escape-dialog :focus-visible { outline: 2px solid #fad889; outline-offset: 2px; }
.escape-header { display: flex; align-items: center; gap: 16px; flex-shrink: 0; padding: 12px 18px; border-bottom: 1px solid #656479; background: #34303e; }
.escape-header > div { display: flex; align-items: center; gap: 10px; margin-right: auto; }
.escape-header h2, .escape-content h3, .escape-content p { margin: 0; }
.escape-header h2 { font-size: 20px; }
.escape-header .escape-close { padding: 0; width: 38px; font-size: 22px; }
.escape-lamp, .escape-award, .escape-relic { color: #f6ca7f; }
.escape-wallet { white-space: nowrap; font-size: 14px; }
.escape-content { position: relative; min-height: 0; overflow: auto; overscroll-behavior: contain; padding: 16px; display: grid; gap: 14px; }
.escape-home { display: grid; grid-template-columns: minmax(130px, .8fr) 1.3fr; gap: 22px; align-items: center; padding: clamp(10px, 3vw, 34px); border-radius: 10px; background: radial-gradient(ellipse at 22% 89%, #534151, transparent 59%), #262833; }
.escape-door { display: grid; place-items: center; position: relative; aspect-ratio: .83; max-height: 275px; background: radial-gradient(ellipse at 50% 38%, #172c3c, #222037 80%); border: 8px double #a48b70; border-radius: 51% 51% 9px 9px / 36% 36% 9px 9px; box-shadow: inset 0 0 0 9px #4d4457, inset 0 -20px #3d3546; }
.escape-door span { display: grid; place-items: center; width: 45%; aspect-ratio: 1; border-radius: 50%; border: 1px solid #b59470; font-size: clamp(25px, 5vw, 55px); color: #e1a969; box-shadow: 0 0 35px #d98f5844; }
.escape-door i { position: absolute; top: 58%; left: 12%; width: 7px; height: 19px; background: #f7cf88; border-radius: 50%; box-shadow: 0 0 18px 6px #e2946b; }
.escape-door i:last-child { left: auto; right: 12%; }
.escape-intro, .escape-levels, .escape-play, .escape-result { display: grid; gap: 12px; align-content: start; }
.escape-intro h3 { font-size: clamp(26px, 4vw, 49px); line-height: 1; }
.escape-intro p { max-width: 34ch; color: #e1d7cd; }
.escape-intro .escape-progress { color: #f4cc8f; font-size: 14px; }
.escape-actions { display: flex; flex-wrap: wrap; gap: 7px; }
.escape-checkpoint, .escape-prompt, .escape-result, .escape-notice { background: #37313d; border: 1px solid #6d6171; border-radius: 8px; padding: 12px; }
.escape-checkpoint { display: flex; justify-content: space-between; flex-wrap: wrap; align-items: center; gap: 12px; }
.escape-checkpoint p, .escape-level span { color: #e3dbe1; font-size: 13px; }
.escape-heading, .escape-hud { display: flex; flex-wrap: wrap; gap: 9px 12px; justify-content: space-between; align-items: center; }
.escape-heading span { color: #ebca9c; font-size: 13px; }
.escape-point-gifts { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(200px, 100%), 1fr)); gap: 8px; }
.escape-point-gift { display: grid; align-content: start; align-items: start; grid-template-rows: auto 1fr auto; }
.escape-point-gift h4 { color: #f5d498; margin: 0; }
.escape-reward-items { display: grid; gap: 3px; margin: 0; padding-left: 19px; font-size: 13px; color: #eee6db; }
.escape-stage-gifts summary { cursor: pointer; }
.escape-stage-gifts[open] .escape-actions { margin-top: 12px; }
.escape-level-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; }
.escape-dialog .escape-level { display: grid; text-align: left; gap: 4px; padding: 11px; background: linear-gradient(150deg, #3e3c4a, #2c3641); }
.escape-level small { color: #f2c984; }
.escape-levels > button, .escape-play > button { justify-self: start; }
.escape-hud span { background: #303641; flex: 1; border: 1px solid #5d6673; border-radius: 6px; padding: 7px 11px; white-space: nowrap; }
.escape-hud strong { color: #f9ce8f; }
.escape-board { display: grid; position: relative; overflow: hidden; grid-template-columns: repeat(var(--room-columns), minmax(0, 1fr)); gap: 2px; background: #20202a; border: 1px solid #626475; padding: 6px; border-radius: 8px; }
.escape-tile { display: grid; place-items: center; position: relative; isolation: isolate; overflow: hidden; min-width: 0; height: clamp(17px, min(5.3dvh, 7.4vw), 48px); border-radius: 4px; background: linear-gradient(155deg, #4a4d57, #363e49); color: #f4e9d4; font-size: clamp(9px, 1.75vw, 14px); }
.escape-tile[data-cell='#'] { background: linear-gradient(145deg, #2c2735 0 47%, #282334 48% 60%, #322c41 61%); box-shadow: inset 0 0 0 1px #454054; }
.escape-tile[data-cell='E'] { background: #2e6358; box-shadow: inset 0 0 0 1px #7bb9a6; }
.escape-tile[data-light='white'] { background: #697886; }
.escape-tile[data-light='amber'] { background: #826343; }
.escape-beam { position: absolute; inset: 0; z-index: -1; --beam: #ecfaffd9; --beam-angle: 0deg; background: linear-gradient(var(--beam-angle), transparent 12%, var(--beam) 42% 58%, transparent 89%); opacity: .84; }
.escape-beam[data-light-color='amber'] { --beam: #ffd480d9; }
.escape-beam[data-direction='left'], .escape-beam[data-direction='right'] { --beam-angle: 90deg; }
.escape-beam[data-distance='2'], .escape-beam[data-distance='3'] { opacity: .55; }
.escape-beam[data-stopped] { border: 1px dashed var(--beam); }
.escape-tile[data-guard] { background: #665150; }
.escape-tile[data-stop] { outline: 1px dashed #9af3d4; outline-offset: -2px; }
.escape-tile[data-laser='idle'] { box-shadow: inset 0 0 0 1px #ac7385; }
.escape-tile[data-laser='active'] { box-shadow: inset 0 0 0 2px #ed6880; background-image: repeating-linear-gradient(45deg, #6a3342 0 6px, #3a414b 6px 12px); }
.escape-tile i { font-style: normal; }
.escape-marker { display: grid; place-items: center; border-radius: 50%; width: 68%; height: 82%; }
.escape-marker { background: #7be2d1; color: #154441; border: 1px solid #b5f8e8; box-shadow: 0 0 9px #29d7ba44; }
.escape-marker[data-cloaked] { background: #98a6e0; color: #24295a; border-color: #c5cdf5; }
.escape-marker[data-direction='right']:not([data-cloaked]) { rotate: 90deg; }
.escape-marker[data-direction='down']:not([data-cloaked]) { rotate: 180deg; }
.escape-marker[data-direction='left']:not([data-cloaked]) { rotate: 270deg; }
.escape-sentries { display: flex; align-items: center; justify-content: center; gap: 2px; width: 100%; }
.escape-sentry { display: grid; place-items: center; width: clamp(10px, 2vw, 22px); aspect-ratio: 1; line-height: 1; border-radius: 50%; background: #1d2634; color: #fff8ed; }
.escape-sentry[data-guard-color='amber'] { color: #ffd476; }
.escape-sentry[data-direction='right'] span { rotate: 90deg; }
.escape-sentry[data-direction='down'] span { rotate: 180deg; }
.escape-sentry[data-direction='left'] span { rotate: 270deg; }
.escape-sentry[data-stopped] { box-shadow: inset 0 0 0 1px #92f1ff; }
.escape-sentry[data-aimed] { outline: 1px solid #a2ecf8; }
.escape-stop { color: #9af3d4; font-weight: 700; }
.escape-item { color: #bbdbff; font-weight: 700; }
.escape-field-hint { color: #d7e8ef; }
.escape-board-callout { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: 8px; font-size: clamp(17px, 4vw, 30px); color: #fff4ce; text-shadow: 0 1px 8px #21212a; background: #4c254b88; }
.escape-board[data-outcome='clear'] .escape-board-callout { background: #2d6c5599; }
.escape-content:not([data-still]) .escape-board-callout { animation: escape-appears .3s ease-out; }
.escape-gift { position: relative; display: grid; place-items: center; width: 64px; height: 46px; margin: 9px 0 4px; border: 2px solid #efca99; border-radius: 5px; background: linear-gradient(90deg, #775278 39%, #edc48d 40% 60%, #775278 61%); color: transparent; }
.escape-gift::before { content: ''; position: absolute; inset: -8px -5px auto; height: 13px; border: 2px solid #efca99; border-radius: 4px; background: #946d8c; }
.escape-gift[data-opened] { color: #ffe9a2; background: #544053; }
.escape-gift[data-opened]::before { transform: translate(8px, -9px) rotate(14deg); }
.escape-content:not([data-still]) .escape-gift[data-opened] span { animation: escape-appears .4s ease-out, escape-step .3s ease-out; }
.escape-content:not([data-still]) .escape-gift::before { transition: transform .25s ease-out; }
.escape-content:not([data-still]) .escape-marker:not([data-cloaked]) { animation: escape-step .13s ease-out; }
.escape-content:not([data-still]) .escape-tile { transition: background-color .12s ease-out; }
@keyframes escape-appears { from { opacity: .18; } to { opacity: 1; } }
@keyframes escape-step { from { scale: .80; } to { scale: 1; } }
@media (prefers-reduced-motion: reduce) {
  .escape-content .escape-tile { transition: none; }
  .escape-content .escape-marker, .escape-content .escape-board-callout,
  .escape-content:not([data-still]) .escape-gift[data-opened] span { animation: none; }
  .escape-content:not([data-still]) .escape-gift::before { transition: none; }
}
.escape-controls, .escape-tools, .escape-directions { display: flex; gap: 7px; flex-wrap: wrap; }
.escape-controls { justify-content: space-between; align-items: center; }
.escape-tools button { display: grid; gap: 2px; text-align: left; }
.escape-tools small { color: #e5d0c9; font-size: 12px; }
.escape-tools kbd { font-size: 12px; color: #eac07c; }
.escape-directions button { min-width: 38px; padding: 5px; }
.escape-prompt { position: sticky; display: grid; gap: 10px; bottom: 0; z-index: 1; box-shadow: 0 0 0 100vmax #14141a55, 0 6px 25px #171520; }
.escape-prompt ul { margin: 0; padding-left: 22px; }
.escape-prompt li + li { margin-top: 5px; }
.escape-notice[data-error] { background: #502d35; }
@media (max-width: 570px) {
  .escape-content { padding: 9px; }
  .escape-home { grid-template-columns: 1fr; }
  .escape-door { max-height: 145px; justify-self: center; width: 140px; }
  .escape-level-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .escape-hud span { padding: 5px; text-align: center; font-size: 13px; }
  .escape-board { padding: 3px; gap: 1px; }
}
</style>
