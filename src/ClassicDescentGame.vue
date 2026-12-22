<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { growthProgress, type CareSave } from './classic-care'
import { descentBrakeMs, descentBrakeUses, descentFloors, descentLaneCount, descentTravel } from './classic-descent-game'
import { companionRewardHits, companionRewardMood, type CompanionRound, type GameReward } from './classic-work-tasks'

const props = defineProps<{ pet: CareSave; block: string; still: boolean;
  save: (round: CompanionRound, shown: CareSave) => Promise<GameReward> }>()
const emit = defineEmits<{ back: [] }>()
const shown = props.pet
const session = `descent-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
const phase = ref<'ready' | 'playing' | 'paused' | 'result'>('ready')
const time = ref(0)
const floorStart = ref(0)
const lane = ref(1)
const marks = ref<boolean[]>([])
const brakes = ref(descentBrakeUses)
const brakeAt = ref<number>()
const reward = ref<GameReward>()
const error = ref(false)
const saving = ref(false)
const leftButton = ref<HTMLButtonElement>()
const startButton = ref<HTMLButtonElement>()
const resultHeading = ref<HTMLHeadingElement>()
const floor = computed(() => descentFloors[marks.value.length])
const availableLanes = computed<readonly number[]>(() => floor.value?.lanes ?? [])
const progress = computed(() => floor.value ? Math.min(100, 100 * descentTravel(time.value - floorStart.value, brakeAt.value) / floor.value.duration) : 0)
const hits = computed(() => marks.value.filter(Boolean).length)
const blocked = computed(() => props.block || (growthProgress(props.pet.growth).stage === 'egg' ? '企鹅进入幼年后就能下灯塔。' : ''))
let startedAt = 0
let timer: number | undefined
let moved = false
let round = 0
let pending: CompanionRound | undefined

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

function finish() {
  window.clearInterval(timer)
  phase.value = 'result'
  if (moved) {
    pending = { id: `${session}-${++round}`, endedAt: Date.now(), attempts: marks.value.length, hits: hits.value }
    void settle()
  } else void nextTick(() => resultHeading.value?.focus({ preventScroll: true }))
}

function tick() {
  if (phase.value !== 'playing') return
  time.value = performance.now() - startedAt
  while (floor.value) {
    const end = floorStart.value + floor.value.duration + (brakeAt.value === undefined ? 0 : descentBrakeMs)
    if (time.value < end) return
    marks.value.push(moved && availableLanes.value.includes(lane.value))
    floorStart.value = end
    brakeAt.value = undefined
  }
  finish()
}

function play() {
  if (blocked.value || pending || saving.value || document.hidden || phase.value === 'playing') return
  if (phase.value !== 'paused') {
    time.value = floorStart.value = 0
    lane.value = 1
    marks.value = []
    brakes.value = descentBrakeUses
    brakeAt.value = reward.value = undefined
    moved = false
  }
  startedAt = performance.now() - time.value
  phase.value = 'playing'
  timer = window.setInterval(tick, 32)
  void nextTick(() => leftButton.value?.focus({ preventScroll: true }))
}

function shift(direction: number) {
  tick()
  if (phase.value !== 'playing' || blocked.value) return
  const next = Math.max(0, Math.min(descentLaneCount - 1, lane.value + direction))
  if (next !== lane.value) moved = true
  lane.value = next
}

function brake() {
  tick()
  if (phase.value !== 'playing' || blocked.value || brakeAt.value !== undefined || brakes.value === 0) return
  brakes.value--
  brakeAt.value = time.value - floorStart.value
  moved = true
}

function handleKey(event: KeyboardEvent) {
  if (phase.value !== 'playing' || event.ctrlKey || event.altKey || event.metaKey || event.repeat) return
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault()
    shift(event.key === 'ArrowLeft' ? -1 : 1)
  }
}

function pause() {
  if (phase.value !== 'playing') return
  window.clearInterval(timer)
  phase.value = 'paused'
  void nextTick(() => startButton.value?.focus({ preventScroll: true }))
}

function visibility() {
  if (document.hidden) pause()
}

onMounted(() => {
  window.addEventListener('blur', pause)
  window.addEventListener('pagehide', pause)
  document.addEventListener('visibilitychange', visibility)
})
onBeforeUnmount(() => {
  window.clearInterval(timer)
  window.removeEventListener('blur', pause)
  window.removeEventListener('pagehide', pause)
  document.removeEventListener('visibilitychange', visibility)
})
watch(blocked, value => { if (value) pause() })
</script>

<template>
  <section class="descent-game" aria-labelledby="descent-title" :data-still="still || undefined" @keydown="handleKey">
    <header class="descent-header">
      <h3 id="descent-title">灯塔下行</h3>
      <button class="secondary" type="button" :disabled="saving || error" @click="emit('back')">返回大厅</button>
    </header>
    <p v-if="blocked" role="status">{{ blocked }}</p>
    <template v-if="phase === 'result'">
      <h4 ref="resultHeading" tabindex="-1">降落成功 {{ hits }} / {{ descentFloors.length }} 次</h4>
      <p v-if="saving" role="status">正在结算…</p>
      <p v-else-if="error" role="alert">本局尚未保存。 <button class="secondary" type="button" :disabled="!!blocked" @click="settle">重试保存</button></p>
      <p v-else-if="reward" class="descent-reward" role="status">元宝 +{{ reward.coins }} · 心情 +{{ Number(reward.mood.toFixed(2)) }}</p>
      <p v-else>本局没有移动或减速。</p>
      <button v-if="!saving && !error" class="primary descent-start" type="button" :disabled="!!blocked" @click="play">再下一趟</button>
    </template>
    <template v-else>
      <p>用左右方向键或按钮移到下一层的平台上。需要更多时间时可以减速，每层一次，每趟 {{ descentBrakeUses }} 次。每降落成功 {{ companionRewardHits }} 次得 1 元宝和最多 {{ companionRewardMood }} 点心情。</p>
      <template v-if="phase !== 'ready'">
        <div class="descent-header"><span>第 {{ marks.length + 1 }} / {{ descentFloors.length }} 层</span><span>成功 {{ hits }} · 减速剩余 {{ brakes }}</span></div>
        <div class="descent-field" aria-hidden="true" :style="{ '--lane': lane, '--fall': progress / 100 }">
          <span class="descent-faller" />
          <div class="descent-platforms"><span v-for="column in descentLaneCount" :key="column" :data-platform="availableLanes.includes(column - 1) || undefined" /></div>
        </div>
        <progress class="descent-progress" :value="progress" max="100" aria-label="下落进度" />
        <p role="status">{{ phase === 'paused' ? '已暂停。' : `平台在第 ${availableLanes.map(column => column + 1).join('、')} 格。当前位置第 ${lane + 1} 格。` }}{{ marks.at(-1) === false ? '上层未踩中平台。' : '' }}</p>
      </template>
      <div v-if="phase === 'playing'" class="descent-actions">
        <button ref="leftButton" class="secondary" type="button" :disabled="!!blocked" @click="shift(-1)">左移</button>
        <button class="secondary" type="button" :disabled="!!blocked" @click="shift(1)">右移</button>
        <button class="secondary" type="button" :disabled="!brakes || brakeAt !== undefined || !!blocked" @click="brake">减速</button>
        <button class="secondary" type="button" @click="pause">暂停</button>
      </div>
      <button v-else ref="startButton" class="primary descent-start" type="button" :disabled="!!blocked" @click="play">{{ phase === 'paused' ? '继续这一局' : '开始下行' }}</button>
    </template>
  </section>
</template>

<style scoped>
.descent-game { display: grid; gap: .65rem; padding: .8rem; border: 1px solid #aabfca; border-radius: .65rem; color: #274957; background: #edf5f6; }
.descent-game :is(h3,h4,p) { margin: 0; }
.descent-header, .descent-actions { display: flex; flex-wrap: wrap; align-items: center; gap: .45rem; }
.descent-header { justify-content: space-between; }
.descent-start { justify-self: start; }
.descent-field { position: relative; height: 7rem; border-radius: .5rem; overflow: hidden; background: repeating-linear-gradient(90deg,#d6e6eb 0 calc(25% - 2px),#c4d8e1 calc(25% - 2px) 25%); }
.descent-faller { position: absolute; left: calc((var(--lane) + .5) * 25%); top: calc(.4rem + 4.55rem * var(--fall)); width: 1.35rem; aspect-ratio: 1; translate: -50% 0; border-radius: .38rem; border: 2px solid #645738; background: #f4d18b; }
.descent-platforms { position: absolute; display: grid; grid-template-columns: repeat(4,1fr); gap: .18rem; inset: auto .1rem .48rem; height: .45rem; }
.descent-platforms [data-platform] { background: #3a7463; border-radius: .16rem; }
.descent-progress { width: 100%; accent-color: #397863; }
.descent-reward { padding: .45rem .55rem; border-radius: .4rem; background: #dcead8; }
.descent-game[data-still] .descent-faller { top: .4rem; }
@media (prefers-reduced-motion: reduce) { .descent-faller { top: .4rem; } }
</style>
