<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import {
  categories, careGains, goodsEffects, careGoods, replacementText, timedReplacement, useGood,
  type CareCategory, type CareSave, type CareGood, type GoodUseOptions, type GoodUseResult,
} from './classic-care'
import { goodsImage } from './classic-catalog'

const props = defineProps<{
  pet: CareSave
  now: number
  art: boolean
  busy: boolean
  notice?: { category: CareCategory; message: string }
  error: string
  use: (good: CareGood, options?: GoodUseOptions) => Promise<GoodUseResult>
}>()
const emit = defineEmits<{ shop: [category: CareCategory, from: HTMLElement] }>()
const dialog = ref<HTMLDialogElement>()
const heading = ref<HTMLHeadingElement>()
const detailHeading = ref<HTMLHeadingElement>()
const category = ref<CareCategory>('food')
const search = ref('')
const chosen = ref<CareGood>()
const confirmsReplacement = ref<GoodUseOptions['replacement']>()
const inventory = computed(() => careGoods.filter(good => good.category === category.value && (props.pet.inventory[good.id] ?? 0) > 0))
const visible = computed(() => {
  const query = search.value.trim().toLocaleLowerCase()
  return inventory.value.filter(good => good.name.toLocaleLowerCase().includes(query))
})
const preview = computed(() => {
  const after = chosen.value && useGood(props.pet, chosen.value)
  return after && chosen.value ? careGains(props.pet, after) || (chosen.value.minutes ? '启动持续效果' : '对应状态已满') : ''
})
let trigger: HTMLElement | undefined

function imagePath(name: string) {
  return import.meta.env.BASE_URL + '__classic-pet/care-' + name
}

function selectCategory(choice: CareCategory) {
  category.value = choice
  chosen.value = undefined
  confirmsReplacement.value = undefined
  search.value = ''
}

async function open(choice: CareCategory, from: HTMLElement) {
  if (!dialog.value || dialog.value.open) return
  trigger = from
  selectCategory(choice)
  dialog.value.showModal()
  await nextTick()
  heading.value?.focus({ preventScroll: true })
}

function close(restoreTrigger = true) {
  if (!restoreTrigger) trigger = undefined
  dialog.value?.close()
}

defineExpose({ open, close })

function restoreFocus() {
  if (trigger?.isConnected) trigger.focus({ preventScroll: true })
  trigger = undefined
}

async function pick(good: CareGood) {
  chosen.value = good
  confirmsReplacement.value = undefined
  await nextTick()
  if (window.matchMedia('(max-width: 600px)').matches) detailHeading.value?.focus()
}

async function apply(confirmed = false) {
  if (!chosen.value || !preview.value || props.busy) return
  const good = chosen.value
  const initial = !confirmed && timedReplacement(props.pet, good, Date.now())
  if (initial) {
    confirmsReplacement.value = initial
    return
  }
  const result = await props.use(good, { replacement: confirmed ? confirmsReplacement.value : undefined })
  if (dialog.value?.open && chosen.value?.id === good.id) {
    confirmsReplacement.value = result && 'replacement' in result ? result.replacement : undefined
    if (!confirmsReplacement.value) detailHeading.value?.focus({ preventScroll: true })
  }
}
</script>

