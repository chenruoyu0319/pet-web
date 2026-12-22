<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue'
import { accountApi, ApiError, type RotationStatus } from './account-api'

const props = defineProps<{ activityRevision: number }>()
const emit = defineEmits<{ claimed: [] }>()
const status = ref<RotationStatus>()
const open = ref(false)
const busy = ref(false)
const error = ref('')
const activity = { work: '打工', study: '学习', travel: '旅行', rest: '休息' }
const time = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Shanghai' })
let timer: number | undefined
let disposed = false
let refreshQueued = false

function scheduleRefresh(next: RotationStatus) {
  window.clearTimeout(timer)
  if (!open.value) return
  const now = Date.parse(next.serverTime)
  const changeAt = Math.min(...next.entries.flatMap(entry => [entry.window.endsAt, entry.window.claimUntil])
    .map(value => Date.parse(value)).filter(value => value > now))
  timer = window.setTimeout(() => { void update() }, Math.min(Math.max(changeAt - now + 100, 1000), 60000))
}

async function update(code?: string) {
  if (disposed) return
  if (busy.value) {
    if (!code) refreshQueued = true
    return
  }
  busy.value = true
  error.value = ''
  try {
    if (code) {
      await accountApi.claimRotation(code)
      if (!disposed) emit('claimed')
    }
    const next = await accountApi.rotation()
    if (!disposed) {
      status.value = next
      scheduleRefresh(next)
    }
  } catch (failure) {
    if (!disposed) error.value = failure instanceof ApiError ? failure.message : '暂时无法读取轮换活动'
  } finally {
    busy.value = false
    if (refreshQueued && !disposed) {
      refreshQueued = false
      void update()
    }
  }
}

function toggle(event: Event) {
  open.value = (event.currentTarget as HTMLDetailsElement).open
  if (open.value) void update()
  else window.clearTimeout(timer)
}

watch(() => props.activityRevision, () => { if (open.value) void update() })
onUnmounted(() => { disposed = true; window.clearTimeout(timer) })
</script>

<template>
  <details class="rotation-events" @toggle="toggle">
    <summary>轮换活动</summary>
    <p v-if="error" role="alert">{{ error }} <button type="button" @click="update()">重新载入</button></p>
    <p v-if="status?.entries.length === 0">当前没有可参加或补领的活动。</p>
    <ul v-if="status?.entries.length" aria-label="轮换活动进度">
      <li v-for="entry in status.entries" :key="entry.window.code">
        <strong>{{ entry.window.label }}</strong>
        <p>完成{{ activity[entry.window.kind] }} {{ entry.progress }}/{{ entry.window.target }} 次</p>
        <p>活动截止 {{ time.format(new Date(entry.window.endsAt)) }} · 领奖截止 {{ time.format(new Date(entry.window.claimUntil)) }}</p>
        <span v-if="entry.claimed">已领奖</span>
        <button v-else type="button" :disabled="busy || entry.progress < entry.window.target" @click="update(entry.window.code)">
          领取{{ entry.window.label }}奖励（{{ entry.window.reward }} 元宝）
        </button>
      </li>
    </ul>
  </details>
</template>

<style scoped>
.rotation-events { padding: 14px 20px; border-block-start: 1px solid #a58e78; }
summary { cursor: pointer; }
ul { padding-inline-start: 1.2rem; }
p { margin-block: 4px; }
button { font: inherit; min-height: 30px; }
</style>
