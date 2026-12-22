<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue'
import { accountApi, ApiError, type RecentVisitor } from './account-api'

const props = defineProps<{ roomId: string; visitRevision: number }>()
const emit = defineEmits<{ visit: [string] }>()
const visitors = ref<RecentVisitor[]>()
const opened = ref(false)
const error = ref('')
const time = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Shanghai' })
let generation = 0

async function load() {
  const attempt = ++generation
  error.value = ''
  try {
    const result = await accountApi.recentVisits(props.roomId)
    if (attempt === generation) visitors.value = result
  } catch (failure) {
    if (attempt === generation) error.value = failure instanceof ApiError ? failure.message : '暂时无法查看来访记录'
  }
}

function toggle(event: Event) {
  opened.value = (event.currentTarget as HTMLDetailsElement).open
  if (opened.value) void load()
}

watch(() => props.visitRevision, () => { if (opened.value) void load() })
onUnmounted(() => { generation += 1 })
</script>

<template>
  <details class="recent-visits" @toggle="toggle">
    <summary>最近来访</summary>
    <p v-if="error" role="alert">{{ error }} <button type="button" @click="load">刷新来访</button></p>
    <p v-else-if="visitors?.length === 0">还没有好友来访。</p>
    <ul v-if="visitors?.length" aria-label="来访记录">
      <li v-for="visit in visitors" :key="visit.visitorId">
        <strong>{{ visit.nickname }}</strong>
        <time :datetime="visit.visitedAt">{{ time.format(new Date(visit.visitedAt)) }}</time>
        <button v-if="visit.roomId" type="button" @click="emit('visit', visit.roomId)">回访{{ visit.nickname }}</button>
      </li>
    </ul>
  </details>
</template>

<style scoped>
.recent-visits { margin-block: 12px; }
summary { cursor: pointer; }
ul { list-style: none; padding: 0; }
li { display: flex; flex-wrap: wrap; gap: 5px 12px; margin-block: 5px; align-items: center; }
time { color: #66566c; font-size: .85rem; }
button { min-height: 30px; font: inherit; }
</style>
