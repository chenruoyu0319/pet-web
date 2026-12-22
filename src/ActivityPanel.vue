<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { accountApi, ApiError, keepPending, type ActivityKind, type ActivityStatus, type InventoryItem } from './account-api'
import { pendingOperation } from './pending-operation'
import TravelJournal from './TravelJournal.vue'
import TravelMap from './TravelMap.vue'

const props = defineProps<{
  userId: string
  walletRevision: number
  activityRevision: number
  level: number
  inventory: InventoryItem[]
  claimDisabled: boolean
  claimActivity: (id: string, kind: ActivityKind) => Promise<ActivityStatus>
}>()
const emit = defineEmits<{ rewardReady: [ActivityKind | undefined] }>()
const offers = {
  work: { label: '打工', duration: 5, reward: '6 元宝', claim: '领取元宝' },
  study: { label: '学习', duration: 8, reward: '4 成长点', claim: '领取成长点' },
  travel: { label: '旅行', duration: 12, reward: '旅行明信片', claim: '领取纪念品' },
  rest: { label: '休息', duration: 5, reward: '恢复心情', claim: '结束休息' },
} as const
const status = ref<ActivityStatus>()
const error = ref('')
const busy = ref(false)
const countdown = ref(0)
let timer: number | undefined
let localDeadline = 0
let refreshAfter = 0
const startReceipt = pendingOperation<{ id: string; kind: ActivityKind; destination?: string; program?: 'plaza_shift' }>(props.userId, 'activity-start')
const claimReceipt = pendingOperation<{ id: string; kind: ActivityKind }>(props.userId, 'activity-claim')
const pendingStart = ref(startReceipt.read())
const pendingClaim = ref(claimReceipt.read())
const selectedDestination = ref('park')
const journalPanel = ref<InstanceType<typeof TravelJournal>>()
const destinations = computed(() => status.value?.destinations ?? [])
const travelOffer = computed(() => destinations.value.find(option => option.code === selectedDestination.value))
const travelLocked = computed(() => travelOffer.value?.unlock?.unlocked === false)
const collection = computed(() => destinations.value.map(option => ({
  ...option,
  quantity: props.inventory.find(item => item.itemCode === option.itemCode)?.quantity ?? 0,
})))
let disposed = false
let refreshRequested = false

const activity = computed(() => {
  const run = status.value?.run
  if (!run) return
  const offer = run.program === 'plaza_shift' ? { ...offers.work, label: '广场值班' } : offers[run.kind]
  const destination = destinations.value.find(option => option.itemCode === run.souvenirItemCode)
  const duration = Math.max(1, (Date.parse(run.finishesAt) - Date.parse(run.startedAt)) / 1000)
  const reward = run.kind === 'work' ? `${run.reward} 元宝`
    : run.kind === 'study' ? `${run.growthReward} 成长点` : destination?.itemName ?? offer.reward
  return { ...offer, kind: run.kind, destination, duration, reward, elapsed: Math.max(0, duration - countdown.value) }
})

function apply(next: ActivityStatus) {
  if (disposed) return
  status.value = next
  emit('rewardReady', next.status === 'ready' ? next.run?.kind : undefined)
  if (next.run && next.run.id === pendingStart.value?.id) {
    pendingStart.value = undefined
    startReceipt.write()
  }
  localDeadline = next.run && next.status === 'running'
    ? performance.now() + Math.max(0, Date.parse(next.run.finishesAt) - Date.parse(next.serverTime)) : 0
  tick()
}

async function perform(operation: () => Promise<ActivityStatus>) {
  if (busy.value || disposed) return
  busy.value = true
  error.value = ''
  try {
    apply(await operation())
  } catch (failure) {
    if (!disposed) error.value = failure instanceof ApiError ? failure.message : '暂时无法同步活动进度，稍后再试'
  } finally {
    if (!disposed) {
      busy.value = false
      if (refreshRequested) {
        refreshRequested = false
        refresh()
      }
    }
  }
}

function refresh() {
  if (busy.value) {
    refreshRequested = true
    return
  }
  refreshAfter = performance.now() + 5000
  void perform(accountApi.activities)
}

function tick() {
  countdown.value = Math.max(0, Math.ceil((localDeadline - performance.now()) / 1000))
  if (status.value?.status === 'running' && countdown.value === 0 && performance.now() >= refreshAfter && !busy.value) {
    refresh()
  }
}

