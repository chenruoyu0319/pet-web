<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import ClassicPondPortrait from './ClassicPondPortrait.vue'
import ClassicPinkDiamond from './ClassicPinkDiamond.vue'
import { growthProgress, type CareSave } from './classic-care'
import { scaleIncome } from './classic-economy'
import { pinkStatus, type PinkQuote, type PinkResult } from './classic-pink-diamond'
import { fryCatalog, fryRestriction, pondBoosts, pondCapacity, pondFeedPrice, pondFishView, pondMasterGoal, pondMasters, pondModel,
  pondState, type PondRequest, type PondResult } from './classic-pond'

const props = defineProps<{ pet: CareSave; art: boolean; busy: boolean; portrait?: string;
  still: boolean; muted: boolean; takeMaster: (expected: number) => Promise<boolean>;
  update: (request: PondRequest) => Promise<PondResult>; buyPink: (quote: PinkQuote) => Promise<PinkResult> }>()
const emit = defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement>()
const heading = ref<HTMLHeadingElement>()
const sectionHeading = ref<HTMLHeadingElement>()
const feedback = ref<HTMLElement>()
const selected = ref<number>()
const choice = ref<number>()
const quantity = ref<number | ''>(1)
const page = ref(1)
const view = ref<'water' | 'shop' | 'privileges'>('water')
const tool = ref<'look' | 'feed' | 'harvest'>('look')
const releaseQuote = ref<{ action: 'release'; id: number; revision: number }>()
const stockRevision = ref(0)
const notice = ref('')
const failed = ref(false)
const clock = ref(Date.now())
const milestone = ref<number>()
const milestoneButton = ref<HTMLButtonElement>()
const ripple = ref<{ key: number; slots: number[]; action: PondRequest['action'] }>()
let effectKey = 0
let timer: number | undefined
let takingMaster = false

const state = computed(() => pondState(props.pet))
const level = computed(() => growthProgress(props.pet.growth).level)
const model = computed(() => pondModel(props.pet.egg, level.value))
const member = computed(() => pinkStatus(props.pet, clock.value).active)
const capacity = computed(() => pondCapacity(props.pet, clock.value))
const boosts = computed(() => pondBoosts(props.pet, clock.value))
const room = computed(() => Math.max(0, capacity.value - state.value.fish.length))
const slots = computed(() => Array.from({ length: Math.max(capacity.value, ...state.value.fish.map(item => item.slot)) }, (_, n) => n + 1))
const fish = computed(() => state.value.fish.map(item => ({ ...item, ...pondFishView(item, state.value, clock.value) })))
const chosenFish = computed(() => fish.value.find(item => item.id === selected.value))
const ripe = computed(() => fish.value.filter(item => !item.remaining).length)
const masters = computed(() => pondMasters(state.value))
const pageSize = 3
const ordered = [...fryCatalog].sort((a, b) => a.level - b.level || a.flag - b.flag)
const pages = Math.ceil(ordered.length / pageSize)
const fryPage = computed(() => ordered.slice((page.value - 1) * pageSize, page.value * pageSize))
const chosenFry = computed(() => fryPage.value.find(fry => fry.fryid === choice.value))
const cost = computed(() => (chosenFry.value?.price_yb ?? 0) * (quantity.value || 0))
const validQuantity = computed(() => typeof quantity.value === 'number' && Number.isInteger(quantity.value)
  && quantity.value >= 1 && quantity.value <= room.value)
const artRoot = import.meta.env.BASE_URL + '__classic-pet/'
const sprite = (avatar: number) => artRoot + `pond-fish-${avatar}.png`
const missing = ref(new Set<number>())
const restriction = (fry: typeof fryCatalog[number]) => fryRestriction(fry, level.value, member.value)

function countdown(ms: number) {
  const minutes = Math.ceil(ms / 60000)
  const hours = Math.floor(minutes / 60)
  if (hours) return `${hours} 小时 ${minutes % 60} 分钟`
  return `${minutes} 分钟`
}

async function show(next: typeof view.value) {
  view.value = next
  notice.value = ''
  ripple.value = undefined
  releaseQuote.value = undefined
  await nextTick()
  const focus = sectionHeading.value ?? heading.value
  focus?.focus()
}

