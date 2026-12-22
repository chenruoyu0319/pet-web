<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import { accountApi, ApiError, type Friend, type GiftMailbox, type InventoryItem } from './account-api'

const props = defineProps<{ userId: string; friends: Friend[]; inventory: InventoryItem[]; inventoryRevision: number; disabled: boolean }>()
const emit = defineEmits<{ sending: [boolean]; inventoryUpdated: [InventoryItem[]] }>()
const mailbox = ref<GiftMailbox>()
const recipient = ref('')
const itemCode = ref('')
const error = ref('')
const busy = ref(false)
const pending = ref<{ recipientId: string; itemCode: string; requestId: string }>()
const accepted = computed(() => props.friends.filter(friend => friend.status === 'accepted'))
const available = computed(() => props.inventory.filter(item => item.quantity > 0 && mailbox.value?.allowedItems.includes(item.itemCode)))
const canSend = computed(() => !busy.value && !props.disabled && (Boolean(pending.value)
  || Boolean(mailbox.value?.remaining && recipient.value && available.value.some(item => item.itemCode === itemCode.value))))
let disposed = false

async function refresh() {
  if (busy.value || disposed) return
  busy.value = true
  error.value = ''
  const revision = props.inventoryRevision
  try {
    const result = await accountApi.gifts()
    if (!disposed) {
      mailbox.value = result
      if (!props.disabled && props.inventoryRevision === revision) emit('inventoryUpdated', result.inventory)
    }
  } catch (failure) {
    if (!disposed) error.value = failure instanceof ApiError ? failure.message : '暂时无法读取赠礼记录'
  } finally {
    if (!disposed) busy.value = false
  }
}

function toggle(event: Event) {
  if ((event.currentTarget as HTMLDetailsElement).open) void refresh()
}

async function send() {
  if (!canSend.value || disposed) return
  const draft = pending.value ?? { recipientId: recipient.value, itemCode: itemCode.value, requestId: crypto.randomUUID() }
  pending.value = draft
  busy.value = true
  error.value = ''
  emit('sending', true)
  try {
    const result = await accountApi.sendGift(draft)
    if (disposed) return
    mailbox.value = result
    pending.value = undefined
    itemCode.value = ''
    emit('inventoryUpdated', result.inventory)
  } catch (failure) {
    if (disposed) return
    if (failure instanceof ApiError && failure.status >= 400 && failure.status < 500) pending.value = undefined
    error.value = failure instanceof ApiError ? failure.message : '赠礼结果未确认，请重试'
  } finally {
    if (!disposed) {
      busy.value = false
      emit('sending', false)
    }
  }
}

onUnmounted(() => {
  disposed = true
  emit('sending', false)
})
</script>

<template>
  <details class="gift-panel" @toggle="toggle">
    <summary>好友赠礼</summary>
    <button type="button" :disabled="busy" @click="refresh">刷新赠礼</button>
    <p v-if="error" role="alert">{{ error }}</p>
    <template v-if="mailbox">
      <p aria-label="今日赠礼次数">今天还可送 {{ mailbox.remaining }} 份 · 北京时间 00:00 重置</p>
      <form v-if="accepted.length" @submit.prevent="send">
        <label>好友
          <select v-model="recipient" :disabled="busy || Boolean(pending)">
            <option value="">选择好友</option>
            <option v-for="friend in accepted" :key="friend.userId" :value="friend.userId">{{ friend.nickname }}</option>
          </select>
        </label>
        <label>道具
          <select v-model="itemCode" :disabled="busy || Boolean(pending)">
            <option value="">选择道具</option>
            <option v-for="item in available" :key="item.itemCode" :value="item.itemCode">{{ item.displayName }} × {{ item.quantity }}</option>
          </select>
        </label>
        <button type="submit" :disabled="!canSend">
          {{ pending ? '重试赠礼' : '送出道具' }}
        </button>
      </form>
      <p v-else>添加并接受好友后，就能赠送背包里的照料道具。</p>
      <ul v-if="mailbox.entries.length" aria-label="赠礼记录">
        <li v-for="entry in mailbox.entries" :key="`${entry.senderId}:${entry.requestId}`">
          {{ entry.senderId === userId ? `送给 ${entry.recipientName}` : `收到 ${entry.senderName} 的礼物` }} · {{ entry.itemName }} × 1
        </li>
      </ul>
    </template>
  </details>
</template>

<style scoped>
.gift-panel { margin-block-start: 12px; }
summary { cursor: pointer; margin-block-end: 8px; }
form { display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: center; }
button, select { min-height: 30px; font: inherit; }
ul { padding-inline-start: 1.2rem; }
</style>