function start(kind: ActivityKind, program?: 'plaza_shift') {
  void perform(async () => {
    const destination = kind === 'travel' ? travelOffer.value?.code : undefined
    const pending = pendingStart.value ?? { id: crypto.randomUUID(), kind, destination, program }
    pendingStart.value = pending
    startReceipt.write(pending)
    try {
      const next = await accountApi.startActivity(pending.kind, pending.id, pending.destination, pending.program)
      pendingStart.value = undefined
      startReceipt.write()
      return next
    } catch (failure) {
      if (!keepPending(failure)) {
        pendingStart.value = undefined
        startReceipt.write()
        if (failure instanceof ApiError && (failure.code === 'ACTIVITY_PENDING' || failure.code === 'DESTINATION_LOCKED')) refreshRequested = true
      }
      throw failure
    }
  })
}

function claim() {
  const run = pendingClaim.value ?? status.value?.run
  if (!run || props.claimDisabled) return
  return perform(async () => {
    const recovering = Boolean(pendingClaim.value)
    const receipt = { id: run.id, kind: run.kind }
    pendingClaim.value = receipt
    claimReceipt.write(receipt)
    try {
      const result = await props.claimActivity(run.id, run.kind)
      const current = recovering ? await accountApi.activities() : result
      pendingClaim.value = undefined
      claimReceipt.write()
      return current
    } catch (failure) {
      if (!keepPending(failure)) {
        pendingClaim.value = undefined
        claimReceipt.write()
      }
      throw failure
    }
  })
}

const homeClaimAvailable = computed(() => !busy.value && !props.claimDisabled
  && (Boolean(pendingClaim.value) || status.value?.status === 'ready'))

async function claimFromHome() {
  if (!homeClaimAvailable.value) return ''
  await claim()
  if (error.value) return error.value
  return '活动结果已确认'
}

const resting = computed(() => status.value?.run?.kind === 'rest'
  && (status.value.status === 'running' || status.value.status === 'ready'))

const runId = computed(() => status.value?.run?.id)
const runningKind = computed(() => status.value?.status === 'running' ? status.value.run?.kind : undefined)

function retryStart() {
  if (pendingStart.value) start(pendingStart.value.kind)
}

function chooseMapDestination(code: string) {
  selectedDestination.value = code
  document.getElementById('pet-travel-destination')?.focus()
}

defineExpose({ homeClaimAvailable, homeClaimPending: pendingClaim, claimFromHome, resting, runId, runningKind,
  homeStartPending: pendingStart, homeStartBusy: busy, retryStart })

watch(() => props.walletRevision, refresh)
watch(() => props.level, refresh)

onMounted(() => {
  refresh()
  timer = window.setInterval(tick, 1000)
  window.addEventListener('focus', refresh)
  window.addEventListener('online', refresh)
})

onUnmounted(() => {
  disposed = true
  window.clearInterval(timer)
  window.removeEventListener('focus', refresh)
  window.removeEventListener('online', refresh)
})
</script>

