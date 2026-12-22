<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { accountApi, ApiError, type CollectionStatus } from './account-api'

const props = defineProps<{ inventoryRevision: number }>()
const emit = defineEmits<{ claimed: [] }>()
const view = ref<CollectionStatus>()
const open = ref(false)
const busy = ref(false)
const error = ref('')
const filter = ref<'all' | 'owned' | 'missing'>('all')
const groups = { travel: '旅行纪念品', furniture: '小屋家具' } as const
const visible = computed(() => (view.value?.catalog ?? []).filter(item =>
  filter.value === 'all' || (filter.value === 'owned' ? item.quantity > 0 : item.quantity === 0)))
let disposed = false
let refreshQueued = false

async function update(claim?: string) {
  if (disposed) return
  if (busy.value) {
    if (!claim) refreshQueued = true
    return
  }
  busy.value = true
  error.value = ''
  try {
    const next = claim ? await accountApi.claimCollection(claim) : await accountApi.collections()
    if (!disposed) {
      view.value = next
      if (claim) emit('claimed')
    }
  } catch (failure) {
    if (!disposed) error.value = failure instanceof ApiError ? failure.message : '暂时无法读取收藏图鉴'
  } finally {
    busy.value = false
    if (refreshQueued && !disposed) {
      refreshQueued = false
      void update()
    }
  }
}

function toggle(event: Event) {
  open.value = (event.currentTarget as HTMLDetailsElement).open
  if (open.value) void update()
}

watch(() => props.inventoryRevision, () => { if (open.value) void update() })
onUnmounted(() => { disposed = true })
</script>

<template>
  <details class="collection-sets" @toggle="toggle">
    <summary>收藏套装</summary>
    <p v-if="error" role="alert">{{ error }} <button type="button" @click="update()">重新载入</button></p>
    <ul v-if="view" aria-label="套装进度">
      <li v-for="entry in view.entries" :key="entry.code">
        <strong>{{ entry.label }}</strong>
        <ul>
          <li v-for="piece in entry.pieces" :key="piece.itemCode">
            {{ piece.displayName }} · {{ piece.quantity > 0 ? '已收集' : '待收集' }}
          </li>
        </ul>
        <span v-if="entry.claimed">已领奖</span>
        <button v-else type="button" :disabled="busy || !entry.complete" @click="update(entry.code)">领取{{ entry.label }}奖励</button>
      </li>
    </ul>
    <section v-if="view?.catalog" aria-label="收藏图鉴">
      <h3>收藏图鉴</h3>
      <label>收集状态 <select v-model="filter">
        <option value="all">全部</option>
        <option value="owned">已收集</option>
        <option value="missing">待收集</option>
      </select></label>
      <template v-for="(label, category) in groups" :key="category">
        <div v-if="visible.some(item => item.category === category)" role="group" :aria-label="label">
          <h4>{{ label }}</h4>
          <ul>
            <li v-for="item in visible.filter(item => item.category === category)" :key="item.itemCode">
              <strong>{{ item.displayName }}</strong> · {{ item.quantity > 0 ? `已收集 × ${item.quantity}` : '待收集' }}
              <span class="collection-source">{{ item.source }}</span>
            </li>
          </ul>
        </div>
      </template>
      <p v-if="!visible.length">这个收集状态下没有物品。</p>
    </section>
  </details>
</template>

<style scoped>
.collection-sets { padding: 14px 20px; border-block-start: 1px solid #a58e78; }
summary { cursor: pointer; }
ul { padding-inline-start: 1.2rem; margin-block: 8px; }
button { font: inherit; min-height: 30px; }
.collection-source { display: block; color: #66566c; }
</style>