function navigate(next: number) {
  page.value = next
  choice.value = undefined
  notice.value = ''
}

function choose(fryId: number) {
  choice.value = fryId
  quantity.value = 1
  stockRevision.value = state.value.revision
  notice.value = ''
}

async function submit(request: PondRequest) {
  if (props.busy) return
  const previousMasters = masters.value
  const result = await props.update(request)
  clock.value = Date.now()
  releaseQuote.value = undefined
  failed.value = 'error' in result
  if ('error' in result) {
    notice.value = result.error
    if (request.action === 'stock') stockRevision.value = state.value.revision
  } else {
    notice.value = result.message
    ripple.value = { key: ++effectKey, action: request.action, slots: result.slots }
    const earned = pondMasters(pondState(result.save))
    if (earned > previousMasters) void showMilestone(earned)
    if (request.action === 'stock') {
      view.value = 'water'
      tool.value = 'look'
      const stocked = result.save.pond?.fish.find(item => item.slot === result.slots[0])
      selected.value = stocked?.id
      choice.value = undefined
    }
  }
  await nextTick()
  if (!milestone.value) feedback.value?.focus({ preventScroll: true })
}

async function stock() {
  if (!chosenFry.value || !validQuantity.value || quantity.value === '') return
  await submit({ action: 'stock', fryId: chosenFry.value.fryid, quantity: quantity.value, revision: stockRevision.value })
}

function useTool(next: typeof tool.value) {
  tool.value = next
  view.value = 'water'
  releaseQuote.value = undefined
  notice.value = ''
  if (next === 'harvest' && chosenFish.value?.remaining !== 0) {
    selected.value = (fish.value.find(item => !item.remaining) ?? chosenFish.value ?? fish.value[0])?.id
  } else if (next === 'feed' && !chosenFish.value?.remaining) {
    selected.value = (fish.value.find(item => item.remaining) ?? chosenFish.value ?? fish.value[0])?.id
  } else if (!chosenFish.value) selected.value = fish.value[0]?.id
  if (!fish.value.length && next !== 'look') {
    failed.value = true
    notice.value = '池塘里没有鱼，可以先投放鱼苗。'
    void nextTick(() => feedback.value?.focus({ preventScroll: true }))
  }
}

function selectFish(id: number) {
  selected.value = id
  releaseQuote.value = undefined
  notice.value = ''
}

function close() {
  if (milestone.value) dismissMilestone()
  else if (releaseQuote.value) releaseQuote.value = undefined
  else if (view.value !== 'water') void show('water')
  else emit('close')
}

function dismissMilestone() {
  milestone.value = undefined
  void nextTick(() => (feedback.value ?? heading.value)?.focus({ preventScroll: true }))
}

async function showMilestone(value: number) {
  milestone.value = value
  await nextTick()
  milestoneButton.value?.focus()
}

async function showAutoMilestone() {
  const pending = state.value.autoMaster
  if (!pending || takingMaster || document.hidden) return
  takingMaster = true
  try {
    if (await props.takeMaster(pending)) void showMilestone(pending)
  } finally {
    takingMaster = false
  }
}

watch(() => state.value.autoMaster, showAutoMilestone, { flush: 'post' })

watch([chosenFish, () => state.value.revision], ([fish, revision]) => {
  const quote = releaseQuote.value
  if (!quote || (fish?.remaining && fish.id === quote.id && revision === quote.revision)) return
  releaseQuote.value = undefined
  failed.value = false
  notice.value = fish?.id === quote.id && fish.remaining === 0 ? '这尾鱼已经成熟，可以收获。' : '鱼位已更新。'
})

onMounted(() => {
  dialog.value?.showModal()
  heading.value?.focus()
  document.addEventListener('visibilitychange', showAutoMilestone)
  void showAutoMilestone()
  timer = window.setInterval(() => { clock.value = Date.now() }, 1000)
})

onBeforeUnmount(() => {
  window.clearInterval(timer)
  document.removeEventListener('visibilitychange', showAutoMilestone)
  dialog.value?.close()
})
</script>