<template>
  <section id="pet-activities" class="activities" aria-label="宠物活动" tabindex="-1">
    <header>
      <h2>宠物活动</h2>
      <span>元宝 <output aria-label="元宝余额">{{ status?.balance ?? 0 }}</output></span>
    </header>
    <p v-if="error" role="alert">{{ error }}</p>
    <div v-if="pendingStart && !busy">
      <p role="status">{{ offers[pendingStart.kind].label }}的开局结果待确认。</p>
      <button type="button" :disabled="claimDisabled" @click="start(pendingStart.kind)">确认上次活动</button>
    </div>
    <div v-if="pendingClaim && !busy">
      <p role="status">{{ offers[pendingClaim.kind].label }}的领取结果待确认。</p>
      <button type="button" :disabled="claimDisabled" @click="claim">确认上次领取</button>
    </div>
    <p v-if="!status && busy">载入活动进度…</p>
    <button v-else-if="!status" type="button" @click="refresh">重新载入</button>
    <template v-else>
      <template v-if="activity">
        <p v-if="status.status === 'running'" :aria-label="activity.label + '状态'">
          正在{{ activity.label }}，剩余 {{ Math.floor(countdown / 60) }} 分 {{ countdown % 60 }} 秒
        </p>
        <p v-else-if="status.status === 'ready'" :aria-label="activity.label + '状态'">
          {{ activity.kind === 'rest' ? '休息完成，可以叫醒企鹅。' : `${activity.label}完成，可以领取 ${activity.reward}。` }}
        </p>
        <p v-else-if="status.status === 'claimed'" :aria-label="activity.label + '状态'">
          {{ activity.kind === 'rest' ? '企鹅睡醒了，心情变好了。' : `已领取 ${activity.reward}。` }}
        </p>
        <p v-if="activity.destination">目的地 {{ activity.destination.label }}</p>
        <progress v-if="status.status === 'running'" :aria-label="activity.label + '进度'"
          :value="activity.elapsed" :max="activity.duration" />
        <button v-else-if="status.status === 'ready' && !pendingClaim" type="button" :disabled="busy || claimDisabled" @click="claim">
          {{ activity.claim }}
        </button>
      </template>
      <template v-if="status.status === 'idle' || status.status === 'claimed'">
        <p>一次可开启一项活动。关掉网页也会继续计时。</p>
        <ul class="offers">
          <li v-for="(offer, kind) in offers" :key="kind">
            <label v-if="kind === 'travel' && travelOffer">
              旅行目的地
              <select id="pet-travel-destination" v-model="selectedDestination" :disabled="busy || Boolean(pendingStart)">
                <option v-for="option in destinations" :key="option.code" :value="option.code">
                  {{ option.label }}{{ option.unlock?.unlocked === false ? '（未解锁）' : '' }}
                </option>
              </select>
            </label>
            <span v-if="kind === 'travel' && travelOffer">{{ travelOffer.durationSeconds / 60 }} 分钟 · {{ travelOffer.itemName }}</span>
            <span v-else>{{ offer.duration }} 分钟 · {{ offer.reward }}</span>
            <small v-if="kind === 'travel' && travelLocked && travelOffer?.unlock" aria-label="旅行解锁条件">
              {{ travelOffer.unlock.requirement }}（{{ travelOffer.unlock.progress }}/{{ travelOffer.unlock.target }}）
            </small>
            <button type="button" :disabled="busy || claimDisabled || Boolean(pendingStart || pendingClaim) || (kind === 'travel' && travelLocked)"
              @click="start(kind)">
              开始{{ offer.label }}
            </button>
          </li>
        </ul>
      </template>
      <section v-if="status.training" class="training" aria-label="学习与岗位">
        <h3>小屋值班课</h3>
        <p>已修 {{ status.training.completedLessons }}/{{ status.training.requiredLessons }} 课。每次学习并领取结果后计一课。</p>
        <p>广场值班 · {{ status.training.shiftDurationSeconds / 60 }} 分钟 · {{ status.training.shiftReward }} 元宝</p>
        <button type="button"
          :disabled="busy || claimDisabled || Boolean(pendingStart || pendingClaim) || status.status === 'running'
            || status.status === 'ready' || status.training.completedLessons < status.training.requiredLessons"
          @click="start('work', 'plaza_shift')">开始广场值班</button>
      </section>
      <details v-if="collection.length" class="travel-album">
        <summary>旅行图册 · 已收藏 {{ collection.filter(item => item.quantity > 0).length }} / {{ collection.length }}</summary>
        <ul aria-label="旅行纪念品">
          <li v-for="item in collection" :key="item.code">
            {{ item.label }} · {{ item.itemName }} · {{ item.quantity > 0 ? `已收藏 × ${item.quantity}` : '未收藏' }}
          </li>
        </ul>
      </details>
      <TravelMap v-if="destinations.length" :destinations="destinations"
        :disabled="busy || claimDisabled || Boolean(pendingStart || pendingClaim) || status.status === 'running' || status.status === 'ready'"
        @destination="chooseMapDestination" @journal="journalPanel?.showDestination($event)" />
      <TravelJournal ref="journalPanel" :activity-revision="activityRevision" :destinations="destinations" />
    </template>
  </section>
</template>

<style scoped>
.activities {
  border-block-start: 1px solid #a58e78;
  padding: 14px 20px 16px;
}
.training { margin-block: 10px; padding: 8px 10px; border: 1px solid #d6bc9f; background: #f9ebd2; }
.training h3 { margin: 0; font-size: 1rem; }
.training p { margin-block: 4px; }
header {
  display: flex;
  justify-content: space-between;
  gap: 10px;
}
h2 {
  margin: 0;
  font-size: 1rem;
}
p {
  margin: 8px 0;
}
button, select {
  font: inherit;
  min-height: 32px;
}
.travel-album { margin-block-start: 12px; }
.travel-album summary { cursor: pointer; }
.offers {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 18px;
  list-style: none;
  margin: 0;
  padding: 0;
}
.offers li {
  display: grid;
  align-content: start;
  gap: 4px;
}
</style>

