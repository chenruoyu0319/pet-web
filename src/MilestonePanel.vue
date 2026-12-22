<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { accountApi, ApiError, type MilestoneStatus } from './account-api'

const props = defineProps<{ growth: number; activityRevision: number; careRevision: number }>()
const emit = defineEmits<{ claimed: [] }>()
const status = ref<MilestoneStatus>()
const busy = ref(false)
const error = ref('')
const ready = computed(() => status.value?.entries.filter(row => !row.claimed && row.progress >= row.target).length ?? 0)
let disposed = false
let refreshQueued = false

async function load(claim?: string) {
  if (disposed) return
  if (busy.value) {
    if (!claim) refreshQueued = true
    return
  }
  busy.value = true
  error.value = ''
  try {
    const result = claim ? await accountApi.claimMilestone(claim) : await accountApi.milestones()
    if (disposed) return
    status.value = result
    if (claim) emit('claimed')
  } catch (failure) {
    if (!disposed) error.value = failure instanceof ApiError ? failure.message : '暂时无法查看成长里程碑'
  } finally {
    busy.value = false
    if (!disposed && refreshQueued) {
      refreshQueued = false
      refresh()
    }
  }
}

function refresh() { void load() }

watch(() => [props.growth, props.activityRevision, props.careRevision], refresh)
onMounted(() => { refresh(); window.addEventListener('focus', refresh) })
onUnmounted(() => { disposed = true; window.removeEventListener('focus', refresh) })
</script>

<template>
  <details class="milestones" aria-label="成长里程碑">
    <summary>成长里程碑<span v-if="ready"> · {{ ready }} 项可领奖</span></summary>
    <p v-if="error" role="alert">{{ error }} <button type="button" :disabled="busy" @click="refresh">刷新进度</button></p>
    <ul v-if="status">
      <li v-for="entry in status.entries" :key="entry.code">
        <strong>{{ entry.label }}</strong>
        <span>{{ entry.requirement }}（{{ entry.progress }}/{{ entry.target }}）</span>
        <span v-if="entry.claimed">已领取</span>
        <button v-else type="button" :disabled="busy || entry.progress < entry.target" @click="load(entry.code)">
          领取 {{ entry.reward }} 元宝
        </button>
      </li>
    </ul>
  </details>
</template>

<style scoped>
.milestones { padding: 14px 20px; border-block-start: 1px solid #a58e78; }
summary { cursor: pointer; }
ul { list-style: none; padding: 0; margin-block-end: 0; }
li { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem 0.8rem; margin-block: 0.4rem; }
button { font: inherit; min-height: 30px; }
</style>
