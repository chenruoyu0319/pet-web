<script setup lang="ts">
import { nextTick, onUnmounted, ref, watch } from 'vue'
import { accountApi, ApiError, type TravelDestination, type TravelJournalFilter, type TravelJournalPage } from './account-api'

const props = defineProps<{ activityRevision: number; destinations: TravelDestination[] }>()
const journal = ref<TravelJournalPage>()
const opened = ref(false)
const panel = ref<HTMLDetailsElement>()
const busy = ref(false)
const error = ref('')
const filter = ref<TravelJournalFilter>({ destination: '' })
const applied = ref<TravelJournalFilter>({})
const postcard = ref<TravelJournalPage['entries'][number]>()
const formatDate = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Shanghai' })
let generation = 0

async function load(more = false, reveal = false) {
  const existing = journal.value
  const before = more ? existing?.nextCursor : undefined
  if (more && (!before || busy.value)) return
  const attempt = ++generation
  busy.value = true
  error.value = ''
  try {
    const page = await accountApi.travelJournal(applied.value, before ?? undefined)
    if (generation !== attempt) return
    journal.value = more && existing ? { ...page, entries: [...existing.entries, ...page.entries] } : page
    if (reveal) {
      postcard.value = page.entries.find(entry => entry.postcard)
      await nextTick()
      if (generation !== attempt) return
      const target = panel.value?.querySelector<HTMLElement>('.travel-postcard') ?? panel.value?.querySelector('summary')
      target?.focus({ preventScroll: true })
      target?.scrollIntoView({ block: 'nearest' })
    }
  } catch (failure) {
    if (generation === attempt) error.value = failure instanceof ApiError ? failure.message : '暂时无法打开旅行手账'
  } finally {
    if (generation === attempt) busy.value = false
  }
}

async function showDestination(code: string) {
  if (!panel.value) return
  filter.value = { destination: code }
  applied.value = { ...filter.value }
  journal.value = undefined
  postcard.value = undefined
  panel.value.open = true
  await load(false, true)
}

defineExpose({ showDestination })

function search(reset = false) {
  if (reset) filter.value = { destination: '' }
  if (filter.value.from && filter.value.through && filter.value.from > filter.value.through) {
    error.value = '开始日期需早于或等于结束日期'
    return
  }
  applied.value = { ...filter.value }
  journal.value = undefined
  postcard.value = undefined
  void load()
}

function toggle(event: Event) {
  opened.value = (event.currentTarget as HTMLDetailsElement).open
  if (opened.value && !journal.value && !busy.value) void load()
}

watch(() => props.activityRevision, () => {
  if (opened.value) void load()
  else {
    generation += 1
    journal.value = undefined
    busy.value = false
  }
})
onUnmounted(() => { generation += 1 })
</script>

<template>
  <details ref="panel" class="travel-journal" @toggle="toggle">
    <summary>旅行手账</summary>
    <form @submit.prevent="search()">
      <label>目的地 <select v-model="filter.destination">
        <option value="">全部目的地</option>
        <option v-for="site in destinations" :key="site.code" :value="site.code">{{ site.label }}</option>
      </select></label>
      <label>开始日期 <input v-model="filter.from" type="date" /></label>
      <label>结束日期 <input v-model="filter.through" type="date" /></label>
      <button type="submit">筛选旅行</button>
      <button type="button" @click="search(true)">清除筛选</button>
    </form>
    <p v-if="error" role="alert">{{ error }} <button type="button" :disabled="busy" @click="load()">重新载入</button></p>
    <p v-else-if="busy && !journal">正在载入旅行记录…</p>
    <p v-else-if="journal?.entries.length === 0">{{ applied.destination || applied.from || applied.through
      ? '这段范围内没有旅行记录。' : '领取旅行纪念品后，这里会记录你的旅程。' }}</p>
    <ol v-if="journal?.entries.length" aria-label="旅行记录">
      <li v-for="entry in journal.entries" :key="entry.id">
        <time :datetime="entry.claimedAt">{{ formatDate.format(new Date(entry.claimedAt)) }}</time>
        <strong>{{ entry.destination.label }}</strong>
        <span>{{ entry.destination.itemName }}</span>
        <button v-if="entry.postcard" type="button" @click="postcard = entry">读明信片</button>
      </li>
    </ol>
    <article v-if="postcard?.postcard" class="travel-postcard" aria-label="旅行明信片" tabindex="-1">
      <h3>{{ postcard.postcard.title }}</h3>
      <time :datetime="postcard.claimedAt">{{ formatDate.format(new Date(postcard.claimedAt)) }}</time>
      <p>{{ postcard.postcard.message }}</p>
      <button type="button" @click="postcard = undefined">收起明信片</button>
    </article>
    <button v-if="journal?.nextCursor" type="button" :disabled="busy" @click="load(true)">更早的旅行</button>
  </details>
</template>

<style scoped>
.travel-journal { margin-block-start: 12px; }
summary { cursor: pointer; }
ol { margin: 8px 0; padding-inline-start: 1.5rem; }
li > * + * { margin-inline-start: 0.7rem; }
button { font: inherit; min-height: 30px; }
form { display: flex; flex-wrap: wrap; gap: 6px 10px; align-items: center; margin-block: 8px; }
form label { display: inline-flex; flex-wrap: wrap; gap: 4px; align-items: center; }
.travel-postcard { max-width: 31rem; margin: 12px 0; padding: 14px; color: #fef8db; background: #243941; border: 2px solid #8e9165; }
.travel-postcard h3 { margin: 0 0 6px; }
.travel-postcard time { color: #e4dba7; font-size: .875rem; }
</style>
