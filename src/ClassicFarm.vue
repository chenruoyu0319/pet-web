<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import type { CareSave } from './classic-care'
import { farmCrops, farmCropById, farmFertilizers, farmHazards, farmPlotHazards, farmPlotView, farmProducts, farmReclaimCost, farmState, farmWeather,
  type FarmAction, type FarmPlotAction, type FarmRequest, type FarmResult } from './classic-farm'
import { scaleIncome } from './classic-economy'

const props = defineProps<{ pet: CareSave; now: number; busy: boolean; still: boolean; portrait?: string;
  update: (request: FarmRequest) => Promise<FarmResult> }>()
const emit = defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement>()
const heading = ref<HTMLHeadingElement>()
const sectionTitle = ref<HTMLHeadingElement>()
const tradeQuantity = ref<HTMLInputElement>()
const accept = ref<HTMLButtonElement>()
const tabs = ['田地', '商店', '背包', '仓库'] as const
const view = ref<typeof tabs[number]>('田地')
const shopCategory = ref<'seed' | 'fertilizer'>('seed')
const selected = ref(0)
const equipped = ref('')
const tool = ref<'inspect' | Exclude<FarmPlotAction, 'reclaim'>>('inspect')
const notice = ref('')
const failed = ref(false)
const working = ref(false)
const updatedPlots = ref<number[]>([])
const effect = ref(0)
const quote = ref<{ request: FarmRequest; text: string }>()
const trade = ref<{ mode: 'buy' | 'sell'; id: string; name: string; price: number; limit: number; revision: number }>()
const quantity = ref<number | ''>(1)
const farm = computed(() => farmState(props.pet))
const clock = computed(() => Math.max(props.now, farm.value.through))
const plots = computed(() => farm.value.plots.map(plot => ({ ...plot, ...farmPlotView(plot, clock.value), issues: farmPlotHazards(plot) })))
const current = computed(() => plots.value[selected.value]!)
const openPlots = computed(() => farm.value.plots.filter(plot => plot.open).length)
const ripe = computed(() => plots.value.filter(plot => plot.stage === '成熟').length)
const equippedCrop = computed(() => farmCropById.get(equipped.value))
const equippedFertilizer = computed(() => farmFertilizers.find(item => item.id === equipped.value))
const payout = (gross: number) => scaleIncome(gross, props.pet.workDifficulty)
const total = computed(() => payout(farmCrops.reduce((sum, crop) => sum + (farm.value.barn[crop.id] ?? 0) * crop.sale, 0)))
const tradeAmount = computed(() => {
  if (!trade.value) return 0
  const gross = (typeof quantity.value === 'number' ? quantity.value : 0) * trade.value.price
  return trade.value.mode === 'sell' ? payout(gross) : gross
})
const weather = computed(() => farmWeather(clock.value))
const weatherDisplay = { sun: '☀ 晴天', rain: '☂ 雨天', night: '☾ 夜晚' } as const
const bagItems = computed(() => [
  ...farmCrops.map(item => ({ id: item.id, name: `${item.name}种子`, icon: item.icon })),
  ...farmFertilizers.map(item => ({ id: item.id, name: item.name, icon: '🧴' })),
].filter(item => farm.value.bag[item.id]))
const warehouse = computed(() => farmCrops.filter(item => farm.value.barn[item.id]))
const products = computed(() => farmProducts.filter(item => item.category === shopCategory.value))
const canTrade = computed(() => !!trade.value && typeof quantity.value === 'number' && Number.isSafeInteger(quantity.value)
  && quantity.value >= 1 && quantity.value <= trade.value.limit)
