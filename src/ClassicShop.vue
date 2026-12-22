<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { catalog, goodsById, goodsEffects, goodsImage, isCareGood, stockName, type Good, type GoodsCategory } from './classic-catalog'
import { careGains, goodsStock, growthProgress, replacementText, timedReplacement, useGood,
  type CareSave, type GoodUseOptions, type GoodUseResult } from './classic-care'
import { pinkStatus } from './classic-pink-diamond'
import { groupFor, purchaseRestriction, shopPrice, shopGroups, type PurchaseLine, type ShopGroup } from './classic-shop'
import { medicineUseDescription } from './classic-health'

const props = defineProps<{
  pet: CareSave
  now: number
  art: boolean
  still: boolean
  portrait?: string
  busy: boolean
  error: string
  purchase: (items: PurchaseLine[]) => Promise<{ message: string; ok: boolean }>
  use: (good: Good, options?: GoodUseOptions) => Promise<GoodUseResult>
}>()
const emit = defineEmits<{ medicine: [id: string]; purchased: [checkout: boolean] }>()
const dialog = ref<HTMLDialogElement>()
const heading = ref<HTMLHeadingElement>()
const cartButton = ref<HTMLButtonElement>()
const group = ref<ShopGroup>(shopGroups[0])
const category = ref<GoodsCategory>('food')
const ownedCategory = ref<GoodsCategory>('food')
const search = ref('')
const page = ref(1)
const onlyAvailable = ref(false)
const prescription = ref<string>()
const cart = ref<Record<string, number>>({})
const view = ref<'browse' | 'cart'>('browse')
const result = ref<{ message: string; ok: boolean }>()
const pendingUse = ref<{ good: Good; replacement?: GoodUseOptions['replacement'] }>()
const useQuantity = ref<number | string>(1)
const usePreview = computed(() => {
  const good = pendingUse.value?.good
  if (good?.category !== 'nums' || typeof useQuantity.value !== 'number') return
  const outcome = useGood(props.pet, good, props.now, useQuantity.value)
  if (outcome) return { gains: careGains(props.pet, outcome) || '属性未变化', critical: outcome.health === 0 }
})
const level = computed(() => growthProgress(props.pet.growth).level)
const member = computed(() => pinkStatus(props.pet, props.now).active)
const price = (good: Good) => shopPrice(good, member.value)
const restriction = (good: Good) => purchaseRestriction(good, level.value, member.value)
const products = computed(() => {
  const query = search.value.trim().toLocaleLowerCase()
  return catalog.filter(good => good.price !== undefined && good.category === category.value
    && (group.value.id !== 'recommended' || good.recommended)
    && (!onlyAvailable.value || !restriction(good))
    && good.name.toLocaleLowerCase().includes(query))
})
const pageSize = 6
const pages = computed(() => Math.max(1, Math.ceil(products.value.length / pageSize)))
const visible = computed(() => products.value.slice((page.value - 1) * pageSize, page.value * pageSize))
watch([group, category, search, onlyAvailable], () => { page.value = 1 })
watch(pages, count => { page.value = Math.min(page.value, count) })
const owned = computed(() => catalog.filter(good => good.category === ownedCategory.value && goodsStock(props.pet, good)))
const cartRows = computed(() => Object.entries(cart.value)
  .map(([id, quantity]) => ({ good: goodsById.get(id)!, quantity })))
const count = computed(() => cartRows.value.reduce((sum, line) => sum + line.quantity, 0))
const total = computed(() => cartRows.value.reduce((sum, line) => sum + line.quantity * price(line.good), 0))
const invalidCart = computed(() => cartRows.value.some(({ good }) => !!restriction(good)))
const categoryNames = Object.keys(stockName) as GoodsCategory[]
let trigger: HTMLElement | undefined

function description(good: Good) { return good.category === 'medicine' ? medicineUseDescription(good.id) : good.description }

async function open(choice: GoodsCategory, from: HTMLElement, medicineId?: string) {
  if (!dialog.value || dialog.value.open) return
  trigger = from
  group.value = groupFor(choice)
  category.value = ownedCategory.value = choice
  prescription.value = medicineId
  search.value = medicineId ? goodsById.get(medicineId)?.name ?? '' : ''
  page.value = 1
  cart.value = {}
  view.value = 'browse'
  onlyAvailable.value = false
  pendingUse.value = result.value = undefined
  dialog.value.showModal()
  dialog.value.scrollTop = 0
  await nextTick()
  heading.value?.focus({ preventScroll: true })
}

