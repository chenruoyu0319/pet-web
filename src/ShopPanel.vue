<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { accountApi, ApiError, keepPending, type InventoryItem, type ShopCatalog, type ShopOffer } from './account-api'
import { pendingOperation } from './pending-operation'

const props = defineProps<{ userId: string; walletRevision: number; disabled: boolean; inventory: InventoryItem[] }>()
const emit = defineEmits<{ purchased: [InventoryItem[]]; exchanging: [boolean] }>()
const catalog = ref<ShopCatalog>()
const loading = ref(false)
const exchanging = ref(false)
const error = ref('')
const message = ref('')
const receipt = pendingOperation<{ itemCode: string; requestId: string }>(props.userId, 'exchange')
const pending = ref(receipt.read())
let disposed = false
let refreshRequested = false

async function refresh() {
  if (disposed) return
  if (loading.value || exchanging.value) {
    refreshRequested = true
    return
  }
  loading.value = true
  try {
    const result = await accountApi.shop()
    if (!disposed) catalog.value = result
  } catch {
    if (!disposed && !catalog.value) error.value = '暂时无法载入兑换清单'
  } finally {
    if (!disposed) {
      loading.value = false
      refreshAgain()
    }
  }
}

function refreshAgain() {
  if (refreshRequested) {
    refreshRequested = false
    void refresh()
  }
}

function canExchange(offer: ShopOffer) {
  if (loading.value || exchanging.value || props.disabled || !catalog.value) return false
  if (pending.value) return pending.value.itemCode === offer.itemCode
  if (offer.ingredient) {
    const owned = props.inventory.find(item => item.itemCode === offer.ingredient?.itemCode)
    return (owned?.quantity ?? 0) >= offer.ingredient.quantity
  }
  return catalog.value.balance >= offer.cost
}

async function exchange(offer: ShopOffer) {
  if (!canExchange(offer) || disposed) return
  const request = pending.value ?? { itemCode: offer.itemCode, requestId: crypto.randomUUID() }
  const recovering = Boolean(pending.value)
  pending.value = request
  receipt.write(request)
  error.value = ''
  message.value = ''
  exchanging.value = true
  emit('exchanging', true)
  try {
    const result = await accountApi.exchangeItem(request.itemCode, request.requestId)
    const [current, bag] = recovering ? await Promise.all([accountApi.shop(), accountApi.inventory()]) : [undefined, result.inventory]
    receipt.write()
    if (disposed) return
    if (current) catalog.value = current
    else if (catalog.value) catalog.value = { ...catalog.value, balance: result.balance }
    pending.value = undefined
    message.value = offer.displayName + '已放入背包'
    emit('purchased', bag)
  } catch (failure) {
    if (!keepPending(failure)) {
      receipt.write()
      pending.value = undefined
      refreshRequested = true
    }
    if (!disposed) error.value = pending.value ? '兑换结果未确认，请重试同一个道具'
      : failure instanceof ApiError ? failure.message : '兑换没有完成'
  } finally {
    if (!disposed) {
      exchanging.value = false
      emit('exchanging', false)
      refreshAgain()
    }
  }
}

watch(() => props.walletRevision, refresh)
onMounted(() => {
  void refresh()
  window.addEventListener('focus', refresh)
  window.addEventListener('online', refresh)
})
onUnmounted(() => {
  disposed = true
  window.removeEventListener('focus', refresh)
  window.removeEventListener('online', refresh)
})
</script>

<template>
  <section class="shop" aria-label="道具兑换">
    <h2>道具兑换</h2>
    <p v-if="error" role="alert">{{ error }}</p>
    <p v-if="message" role="status">{{ message }}</p>
    <p v-if="pending && !exchanging && !error" role="status">有一笔兑换待确认，请重试同一个道具。</p>
    <ul v-if="catalog">
      <li v-for="offer in catalog.offers" :key="offer.itemCode">
        <span>{{ offer.displayName }} · {{ offer.ingredient
          ? `${offer.ingredient.displayName} × ${offer.ingredient.quantity}` : `${offer.cost} 元宝` }}</span>
        <button type="button" :disabled="!canExchange(offer)" @click="exchange(offer)">
          {{ pending?.itemCode === offer.itemCode && !exchanging ? '重试兑换' : '兑换' }}{{ offer.displayName }}
        </button>
      </li>
    </ul>
    <button v-else-if="!loading" type="button" @click="refresh">重新载入</button>
  </section>
</template>

<style scoped>
.shop { border-block-start: 1px solid #a58e78; padding: 14px 20px 16px; }
h2 { margin: 0; font-size: 1rem; }
ul { list-style: none; padding: 0; margin: 8px 0 0; }
li { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; justify-content: space-between; }
li + li { margin-top: 6px; }
button { font: inherit; min-height: 32px; }
</style>

