<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { accountApi, ApiError, type RoomSettings } from './account-api'

const props = defineProps<{ roomId: string; settings: RoomSettings }>()
const emit = defineEmits<{ updated: [RoomSettings] }>()
const draft = ref({ ...props.settings })
const busy = ref(false)
const notice = ref('')
const error = ref('')
const dirty = computed(() => draft.value.backdrop !== props.settings.backdrop || draft.value.lighting !== props.settings.lighting
  || draft.value.visitsOpen !== props.settings.visitsOpen)
const conflict = computed(() => draft.value.revision < props.settings.revision && dirty.value)

watch(() => props.settings, (current, previous) => {
  if (!dirty.value || (draft.value.backdrop === previous.backdrop && draft.value.lighting === previous.lighting
      && draft.value.visitsOpen === previous.visitsOpen)) reset(current)
})

function reset(current = props.settings) {
  draft.value = { ...current }
  error.value = ''
}

async function save() {
  if (busy.value || !dirty.value || conflict.value) return
  busy.value = true
  error.value = ''
  notice.value = ''
  try {
    const saved = await accountApi.saveRoomSettings(props.roomId, draft.value)
    reset(saved)
    emit('updated', saved)
    notice.value = '小屋设置已保存'
  } catch (failure) {
    error.value = failure instanceof ApiError ? failure.message : '设置保存结果待确认，请重试'
    if (failure instanceof ApiError && failure.code === 'ROOM_SETTINGS_CHANGED') {
      try {
        const current = (await accountApi.room(props.roomId)).settings
        if (current) emit('updated', current)
      } catch {
        // The next room snapshot can refresh settings after reconnecting.
      }
    }
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <details class="room-settings">
    <summary>小屋外观与串门设置</summary>
    <form @submit.prevent="save">
      <label>背景
        <select v-model="draft.backdrop" :disabled="busy || conflict">
          <option value="warm">暖色小屋</option>
          <option value="garden">浅绿小屋</option>
        </select>
      </label>
      <label>灯光
        <select v-model="draft.lighting" :disabled="busy || conflict">
          <option value="day">白昼</option>
          <option value="lamplight">灯下</option>
          <option value="moonlight">月色</option>
        </select>
      </label>
      <label><input v-model="draft.visitsOpen" type="checkbox" :disabled="busy || conflict" /> 允许好友串门</label>
      <p v-if="!draft.visitsOpen && settings.visitsOpen">保存后，正在串门的好友将退出小屋。</p>
      <p v-if="error" role="alert">{{ error }}</p>
      <p v-if="notice" role="status">{{ notice }}</p>
      <button v-if="conflict" type="button" @click="reset()">载入最新设置</button>
      <button v-else type="submit" :disabled="busy || !dirty">保存小屋设置</button>
    </form>
  </details>
</template>

<style scoped>
.room-settings { margin-block: 12px; }
form { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; margin-block-start: 8px; }
p { flex-basis: 100%; margin: 0; }
button, select { min-height: 30px; font: inherit; }
</style>
