<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue'
import { accountApi, ApiError, type WalletHistoryPage } from './account-api'

const props = defineProps<{ walletRevision: number }>()
const history = ref<WalletHistoryPage>()
const busy = ref(false)
const opened = ref(false)
const error = ref('')
const formatted = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Shanghai' })
let generation = 0

async function load(more = false) {
  const current = history.value
  const before = more ? current?.nextCursor : undefined
  if (more && (!before || busy.value)) return
  const attempt = ++generation
  busy.value = true
  error.value = ''
  try {
    const page = await accountApi.walletHistory(before ?? undefined)
    if (attempt === generation) history.value = more && current ? { ...page, entries: [...current.entries, ...page.entries] } : page
  } catch (failure) {
    if (attempt === generation) error.value = failure instanceof ApiError ? failure.message : '暂时无法读取元宝流水'
  } finally {
    if (attempt === generation) busy.value = false
  }
}

function toggle(event: Event) {
  opened.value = (event.currentTarget as HTMLDetailsElement).open
  if (opened.value) void load()
}

watch(() => props.walletRevision, () => { if (opened.value) void load() })
onUnmounted(() => { generation += 1 })
</script>

<template>
  <details class="wallet-history" @toggle="toggle">
    <summary>元宝流水</summary>
    <p v-if="error" role="alert">{{ error }} <button type="button" :disabled="busy" @click="load()">重新载入</button></p>
    <p v-if="history">当前余额 {{ history.balance }} 元宝</p>
    <p v-if="history?.entries.length === 0">还没有元宝变动。</p>
    <ol v-if="history?.entries.length" aria-label="元宝变动">
      <li v-for="entry in history.entries" :key="`${entry.kind}:${entry.sourceId}`">
        <span>{{ entry.label }}</span>
        <strong>{{ entry.delta > 0 ? '+' : '' }}{{ entry.delta }}</strong>
        <time :datetime="entry.createdAt">{{ formatted.format(new Date(entry.createdAt)) }}</time>
      </li>
    </ol>
    <button v-if="history?.nextCursor" type="button" :disabled="busy" @click="load(true)">更早的流水</button>
  </details>
</template>

<style scoped>
.wallet-history { border-block-start: 1px solid #a58e78; padding: 14px 20px; }
summary { cursor: pointer; }
ol { list-style: none; padding: 0; }
li { display: flex; align-items: baseline; flex-wrap: wrap; gap: 5px 12px; margin-block: 4px; }
time { color: #66566c; font-size: .85rem; }
button { font: inherit; min-height: 30px; }
</style>