function close(restoreTrigger = true) {
  if (!restoreTrigger) trigger = undefined
  dialog.value?.close()
}

defineExpose({ open, close })

function restoreFocus() {
  if (dialog.value?.open) return
  if (trigger?.isConnected) trigger.focus({ preventScroll: true })
  trigger = undefined
}

function chooseGroup(next: ShopGroup) {
  group.value = next
  category.value = next.categories[0]
  search.value = ''
}

function chooseCategory(next: GoodsCategory) {
  category.value = next
  search.value = ''
}

async function showView(next: 'browse' | 'cart') {
  view.value = next
  result.value = undefined
  await nextTick()
  if (dialog.value) dialog.value.scrollTop = 0
  heading.value?.focus({ preventScroll: true })
}

function onCancel(event: Event) {
  if (view.value === 'cart') {
    event.preventDefault()
    void showView('browse')
  }
}

function adjust(good: Good, step: number) {
  const adjusted = Math.min(Number.MAX_SAFE_INTEGER, (cart.value[good.id] ?? 0) + step)
  if (adjusted < 1) delete cart.value[good.id]
  else cart.value[good.id] = adjusted
}

function addToCart(good: Good, event: MouseEvent) {
  adjust(good, 1)
  if (props.still || window.matchMedia('(prefers-reduced-motion: reduce)').matches || !props.art) return
  const button = event.currentTarget as HTMLButtonElement
  const image = button.closest('.product')?.querySelector('img')
  const target = cartButton.value
  if (!dialog.value?.open || !image?.naturalWidth || !target) return
  const from = image.getBoundingClientRect()
  const to = target.getBoundingClientRect()
  const icon = image.cloneNode() as HTMLImageElement
  icon.setAttribute('aria-hidden', 'true')
  icon.classList.add('cart-flight')
  icon.style.left = `${from.left}px`
  icon.style.top = `${from.top}px`
  dialog.value.append(icon)
  const x = to.left + (to.width - from.width) / 2 - from.left
  const y = to.top + (to.height - from.height) / 2 - from.top
  const flight = icon.animate([
    { transform: 'translate(0, 0) scale(1)', opacity: 1 },
    { transform: `translate(${x}px, ${y}px) scale(.25)`, opacity: .15 },
  ], { duration: 500, easing: 'ease-in-out' })
  void flight.finished.then(() => icon.remove(), () => icon.remove())
}

async function buy(items: PurchaseLine[], fromCart = false) {
  if (props.busy) return
  const receipt = await props.purchase(items.map(line => ({ ...line, unitPrice: price(goodsById.get(line.id)!) })))
  result.value = receipt
  if (fromCart && receipt.ok) cart.value = {}
  if (receipt.ok) emit('purchased', fromCart)
}

function checkout() {
  void buy(cartRows.value.map(({ good, quantity }) => ({ id: good.id, quantity })), true)
}

async function useFromStock(good: Good, confirmed = false) {
  if (props.busy) return
  if (good.category === 'medicine') {
    trigger = undefined
    dialog.value?.close()
    emit('medicine', good.id)
    return
  }
  const equipped = timedReplacement(props.pet, good, Date.now())
  if (!confirmed && (equipped || good.category === 'nums')) {
    useQuantity.value = 1
    pendingUse.value = { good, replacement: equipped }
    return
  }
  const quantity = good.category === 'nums' ? useQuantity.value : 1
  if (typeof quantity !== 'number' || (good.category === 'nums' && !usePreview.value)) return
  const replacement = confirmed ? pendingUse.value?.replacement : undefined
  result.value = undefined
  const receipt = await props.use(good, { replacement, quantity })
  if (receipt && 'replacement' in receipt) pendingUse.value = { good, replacement: receipt.replacement }
  else if (receipt) {
    pendingUse.value = undefined
    result.value = { message: receipt.message, ok: true }
  }
}
</script>

