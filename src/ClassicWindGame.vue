<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import type { CareSave } from './classic-care'
import { windJumps, windLanding, windLanes, windSafeLanding } from './classic-wind-game'
import { gameRoundMs, type GameCheckpoint, type GameReward } from './classic-work-tasks'

const props = defineProps<{ pet: CareSave; block: string; still: boolean;
  save: (checkpoint: GameCheckpoint, shown: CareSave) => Promise<GameReward> }>()
const emit = defineEmits<{ back: [] }>()
const shown = props.pet
const session = `wind-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
const phase = ref<'ready' | 'aim' | 'jump' | 'landed' | 'result'>('ready')
const rowIndex = ref(0)
const source = ref(3)
const selected = ref<number>(3)
const destination = ref(3)
const hits = ref(0)
const missed = ref(false)
const reward = ref<GameReward>()
const saving = ref(false)
const failed = ref(false)
const controls = ref<HTMLDivElement>()
const onward = ref<HTMLButtonElement>()
const resultHeading = ref<HTMLHeadingElement>()
const row = computed(() => windJumps[rowIndex.value]!)
let timer: number | undefined
let previousAction: number | undefined
let elapsed = 0
let roundNumber = 0
let pending: GameCheckpoint | undefined

function aim() {
  phase.value = 'aim'
  previousAction = performance.now()
  void nextTick(() => controls.value?.focus({ preventScroll: true }))
}

function start() {
  if (props.block || saving.value || pending) return
  rowIndex.value = hits.value = elapsed = 0
  source.value = selected.value = destination.value = 3
  reward.value = undefined
  aim()
}

function clearClock() {
  previousAction = undefined
}

function land() {
  timer = undefined
  missed.value = !windSafeLanding(row.value, destination.value)
  if (!missed.value) hits.value++
  phase.value = 'landed'
  void nextTick(() => onward.value?.focus({ preventScroll: true }))
}

function jump() {
  if (props.block || phase.value !== 'aim') return
  const now = performance.now()
  elapsed += Math.min(3000, Math.max(0, now - (previousAction ?? now)))
  destination.value = windLanding(selected.value, row.value.gust)
  phase.value = 'jump'
  if (props.still || window.matchMedia('(prefers-reduced-motion: reduce)').matches) land()
  else timer = window.setTimeout(land, 400)
}

function choose(lane: number) {
  if (phase.value === 'aim' && !props.block) selected.value = lane
}

function playKey(event: KeyboardEvent) {
  if (event.ctrlKey || event.altKey || event.metaKey) return
  const lane = Number(event.key)
  if (/^[1-5]$/.test(event.key)) {
    event.preventDefault()
    choose(lane)
  } else if (event.code === 'Space' && event.target === controls.value) {
    event.preventDefault()
    if (!event.repeat) jump()
  }
}

async function settle() {
  if (!pending || saving.value || props.block) return
  saving.value = true
  failed.value = false
  try {
    reward.value = await props.save(pending, shown)
    pending = undefined
  } catch {
    failed.value = true
  } finally {
    saving.value = false
    await nextTick()
    resultHeading.value?.focus({ preventScroll: true })
  }
}

function next() {
  if (phase.value !== 'landed' || props.block) return
  if (rowIndex.value + 1 < windJumps.length) {
    rowIndex.value++
    source.value = selected.value = missed.value ? 3 : destination.value
    aim()
    return
  }
  pending = { id: `${session}-${++roundNumber}`, completed: true, elapsedMs: Math.min(gameRoundMs, Math.round(elapsed)), endedAt: Date.now() }
  phase.value = 'result'
  void settle()
}

onMounted(() => {
  window.addEventListener('blur', clearClock)
  document.addEventListener('visibilitychange', clearClock)
})
onBeforeUnmount(() => {
  if (timer !== undefined) window.clearTimeout(timer)
  window.removeEventListener('blur', clearClock)
  document.removeEventListener('visibilitychange', clearClock)
})
</script>

<template>
  <section class="wind-game" aria-labelledby="wind-title">
    <header class="wind-header">
      <h3 id="wind-title">风铃栈桥</h3>
      <button class="secondary" type="button" :disabled="saving || failed" @click="emit('back')">返回大厅</button>
    </header>
    <p v-if="block" role="status">{{ block }}</p>
    <template v-if="phase === 'ready'">
      <p>选一列起跳，风会把落点推向相邻列。踩中木桩得 1 分，走完 {{ windJumps.length }} 段结算。</p>
      <button class="primary wind-start" type="button" :disabled="!!block" @click="start">登上栈桥</button>
    </template>
    <template v-else-if="phase === 'result'">
      <h4 ref="resultHeading" tabindex="-1">得分 {{ hits }} / {{ windJumps.length }}</h4>
      <p v-if="saving" role="status">正在结算…</p>
      <p v-else-if="failed" role="alert">本局尚未保存。 <button class="secondary" type="button" :disabled="!!block" @click="settle">重试保存</button></p>
      <template v-else-if="reward">
        <p v-if="reward.coins || reward.mood || reward.growth" role="status">元宝 +{{ reward.coins }} · 心情 +{{ Number(reward.mood.toFixed(2)) }} · 成长 +{{ Number(reward.growth.toFixed(2)) }}</p>
        <p v-else role="status">已登记游玩进度。</p>
        <button class="primary wind-start" type="button" :disabled="!!block" @click="start">再走一趟</button>
      </template>
    </template>
    <template v-else>
      <div class="wind-header"><span>第 {{ rowIndex + 1 }} / {{ windJumps.length }} 段</span><span>得分 {{ hits }}</span></div>
      <p>{{ row.gust === 0 ? '无风' : row.gust > 0 ? '风向右，落点右移一列' : '风向左，落点左移一列' }} · 木桩在 {{ row.posts.join('、') }} 列</p>
      <div class="wind-field" :class="`wind-${phase}`" aria-hidden="true"
        :style="{ '--from': ((source - .5) * 20) + '%', '--to': ((destination - .5) * 20) + '%' }">
        <span v-for="lane in windLanes" :key="lane" class="wind-mark" :class="{ 'wind-post': windSafeLanding(row, lane) }">{{ lane }}</span>
        <span class="wind-token" />
      </div>
      <div v-if="phase === 'aim'" ref="controls" class="wind-controls" tabindex="-1" role="group" aria-label="选择起跳列，快捷键 1 到 5" @keydown="playKey">
        <button v-for="lane in windLanes" :key="lane" class="secondary" type="button" :aria-label="`瞄准第 ${lane} 列`"
          :aria-keyshortcuts="String(lane)" :aria-pressed="selected === lane" :disabled="!!block" @click="choose(lane)">{{ lane }}</button>
        <button class="primary wind-launch" type="button" :disabled="!!block" @click="jump">起跳</button>
      </div>
      <p v-else-if="phase === 'jump'" role="status">正在跃向木桩…</p>
      <template v-else>
        <p role="status">{{ destination < 1 || destination > 5 ? '被风吹出栈桥。' : `落在第 ${destination} 列。` }} {{ missed ? '本段落空。' : '踩中木桩，得 1 分。' }}</p>
        <button ref="onward" class="primary wind-start" type="button" :disabled="!!block" @click="next">{{ rowIndex + 1 === windJumps.length ? '完成并结算' : '下一段' }}</button>
      </template>
    </template>
  </section>
</template>

<style scoped>
.wind-game { display: grid; gap: .65rem; padding: .8rem; border: 1px solid #849da3; border-radius: .65rem; color: #23454b; background: #edf5f2; }
.wind-game :is(h3,h4,p) { margin: 0; }
.wind-header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .45rem; }
.wind-start { justify-self: start; }
.wind-field { display: grid; grid-template-columns: repeat(5,1fr); align-items: start; position: relative; overflow: hidden; height: 7rem; padding-block-start: 1.25rem; border-radius: .6rem; background: linear-gradient(#c4e7df, #a6c9c8 54%, #62878e 55%); }
.wind-mark { justify-self: center; display: grid; place-items: center; width: 1.8rem; height: 1.45rem; color: #24444a; border-block-end: 2px dashed #527474; }
.wind-post { border: 2px solid #775b3a; border-radius: .3rem; color: #3e301e; background: #dbc49b; }
.wind-token { position: absolute; left: var(--from); top: 75%; translate: -50% -50%; width: 1.15rem; aspect-ratio: 1; border: 2px solid #652f2d; border-radius: 50%; background: #fbc88d; }
.wind-jump .wind-token { animation: wind-hop .4s linear both; }
.wind-landed .wind-token { left: var(--to); top: 46%; }
@keyframes wind-hop { 0% { left: var(--from); top: 75%; } 50% { top: 11%; } 100% { left: var(--to); top: 46%; } }
.wind-controls { display: grid; grid-template-columns: repeat(5,minmax(0,1fr)); gap: .3rem; }
.wind-controls button { padding-inline: .2rem; }
.wind-controls .secondary[aria-pressed="true"] { outline: 2px solid #436d70; background: #d2e9e2; }
.wind-launch { grid-column: 1 / -1; }
@media (prefers-reduced-motion: reduce) { .wind-jump .wind-token { animation: none; } }
</style>