const batchTools = [
  { mode: 'harvest', label: '一键收获' }, { mode: 'care', label: '一键照料' },
  { mode: 'clear', label: '一键清理' }, { mode: 'plant', label: '一键播种' },
] as const
const careTools = [
  { mode: 'water', issue: 'dry', label: '浇水' }, { mode: 'weed', issue: 'weeds', label: '除草' },
  { mode: 'kill', issue: 'insects', label: '除虫' },
] as const
const shortcuts = { q: 'water', w: 'weed', e: 'kill', r: 'harvest' } as const
const fieldTools = [
  { mode: 'inspect', label: '查看' }, { mode: 'water', label: '浇水', key: 'Q' },
  { mode: 'weed', label: '除草', key: 'W' }, { mode: 'kill', label: '除虫', key: 'E' },
  { mode: 'harvest', label: '收获', key: 'R' }, { mode: 'clear', label: '铲除' },
] as const
const plotSymbols: Record<string, string> = { '播种': '·', '发芽': '🌱', '长叶': '🌿', '开花': '✿', '已收获': '🍂', '空地': '≋', '待开垦': '◇' }

onMounted(() => {
  dialog.value?.showModal()
  heading.value?.focus()
})

async function show(tab: typeof view.value) {
  view.value = tab
  trade.value = undefined
  quote.value = undefined
  notice.value = ''
  updatedPlots.value = []
  await nextTick()
  sectionTitle.value?.focus()
}

function close() {
  if (quote.value) quote.value = undefined
  else if (trade.value) trade.value = undefined
  else emit('close')
}

function select(index: number) {
  if (props.busy || working.value) return
  selected.value = index
  quote.value = undefined
  notice.value = ''
  const plot = plots.value[index]!
  const mode = tool.value
  if (mode === 'inspect' || !plot.open) return
  if (mode === 'clear' && plot.item && plot.stage !== '已收获') return askClear(index, plot.item.name)
  void submit({ action: 'plot', mode, index, id: equipped.value || undefined })
}

function equip(id: string) {
  equipped.value = id
  tool.value = farmCropById.has(id) ? 'plant' : 'fertilize'
  void show('田地')
}

function useShortcut(event: KeyboardEvent) {
  if (view.value !== '田地' || quote.value || event.repeat || event.altKey || event.ctrlKey || event.metaKey
    || (event.target instanceof HTMLElement && event.target.matches('input, select, textarea, [contenteditable]'))) return
  const mode = shortcuts[event.key.toLowerCase() as keyof typeof shortcuts]
  if (!mode) return
  event.preventDefault()
  tool.value = mode
}

function duration(ms: number) {
  const minutes = Math.ceil(ms / 60_000)
  const hours = Math.floor(minutes / 60)
  return hours ? `${hours} 小时 ${minutes % 60} 分钟` : `${minutes} 分钟`
}

async function submit(action: FarmAction, revision = farm.value.revision) {
  if (props.busy || working.value) return
  working.value = true
  try {
    const result = await props.update({ ...action, revision })
    failed.value = 'error' in result
    if ('error' in result) {
      if (trade.value && trade.value.revision !== farm.value.revision) trade.value = undefined
      notice.value = result.error
      return
    }
    notice.value = result.message
    updatedPlots.value = result.plots
    effect.value++
    trade.value = undefined
    if (equipped.value && !result.save.farm?.bag[equipped.value]) clearEquipped()
  } finally {
    quote.value = undefined
    working.value = false
  }
}

function usePlot(mode: FarmPlotAction, id?: string) {
  void submit({ action: 'plot', mode, index: selected.value, id })
}

function confirm(action: FarmAction, text: string) {
  trade.value = undefined
  quote.value = { request: { ...action, revision: farm.value.revision }, text }
  void nextTick(() => accept.value?.focus())
}

function askClear(index: number, crop: string) {
  confirm({ action: 'plot', mode: 'clear', index }, `铲除 ${index + 1} 号田的${crop}？本茬作物将被移除。`)
}

function clearEquipped() {
  equipped.value = ''
  if (tool.value === 'plant' || tool.value === 'fertilize') tool.value = 'inspect'
}

function startTrade(mode: 'buy' | 'sell', id: string, name: string, price: number, limit: number) {
  notice.value = ''
  quantity.value = 1
  trade.value = { mode, id, name, price, limit, revision: farm.value.revision }
  void nextTick(() => tradeQuantity.value?.focus())
}

