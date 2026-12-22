<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { growthProgress, type CareSave } from './classic-care'
import { parcelLanded, parcelMaxPower, parcelPosition, parcelPower, parcelStops } from './classic-parcel-game'
import { companionRewardHits, companionRewardMood, type CompanionRound, type GameReward } from './classic-work-tasks'

const props = defineProps<{ pet: CareSave; block: string; still: boolean;
  save: (round: CompanionRound, shown: CareSave) => Promise<GameReward> }>()
const emit = defineEmits<{ back: [] }>()
const shown = props.pet
const session = `parcel-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
const phase = ref<'ready' | 'aim' | 'flight' | 'landed' | 'result'>('ready')
const index = ref(0)
const power = ref(2)
const progress = ref(0)
const hits = ref(0)
const reward = ref<GameReward>()
const error = ref(false)
const saving = ref(false)
const notice = ref('')
const nextButton = ref<HTMLButtonElement>()
const slider = ref<HTMLInputElement>()
const resultHeading = ref<HTMLHeadingElement>()
const stop = computed(() => parcelStops[index.value]!)
const position = computed(() => parcelPosition(power.value, progress.value))
const landed = computed(() => parcelLanded(power.value, stop.value))
const powerLabel = computed(() => power.value === 0 ? '未选择方向' : `${power.value < 0 ? '向左' : '向右'} ${Math.abs(power.value)} 格`)
const blocked = computed(() => props.block || (growthProgress(props.pet.growth).stage === 'egg' ? '企鹅进入幼年后就能来抛包裹。'
  : props.pet.health < 5 ? '企鹅健康满 5 点后就能来抛包裹。' : ''))
let drag: { id: number; x: number } | undefined
let animation: number | undefined
let startAt = 0
let round = 0
let pending: CompanionRound | undefined

function prepare() {
  phase.value = 'aim'
  power.value = index.value % 2 ? -2 : 2
  progress.value = 0
  notice.value = ''
  void nextTick(() => slider.value?.focus({ preventScroll: true }))
}

function start() {
  if (blocked.value || pending || saving.value) return
  index.value = hits.value = 0
  reward.value = undefined
  error.value = false
  prepare()
}

function land() {
  phase.value = 'landed'
  progress.value = 1
  if (landed.value) hits.value++
  void nextTick(() => nextButton.value?.focus({ preventScroll: true }))
}

function fly(now: number) {
  progress.value = Math.min(1, (now - startAt) / 850)
  if (progress.value >= 1) land()
  else animation = window.requestAnimationFrame(fly)
}

function launch() {
  if (phase.value !== 'aim' || !power.value || blocked.value) return
  phase.value = 'flight'
  notice.value = ''
  if (props.still || window.matchMedia('(prefers-reduced-motion: reduce)').matches) land()
  else {
    startAt = performance.now()
    animation = window.requestAnimationFrame(fly)
  }
}

function grab(event: PointerEvent) {
  if (phase.value !== 'aim' || blocked.value || drag || event.button !== 0) return
  drag = { id: event.pointerId, x: event.clientX }
  const handle = event.currentTarget as HTMLButtonElement
  handle.setPointerCapture(event.pointerId)
}

function release(event: PointerEvent) {
  if (drag?.id !== event.pointerId) return
  const aim = parcelPower(event.clientX - drag.x)
  drag = undefined
  if (!aim) {
    notice.value = '拖远一些再松手。'
    return
  }
  power.value = aim
  launch()
}

function cancelDrag(event: PointerEvent) {
  if (drag?.id === event.pointerId) drag = undefined
}

function clearDrag() {
  drag = undefined
}

async function settle() {
  if (!pending || saving.value || blocked.value) return
  saving.value = true
  error.value = false
  try {
    reward.value = await props.save(pending, shown)
    pending = undefined
  } catch {
    error.value = true
  } finally {
    saving.value = false
    await nextTick()
    resultHeading.value?.focus({ preventScroll: true })
  }
}

function next() {
  if (phase.value !== 'landed' || blocked.value) return
  if (index.value + 1 < parcelStops.length) {
    index.value++
    prepare()
    return
  }
  phase.value = 'result'
  pending = { id: `${session}-${++round}`, endedAt: Date.now(), attempts: parcelStops.length, hits: hits.value }
  void settle()
}

onMounted(() => {
  window.addEventListener('pointerup', release)
  window.addEventListener('pointercancel', cancelDrag)
  window.addEventListener('blur', clearDrag)
})
onBeforeUnmount(() => {
  window.removeEventListener('pointerup', release)
  window.removeEventListener('pointercancel', cancelDrag)
  window.removeEventListener('blur', clearDrag)
  if (animation !== undefined) window.cancelAnimationFrame(animation)
})
</script>

<template>
  <section class="parcel-game" aria-labelledby="parcel-title">
    <header class="parcel-header">
      <h3 id="parcel-title">弹弹邮包</h3>
      <button class="secondary" type="button" :disabled="saving || error" @click="emit('back')">返回大厅</button>
    </header>
    <p v-if="blocked" role="status">{{ blocked }}</p>
    <template v-if="phase === 'result'">
      <h4 ref="resultHeading" tabindex="-1">投中 {{ hits }} / {{ parcelStops.length }} 个包裹</h4>
      <p v-if="saving" role="status">正在结算…</p>
      <p v-else-if="error" role="alert">本局尚未保存。 <button class="secondary" type="button" :disabled="!!blocked" @click="settle">重试保存</button></p>
      <p v-else-if="reward" class="parcel-reward" role="status">元宝 +{{ reward.coins }} · 心情 +{{ Number(reward.mood.toFixed(2)) }}</p>
      <button v-if="reward" class="primary parcel-start" type="button" :disabled="!!blocked" @click="start">再投一轮</button>
    </template>
    <template v-else-if="phase !== 'ready'">
      <div class="parcel-header"><span>第 {{ index + 1 }} / {{ parcelStops.length }} 投</span><span>已投中 {{ hits }}</span></div>
      <div class="parcel-field" :style="{ '--x': position.x + '%', '--height': position.height, '--target': stop.target + '%', '--width': stop.tolerance * 2 + '%' }">
        <span class="parcel-zone" aria-hidden="true" />
        <button v-if="phase === 'aim'" class="parcel-box" type="button" tabindex="-1" :disabled="!!blocked" aria-label="可拖动抛出的包裹"
          @pointerdown="grab" @lostpointercapture="cancelDrag" />
        <span v-else class="parcel-box" aria-hidden="true" />
      </div>
      <p>收件区 {{ Math.round(stop.target - stop.tolerance) }}–{{ Math.round(stop.target + stop.tolerance) }}</p>
      <template v-if="phase === 'aim'">
        <label class="parcel-range">力度 {{ powerLabel }}
          <input ref="slider" v-model.number="power" type="range" :min="-parcelMaxPower" :max="parcelMaxPower" step="1" :aria-valuetext="powerLabel" :disabled="!!blocked" />
        </label>
        <p v-if="notice" role="status">{{ notice }}</p>
        <button class="primary parcel-start" type="button" :disabled="!!blocked || !power" @click="launch">抛出包裹</button>
      </template>
      <p v-else-if="phase === 'flight'" role="status">包裹在空中。</p>
      <template v-else>
        <p role="status">落点 {{ Math.round(position.x) }}。{{ landed ? '包裹投进收件区了！' : '包裹落在收件区外。' }}</p>
        <button ref="nextButton" class="primary parcel-start" type="button" :disabled="!!blocked" @click="next">{{ index + 1 === parcelStops.length ? '完成并结算' : '下一投' }}</button>
      </template>
    </template>
    <template v-else>
      <p>向左或向右拖动包裹，松手抛进收件区。也可调节力度再点击抛出。包裹撞边会反弹，每投中 {{ companionRewardHits }} 次得 1 元宝和最多 {{ companionRewardMood }} 点心情。</p>
      <button class="primary parcel-start" type="button" :disabled="!!blocked" @click="start">开始投递</button>
    </template>
  </section>
</template>

<style scoped>
.parcel-game { display: grid; gap: .65rem; padding: .8rem; border: 1px solid #c8ad91; border-radius: .65rem; color: #563d2d; background: #fbf3e4; }
.parcel-game :is(h3,h4,p) { margin: 0; }
.parcel-header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .45rem; }
.parcel-start { justify-self: start; }
.parcel-field { position: relative; height: 7.5rem; overflow: hidden; border-radius: .5rem; background: linear-gradient(#dcebe4 79%,#b9c8a4 80%); }
.parcel-field .parcel-box { position: absolute; left: var(--x); bottom: calc(1.1rem + 4.2rem * var(--height)); width: 1.7rem; aspect-ratio: 1; padding: 0; translate: -50% 0; border: 2px solid #8c5f40; border-radius: .24rem; background: linear-gradient(90deg,#d6a66d 39%,#f7deac 40% 59%,#d6a66d 60%); touch-action: none; }
.parcel-field button.parcel-box { cursor: grab; }
.parcel-zone { position: absolute; bottom: .65rem; left: var(--target); width: var(--width); height: .44rem; translate: -50% 0; border-radius: .25rem; background: #537b55; }
.parcel-range { display: grid; gap: .25rem; }
.parcel-range input { width: 100%; accent-color: #966743; }
.parcel-reward { padding: .45rem .55rem; border-radius: .4rem; background: #e6edda; }
</style>
