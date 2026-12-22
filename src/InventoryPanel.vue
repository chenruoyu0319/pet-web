<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { accountApi, ApiError, type InventoryItem } from './account-api'

const props = defineProps<{ inventory: InventoryItem[]; careDisabled: boolean }>()
const emit = defineEmits<{ useSupply: [InventoryItem] }>()
const supplies: Record<string, string> = { food_basic: '点心', soap_basic: '肥皂', food_stew: '暖汤', food_porridge: '麦片粥' }
const foodSatiety: Record<string, number> = { food_stew: 35, food_porridge: 30 }
const favorites = ref<string[]>([])
const favoriteBusy = ref(false)
const favoriteError = ref('')
let disposed = false
const groups = [
  { label: '照料道具', includes: (code: string) => code.startsWith('food_') || code.startsWith('soap_') },
  { label: '家具', includes: (code: string) => code.startsWith('furniture_') },
  { label: '旅行纪念品', includes: (code: string) => code.startsWith('travel_') },
  { label: '鱼塘', includes: (code: string) => code.startsWith('pond_') },
] as const
const sections = computed(() => [
  ...groups.map(group => ({ label: group.label, items: props.inventory.filter(item => group.includes(item.itemCode)) })),
  { label: '其他', items: props.inventory.filter(item => !groups.some(group => group.includes(item.itemCode))) },
].filter(group => group.items.length))

const favoriteItems = computed(() => favorites.value.map(itemCode => props.inventory.find(item => item.itemCode === itemCode)
  ?? { itemCode, displayName: supplies[itemCode] ?? itemCode, quantity: 0 }))

function useLabel(item: InventoryItem) {
  return item.itemCode === 'soap_basic' ? '用肥皂清洁' : '喂' + item.displayName
}

async function loadFavorites() {
  if (favoriteBusy.value || disposed) return
  favoriteBusy.value = true
  try {
    const result = await accountApi.favoriteSupplies()
    if (!disposed) {
      favoriteError.value = ''
      favorites.value = result
    }
  } catch (failure) {
    if (!disposed) favoriteError.value = failure instanceof ApiError ? failure.message : '暂时无法读取常用道具'
  } finally {
    if (!disposed) favoriteBusy.value = false
  }
}

async function toggleFavorite(itemCode: string) {
  if (favoriteBusy.value || disposed) return
  const selected = !favorites.value.includes(itemCode)
  favoriteBusy.value = true
  favoriteError.value = ''
  try {
    await accountApi.changeFavoriteSupply(itemCode, selected)
    if (!disposed) favorites.value = selected ? [...favorites.value, itemCode].sort() : favorites.value.filter(code => code !== itemCode)
  } catch (failure) {
    if (!disposed) favoriteError.value = failure instanceof ApiError ? failure.message : '暂时无法更新常用道具'
  } finally {
    if (!disposed) favoriteBusy.value = false
  }
}

onMounted(() => { void loadFavorites(); window.addEventListener('focus', loadFavorites) })
onUnmounted(() => { disposed = true; window.removeEventListener('focus', loadFavorites) })
</script>

<template>
  <section id="pet-inventory" class="inventory" aria-label="背包" tabindex="-1">
    <h2>背包</h2>
    <p v-if="favoriteError" role="alert">{{ favoriteError }} <button type="button" @click="loadFavorites">刷新常用</button></p>
    <div v-if="favoriteItems.length" class="inventory-group" role="group" aria-label="常用照料道具">
      <h3>常用</h3>
      <ul>
        <li v-for="item in favoriteItems" :key="item.itemCode">
          <span>{{ item.displayName }} × {{ item.quantity }}</span>
          <button type="button" :disabled="careDisabled || item.quantity === 0" @click="emit('useSupply', item)">{{ useLabel(item) }}</button>
          <span v-if="item.quantity === 0">用完了</span>
        </li>
      </ul>
    </div>
    <p v-if="!sections.length">背包是空的。</p>
    <div v-for="group in sections" :key="group.label" class="inventory-group" :aria-label="group.label" role="group">
      <h3>{{ group.label }}</h3>
      <ul>
        <li v-for="item in group.items" :key="item.itemCode">
          <span>{{ item.displayName }} × {{ item.quantity }}</span>
          <button v-if="foodSatiety[item.itemCode] && !favorites.includes(item.itemCode)" type="button" :disabled="careDisabled || item.quantity === 0"
            :title="'饱食度 +' + foodSatiety[item.itemCode]" @click="emit('useSupply', item)">{{ useLabel(item) }}</button>
          <button v-if="supplies[item.itemCode]" type="button" :disabled="favoriteBusy"
            :aria-label="(favorites.includes(item.itemCode) ? '取消常用 ' : '设为常用 ') + item.displayName"
            :aria-pressed="favorites.includes(item.itemCode)" @click="toggleFavorite(item.itemCode)">
            {{ favorites.includes(item.itemCode) ? '已设为常用' : '设为常用' }}
          </button>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.inventory { padding: 12px 20px; border-block-start: 1px solid #a58e78; }
h2 { font-size: 1rem; margin: 0 0 8px; }
h3 { font-size: .875rem; margin: 0; color: #66566c; }
.inventory-group, ul { display: flex; flex-wrap: wrap; gap: 5px 14px; }
.inventory-group { align-items: baseline; }
.inventory-group + .inventory-group { margin-block-start: 6px; }
ul { list-style: none; padding: 0; margin: 0; }
li { display: flex; align-items: center; gap: 6px; }
button { font: inherit; min-height: 30px; }
</style>