function finishTrade() {
  const item = trade.value
  if (!item || !canTrade.value || quantity.value === '') return
  const action = { id: item.id, quantity: quantity.value }
  void submit(item.mode === 'sell' ? { action: 'sell', ...action, expectedIncome: tradeAmount.value }
    : { action: 'buy', ...action }, item.revision)
}
</script>

<template>
  <dialog ref="dialog" class="farm-dialog" aria-labelledby="farm-title" @cancel.prevent="close" @keydown="useShortcut">
    <header class="farm-header">
      <div class="farm-heading">
        <img v-if="portrait" :src="portrait" alt="" width="44" height="48" />
        <div><h2 id="farm-title" ref="heading" tabindex="-1">企鹅农场</h2><p>{{ pet.name }}的田地</p></div>
      </div>
      <div class="farm-exp">
        <span>农场 {{ farm.rank }} 级 · {{ farm.exp }} / {{ farm.rank * 100 }} 经验</span>
        <progress :value="farm.exp" :max="farm.rank * 100" aria-label="农场等级经验" />
      </div>
      <div class="farm-wallet"><strong>{{ pet.coins }}</strong> 元宝</div>
      <button class="secondary farm-close" type="button" aria-label="关闭农场" @click="emit('close')">×</button>
    </header>
    <nav class="farm-tabs" aria-label="农场页面">
      <button v-for="tab in tabs" :key="tab" type="button" :aria-current="view === tab ? 'page' : undefined" @click="show(tab)">
        {{ tab }}<span v-if="tab === '田地' && ripe" class="farm-count">{{ ripe }}</span>
      </button>
    </nav>
    <div class="farm-content">
      <template v-if="view === '田地'">
        <div class="farm-workspace">
          <section class="farm-field" aria-labelledby="farm-field-title">
            <div class="farm-section-heading">
              <h3 id="farm-field-title" ref="sectionTitle" tabindex="-1">田地</h3>
              <span>{{ openPlots }} / {{ plots.length }} 块已开垦 · {{ weatherDisplay[weather] }}</span>
            </div>
            <div class="farm-actions farm-tools" aria-label="田间工具">
              <button v-for="item in fieldTools" :key="item.mode" class="secondary" type="button" :aria-pressed="tool === item.mode"
                :aria-keyshortcuts="'key' in item ? item.key : undefined" @click="tool = item.mode">
                {{ item.label }} <kbd v-if="'key' in item">{{ item.key }}</kbd>
              </button>
              <button v-if="equipped" class="secondary" type="button" :aria-pressed="tool === 'plant' || tool === 'fertilize'"
                @click="tool = equippedCrop ? 'plant' : 'fertilize'">{{ equippedCrop ? '播种' : '施肥' }}</button>
            </div>
            <div class="farm-grid" :data-weather="weather">
              <button v-for="(plot, index) in plots" :key="index" type="button" class="farm-plot"
                :aria-pressed="selected === index" :data-stage="plot.stage" :data-dry="plot.issues.includes('dry') || undefined"
                :aria-label="`${index + 1} 号田，${plot.item?.name ? plot.item.name + '，' : ''}${plot.stage}${plot.issues.length ? '，需要照料' : ''}`"
                @click="select(index)">
                <span class="farm-number">{{ index + 1 }}</span>
                <span :key="updatedPlots.includes(index) ? effect : 0" class="farm-sprout"
                  :data-updated="!still && updatedPlots.includes(index) || undefined" aria-hidden="true">{{ plotSymbols[plot.stage] ?? plot.item?.icon }}</span>
                <strong>{{ plot.item?.name ?? plot.stage }}</strong>
                <small v-if="plot.crop || plot.issues.length">{{ plot.crop ? plot.stage : '' }}<span v-if="plot.issues.length">{{ plot.crop ? ' · ' : '' }}待照料</span></small>
              </button>
            </div>
          </section>
          <section class="farm-inspector" aria-label="地块详情">
            <h3>{{ selected + 1 }} 号田 <span>{{ current.stage }}</span></h3>
            <template v-if="current.item && current.crop">
              <div class="farm-crop-detail">
                <span class="farm-produce" aria-hidden="true">{{ current.item.icon }}</span>
                <div><strong>{{ current.item.name }}</strong>
                  <p v-if="current.remaining">约 {{ duration(current.remaining) }}后成熟</p>
                  <p v-else-if="current.stage === '成熟'">可收获 {{ current.crop.yield ?? '即将结算' }} 份</p>
                  <p v-else>清理田块，或选择种子直接播种下一茬。</p>
                </div>
              </div>
              <progress v-if="current.remaining" :value="current.progress" max="1" aria-label="作物成熟进度" />
              <div class="farm-actions">
                <button v-if="current.stage === '成熟'" class="primary" type="button" :disabled="busy || working" @click="usePlot('harvest')">收获</button>
                <button v-if="current.remaining && equippedFertilizer" class="primary" type="button" :disabled="busy || working || !farm.bag[equipped]"
                  @click="usePlot('fertilize', equipped)">使用{{ equippedFertilizer.name }}</button>
                <button v-if="current.stage === '已收获' && equippedCrop" class="primary" type="button" :disabled="busy || working || !farm.bag[equipped]"
                  @click="usePlot('plant', equipped)">重新播种</button>
                <button v-if="current.stage === '已收获'" class="primary" type="button" :disabled="busy || working" @click="usePlot('clear')">清理田块</button>
                <button v-else class="secondary" type="button" :disabled="busy || working"
                  @click="askClear(selected, current.item.name)">铲除作物</button>
              </div>
            </template>
            <template v-else-if="current.open">
              <p v-if="equippedCrop">已选{{ equippedCrop.name }}种子 · 背包 {{ farm.bag[equipped] ?? 0 }} 袋</p>
              <p v-else>从背包选一种种子，就可以在这块田播种。</p>
              <div class="farm-actions">
                <button v-if="equippedCrop" class="primary" type="button" :disabled="busy || working || !farm.bag[equipped]"
                  @click="usePlot('plant', equipped)">播种</button>
                <button class="secondary" type="button" @click="show('背包')">选种子</button>
                <button v-if="!bagItems.some(item => farmCropById.has(item.id))" class="secondary" type="button" @click="show('商店')">买种子</button>
              </div>
            </template>
            <template v-else>
              <p>从 {{ openPlots + 1 }} 号田开始依次开垦，每块田需要 {{ farmReclaimCost }} 元宝。</p>
              <button class="secondary" type="button" :disabled="busy || working || selected !== openPlots || pet.coins < farmReclaimCost"
                @click="confirm({ action: 'plot', mode: 'reclaim', index: selected }, `花费 ${farmReclaimCost} 元宝开垦 ${selected + 1} 号田？`)">开垦田块</button>
            </template>
            <template v-if="current.issues.length">
              <p class="farm-warning">{{ current.issues.map(issue => farmHazards[issue]).join('、') }}</p>
              <div class="farm-actions">
                <template v-for="item in careTools" :key="item.mode">
                  <button v-if="current.issues.includes(item.issue)" class="secondary" type="button" :disabled="busy || working"
                    @click="usePlot(item.mode)">{{ item.label }}</button>
                </template>
              </div>
            </template>
            <div v-if="equipped" class="farm-equipped">
              <span>手上道具 · {{ equippedCrop?.name ? `${equippedCrop.name}种子` : equippedFertilizer?.name }}</span>
              <button class="secondary" type="button" @click="clearEquipped">收回</button>
            </div>
          </section>
        </div>
        <div class="farm-actions farm-batch" aria-label="批量操作">
          <button v-for="tool in batchTools" :key="tool.mode" class="secondary" type="button" :disabled="busy || working"
            @click="submit({ action: 'batch', mode: tool.mode, id: equipped })">{{ tool.label }}</button>
        </div>
      </template>
      <section v-else-if="view === '商店'" class="farm-inventory">
        <div class="farm-section-heading">
          <h3 ref="sectionTitle" tabindex="-1">农场商店</h3>
          <div class="farm-actions">
            <button class="secondary" type="button" :aria-pressed="shopCategory === 'seed'" @click="shopCategory = 'seed'; trade = undefined">种子</button>
            <button class="secondary" type="button" :aria-pressed="shopCategory === 'fertilizer'" @click="shopCategory = 'fertilizer'; trade = undefined">化肥</button>
          </div>
        </div>
        <div class="farm-cards">
          <article v-for="item in products" :key="item.id" class="farm-card">
            <span class="farm-produce" aria-hidden="true">{{ item.icon }}</span>
            <div><h4>{{ item.name }}{{ item.category === 'seed' ? '种子' : '' }}</h4>
              <template v-if="item.category === 'seed'">
                <p>{{ item.hours }} 小时成熟 · 农场 {{ item.rank }} 级 · 收获 +{{ item.exp }} 经验</p>
                <p>基础产量 {{ item.baseYield }} 份 · 单份标价 {{ item.sale }} 元宝</p>
                <p>按基础产量预计到账 {{ payout(item.baseYield * item.sale) }} 元宝</p>
              </template>
              <p v-else>每份提前 {{ item.hours }} 小时<span v-if="item.units > 1"> · 含 {{ item.units }} 份</span></p>
              <p>{{ item.price }} 元宝 · 库存 {{ farm.bag[item.stockId] ?? 0 }}</p>
            </div>
            <button class="secondary" type="button" :aria-label="`购买${item.name}${item.category === 'seed' ? '种子' : ''}`"
              :disabled="busy || working || farm.rank < item.rank || pet.coins < item.price"
              @click="startTrade('buy', item.id, item.name, item.price, Math.floor(pet.coins / item.price))">购买</button>
          </article>
        </div>
      </section>
      <section v-else-if="view === '背包'" class="farm-inventory">
        <div class="farm-section-heading"><h3 ref="sectionTitle" tabindex="-1">农场背包</h3><button class="secondary" type="button" @click="show('商店')">去商店</button></div>
        <p v-if="!bagItems.length" class="farm-empty">背包是空的。可以到农场商店购买种子或化肥。</p>
        <div v-else class="farm-cards">
          <article v-for="item in bagItems" :key="item.id" class="farm-card">
            <span class="farm-produce" aria-hidden="true">{{ item.icon }}</span>
            <div><h4>{{ item.name }}</h4><p>库存 {{ farm.bag[item.id] }}</p></div>
            <button class="secondary" type="button" @click="equip(item.id)">选用</button>
          </article>
        </div>
      </section>
      <section v-else class="farm-inventory">
        <div class="farm-section-heading">
          <h3 ref="sectionTitle" tabindex="-1">农场仓库</h3>
          <button class="secondary" type="button" :disabled="busy || working || !total"
            @click="confirm({ action: 'sellAll', expectedIncome: total }, `出售仓库内全部作物，到账 ${total} 元宝？`)">全部出售 · {{ total }} 元宝</button>
        </div>
        <p v-if="!warehouse.length" class="farm-empty">仓库是空的。成熟作物收获后会放到这里。</p>
        <div v-else class="farm-cards">
          <article v-for="item in warehouse" :key="item.id" class="farm-card">
            <span class="farm-produce" aria-hidden="true">{{ item.icon }}</span>
            <div><h4>{{ item.name }}</h4><p>{{ farm.barn[item.id] }} 份 · 单份标价 {{ item.sale }} 元宝</p></div>
            <button class="secondary" type="button" :aria-label="`出售${item.name}`" :disabled="busy || working"
              @click="startTrade('sell', item.id, item.name, item.sale, farm.barn[item.id] ?? 0)">出售</button>
          </article>
        </div>
      </section>
      <form v-if="trade" class="farm-confirm" aria-label="交易确认" @submit.prevent="finishTrade">
        <strong>{{ trade.mode === 'buy' ? '购买' : '出售' }}{{ trade.name }}</strong>
        <label>数量 <input ref="tradeQuantity" v-model.number="quantity" type="number" min="1" :max="trade.limit" step="1" required /></label>
        <span>{{ trade.mode === 'buy' ? '支付' : '到账' }} {{ tradeAmount }} 元宝</span>
        <button class="primary" type="submit" :disabled="busy || working || !canTrade">确认{{ trade.mode === 'buy' ? '购买' : '出售' }}</button>
        <button class="secondary" type="button" @click="trade = undefined">取消</button>
      </form>
      <div v-if="quote" class="farm-confirm" role="group" aria-label="操作确认">
        <strong>{{ quote.text }}</strong>
        <button ref="accept" class="primary" type="button" :disabled="busy || working" @click="submit(quote.request, quote.request.revision)">确认</button>
        <button class="secondary" type="button" @click="quote = undefined">取消</button>
      </div>
      <p v-if="notice" class="farm-notice" :role="failed ? 'alert' : 'status'">{{ notice }}</p>
    </div>
  </dialog>
