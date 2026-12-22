<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { accountApi, ApiError, type ReminderKind, type ReminderPreferences } from './account-api'

const emit = defineEmits<{ updated: [ReminderPreferences] }>()
const labels = { hunger: '饥饿提醒', cleanliness: '清洁提醒', rest: '休息结束提醒' }
const preferences = ref<ReminderPreferences>()
const busy = ref(false)
const error = ref('')
let disposed = false

function apply(next: ReminderPreferences) {
  if (disposed) return
  preferences.value = next
  emit('updated', next)
}

async function read() {
  if (busy.value || disposed) return
  busy.value = true
  try {
    apply(await accountApi.reminders())
    error.value = ''
  } catch (failure) {
    error.value = failure instanceof ApiError ? failure.message : '暂时无法载入提醒设置'
  } finally {
    busy.value = false
  }
}

async function change(kind: ReminderKind, event: Event) {
  const current = preferences.value
  if (!current || busy.value || disposed) return
  const input = event.currentTarget as HTMLInputElement
  const enabled = input.checked
  input.checked = current[kind]
  busy.value = true
  error.value = ''
  try {
    const result = await accountApi.saveReminder(kind, enabled)
    apply({ ...current, [kind]: result.enabled })
  } catch (failure) {
    error.value = failure instanceof ApiError ? failure.message : '保存结果未确认，请重新载入提醒设置'
  } finally {
    busy.value = false
  }
}

onMounted(() => {
  void read()
  window.addEventListener('focus', read)
  window.addEventListener('online', read)
})
onUnmounted(() => {
  disposed = true
  window.removeEventListener('focus', read)
  window.removeEventListener('online', read)
})
</script>

<template>
  <details class="reminder-settings">
    <summary>照料提醒设置</summary>
    <fieldset v-if="preferences" :disabled="busy">
      <legend>在小屋里提示</legend>
      <label v-for="(label, kind) in labels" :key="kind">
        <input type="checkbox" :checked="preferences[kind]" @change="change(kind, $event)" /> {{ label }}
      </label>
    </fieldset>
    <p v-if="error" role="alert">{{ error }} <button type="button" :disabled="busy" @click="read">重新载入提醒设置</button></p>
  </details>
</template>

<style scoped>
.reminder-settings { border-block-start: 1px solid #a58e78; padding: 12px 20px; }
fieldset { display: flex; flex-wrap: wrap; gap: 4px 16px; padding-block: 4px; margin-block-start: 8px; }
label { display: flex; align-items: center; gap: 5px; min-height: 32px; }
@media (max-width: 480px) { label { min-height: 44px; } }
</style>