<template>
  <dialog ref="dialog" class="inventory-dialog" aria-labelledby="inventory-title" @close="restoreFocus">
    <header class="inventory-header">
      <h2 id="inventory-title" ref="heading" tabindex="-1">背包</h2>
      <div class="inventory-actions">
        <button class="secondary" type="button" @click="emit('shop', category, $event.currentTarget as HTMLElement)">去购物</button>
        <button class="secondary inventory-close" type="button" aria-label="关闭背包" @click="close()">×</button>
      </div>
    </header>
    <div class="inventory-content">
      <div class="inventory-tools">
        <nav aria-label="背包分类">
          <button v-for="entry in categories" :key="entry.id" class="secondary" type="button"
            :aria-pressed="entry.id === category" @click="selectCategory(entry.id)">
            <img v-if="art" :src="imagePath(entry.icon)" alt="" width="20" height="20" />
            {{ entry.label }}
          </button>
        </nav>
        <label>按名称找 <input v-model="search" type="search" /></label>
      </div>
      <div class="inventory-layout">
        <div>
          <ul v-if="visible.length" class="inventory-grid">
            <li v-for="good in visible" :key="good.id">
              <button type="button" :aria-pressed="chosen?.id === good.id" @click="pick(good)">
                <img v-if="art && goodsImage(good)" :src="goodsImage(good)" alt="" width="48" height="48" loading="lazy" />
                <strong>{{ good.name }}</strong>
                <span>库存 {{ pet.inventory[good.id] }}</span>
              </button>
            </li>
          </ul>
          <p v-else class="empty-stock">{{ inventory.length ? '没有找到这个道具。' : '这一类道具已经用完了。' }}</p>
        </div>
        <section v-if="chosen" class="inventory-detail" :aria-label="chosen.name">
          <h3 ref="detailHeading" tabindex="-1">{{ chosen.name }}</h3>
          <p class="inventory-effects">{{ goodsEffects(chosen) }}</p>
          <p v-if="chosen.description">{{ chosen.description }}</p>
          <p v-if="preview">预计获得 {{ preview }}</p>
          <p v-else-if="pet.health === 0 && pet.inventory[chosen.id]">请先治疗企鹅。</p>
          <p v-else-if="pet.pausedAt !== undefined && pet.inventory[chosen.id]">恢复成长后就可以使用这件道具。</p>
          <p v-if="confirmsReplacement">{{ replacementText(pet, chosen, now, confirmsReplacement) }}</p>
          <div v-if="confirmsReplacement" class="inventory-actions">
            <button class="primary" type="button" :disabled="busy || !preview" @click="apply(true)">确认使用</button>
            <button class="secondary" type="button" @click="confirmsReplacement = undefined">取消</button>
          </div>
          <button v-else class="primary" type="button" :disabled="busy || !preview" @click="apply()">
            {{ pet.inventory[chosen.id] ? '使用' : '已用完' }}
          </button>
        </section>
      </div>
      <p v-if="error" class="inventory-error" role="alert">{{ error }}</p>
      <p class="feedback" role="status">{{ notice?.category === category ? notice.message : '' }}</p>
    </div>
  </dialog>
</template>

<style scoped>
.inventory-dialog { box-sizing: border-box; width: min(860px, calc(100% - 30px)); max-height: calc(100% - 30px); padding: 0; border: 1px solid #aa927d; border-radius: 10px; color: #303044; background: #fff2d9; font-size: 1rem; line-height: 1.45; }
.inventory-dialog::backdrop { background: #262134a8; }
.inventory-header { position: sticky; top: 0; z-index: 1; display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 12px 16px; background: #ebd9b8; }
.inventory-header h2 { font-size: 1.25rem; }
.inventory-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; }
.inventory-content { display: grid; gap: 12px; padding: 16px; }
.inventory-tools, .inventory-tools nav { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.inventory-tools { justify-content: space-between; gap: 10px; }
.inventory-tools label { display: flex; align-items: center; gap: 6px; }
.inventory-tools input { box-sizing: border-box; min-width: 0; width: min(138px, 45vw); padding: 6px; border: 1px solid #b79a7b; border-radius: 4px; background: #fff9eb; color: #303044; }
.inventory-layout { display: grid; grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr); align-items: start; gap: 12px; }
.inventory-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 112px), 1fr)); gap: 6px; margin: 0; padding: 0; list-style: none; }
.inventory-grid button { display: grid; width: 100%; height: 100%; justify-items: center; align-content: center; gap: 4px; padding: 7px 5px; border: 1px solid #dbc4a9; border-radius: 6px; background: #fff9eb; color: inherit; overflow-wrap: anywhere; }
.inventory-grid button[aria-pressed="true"], .inventory-tools button[aria-pressed="true"] { border-color: #8e7391; background: #f0e4f3; }
.inventory-grid img, .inventory-tools img { object-fit: contain; image-rendering: pixelated; }
.inventory-detail { display: grid; justify-items: start; gap: 8px; padding: 10px; border: 1px solid #dbc4a9; border-radius: 6px; background: #fff9eb; }
.inventory-effects, .empty-stock { color: #5e516d; }
.inventory-content .feedback { margin: 0; }
.inventory-error { color: #813b34; }
@media (max-width: 600px) {
  .inventory-dialog { width: 100%; max-width: none; height: 100%; max-height: none; margin: 0; border-radius: 0; }
  .inventory-layout { grid-template-columns: minmax(0, 1fr); }
  .inventory-tools { align-items: start; flex-direction: column; }
}
</style>