<template>
  <dialog ref="dialog" class="pond-dialog" aria-labelledby="pond-title" @cancel.prevent="close" @keydown.esc.stop.prevent="close">
    <header class="pond-header">
      <h2 id="pond-title" ref="heading" tabindex="-1">池塘</h2>
      <dl>
        <div><dt>元宝</dt><dd>{{ pet.coins }}</dd></div>
        <div><dt>鱼位</dt><dd>{{ fish.length }} / {{ capacity }}</dd></div>
      </dl>
      <button type="button" class="secondary" aria-label="关闭池塘" @click="emit('close')">×</button>
    </header>
    <nav class="pond-tools" aria-label="池塘工具">
      <button type="button" class="secondary" :aria-pressed="view === 'water' && tool === 'look'" @click="useTool('look')">查看池塘</button>
      <button type="button" class="secondary" :aria-pressed="view === 'shop'" @click="show('shop')">投放鱼苗</button>
      <button type="button" class="secondary" :aria-pressed="view === 'water' && tool === 'feed'" @click="useTool('feed')">喂养</button>
      <button type="button" class="secondary" :aria-pressed="view === 'water' && tool === 'harvest'" @click="useTool('harvest')">收获</button>
      <button type="button" class="secondary" :aria-pressed="view === 'privileges'" @click="show('privileges')">粉钻特权</button>
    </nav>
    <div class="pond-content">
      <section v-if="milestone" class="pond-award" role="status">
        <img v-if="art" :src="artRoot + 'profile-pond-master.svg'" alt="" width="42" height="42" />
        <div><h3>达成「养鱼大师」</h3><p>已收获 {{ state.harvested }} 尾成熟鱼，档案已记录第 {{ milestone }} 次成就。</p></div>
        <button ref="milestoneButton" type="button" class="primary" @click="dismissMilestone">确定</button>
      </section>
      <p v-if="notice" ref="feedback" class="pond-feedback" :data-error="failed || undefined" :role="failed ? 'alert' : 'status'" tabindex="-1">{{ notice }}</p>
      <template v-if="view === 'water'">
        <p v-if="fish.length > capacity" class="pond-capacity-note">粉钻已到期，原有的鱼可以继续养。收获至空出鱼位后可投放新鱼苗。</p>
        <section class="pond-water" aria-label="池塘鱼位">
          <div class="pond-bank" aria-hidden="true">
            <ClassicPondPortrait v-if="art && portrait" class="pond-pet" :model="model" :portrait="portrait"
              :still="still" :muted="muted" />
            <i class="pond-bank-stone" />
          </div>
          <div class="pond-slots" :style="{ '--pond-columns': slots.length > 3 ? 3 : slots.length }">
            <template v-for="slot in slots" :key="slot">
              <button v-for="item in fish.filter(fish => fish.slot === slot)" :key="item.id" type="button" class="pond-slot"
                :aria-pressed="selected === item.id" :data-stage="item.stage" :data-still="still || undefined" :aria-label="`${slot} 号鱼位，${item.fry.name}，${item.stage}`"
                @click="selectFish(item.id)">
                <img v-if="art && !missing.has(item.fry.avator)" :src="sprite(item.fry.avator)" width="75" height="54" alt="" @error="missing.add(item.fry.avator)" />
                <span v-else class="pond-symbol" aria-hidden="true">🐟</span>
                <strong>{{ item.fry.name }}</strong>
                <small>{{ item.stage }}</small>
                <span v-if="!still && ripple?.slots.includes(slot)" :key="ripple.key" class="pond-ripple" :data-effect="ripple.action" aria-hidden="true" />
              </button>
              <button v-if="!fish.some(item => item.slot === slot)" type="button" class="pond-slot pond-empty"
                :disabled="slot > capacity" :aria-label="slot > capacity ? `${slot} 号粉钻鱼位已锁定` : `${slot} 号鱼位空着，去投放鱼苗`" @click="show('shop')">
                <span aria-hidden="true">{{ slot > capacity ? '◇' : '＋' }}</span>{{ slot > capacity ? '粉钻鱼位' : '空鱼位' }}
                <span v-if="!still && ripple?.slots.includes(slot)" :key="ripple.key" class="pond-ripple" :data-effect="ripple.action" aria-hidden="true" />
              </button>
            </template>
          </div>
        </section>
        <section v-if="chosenFish" class="pond-details" aria-label="鱼的详情">
          <div>
            <h3>{{ chosenFish.fry.name }} <small>{{ chosenFish.stage }}</small></h3>
            <p v-if="chosenFish.remaining">还需 {{ countdown(chosenFish.remaining) }}成熟 · 已喂养 {{ chosenFish.feedings }} 次</p>
            <p v-else>成熟产量 {{ chosenFish.fry.quantity }} · 可收获 {{ scaleIncome(chosenFish.fry.sell_price * chosenFish.fry.quantity, pet.workDifficulty) }} 元宝</p>
          </div>
          <div v-if="chosenFish.remaining && tool !== 'harvest'" class="pond-actions">
            <button class="primary" type="button" :disabled="busy"
              @click="submit({ action: 'feed', id: chosenFish.id, revision: state.revision })">喂养 · {{ pondFeedPrice }} 元宝</button>
            <button class="secondary" type="button" :disabled="busy"
              @click="releaseQuote = { action: 'release', id: chosenFish.id, revision: state.revision }">放生</button>
          </div>
          <button v-else-if="chosenFish.remaining" class="secondary" type="button" :disabled="busy"
            @click="releaseQuote = { action: 'release', id: chosenFish.id, revision: state.revision }">放生未成熟的鱼</button>
          <button v-else class="primary" type="button" :disabled="busy"
            @click="submit({ action: 'harvest', id: chosenFish.id, revision: state.revision })">收获</button>
          <div v-if="releaseQuote" class="pond-confirm">
            <p>放生这尾鱼可返还 {{ scaleIncome(Math.floor(chosenFish.fry.price_yb / 2), pet.workDifficulty) }} 元宝，并腾出鱼位。</p>
            <button class="primary" type="button" :disabled="busy" @click="submit(releaseQuote)">确认放生</button>
            <button class="secondary" type="button" @click="releaseQuote = undefined">取消</button>
          </div>
        </section>
        <div class="pond-summary">
          <div>
            <strong>养鱼大师</strong>
            <p>成熟收获 {{ state.harvested % pondMasterGoal }} / {{ pondMasterGoal }}<span v-if="masters"> · 已达成 {{ masters }} 次</span></p>
          </div>
          <div class="pond-actions">
            <button v-if="member" type="button" class="secondary" :disabled="busy || !boosts.available"
              @click="submit({ action: 'boost', revision: state.revision })">全塘加速 · {{ boosts.available }} / {{ boosts.total }} 次</button>
            <button type="button" class="primary" :disabled="busy"
              @click="submit({ action: 'harvestAll', revision: state.revision })">一键收获<span v-if="ripe">（{{ ripe }}）</span></button>
          </div>
        </div>
      </template>
      <template v-else-if="view === 'shop'">
        <div class="pond-section-head">
          <h3 ref="sectionHeading" tabindex="-1">鱼苗商店</h3>
          <span>空鱼位 {{ room }} · 当前 Lv. {{ level }}</span>
        </div>
        <div class="pond-stock">
          <button v-for="fry in fryPage" :key="fry.fryid" type="button" class="pond-fry secondary"
            :aria-pressed="choice === fry.fryid" @click="choose(fry.fryid)">
            <img v-if="art && !missing.has(fry.avator)" :src="sprite(fry.avator)" alt="" width="78" height="56" @error="missing.add(fry.avator)" />
            <span v-else class="pond-symbol" aria-hidden="true">🐟</span>
            <strong>{{ fry.name }}</strong>
            <span>{{ fry.price_yb }} 元宝 / 尾</span>
            <small>{{ countdown(fry.interval * 2000) }}成熟 · 产量 {{ fry.quantity }}</small>
            <span v-if="fry.level > 0 || fry.flag === 1" class="pond-fry-conditions">
              <small v-if="fry.level > 0" :data-locked="level < fry.level || undefined">{{ level < fry.level ? '需要 ' : '' }}Lv. {{ fry.level }}</small>
              <small v-if="fry.flag === 1" :data-locked="!member || undefined">粉钻专属</small>
            </span>
          </button>
        </div>
        <nav class="pond-pages" aria-label="鱼苗商店分页">
          <button class="secondary" type="button" :disabled="page === 1" @click="navigate(page - 1)">上一页</button>
          <output>{{ page }} / {{ pages }}</output>
          <button class="secondary" type="button" :disabled="page === pages" @click="navigate(page + 1)">下一页</button>
        </nav>
        <form v-if="chosenFry" class="pond-buy" @submit.prevent="stock">
          <label>投放数量 <input v-model.number="quantity" type="number" min="1" :max="Math.max(1, room)" step="1" :disabled="!room || !!restriction(chosenFry)" /></label>
          <span>元宝支付 · 合计 {{ cost }}</span>
          <button class="primary" type="submit" :disabled="busy || !!restriction(chosenFry) || !validQuantity">确认支付</button>
          <p v-if="cost > pet.coins">元宝不足，还差 {{ cost - pet.coins }} 元宝。</p>
        </form>
      </template>
      <section v-else class="pond-privileges">
        <h3 ref="sectionHeading" tabindex="-1">粉钻特权</h3>
        <p>粉钻可使用 5 个鱼位和专属鱼苗。每级每天可全塘加速 2 次，每次增加一小时，按北京时间 06:00 更新。</p>
        <ClassicPinkDiamond :pet="pet" :now="clock" :busy="busy" :buy="buyPink" />
        <button type="button" class="secondary" @click="show('water')">返回池塘</button>
      </section>
    </div>
  </dialog>