<template>
  <dialog ref="dialog" class="shop-dialog" aria-labelledby="shop-title" @close="restoreFocus" @cancel="onCancel">
    <header class="shop-header">
      <h2 id="shop-title" ref="heading" tabindex="-1">{{ view === 'cart' ? '购物车' : '补给商城' }}</h2>
      <div class="shop-balance"><strong v-if="member" class="shop-vip">粉钻八折</strong><span>元宝 <strong>{{ pet.coins }}</strong></span>
        <button v-if="prescription" class="secondary" type="button" @click="dialog?.close()">返回处方</button>
        <button v-else class="secondary shop-close" type="button" aria-label="关闭商城" @click="dialog?.close()">×</button>
      </div>
    </header>
    <div v-if="view === 'browse'" class="shop-layout">
      <details open class="shop-owned">
        <summary>我的背包</summary>
        <div v-if="portrait" class="shop-pet">
          <img :src="portrait" alt="" width="86" height="86" /><span>{{ pet.name }}</span>
        </div>
        <label class="stock-select">库存分类
          <select v-model="ownedCategory">
            <option v-for="key in categoryNames" :key="key" :value="key">{{ stockName[key] }}</option>
          </select>
        </label>
        <p v-if="!owned.length" class="shop-meta">这类道具暂无库存。</p>
        <ul v-else class="stock-list">
          <li v-for="good in owned" :key="good.id" class="stock-item">
            <img v-if="art && goodsImage(good)" :src="goodsImage(good)" alt="" width="34" height="34" loading="lazy" />
            <div class="stock-info">
              <strong>{{ good.name }}</strong>
              <p v-if="goodsEffects(good)" class="shop-meta">{{ goodsEffects(good) }}</p>
              <p v-if="description(good)" class="shop-meta">{{ description(good) }}</p>
              <p class="shop-meta">库存 {{ goodsStock(pet, good) }}</p>
            </div>
            <button class="secondary" type="button" :disabled="busy || (pet.health === 0 && good.category !== 'medicine') || (pet.pausedAt !== undefined && isCareGood(good))"
              @click="useFromStock(good)">{{ good.category === 'medicine' ? '吃药' : '使用' }}</button>
          </li>
        </ul>
        <div v-if="pendingUse" class="stock-confirm">
          <template v-if="pendingUse.good.category === 'nums'">
            <label>使用数量 <input v-model.number="useQuantity" type="number" min="1" :max="goodsStock(pet, pendingUse.good)" step="1" /></label>
            <p v-if="usePreview">预计 {{ usePreview.gains }}<span v-if="usePreview.critical">，企鹅将需要急救。</span></p>
            <p v-else>请输入 1 至 {{ goodsStock(pet, pendingUse.good) }} 的整数。</p>
          </template>
          <p v-else-if="pendingUse.replacement">{{ replacementText(pet, pendingUse.good, now, pendingUse.replacement) }}</p>
          <button class="secondary" type="button" :disabled="busy || (pet.pausedAt !== undefined && isCareGood(pendingUse.good))
            || (pendingUse.good.category === 'nums' && !usePreview)" @click="useFromStock(pendingUse.good, true)">确认使用{{ pendingUse.good.name }}</button>
          <button class="secondary" type="button" @click="pendingUse = undefined">取消</button>
        </div>
      </details>
      <section class="shop-products" aria-label="商城商品">
        <nav class="shop-tabs" aria-label="商城分区">
          <button v-for="entry in shopGroups" :key="entry.id" class="secondary" type="button"
            :aria-pressed="group.id === entry.id" @click="chooseGroup(entry)">{{ entry.label }}</button>
        </nav>
        <div class="filters">
          <nav aria-label="商品类别" class="shop-tabs">
            <button v-for="entry in group.categories" :key="entry" class="secondary" type="button"
              :aria-pressed="category === entry" @click="chooseCategory(entry)">{{ stockName[entry] }}</button>
          </nav>
          <label>按名称找 <input v-model="search" type="search" /></label>
          <label class="available"><input v-model="onlyAvailable" type="checkbox" /> 只看已解锁</label>
        </div>
        <ul v-if="visible.length" class="product-grid">
          <li v-for="good in visible" :key="good.id" class="product">
            <img v-if="art && goodsImage(good)" :src="goodsImage(good)" alt="" width="56" height="56" loading="lazy" />
            <div class="product-description">
              <h3>{{ good.name }}</h3>
              <p v-if="goodsEffects(good)" class="product-effects">{{ goodsEffects(good) }}</p>
              <p v-if="description(good)" class="shop-meta">{{ description(good) }}</p>
              <p v-if="restriction(good)" class="blocked">{{ restriction(good) }}</p>
            </div>
            <div class="product-footer">
              <p class="product-price"><strong>{{ price(good) }} 元宝</strong><del v-if="member" class="shop-meta">{{ good.price }}</del><span class="shop-meta">已有 {{ goodsStock(pet, good) }}</span></p>
              <div class="product-actions">
                <button class="secondary" type="button" :aria-label="`将${good.name}加入购物车`"
                  :disabled="busy || !!restriction(good)" @click="addToCart(good, $event)">
                  {{ cart[good.id] ? `已加 ${cart[good.id]}` : '加购物车' }}
                </button>
                <button class="primary" type="button" :aria-label="`购买${good.name}`"
                  :disabled="busy || !!restriction(good)" @click="buy([{ id: good.id, quantity: 1 }])">购买</button>
              </div>
            </div>
          </li>
        </ul>
        <p v-else class="shop-meta">没有找到符合条件的商品。</p>
        <nav v-if="pages > 1" class="shop-pages" aria-label="商品分页">
          <button class="secondary" type="button" :disabled="page === 1" @click="page--">上一页</button>
          <output>第 {{ page }} / {{ pages }} 页</output>
          <button class="secondary" type="button" :disabled="page >= pages" @click="page++">下一页</button>
        </nav>
      </section>
    </div>
    <div v-else class="cart-content">
      <p v-if="!cartRows.length">购物车是空的。</p>
      <ul v-else class="cart-list">
        <li v-for="{ good, quantity } in cartRows" :key="good.id">
          <div><strong>{{ good.name }}</strong><p class="shop-meta">{{ stockName[good.category] }} · {{ price(good) }} 元宝 / 件</p><p v-if="restriction(good)" class="blocked">{{ restriction(good) }}，请移除后再结算。</p></div>
          <div class="cart-quantity">
            <button class="secondary" type="button" :aria-label="`减少${good.name}10件`" :disabled="busy" @click="adjust(good, -10)">−10</button>
            <button class="secondary" type="button" :aria-label="`减少${good.name}数量`" :disabled="busy" @click="adjust(good, -1)">−</button>
            <output :aria-label="`${good.name}数量`">{{ quantity }}</output>
            <button class="secondary" type="button" :aria-label="`增加${good.name}数量`" :disabled="busy" @click="adjust(good, 1)">+</button>
            <button class="secondary" type="button" :aria-label="`增加${good.name}10件`" :disabled="busy" @click="adjust(good, 10)">+10</button>
          </div>
        </li>
      </ul>
    </div>
    <footer class="shop-footer">
      <p v-if="result" :class="result.ok ? 'shop-success' : 'blocked'" :role="result.ok ? 'status' : 'alert'">{{ result.message }}</p>
      <p v-else-if="error" class="blocked" role="alert">{{ error }}</p>
      <div>
        <span aria-live="polite">{{ count }} 件 · 合计 {{ total }} 元宝</span>
        <button v-if="view === 'browse'" ref="cartButton" class="primary" type="button" @click="showView('cart')">购物车</button>
        <template v-else>
          <button class="secondary" type="button" @click="showView('browse')">继续购物</button>
          <button class="primary" type="button" :disabled="busy || !count || invalidCart" @click="checkout">确认支付</button>
        </template>
      </div>
    </footer>
  </dialog>
