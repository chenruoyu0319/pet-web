<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { accountApi, ApiError, type GuestbookEntry } from './account-api'

const props = defineProps<{ roomId: string; isOwner: boolean; revision: number }>()
const entries = ref<GuestbookEntry[]>()
const pending = ref<{ text: string; id: string }>()
const draft = ref('')
const busy = ref(false)
const error = ref('')
const unread = ref(0)
const details = ref<HTMLDetailsElement>()
const time = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Shanghai' })
let disposed = false
let unreadGeneration = 0

async function refreshUnread() {
  if (!props.isOwner || disposed) return
  const attempt = ++unreadGeneration
  try {
    const result = await accountApi.guestbookUnread(props.roomId)
    if (!disposed && attempt === unreadGeneration) unread.value = result.count
  } catch {
    // Leave the current count visible while the room is reconnecting.
  }
}

async function perform(operation: () => Promise<void>) {
  if (busy.value || disposed) return
  busy.value = true
  error.value = ''
  try {
    await operation()
  } catch (failure) {
    if (!disposed) error.value = failure instanceof ApiError ? failure.message : '留言簿暂时无法更新'
  } finally {
    if (!disposed) busy.value = false
  }
}

function refresh() {
  return perform(async () => {
    const result = await accountApi.guestbook(props.roomId)
    if (disposed) return
    entries.value = result
    if (props.isOwner && result[0]) {
      const attempt = ++unreadGeneration
      const state = await accountApi.markGuestbookRead(props.roomId, result[0].id)
      if (!disposed && attempt === unreadGeneration) unread.value = state.count
    } else void refreshUnread()
  })
}

function toggle(event: Event) {
  if ((event.currentTarget as HTMLDetailsElement).open) void refresh()
}

function openGuestbook() {
  const section = details.value
  if (!section) return
  if (section.open) void refresh()
  else section.open = true
  section.querySelector('summary')?.focus()
}

defineExpose({ openGuestbook })

function leaveEntry() {
  if (!draft.value.trim()) return
  return perform(async () => {
    const request = pending.value ?? { text: draft.value.trim(), id: crypto.randomUUID() }
    pending.value = request
    try {
      const saved = await accountApi.leaveGuestbookEntry(props.roomId, request.text, request.id)
      if (disposed) return
      entries.value = [saved, ...(entries.value ?? []).filter(entry => entry.id !== saved.id)].slice(0, 30)
      draft.value = ''
      pending.value = undefined
    } catch (failure) {
      if (failure instanceof ApiError && failure.status >= 400 && failure.status < 500) pending.value = undefined
      throw failure
    }
  })
}

function removeEntry(id: string) {
  return perform(async () => {
    await accountApi.removeGuestbookEntry(props.roomId, id)
    if (!disposed) {
      entries.value = entries.value?.filter(entry => entry.id !== id)
      void refreshUnread()
    }
  })
}

watch(() => props.revision, refreshUnread)
onMounted(() => { void refreshUnread(); window.addEventListener('focus', refreshUnread) })
onUnmounted(() => { disposed = true; window.removeEventListener('focus', refreshUnread) })
</script>

<template>
  <details ref="details" class="guestbook" @toggle="toggle">
    <summary>小屋留言簿<span v-if="isOwner && unread" aria-label="未读留言"> · {{ unread }} 条未读</span></summary>
    <div class="guestbook-content">
      <button type="button" :disabled="busy" @click="refresh">刷新留言</button>
      <p v-if="error" role="alert">{{ error }}</p>
      <p v-if="entries?.length === 0">还没有留言。</p>
      <ul v-if="entries?.length" aria-label="小屋留言">
        <li v-for="entry in entries" :key="entry.id">
          <strong>{{ entry.nickname }}</strong> <time :datetime="entry.createdAt">{{ time.format(new Date(entry.createdAt)) }}</time>
          <p>{{ entry.content }}</p>
          <button v-if="isOwner" type="button" :disabled="busy" @click="removeEntry(entry.id)">移除留言</button>
        </li>
      </ul>
      <form @submit.prevent="leaveEntry">
        <label>留言 <input v-model="draft" maxlength="280" required :readonly="Boolean(pending)" /></label>
        <button type="submit" :disabled="busy || !draft.trim()">{{ pending ? '重试留言' : '留下留言' }}</button>
      </form>
    </div>
  </details>
</template>

<style scoped>
.guestbook { margin-block-start: 12px; }
summary { cursor: pointer; }
.guestbook-content { margin-block-start: 8px; }
ul { padding-inline-start: 1.2rem; }
li { margin-block: 8px; overflow-wrap: anywhere; }
li p { margin: 4px 0; }
time { font-size: .8rem; color: #66566c; }
form { display: flex; flex-wrap: wrap; gap: 8px; margin-block-start: 8px; }
button, input { min-height: 30px; font: inherit; }
</style>
