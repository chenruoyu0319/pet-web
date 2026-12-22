<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { accountApi, type FirstDayProgress } from './account-api'

const props = defineProps<{
  userId: string
  careRevision: number
  activityRevision: number
  runId?: string
  careDisabled: boolean
  claimAvailable: boolean
}>()
const emit = defineEmits<{ feed: []; claim: [] }>()
const storageKey = 'pet-reborn:first-day-dismissed:' + props.userId
const step = ref<FirstDayProgress['step']>()
const dismissed = ref(false)
let request = 0
let expiry: number | undefined

function readDismissal() {
  try { dismissed.value = localStorage.getItem(storageKey) === '1' } catch { /* Use the current tab. */ }
}

function dismiss() {
  dismissed.value = true
  try { localStorage.setItem(storageKey, '1') } catch { /* Use the current tab. */ }
}

function syncDismissal(event: StorageEvent) {
  if (event.key === storageKey || event.key === null) {
    readDismissal()
    if (!dismissed.value) void refresh()
  }
}

async function refresh() {
  if (dismissed.value) return
  const current = ++request
  try {
    const result = await accountApi.firstDay()
    if (current !== request) return
    window.clearTimeout(expiry)
    const remaining = new Date(result.expiresAt).getTime() - Date.now()
    // The server decides eligibility. The timer only hides a card already shown.
    step.value = result.step
    if (result.step !== 'hidden' && result.step !== 'complete') {
      expiry = window.setTimeout(() => { step.value = undefined }, Math.max(1000, Math.min(86400000, remaining)))
    }
  } catch { /* Keep the last confirmed step until the next refresh. */ }
}

watch(() => [props.careRevision, props.activityRevision, props.runId], refresh)
onMounted(() => {
  readDismissal()
  void refresh()
  window.addEventListener('focus', refresh)
  window.addEventListener('online', refresh)
  window.addEventListener('storage', syncDismissal)
})
onUnmounted(() => {
  ++request
  window.clearTimeout(expiry)
  window.removeEventListener('focus', refresh)
  window.removeEventListener('online', refresh)
  window.removeEventListener('storage', syncDismissal)
})
</script>

<template>
  <section v-if="!dismissed && (step === 'care' || step === 'start_activity' || step === 'finish_activity')"
    class="first-care" aria-label="第一天照料">
    <p role="status">{{ step === 'care' ? '先给企鹅吃点东西。'
      : step === 'start_activity' ? '照料完成，可以选一个活动了。'
        : claimAvailable ? '第一次活动可以收尾了。' : '活动结束后，回来领取结果。' }}</p>
    <button v-if="step === 'care'" type="button" :disabled="careDisabled" @click="emit('feed')">试着喂一点</button>
    <button v-else-if="step === 'finish_activity' && claimAvailable" type="button" @click="emit('claim')">确认活动结果</button>
    <a v-else href="#pet-activities">{{ step === 'start_activity' ? '挑一个活动' : '查看活动进度' }}</a>
    <button type="button" @click="dismiss">收起首日提示</button>
  </section>
</template>