</template>

<style scoped>
.shop-dialog { box-sizing: border-box; width: min(1180px, calc(100% - 28px)); max-height: calc(100% - 28px); padding: 0; border: 1px solid #aa927d; border-radius: 10px; background: #fff2d9; color: #303044; overflow: auto; font-size: 1rem; line-height: 1.45; }
.shop-dialog::backdrop { background: #262134a8; }
.cart-flight { position: fixed; z-index: 2; pointer-events: none; object-fit: contain; image-rendering: pixelated; }
.shop-header, .shop-footer { position: sticky; z-index: 1; padding: 10px 16px; background: #ebd9b8; }
.shop-header { top: 0; flex-wrap: wrap; }
.shop-balance { margin-left: auto; flex-wrap: wrap; }
.shop-dialog { scroll-padding-bottom: 7.5rem; }
.shop-header h2 { font-size: 1.25rem; }
.shop-header, .shop-balance, .shop-footer > div, .filters, .stock-item, .cart-list li { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.shop-layout { display: grid; grid-template-columns: clamp(212px, 23%, 268px) minmax(0, 1fr); gap: 16px; padding: 16px; }
.shop-owned { min-width: 0; align-self: start; max-height: min(480px, 64vh); overflow: auto; padding: 10px; border: 1px solid #dbc4a9; border-radius: 6px; background: #fff9eb; }
.shop-owned summary { font-weight: 650; cursor: pointer; }
.shop-pet { display: grid; place-items: center; padding: 4px 0 7px; border-bottom: 1px solid #e6d3b4; color: #5e516d; overflow-wrap: anywhere; }
.shop-pet img { margin-top: -15px; }
.stock-select { display: grid; gap: 5px; margin-block: 8px; }
.stock-select select, .filters input[type="search"] { min-width: 0; min-height: 36px; box-sizing: border-box; padding: 4px 7px; border: 1px solid #b79a7b; border-radius: 4px; background: #fff9eb; font: inherit; color: inherit; }
.stock-list, .product-grid, .cart-list { margin: 0; padding: 0; list-style: none; }
.stock-item { padding: 8px 0; border-top: 1px solid #e6d3b4; }
.stock-item > div { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.stock-info { display: grid; gap: 2px; }
.stock-item > button { flex: none; }
.stock-confirm { display: flex; flex-wrap: wrap; gap: 5px; padding-top: 7px; }
.stock-confirm label { display: flex; align-items: center; gap: 8px; }
.stock-confirm input[type="number"] { width: 5rem; min-height: 34px; padding: 4px 6px; box-sizing: border-box; border: 1px solid #b79a7b; border-radius: 4px; background: #fff9eb; color: inherit; font: inherit; }
.shop-tabs, .product-actions, .cart-quantity { display: flex; flex-wrap: wrap; align-items: center; gap: 7px; }
.filters { flex-wrap: wrap; justify-content: flex-start; gap: 8px 12px; margin-block: 10px 12px; }
.filters input[type="search"] { width: min(154px, 42vw); }
.available { display: inline-flex; align-items: center; gap: 4px; }
.product-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: stretch; gap: 10px; }
.product { display: grid; grid-template-columns: auto minmax(0, 1fr); grid-template-rows: 1fr auto; gap: 9px; min-width: 0; padding: 11px; border: 1px solid #dbc4a9; border-radius: 6px; background: #fff9eb; }
.product-description { grid-area: 1 / 2; min-width: 0; display: grid; align-content: start; gap: 4px; overflow-wrap: anywhere; }
.product:not(:has(> img)) .product-description { grid-column: 1 / -1; }
.product-description h3 { font-size: 1.125rem; }
.product-effects { color: #4f425a; }
.shop-vip { padding: 2px 7px; border: 1px solid #d6a5af; border-radius: 5px; background: #fff1f1; color: #8b2854; font-size: .92em; white-space: nowrap; }
.product-price del { color: #75637a; font-size: .88rem; }
.product-price { display: flex; align-items: baseline; flex-wrap: wrap; gap: 3px 12px; }
.shop-meta, .blocked { font-size: .94rem; }
.product-footer { grid-area: 2 / 1 / auto / -1; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 10px; }
.product-actions { margin-inline-start: auto; }
.product-actions button, .stock-list .secondary { min-height: 42px; }
.product img, .stock-item img { object-fit: contain; image-rendering: pixelated; align-self: start; }
.product img { grid-area: 1 / 1; }
.shop-dialog .secondary:disabled { color: #726c74; background: #ebe0d0; border-color: #dccbb1; }
.shop-meta { color: #5e516d; }
.shop-pages { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 8px; margin-top: 8px; }
.blocked { color: #813b34; }
.shop-success { color: #305844; }
.shop-footer { bottom: 0; display: grid; gap: 7px; border-top: 1px solid #c5ac98; }
.shop-footer > div { flex-wrap: wrap; justify-content: flex-end; }
.shop-footer span { margin-right: auto; }
.cart-content { padding: 14px; }
.cart-list li { flex-wrap: wrap; padding: 9px 0; border-bottom: 1px solid #d8c19e; }
.cart-quantity output { min-width: 2em; text-align: center; font-variant-numeric: tabular-nums; }
@media (max-width: 760px) {
  .shop-layout { grid-template-columns: minmax(0, 1fr); gap: 8px; padding: 10px; }
  .shop-owned { order: 2; }
}
@media (max-width: 540px) {
  .product-grid { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 480px) {
  .shop-dialog .shop-header { gap: 4px; padding: 6px 10px; }
  .shop-header .shop-balance { gap: 6px; font-size: .9rem; }
  .shop-dialog { width: 100%; max-width: none; height: 100%; max-height: none; margin: 0; border-radius: 0; }
}
</style>
