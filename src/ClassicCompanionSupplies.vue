<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import { goodsById, type CareGood, isCareGood } from './classic-catalog'
import { careLogText, carePreferences, defaultCompanionCare, validCompanionCare, type CompanionCare } from './classic-companion-care'
import type { CareSave } from './classic-care'
import { companionActive } from './classic-work'
import { onlineDayStart } from './classic-care'

const props = defineProps<{ pet: CareSave; now: number; busy: boolean }>()
const emit = defineEmits<{ save: [preferences: CompanionCare] }>()
const saved = computed(() => props.pet.workAuto?.care ?? defaultCompanionCare())
const draft = reactive(defaultCompanionCare())
const copy = (value: CompanionCare): CompanionCare => ({
  food: { ...value.food }, clean: { ...value.clean }, toy: { ...value.toy }, restock: value.restock, budget: value.budget,
  homeCare: value.homeCare, exam: value.exam, heal: value.heal, revive: value.revive, notify: value.notify, fish: value.fish, fishFeed: value.fishFeed, farm: value.farm,
})
watch(() => JSON.stringify(copy(saved.value)), () => Object.assign(draft, copy(saved.value)), { immediate: true })
const owned = computed(() => Object.entries(props.pet.inventory).flatMap(([id, quantity]) => {
  const good = goodsById.get(id)
  return quantity && good && isCareGood(good) ? [{ good, quantity }] : []
}))
function options(category: CareGood['category']) {
  return owned.value.filter(entry => entry.good.category === category)
}
const spent = computed(() => props.pet.workCareSpend?.day === onlineDayStart(props.now) ? props.pet.workCareSpend.coins : 0)
const date = new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
const changed = computed(() => JSON.stringify(copy(draft)) !== JSON.stringify(copy(saved.value)))
</script>

<template>
  <form class="supplies-settings" aria-label="贴心宝贝照料设置" @submit.prevent="emit('save', copy(draft))">
    <h3>贴心宝贝 · 自动照料</h3>
    <p v-if="!companionActive(pet.workAuto, now)">可以先保存设置，开通贴心宝贝后生效。</p>
    <label><input v-model="draft.homeCare" type="checkbox" /> 空闲和学习时也自动使用背包道具</label>
    <p>每分钟最多使用一件，按饱食、清洁、心情依次检查。离线补算时也会消耗库存和已开启的补货预算。</p>
    <label><input v-model="draft.exam" type="checkbox" /> 课时修满且健康时自动通过升学考试</label>
    <div v-for="{ category, label } in carePreferences" :key="category" class="supply-row">
      <label>{{ label }}低于 <input v-model.number="draft[category].below" type="number" min="0" max="100" required /> %</label>
      <label>优先使用
        <select v-model="draft[category].id" :aria-label="`${label}优先道具`">
          <option value="">自动选择</option>
          <option v-for="{ good, quantity } in options(category)" :key="good.id" :value="good.id">{{ good.name }} × {{ quantity }}</option>
          <option v-if="draft[category].id && !pet.inventory[draft[category].id]" :value="draft[category].id">
            {{ goodsById.get(draft[category].id)?.name }}（已用完）
          </option>
        </select>
      </label>
    </div>
    <p>设为 0% 可关闭该项。指定道具用完后，会从背包中自动选择。</p>
    <label><input v-model="draft.restock" type="checkbox" /> 缺少道具时自动补货</label>
    <label><input v-model="draft.heal" type="checkbox" /> 空闲或因病停工后自动就医</label>
    <label><input v-model="draft.revive" type="checkbox" /> 倒下时自动使用还魂丹复活</label>
    <p>优先使用库存。缺药时按诊所价格购药，费用计入每日预算。</p>
    <label><input v-model="draft.fish" type="checkbox" /> 自动收获池塘里的成熟鱼</label>
    <label><input v-model="draft.fishFeed" type="checkbox" :disabled="!draft.fish" /> 同时喂养未成熟的鱼，每尾 10 元宝，计入每日预算</label>
    <label><input v-model="draft.farm" type="checkbox" /> 关闭农场后自动收获、清理、照料和播种</label>
    <label><input v-model="draft.notify" type="checkbox" /> 在小屋提示自动照料结果</label>
    <label>每日预算 <input v-model.number="draft.budget" type="number" min="0" max="10000000" required /> 元宝</label>
    <p>今日已用 {{ spent }} 元宝 · 北京时间 06:00 更新</p>
    <button class="secondary" type="submit"
      :disabled="busy || !validCompanionCare(draft) || !changed">保存照料设置</button>
  </form>
  <details class="supplies-settings">
    <summary>贴心宝贝照料记录</summary>
    <p v-if="!pet.workCareLog?.length">还没有自动照料记录。</p>
    <ol v-else>
      <li v-for="(entry, index) in pet.workCareLog" :key="`${entry.at}-${entry.kind}-${index}`">
        <time>{{ date.format(entry.at) }}</time> {{ careLogText(entry) }}
      </li>
    </ol>
  </details>
</template>

<style scoped>
.supplies-settings { display: grid; gap: 7px; padding: 9px; border: 1px solid #dbc4a9; border-radius: 6px; background: #fff9eb; }
.supply-row { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.supplies-settings input[type='number'] { width: 5.1em; }
.supplies-settings select { max-width: 12rem; }
.supplies-settings button { justify-self: start; }
.supplies-settings ol { display: grid; gap: 5px; margin: 6px 0 0; padding: 0; list-style: none; }
.supplies-settings time { color: #5e516d; margin-inline-end: 4px; }
</style>
