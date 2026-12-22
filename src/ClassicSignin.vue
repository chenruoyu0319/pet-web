<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import type { CareSave } from './classic-care'
import { goodsById, goodsEffects, goodsImage, stockName, type Good, type GoodsCategory } from './classic-catalog'
import { signinCalendarDate, signinDayStart, signinHistory, signinPools, signinQuote, signinRetiredIds, signinStatus,
  type SigninQuote, type SigninReceipt } from './classic-signin'
import { collectedGoods } from './classic-work'

const props = defineProps<{
  pet: CareSave
  now: number
  art: boolean
  still: boolean
  busy: boolean
  claim: (quote: SigninQuote | 'birthday') => Promise<{ receipt?: SigninReceipt; error?: string }>
}>()
const emit = defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement>()
const resultHeading = ref<HTMLHeadingElement>()
const view = ref<'calendar' | 'online' | 'history'>('calendar')
const category = ref<GoodsCategory>('food')
const tier = ref(0)
const page = ref(1)
const historyPage = ref(1)
const onlyOwned = ref(false)
const details = ref<Good>()
const receipt = ref<SigninReceipt>()
const confirmation = ref<SigninQuote>()
const notice = ref('')
const rolling = ref(false)
const drawDigits = ref<string>()
let drawTimer: number | undefined
let resultTrigger: HTMLElement | null = null
const pageSize = 24
const weekdays = [...'一二三四五六日']
const categories: GoodsCategory[] = ['food', 'clean', 'toy', 'medicine', 'background', 'nums']
const tiers = ['史诗', '传承', '稀有']
const receiptTitle = { daily: '签到奖励', online: '在线礼包', growth: '成长值抽取', birthday: '生日小礼物' }
const receiptTime = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})
const status = computed(() => signinStatus(props.pet, props.now))
const history = computed(() => signinHistory(props.pet))
const historyPages = computed(() => Math.max(1, Math.ceil(history.value.length / 8)))
const historyRows = computed(() => history.value.slice((historyPage.value - 1) * 8, historyPage.value * 8))
const known = computed(() => collectedGoods(props.pet))
const group = computed(() => signinPools[tier.value]!.filter(good => good.category === category.value))
const groupCollected = computed(() => group.value.filter(good => known.value.has(good.id)).length)
const visibleGoods = computed(() => {
  const owned = group.value.filter(good => known.value.has(good.id))
  return onlyOwned.value ? owned : [...owned, ...group.value.filter(good => !known.value.has(good.id))]
})
const pages = computed(() => Math.max(1, Math.ceil(visibleGoods.value.length / pageSize)))
const cards = computed(() => visibleGoods.value.slice((page.value - 1) * pageSize, page.value * pageSize))
const month = computed(() => {
  const date = signinCalendarDate(status.value.day)
  const year = date.getUTCFullYear()
  const index = date.getUTCMonth()
  const leading = (new Date(Date.UTC(year, index, 1)).getUTCDay() + 6) % 7
  const count = new Date(Date.UTC(year, index + 1, 0)).getUTCDate()
  const dates = new Set(status.value.state.signed)
  const days = Array.from({ length: count }, (_, i) => {
    const number = i + 1
    const time = signinDayStart(Date.UTC(year, index, number, 12))
    return { number, time, signed: dates.has(time), current: time === status.value.day }
  })
  return { title: `${year} 年 ${index + 1} 月`, leading, days, signed: days.filter(day => day.signed).length }
})
const minutes = computed(() => Math.ceil(status.value.remainingMs / 60_000))
const digits = computed(() => drawDigits.value ?? status.value.state.extraGrowthDigits ?? status.value.state.growthDigits ?? '000')

