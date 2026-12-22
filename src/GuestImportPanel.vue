<script setup lang="ts">
import { ref } from 'vue'
import { accountApi, ApiError, keepPending, type Account, type ServerPetState } from './account-api'
import { pendingOperation } from './pending-operation'
import type { PetState } from './pet-state'

type GuestImport = Pick<PetState, 'mood' | 'dirty'> & { requestId: string }
const props = defineProps<{ account: Account; guest: PetState; current: ServerPetState; disabled: boolean }>()
const emit = defineEmits<{ imported: [ServerPetState] }>()
const receipt = pendingOperation<GuestImport>(props.account.userId, 'guest-import')
const pending = ref(receipt.read())
const preview = ref<GuestImport>()
const busy = ref(false)
const complete = ref(false)
const message = ref('')

function showPreview() {
  const { mood, dirty } = props.guest
  preview.value = { mood, dirty, requestId: crypto.randomUUID() }
  message.value = ''
}

async function confirm() {
  const save = pending.value ?? preview.value
  if (!save || busy.value || props.disabled) return
  busy.value = true
  message.value = ''
  pending.value = save
  receipt.write(save)
  try {
    const pet = await accountApi.importGuest(props.account.petId, save)
    receipt.write()
    pending.value = undefined
    preview.value = undefined
    complete.value = true
    message.value = '单机状态已合并'
    emit('imported', pet)
  } catch (error) {
    if (!keepPending(error)) {
      receipt.write()
      pending.value = undefined
      preview.value = undefined
      complete.value = error instanceof ApiError && error.code === 'GUEST_SAVE_ALREADY_IMPORTED'
    }
    message.value = pending.value ? '导入结果未确认，请在连接恢复后确认结果'
      : error instanceof ApiError ? error.message : '无法导入单机存档'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <details class="guest-import">
    <summary>导入单机存档</summary>
    <p>每只宠物可合并一次当前浏览器单机存档中的心情和清洁状态。</p>
    <p>饱食度、成长、背包、元宝、奖励和好友记录继续使用账号数据。</p>
    <p v-if="message" role="status">{{ message }}</p>
    <template v-if="pending">
      <button type="button" :disabled="busy || disabled" @click="confirm">确认上次导入结果</button>
    </template>
    <template v-else-if="preview">
      <dl aria-label="导入预览">
        <dt>心情</dt>
        <dd>{{ current.mood === 'happy' ? '开心' : '普通' }} → {{ preview.mood === 'happy' ? '开心' : '普通' }}</dd>
        <dt>清洁</dt>
        <dd>{{ current.dirty ? '有污渍' : '干净' }} → {{ preview.dirty ? '有污渍' : '干净' }}</dd>
      </dl>
      <button type="button" :disabled="disabled" @click="confirm">确认合并</button>
      <button type="button" @click="preview = undefined">取消预览</button>
    </template>
    <button v-else-if="!complete" type="button" :disabled="disabled" @click="showPreview">预览单机存档</button>
  </details>
</template>

<style scoped>
.guest-import { border-block-start: 1px solid #a58e78; padding: 12px 20px; }
p { margin: 8px 0; }
dl { display: grid; grid-template-columns: max-content 1fr; gap: 6px 12px; }
dd { margin: 0; }
button + button { margin-inline-start: 8px; }
</style>