</template>

<style scoped>
.farm-dialog { width: min(1050px, calc(100vw - 28px)); max-height: min(890px, calc(100dvh - 24px)); padding: 0; border: 1px solid #8a9a76; border-radius: 13px; background: #faf5e6; color: #273629; box-shadow: 0 24px 70px #17251c55; }
.farm-dialog[open] { display: flex; flex-direction: column; overflow: hidden; }
.farm-dialog::backdrop { background: #1f222bb8; }
.farm-header { display: grid; grid-template-columns: 1fr minmax(140px, 235px) auto auto; align-items: center; gap: 18px; padding: 15px 22px; background: #314b38; color: #fff8e5; }
.farm-heading, .farm-section-heading, .farm-crop-detail, .farm-actions, .farm-equipped { display: flex; align-items: center; gap: 10px; }
.farm-heading img { object-fit: contain; }
.farm-header h2, .farm-header p, .farm-content h3, .farm-content h4, .farm-content p { margin: 0; }
.farm-header h2 { font-size: 22px; }
.farm-header p, .farm-exp, .farm-section-heading > span { font-size: 14px; }
.farm-exp { display: grid; gap: 4px; }
.farm-dialog progress { width: 100%; height: 10px; accent-color: #8aab59; }
.farm-wallet { white-space: nowrap; }
.farm-dialog button { min-height: 38px; cursor: pointer; }
.farm-dialog button:disabled { cursor: default; }
.farm-dialog .farm-close { width: 42px; font-size: 23px; line-height: 1; color: #253a2e; }
.farm-header, .farm-tabs { flex-shrink: 0; }
.farm-tabs { display: flex; background: #e6e8d3; padding: 0 15px; }
.farm-tabs button { display: flex; align-items: center; justify-content: center; gap: 7px; flex: 1; min-height: 44px; border: 0; border-bottom: 3px solid transparent; background: transparent; color: #3e5441; font: inherit; cursor: pointer; }
.farm-tabs [aria-current] { background: #f5f6e7; border-color: #4d7150; color: #243d2b; font-weight: 700; }
.farm-count { padding: 1px 6px; border-radius: 4px; background: #d2dfac; font-size: 13px; }
.farm-content { display: grid; gap: 13px; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 16px; font-size: 15px; }
.farm-workspace { display: grid; grid-template-columns: minmax(0, 1fr) minmax(220px, 27%); align-items: stretch; gap: 14px; }
.farm-field { border: 1px solid #a7ac78; border-radius: 10px; background: #e5e9c8; padding: 12px; }
.farm-section-heading { justify-content: space-between; margin-bottom: 10px; }
.farm-grid { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 7px; }
.farm-dialog .farm-plot { display: grid; position: relative; grid-template-rows: 26px auto auto; align-content: center; justify-items: center; gap: 3px; min-height: 93px; padding: 14px 2px 6px; border: 1px solid #ac8767; border-radius: 8px; background: repeating-linear-gradient(174deg, #ead6b7 0 14px, #e2c8a1 14px 19px); color: #483627; font: inherit; }
.farm-number { position: absolute; top: 4px; left: 6px; font-size: 11px; opacity: .85; }
.farm-sprout { font-size: 20px; }
.farm-plot strong { font-size: 14px; }
.farm-plot small { font-size: 11px; }
.farm-plot[data-stage='待开垦'] { background: #d2d9b6; border-color: #aeb78a; color: #4b5740; }
.farm-plot[data-stage='开花'] .farm-sprout { color: #875165; }
.farm-plot[data-stage='结果'] .farm-sprout { opacity: .65; scale: .82; }
.farm-plot[data-stage='成熟'] { background: #f5e1a0; border-color: #b7924f; }
.farm-grid[data-weather='rain'] { filter: saturate(.84); }
.farm-grid[data-weather='night'] { filter: saturate(.76); }
.farm-plot[data-dry]:not([data-stage='成熟']) { border-color: #b17549; }
.farm-sprout[data-updated] { animation: farm-tool-feedback 420ms ease-out; }
@keyframes farm-tool-feedback { 45% { transform: translateY(-3px) scale(1.15); } }
@media (prefers-reduced-motion: reduce) { .farm-sprout[data-updated] { animation: none; } }
.farm-plot[aria-pressed='true'] { outline: 2px solid #345b43; outline-offset: -2px; }
.farm-inspector, .farm-inventory { border: 1px solid #d4c7a7; border-radius: 9px; background: #fffaed; padding: 13px; }
.farm-inspector { display: flex; flex-direction: column; align-items: flex-start; gap: 12px; }
.farm-inspector h3 span { font-size: 13px; font-weight: 400; }
.farm-inspector p, .farm-card p { color: #4d5b43; }
.farm-inspector .farm-warning { color: #873b22; font-weight: 600; }
.farm-produce { min-width: 39px; font-size: 29px; text-align: center; }
.farm-actions { flex-wrap: wrap; gap: 7px; }
.farm-tools { margin-bottom: 9px; }
.farm-tools kbd { font-size: 11px; color: #4e6251; }
.farm-equipped { margin-top: auto; padding-top: 10px; width: 100%; justify-content: space-between; border-top: 1px solid #e3d8bb; font-size: 13px; }
.farm-batch { justify-content: center; }
.farm-cards { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.farm-card { display: grid; grid-template-columns: auto 1fr auto; gap: 7px; align-items: center; background: #f7efdb; border: 1px solid #e2d5b8; border-radius: 7px; padding: 9px; }
.farm-card p { font-size: 13px; }
.farm-card h4 { font-size: 15px; }
.farm-dialog button[aria-pressed='true'].secondary { box-shadow: inset 0 0 0 1px #56784e; background: #e3ebd5; }
.farm-confirm, .farm-notice { padding: 10px 12px; border: 1px solid #c0cda5; background: #eff3dc; border-radius: 8px; }
.farm-confirm { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; position: sticky; bottom: 0; }
.farm-confirm input { width: 68px; padding: 6px; font: inherit; }
.farm-notice[role='alert'] { border-color: #ccab95; background: #f7eadf; color: #803c2c; }
.farm-empty { padding: 20px 0; }
@media (max-width: 850px) { .farm-cards { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 710px) { .farm-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 590px) {
  .farm-header { grid-template-columns: 1fr auto auto; gap: 8px; padding: 10px 12px; }
  .farm-exp { grid-row: 2; grid-column: 1 / -1; }
  .farm-workspace, .farm-cards { grid-template-columns: 1fr; }
  .farm-content { padding: 10px; }
  .farm-dialog .farm-plot { min-height: 81px; }
}
</style>