watch([category, tier, onlyOwned], () => {
  page.value = 1
  details.value = undefined
})
watch(pages, count => { page.value = Math.min(page.value, count) })
watch(historyPages, count => { historyPage.value = Math.min(historyPage.value, count) })
watch(() => status.value.day, () => {
  confirmation.value = undefined
  receipt.value = undefined
  drawDigits.value = undefined
  rolling.value = false
  window.clearTimeout(drawTimer)
})
watch(() => signinCalendarDate(props.now).getUTCDate(), () => { void submit('birthday') })
onMounted(() => {
  dialog.value?.showModal()
  void submit('birthday')
})
onUnmounted(() => window.clearTimeout(drawTimer))

async function showReceipt(result: SigninReceipt) {
  resultTrigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
  receipt.value = result
  await nextTick()
  resultHeading.value?.focus()
}

function dismissReceipt() {
  receipt.value = undefined
  if (resultTrigger?.isConnected && !resultTrigger.matches(':disabled')) resultTrigger.focus({ preventScroll: true })
  else dialog.value?.querySelector<HTMLElement>('.signin-close')?.focus()
  resultTrigger = null
}

async function submit(quote: SigninQuote | 'birthday') {
  const result = await props.claim(quote)
  if (quote !== 'birthday') notice.value = result.error ?? ''
  if (!result.receipt) return
  const received = result.receipt
  if (received.kind === 'growth' && !props.still) {
    drawDigits.value = received.digits
    rolling.value = true
    drawTimer = window.setTimeout(() => {
      rolling.value = false
      drawDigits.value = undefined
      void showReceipt(received)
    }, 420)
  } else {
    await showReceipt(received)
  }
}

function changeView(choice: typeof view.value) {
  view.value = choice
  confirmation.value = undefined
  notice.value = ''
  receipt.value = undefined
  if (choice === 'history') historyPage.value = 1
}

function claimGift() {
  const quote = signinQuote(props.pet, 'online', props.now)
  if (quote.cost) confirmation.value = quote
  else void submit(quote)
}

function confirmGift() {
  const quote = confirmation.value
  confirmation.value = undefined
  if (quote) void submit(quote)
}
</script>

