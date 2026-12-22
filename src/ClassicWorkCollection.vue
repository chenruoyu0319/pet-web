<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { CareSave } from './classic-care'
import { goodsById, goodsImage, stockName, type GoodsCategory } from './classic-catalog'
import { collectedGoods, shiftGiftIds } from './classic-work'
import { workBonusIds } from './classic-work-tasks'

const props = defineProps<{ pet: CareSave; art: boolean }>()
const emit = defineEmits<{ back: [] }>()
const pool = [...new Set([...shiftGiftIds, ...workBonusIds])].map(id => goodsById.get(id)!)
const categories = [...new Set(pool.map(good => good.category))]
const category = ref<GoodsCategory | ''>('')
const onlyCollected = ref(false)
const known = computed(() => collectedGoods(props.pet))
const totalCollected = computed(() => pool.filter(good => known.value.has(good.id)).length)
const matches = computed(() => pool.filter(good => (!category.value || category.value === good.category)
  && (!onlyCollected.value || known.value.has(good.id))))
const page = ref(1)
const pageSize = 16
const pageCount = computed(() => Math.max(1, Math.ceil(matches.value.length / pageSize)))
const current = computed(() => matches.value.slice((page.value - 1) * pageSize, page.value * pageSize))
watch([category, onlyCollected], () => { page.value = 1 })
watch(pageCount, count => { page.value = Math.min(page.value, count) })
</script>

<template>
  <section class="reward-book" aria-label="餐补图鉴">
    <div class="reward-controls">
      <button class="secondary" type="button" @click="emit('back')">返回</button>
      <p>已收集 {{ totalCollected }} / {{ pool.length }}</p>
    </div>
    <div class="reward-controls">
      <label>分类
        <select v-model="category">
          <option value="">全部</option>
          <option v-for="item in categories" :key="item" :value="item">{{ stockName[item] }}</option>
        </select>
      </label>
      <label><input v-model="onlyCollected" type="checkbox" /> 只看已收集</label>
    </div>
    <p v-if="!current.length">这个分类还没有收集记录。</p>
    <ul v-else>
      <li v-for="good in current" :key="good.id" :data-collected="known.has(good.id)">
        <img v-if="art && goodsImage(good)" :src="goodsImage(good)" alt="" width="36" height="36" loading="lazy" />
        <div><strong>{{ good.name }}</strong><span>{{ known.has(good.id) ? '已收集' : '未收集' }}</span></div>
      </li>
    </ul>
    <div v-if="pageCount > 1" class="reward-controls" aria-label="图鉴分页">
      <button class="secondary" type="button" :disabled="page <= 1" @click="page--">上一页</button>
      <span>第 {{ page }} / {{ pageCount }} 页</span>
      <button class="secondary" type="button" :disabled="page >= pageCount" @click="page++">下一页</button>
    </div>
  </section>
</template>

<style scoped>
.reward-book { display: grid; gap: 10px; }
.reward-controls { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; }
.reward-book ul { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5px; list-style: none; margin: 0; padding: 0; }
.reward-book li { display: flex; align-items: center; gap: 6px; min-width: 0; padding: 6px; border: 1px solid #dbc4a9; border-radius: 6px; background: #fff9eb; }
.reward-book li div { display: grid; gap: 2px; overflow-wrap: anywhere; }
.reward-book li img { flex: none; object-fit: contain; image-rendering: pixelated; }
.reward-book li[data-collected='false'] img { opacity: .56; }
.reward-book li span { font-size: .88rem; color: #5e516d; }
.reward-book li[data-collected='true'] span { color: #315f3f; }
</style>
