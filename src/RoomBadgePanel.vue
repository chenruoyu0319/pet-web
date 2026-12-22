<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { accountApi, ApiError, type BadgeSelection } from './account-api'

const props = defineProps<{ roomId: string; selected?: string | null; walletRevision: number }>()
const emit = defineEmits<{ selected: [BadgeSelection] }>()
const current = ref<BadgeSelection>()
const open = ref(false)
const busy = ref(false)
const error = ref('')
const previewCode = ref('')
const preview = computed(() => current.value?.choices.find(choice => choice.code === previewCode.value && choice.unlocked))
let disposed = false

async function update(code?: string | null) {
  if (busy.value || disposed) return
  busy.value = true
  error.value = ''
  try {
    const next = code === undefined ? await accountApi.badges(props.roomId) : await accountApi.selectRoomBadge(props.roomId, code)
    if (!disposed) {
      current.value = next
      emit('selected', next)
      if (code !== undefined) previewCode.value = ''
    }
  } catch (failure) {
    if (!disposed) error.value = failure instanceof ApiError ? failure.message : '暂时无法读取展示徽章'
  } finally {
    busy.value = false
  }
}

function toggle(event: Event) {
  open.value = (event.currentTarget as HTMLDetailsElement).open
  if (open.value) void update()
  else previewCode.value = ''
}

watch(() => props.walletRevision, () => { if (open.value) void update() })
onUnmounted(() => { disposed = true })
</script>

<template>
  <details class="room-badges" @toggle="toggle">
    <summary>展示徽章</summary>
    <p v-if="error" role="alert">{{ error }} <button type="button" @click="update()">重新载入</button></p>
    <ul v-if="current" aria-label="可展示徽章">
      <li v-for="badge in current.choices" :key="badge.code">
        <strong>{{ badge.label }}</strong>
        <span v-if="!badge.unlocked">{{ badge.condition }}</span>
        <span v-else-if="badge.code === selected">展示中</span>
        <template v-else>
          <button type="button" :disabled="busy" @click="previewCode = badge.code">预览{{ badge.label }}</button>
          <button type="button" :disabled="busy" @click="update(badge.code)">展示{{ badge.label }}</button>
        </template>
      </li>
    </ul>
    <aside v-if="preview" class="badge-preview" aria-label="收藏展示预览">
      <p>访客将看到 <strong>{{ preview.label }}</strong></p>
      <button type="button" :disabled="busy" @click="update(preview.code)">应用展示预览</button>
      <button type="button" :disabled="busy" @click="previewCode = ''">取消展示预览</button>
    </aside>
    <button v-if="selected" type="button" :disabled="busy" @click="update(null)">收起徽章</button>
  </details>
</template>

<style scoped>
.room-badges { margin-block: 10px; }
summary { cursor: pointer; }
ul { list-style: none; padding-inline-start: 0; margin: 6px 0; }
li { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; margin-block: 4px; }
button { font: inherit; min-height: 30px; }
.badge-preview { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; }
.badge-preview p { margin: 6px 0; }
.badge-preview strong { padding: 3px 9px; border: 1px solid #a57944; background: #ffe0a7; color: #563f51; }
</style>