<template>
  <dialog ref="dialog" class="signin-dialog" aria-labelledby="signin-title" @close="emit('close')">
    <header class="signin-header">
      <h2 id="signin-title">签到</h2>
      <span class="diamond-balance">钻石 {{ pet.diamonds ?? 0 }}</span>
      <button class="signin-close secondary" type="button" aria-label="关闭签到" @click="dialog?.close()">×</button>
    </header>
    <div class="signin-body">
      <section class="signin-daily" aria-label="签到与在线奖励">
        <div class="signin-controls" aria-label="签到奖励类型">
          <button class="secondary" type="button" :disabled="rolling" :aria-pressed="view === 'calendar'" @click="changeView('calendar')">本月签到</button>
          <button class="secondary" type="button" :disabled="rolling" :aria-pressed="view === 'online'" @click="changeView('online')">在线礼包</button>
          <button class="secondary" type="button" :disabled="rolling" :aria-pressed="view === 'history'" @click="changeView('history')">领奖记录</button>
        </div>
        <template v-if="view === 'calendar'">
          <h3>{{ month.title }}</h3>
          <div class="signin-calendar" :aria-label="month.title + '签到日历'">
            <span v-for="weekday in weekdays" :key="weekday" class="weekday">{{ weekday }}</span>
            <span v-for="blank in month.leading" :key="'blank-' + blank" aria-hidden="true"></span>
            <span v-for="day in month.days" :key="day.time" class="calendar-day" :data-signed="day.signed || undefined"
              :data-today="day.current || undefined" :aria-current="day.current ? 'date' : undefined"
              :aria-label="`${day.number} 日${day.signed ? '，已签到' : ''}`">
              {{ day.number }}<span v-if="day.signed" class="day-mark" aria-hidden="true">✓</span>
            </span>
          </div>
          <p>本月已签到 <strong>{{ month.signed }}</strong> 次</p>
          <button class="primary" type="button" :disabled="busy || status.signed || !status.available"
            @click="submit(signinQuote(pet, 'daily', now))">{{ status.signed ? '今日已签到' : '今日签到' }}</button>
          <p class="signin-note">每天北京时间 06:00 更新。签到可获得 1 颗钻石和随机道具。</p>
        </template>
        <template v-else-if="view === 'online'">
          <section class="signin-card" aria-label="抽成长值">
            <h3>抽成长值</h3>
            <div class="growth-digits" :data-rolling="rolling || undefined" :aria-label="'已抽成长值 ' + digits">
              <span v-for="(digit, index) in digits" :key="index">{{ digit }}</span>
            </div>
            <button class="primary" type="button" :disabled="busy || rolling || status.draws >= status.drawLimit || !status.available"
              @click="submit(signinQuote(pet, 'growth', now))">{{ status.draws >= status.drawLimit ? '今日已抽完' : status.draws ? '粉钻再抽一次' : '抽成长值' }}</button>
            <p class="signin-note">今日已抽 {{ status.draws }} / {{ status.drawLimit }} 次，成长值道具会放进背包。</p>
            <p v-if="status.member && status.state.growthDigits" class="signin-note">首次 {{ status.state.growthDigits }}<template v-if="status.state.extraGrowthDigits"> · 粉钻加抽 {{ status.state.extraGrowthDigits }}</template></p>
          </section>
          <section class="signin-card" aria-label="领取在线礼包">
            <h3>在线礼包</h3>
            <p v-if="status.member" class="signin-note">粉钻每份礼包抽取两件道具。</p>
            <p>今日在线 {{ Math.floor(status.online / 60_000) }} 分钟 · 已领 {{ status.state.gifts }} 次</p>
            <p>{{ status.cost ? `下份礼包 ${status.cost} 元宝` : '今日首份免费' }} · 余额 {{ pet.coins }} 元宝</p>
            <button class="primary" type="button" :disabled="busy || rolling || !status.available || !!minutes || pet.coins < status.cost"
              @click="claimGift">{{ minutes ? `还需在线 ${minutes} 分钟` : '领取在线礼包' }}</button>
            <p v-if="!minutes && pet.coins < status.cost" class="signin-note">元宝不足，暂时无法领取。</p>
            <div v-if="confirmation" class="gift-confirm">
              <p>花费 {{ confirmation.cost }} 元宝领取本次礼包？</p>
              <div class="signin-controls">
                <button class="primary" type="button" :disabled="busy || rolling" @click="confirmGift">确认领取</button>
                <button class="secondary" type="button" @click="confirmation = undefined">取消</button>
              </div>
            </div>
          </section>
        </template>
        <template v-else>
          <h3>领奖记录</h3>
          <p v-if="!history.length">还没有领奖记录。</p>
          <ol v-else class="signin-history">
            <li v-for="(entry, index) in historyRows" :key="index">
              <button class="secondary" type="button" @click="showReceipt(entry)">
                <strong>{{ receiptTitle[entry.kind] }}</strong>
                <span>{{ entry.at === undefined ? '旧版记录' : receiptTime.format(entry.at) }}</span>
              </button>
            </li>
          </ol>
          <div v-if="historyPages > 1" class="signin-controls" aria-label="领奖记录分页">
            <button class="secondary" type="button" :disabled="historyPage <= 1" @click="historyPage--">上一页</button>
            <span>{{ historyPage }} / {{ historyPages }} 页</span>
            <button class="secondary" type="button" :disabled="historyPage >= historyPages" @click="historyPage++">下一页</button>
          </div>
        </template>
        <p v-if="notice" role="status">{{ notice }}</p>
        <button v-if="view !== 'history' && history[0] && !receipt && !rolling" class="secondary" type="button"
          @click="showReceipt(history[0])">查看最近奖励</button>
        <section v-if="receipt" class="signin-result" aria-labelledby="signin-result-title">
          <h3 id="signin-result-title" ref="resultHeading" tabindex="-1">{{ receiptTitle[receipt.kind] }}</h3>
          <p v-if="receipt.at !== undefined" class="signin-note">{{ receiptTime.format(receipt.at) }}</p>
          <p v-if="receipt.diamonds">钻石 +{{ receipt.diamonds }}</p>
          <p v-if="receipt.cost">已花费 {{ receipt.cost }} 元宝</p>
          <p v-if="receipt.digits === '000'">这次抽到 000，可以再试一次。</p>
          <ul v-if="receipt.goods.length">
            <li v-for="(good, index) in receipt.goods" :key="index">
              <img v-if="art && goodsImage(goodsById.get(good.id))" :src="goodsImage(goodsById.get(good.id))" alt="" width="36" height="36" />
              <span>{{ goodsById.get(good.id)?.name }} × {{ good.quantity }}</span>
              <span v-if="signinRetiredIds.has(good.id)" class="signin-retired">绝版</span>
            </li>
          </ul>
          <button class="secondary" type="button" @click="dismissReceipt">确定</button>
        </section>
      </section>
      <section class="signin-collection" aria-labelledby="signin-book-title">
        <div class="signin-book-header">
          <h3 id="signin-book-title">签到图鉴</h3>
          <span>已收集 {{ groupCollected }} / {{ group.length }}</span>
        </div>
        <div class="signin-controls" aria-label="道具分类">
          <button v-for="type in categories" :key="type" class="secondary" type="button" :aria-pressed="category === type"
            @click="category = type">{{ stockName[type] }}</button>
        </div>
        <div class="signin-controls book-filter">
          <label>稀有度 <select v-model.number="tier"><option v-for="(name, index) in tiers" :key="name" :value="index">{{ name }}</option></select></label>
          <label><input v-model="onlyOwned" type="checkbox" /> 只看已收集</label>
        </div>
        <p v-if="!cards.length">这个分组暂时没有可显示的道具。</p>
        <ul v-else class="signin-grid">
          <li v-for="good in cards" :key="good.id">
            <button type="button" :data-owned="known.has(good.id)" :aria-pressed="details?.id === good.id"
              :aria-label="good.name + (signinRetiredIds.has(good.id) ? '，绝版' : '') + (known.has(good.id) ? '，已收集' : '，未收集')"
              @click="details = good">
              <img v-if="art && goodsImage(good)" :src="goodsImage(good)" alt="" width="42" height="42" loading="lazy" />
              <span>{{ good.name }}</span>
              <span v-if="signinRetiredIds.has(good.id)" class="signin-retired">绝版</span>
            </button>
          </li>
        </ul>
        <div v-if="pages > 1" class="signin-controls" aria-label="图鉴分页">
          <button class="secondary" type="button" :disabled="page <= 1" @click="page--; details = undefined">上一页</button>
          <span>{{ page }} / {{ pages }} 页</span>
          <button class="secondary" type="button" :disabled="page >= pages" @click="page++; details = undefined">下一页</button>
        </div>
        <div v-if="details" class="book-details" role="status">
          <strong>{{ details.name }} · {{ known.has(details.id) ? '已收集' : '未收集' }}</strong>
          <span v-if="signinRetiredIds.has(details.id)" class="signin-retired">绝版</span>
          <p v-if="details.description">{{ details.description }}</p>
          <p v-if="goodsEffects(details)">{{ goodsEffects(details) }}</p>
        </div>
      </section>
    </div>
  </dialog>
