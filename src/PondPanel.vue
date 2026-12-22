<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { accountApi, ApiError, keepPending, type InventoryItem, type PondView } from './account-api'
import { pendingOperation } from './pending-operation'

const props = defineProps<{ userId: string }>()
const emit = defineEmits<{ inventory: [InventoryItem[]] }>()
type Operation = { action: 'stock' | 'harvest'; id: string }
const store = pendingOperation<Operation>(props.userId, 'pond')
const changedKey = 'pet-reborn:pond:' + props.userId
const pending = ref(store.read())
const pond = ref<PondView>()
const busy = ref(false)
const error = ref('')
const notice = ref('')
const seconds = ref(0)
const fry = computed(() => pond.value?.inventory.find(item => item.itemCode === 'pond_fry')?.quantity ?? 0)
let deadline = 0
let timer: number | undefined
let nextPoll = 0
let disposed = false

function track(next: PondView) {
  pond.value = next
  deadline = next.fish ? performance.now() + Date.parse(next.fish.readyAt) - Date.parse(next.serverTime) : 0
  tick()
}

function tick() {
  seconds.value = Math.max(0, Math.ceil((deadline - performance.now()) / 1000))
}

async function load() {
  if (disposed || busy.value || !navigator.onLine) return
  busy.value = true
  try {
    const result = await accountApi.pond()
    if (!disposed) {
      track(result)
      error.value = ''
    }
  } catch { if (!disposed) error.value = '暂时无法查看鱼塘' }
  finally { if (!disposed) busy.value = false }
}

async function run(action: Operation['action']) {
  if (busy.value || disposed) return
  const id = action === 'stock' ? crypto.randomUUID() : pond.value?.fish?.id
  const operation = pending.value ?? (id ? { action, id } : undefined)
  if (!operation) return
  pending.value = operation
  store.write(operation)
  busy.value = true
  error.value = ''
  notice.value = ''
  try {
    const result = operation.action === 'stock' ? await accountApi.stockPond(operation.id) : await accountApi.harvestPond(operation.id)
    store.write()
    if (disposed) return
    pending.value = undefined
    track(result)
    emit('inventory', result.inventory)
    notice.value = operation.action === 'stock' ? '鱼苗已投放' : '小鲤鱼已收进背包'
    try { localStorage.setItem(changedKey, crypto.randomUUID()) } catch { /* Focus and polling still refresh. */ }
  } catch (failure) {
    if (!keepPending(failure)) {
      store.write()
      if (!disposed) pending.value = undefined
    }
    if (!disposed) error.value = failure instanceof ApiError ? failure.message : '操作结果待确认，请重试'
  } finally { if (!disposed) busy.value = false }
}

function sync(event: StorageEvent) {
  if (event.key === changedKey) void load()
}

onMounted(() => {
  void load()
  window.addEventListener('focus', load)
  window.addEventListener('online', load)
  window.addEventListener('storage', sync)
  timer = window.setInterval(() => {
    tick()
    if (!document.hidden && performance.now() >= nextPoll) {
      nextPoll = performance.now() + 10000
      void load()
    }
  }, 1000)
})
onUnmounted(() => {
  disposed = true
  window.clearInterval(timer)
  window.removeEventListener('focus', load)
  window.removeEventListener('online', load)
  window.removeEventListener('storage', sync)
})
</script>

<template>
  <section class="pond-panel" aria-label="广场鱼塘">
    <h2>广场鱼塘</h2>
    <p v-if="error" role="alert">{{ error }}</p>
    <p v-if="notice" role="status">{{ notice }}</p>
    <button v-if="pending" :disabled="busy" type="button" @click="run(pending.action)">确认上次鱼塘操作</button>
    <template v-else-if="pond">
      <template v-if="pond.fish">
        <p>{{ seconds > 0 ? `小鲤鱼正在长大 · 约 ${seconds} 秒` : '小鲤鱼可以收获了' }}</p>
        <button type="button" :disabled="busy || seconds > 0" @click="run('harvest')">收获小鲤鱼</button>
      </template>
      <template v-else>
        <p>鱼位空着，背包有 {{ fry }} 尾鱼苗。</p>
        <button type="button" :disabled="busy || !fry" @click="run('stock')">投放小鲤鱼苗</button>
        <a v-if="!fry" href="#pet-inventory">去背包兑换鱼苗</a>
      </template>
    </template>
    <button v-else-if="!busy" type="button" @click="load">重试查看鱼塘</button>
  </section>
</template>

<style scoped>
.pond-panel { padding: 12px; }
h2 { margin: 0; font-size: 1rem; }
button, a { font: inherit; }
a { margin-inline-start: 8px; }
</style>