</template>

<style scoped>
.pond-dialog { box-sizing: border-box; width: min(790px, calc(100% - 28px)); max-height: calc(100% - 28px); padding: 0; border: 1px solid #74949a; border-radius: 12px; background: #f3f6ed; color: #25414a; }
.pond-dialog::backdrop { background: #242336b0; }
.pond-header { position: sticky; z-index: 2; top: 0; display: flex; gap: 12px; align-items: center; justify-content: space-between; padding: 10px 16px; background: #d6e7df; border-bottom: 1px solid #9eb9b6; }
.pond-header h2, .pond-dialog h3, .pond-dialog p, .pond-header dl, .pond-header dd { margin: 0; }
.pond-header h2 { font-size: 1.2rem; }
.pond-header dl { margin-left: auto; display: flex; flex-wrap: wrap; gap: 6px 15px; }
.pond-header dl div { display: flex; gap: 5px; }
.pond-header dd, .pond-summary strong { font-weight: 700; }
.pond-tools, .pond-content { padding-inline: 16px; }
.pond-tools { display: flex; gap: 6px; flex-wrap: wrap; padding-block: 10px; border-bottom: 1px solid #d6dfd4; }
.pond-tools [aria-pressed='true'], .pond-fry[aria-pressed='true'] { background: #dcebe5; outline: 2px solid #4e7479; outline-offset: -2px; }
.pond-content { display: grid; gap: 10px; padding-block: 12px 16px; }
.pond-water { position: relative; min-height: 260px; display: grid; grid-template-rows: 92px 1fr; overflow: hidden; isolation: isolate; border-radius: 9px; border: 1px solid #75a2a7; background: linear-gradient(#c7e6e0 0 20%, #3f9680 20%, #286b91 75%, #214c73); }
.pond-bank { position: relative; background: radial-gradient(ellipse at 20% 82%, #c2cb8a 0 21%, transparent 22%),
  radial-gradient(ellipse at 68% 100%, #769761 0 50%, transparent 51%), radial-gradient(ellipse at 92% 100%, #9aad7b 0 50%, transparent 51%); }
.pond-bank::after { content: ''; position: absolute; inset: auto 0 -7px; height: 13px; border-radius: 42% 53% 60% 38%; background: #b1d2c9; box-shadow: 0 4px 0 #69b2b6; }
.pond-pet { position: absolute; z-index: 1; display: block; width: 82px; height: 82px; bottom: 0; left: 9%; }
.pond-bank-stone { position: absolute; right: 9%; bottom: 0; width: 66px; height: 20px; transform: rotate(-8deg); border-radius: 65% 45% 32% 27%; background: #b1b7a3; box-shadow: 12px 6px 0 #819283; }
.pond-slots { display: grid; grid-template-columns: repeat(var(--pond-columns), minmax(0, 1fr)); align-items: center; gap: clamp(6px, 3vw, 20px); padding: 18px clamp(10px, 5vw, 36px); }
.pond-slot { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 105px; padding: 6px 4px; background: #e4f6ed24; border: 1px solid #c3e7e188; border-radius: 45% 45% 30% 30%; color: #fff8e5; overflow-wrap: anywhere; text-shadow: 0 1px 2px #153b56; }
.pond-slot[aria-pressed='true'] { background: #e4f6ed58; outline: 2px solid #e0f4bf; }
.pond-slot[data-stage='成熟'] { border-color: #f4d894; }
.pond-slot[data-stage='鱼苗'] img { transform: scale(.76); }
.pond-slot img, .pond-fry img { max-width: 100%; object-fit: contain; image-rendering: pixelated; }
.pond-slot:not([data-still]) img { animation: pond-swim 4s ease-in-out infinite alternate; }
.pond-slot:nth-child(2n) img { animation-delay: -2s; }
@keyframes pond-swim { from { translate: -5px 1px; } to { translate: 5px -4px; } }
.pond-slot .pond-ripple { position: absolute; pointer-events: none; inset: 26% 12%; border: 2px solid #d9faf4; border-radius: 50%; opacity: 0; animation: pond-ripple 750ms ease-out; }
.pond-ripple[data-effect='feed'], .pond-ripple[data-effect='boost'] { border-color: #fbe193; }
@keyframes pond-ripple { from { scale: .45; opacity: .92; } to { scale: 1.17; opacity: 0; } }
.pond-slot small { color: #f7ebb8; }
.pond-empty { border-style: dashed; }
.pond-empty span, .pond-symbol { font-size: 1.7rem; }
.pond-feedback { background: #e0eddf; border: 1px solid #a3bca2; border-radius: 6px; padding: 7px 10px; }
.pond-feedback[data-error] { background: #ffefdf; border-color: #d5ab85; color: #753e27; }
.pond-capacity-note { color: #48656e; }
.pond-award { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; padding: 10px; border-radius: 7px; border: 1px solid #c8a253; background: #fff3cc; }
.pond-award div { flex: 1 1 175px; }
.pond-details, .pond-summary, .pond-section-head, .pond-buy, .pond-privileges { border: 1px solid #d0dacd; border-radius: 7px; background: #fffcf1; padding: 10px; }
.pond-details, .pond-summary, .pond-section-head, .pond-buy, .pond-actions, .pond-confirm, .pond-pages { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.pond-details, .pond-summary, .pond-section-head { justify-content: space-between; }
.pond-details h3, .pond-section-head h3 { font-size: 1.04rem; }
.pond-details small { color: #45646c; }
.pond-details p, .pond-summary p { margin-top: 3px; }
.pond-confirm { width: 100%; padding-top: 8px; border-top: 1px solid #d6dfd4; }
.pond-confirm p { flex: 1 1 210px; }
.pond-stock { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 7px; }
.pond-fry { display: grid; align-content: start; justify-items: center; gap: 4px; padding: 9px 4px; text-align: center; overflow-wrap: anywhere; }
.pond-fry small, .pond-section-head span { color: #48656e; }
.pond-fry-conditions { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px; }
.pond-fry-conditions small { padding: 1px 5px; border-radius: 4px; background: #ddebe3; }
.pond-fry-conditions [data-locked], .pond-buy p { color: #824b35; }
.pond-fry-conditions [data-locked] { background: #f4e4d6; }
.pond-pages { justify-content: center; }
.pond-buy label { display: flex; align-items: center; gap: 6px; }
.pond-buy input { width: 56px; font: inherit; }
.pond-privileges { display: grid; justify-items: start; gap: 8px; }
@media (prefers-reduced-motion: reduce) {
  .pond-slot:not([data-still]) img, .pond-slot .pond-ripple { animation: none; }
}
@media (max-width: 500px) {
  .pond-header, .pond-content, .pond-tools { padding-inline: 9px; }
  .pond-water { min-height: 225px; grid-template-rows: 70px 1fr; }
  .pond-slots { padding: 10px 6px; }
  .pond-fry img { height: 42px; }
}
</style>
