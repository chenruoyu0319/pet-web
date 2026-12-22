<script setup lang="ts">
import { ref } from 'vue'
import { accountApi, ApiError, keepPending, type FurnitureLayout, type FurniturePreset } from './account-api'
import { pendingOperation } from './pending-operation'

const props = defineProps<{ roomId: string; userId: string; layout: FurnitureLayout; previewing: boolean; disabled: boolean }>()
const emit = defineEmits<{ preview: [FurniturePreset] }>()
const receipt = pendingOperation<{ id: string; name: string; layout: FurnitureLayout }>(props.userId, 'furniture-preset')
const pending = ref(receipt.read())
const presets = ref<FurniturePreset[]>()
const name = ref('')
const message = ref('')
const error = ref('')
const busy = ref(false)
const removeId = ref('')

function explain(failure: unknown) {
  return failure instanceof ApiError ? failure.message : '暂时无法更新布置方案'
}

async function refresh(event?: Event) {
  if (event && !(event.currentTarget as HTMLDetailsElement).open) return
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    presets.value = await accountApi.furniturePresets(props.roomId)
  } catch (failure) {
    error.value = explain(failure)
  } finally {
    busy.value = false
  }
}

async function save() {
  if (busy.value || props.disabled || (!pending.value && (!name.value.trim() || !presets.value))) return
  const request = pending.value ?? { id: crypto.randomUUID(), name: name.value.trim(), layout: props.layout }
  pending.value = request
  receipt.write(request)
  busy.value = true
  error.value = ''
  message.value = ''
  try {
    const saved = await accountApi.saveFurniturePreset(props.roomId, request.id, request.name, request.layout)
    pending.value = undefined
    receipt.write()
    name.value = ''
    const current = presets.value ?? []
    presets.value = [saved, ...current.filter(preset => preset.id !== saved.id)]
    message.value = `已保存「${saved.name}」`
  } catch (failure) {
    if (!keepPending(failure)) {
      pending.value = undefined
      receipt.write()
    }
    error.value = pending.value ? '方案保存结果待确认，请重试同一方案' : explain(failure)
  } finally {
    busy.value = false
  }
}

async function remove(id: string) {
  if (busy.value || removeId.value !== id) return
  busy.value = true
  message.value = ''
  error.value = ''
  try {
    await accountApi.removeFurniturePreset(props.roomId, id)
    presets.value = presets.value?.filter(preset => preset.id !== id)
    removeId.value = ''
    message.value = '已删除方案'
  } catch (failure) {
    error.value = explain(failure)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <details class="furniture-presets" @toggle="refresh">
    <summary>布置方案</summary>
    <p v-if="error" role="alert">{{ error }}</p>
    <p v-if="message" role="status">{{ message }}</p>
    <button v-if="pending" type="button" :disabled="busy || disabled" @click="save">确认上次保存</button>
    <form v-else-if="presets" @submit.prevent="save">
      <label>方案名 <input v-model="name" maxlength="24" required :disabled="busy || disabled" /></label>
      <button type="submit" :disabled="busy || disabled || !name.trim() || presets.length >= 8">保存为方案</button>
    </form>
    <p v-if="presets?.length === 8">已保存 8 套方案。删除一套后可继续保存。</p>
    <button v-if="!presets && !busy && !pending" type="button" @click="refresh()">重新载入方案</button>
    <ul v-if="presets?.length">
      <li v-for="preset in presets" :key="preset.id">
        <span>{{ preset.name }}</span>
        <button type="button" :aria-label="'预览方案 ' + preset.name" :disabled="busy || disabled || previewing"
          @click="emit('preview', preset)">预览</button>
        <template v-if="removeId === preset.id">
          <button type="button" :disabled="busy" @click="remove(preset.id)">确认删除</button>
          <button type="button" :disabled="busy" @click="removeId = ''">取消删除</button>
        </template>
        <button v-else type="button" :disabled="busy" :aria-label="'删除方案 ' + preset.name" @click="removeId = preset.id">删除</button>
      </li>
    </ul>
    <p v-else-if="presets">还没有保存的方案。</p>
  </details>
</template>

<style scoped>
.furniture-presets { margin: 12px 0; }
form, li { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 10px; }
form, li + li { margin-block-start: 6px; }
ul { list-style: none; padding: 0; margin-block: 8px; }
input { width: min(160px, 100%); font: inherit; }
button { min-height: 30px; font: inherit; }
</style>