</template>

<style scoped>
.signin-dialog { box-sizing: border-box; width: min(1060px, calc(100% - 32px)); max-height: calc(100% - 32px); padding: 0; overflow: auto; background: #fff2d9; color: #322b41; border: 1px solid #ad967e; border-radius: 10px; }
.signin-dialog::backdrop { background: #262134ae; }
.signin-header { position: sticky; z-index: 1; top: 0; display: flex; gap: 14px; align-items: center; padding: 10px 18px; background: #ead9b8; border-bottom: 1px solid #d4bc9b; }
.signin-header h2, h3, p { margin: 0; }
.signin-header h2 { font-size: 1.17rem; }
.diamond-balance { margin-left: auto; }
.signin-close { min-width: 38px; font-size: 1.25rem; }
.signin-body { display: grid; grid-template-columns: minmax(0, 1fr) minmax(270px, .56fr); gap: 14px; padding: 14px; }
.signin-collection, .signin-daily, .signin-card, .signin-result { display: grid; align-content: start; gap: 10px; border: 1px solid #dcc4a5; border-radius: 8px; padding: 14px; background: #fff9eb; min-width: 0; }
.signin-collection { grid-column: 1; grid-row: 1; }
.signin-daily { grid-column: 2; grid-row: 1; }
.signin-book-header, .signin-controls { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.signin-book-header { justify-content: space-between; }
.signin-book-header span, .signin-note, .book-filter { color: #655675; }
.signin-controls [aria-pressed='true'], .signin-grid [aria-pressed='true'] { outline: 2px solid #795d88; outline-offset: -2px; background: #f2e5f4; }
.signin-calendar { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; text-align: center; }
.weekday { color: #655675; }
.calendar-day { position: relative; border-radius: 5px; display: grid; place-items: center; min-height: 32px; font-size: .9rem; font-variant-numeric: tabular-nums; }
.calendar-day[data-signed] { background: #ecd8eb; font-weight: 700; }
.calendar-day[data-today] { box-shadow: inset 0 0 0 2px #795d88; }
.day-mark { position: absolute; right: 2px; bottom: 0; color: #694369; font-size: .68rem; }
.signin-card, .signin-result { padding: 10px; background: #fff2d9; }
.signin-card p, .signin-note { font-size: .92rem; }
.gift-confirm, .book-details { display: grid; gap: 6px; padding-top: 8px; border-top: 1px solid #dcc4a5; }
.growth-digits { display: flex; gap: 5px; overflow: hidden; font-weight: 700; font-size: 1.3rem; font-variant-numeric: tabular-nums; }
.growth-digits span { padding: 3px 9px; background: #ead9b8; border-radius: 5px; }
.growth-digits[data-rolling] span { animation: signin-digits .32s ease-out both; }
.growth-digits[data-rolling] span:nth-child(2) { animation-delay: 40ms; }
.growth-digits[data-rolling] span:nth-child(3) { animation-delay: 80ms; }
@keyframes signin-digits {
  from { opacity: .25; transform: translateY(-80%); }
  to { opacity: 1; transform: translateY(0); }
}
@media (prefers-reduced-motion: reduce) { .growth-digits[data-rolling] span { animation: none; } }
.signin-result ul, .signin-grid { list-style: none; padding: 0; margin: 0; }
.signin-result li { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.signin-history { display: grid; gap: 5px; list-style: none; padding: 0; margin: 0; }
.signin-history button { display: flex; gap: 6px 10px; flex-wrap: wrap; align-items: center; justify-content: space-between; width: 100%; text-align: left; }
.signin-history button span { font-size: .82rem; color: #655675; }
.signin-retired { width: max-content; padding: 1px 5px; border-radius: 4px; background: #f1d5bc; color: #704322; font-size: .75rem; }
.signin-result img, .signin-grid img { object-fit: contain; image-rendering: pixelated; }
.signin-grid { display: grid; gap: 6px; grid-template-columns: repeat(auto-fill, minmax(71px, 1fr)); }
.signin-grid button { display: grid; justify-items: center; gap: 4px; width: 100%; height: 100%; padding: 6px 3px; border: 1px solid #dcc4a5; border-radius: 5px; background: #fcf1dd; color: inherit; font-size: .82rem; overflow-wrap: anywhere; }
.signin-grid button[data-owned='false'] img { filter: saturate(.36); opacity: .74; }
@media (max-width: 690px) {
  .signin-body { grid-template-columns: minmax(0, 1fr); padding: 9px; }
  .signin-daily, .signin-collection { grid-column: auto; grid-row: auto; padding: 10px; }
}
</style>
