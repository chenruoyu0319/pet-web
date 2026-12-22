<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { CareSave } from './classic-care'
import { scaleIncome } from './classic-economy'
import { snowAttempt, snowBeatMs, snowPlayRanges } from './classic-snow-game'
import { gameMinuteCoins, gameMinuteMood, gameRewardMinutes, gameRoundMs, type GameCheckpoint, type GameReward } from './classic-work-tasks'

const props = defineProps<{ pet: CareSave; block: string; rounds: number; playedMs: number;
  save: (activity: GameCheckpoint, shown: CareSave) => Promise<GameReward> }>()
const emit = defineEmits<{ back: [] }>()
const shown = props.pet
const sessionId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
const idleMs = 8_000
const lanes = ['左', '中', '右']
const state = ref<'ready' | 'playing' | 'paused' | 'finished'>('ready')
const elapsed = ref(0)
const score = ref(0)
const attempt = ref<ReturnType<typeof snowAttempt>>()
const targets = ref<number[]>([])
const firstLane = ref<HTMLButtonElement>()
const playButton = ref<HTMLButtonElement>()
const error = ref('')
const saving = ref(false)
const leaving = ref(false)
const reward = ref<GameReward>({ coins: 0, mood: 0, growth: 0 })
const beat = computed(() => Math.min(targets.value.length - 1, Math.floor(elapsed.value / snowBeatMs)))
const target = computed(() => targets.value[beat.value])
const hit = computed(() => attempt.value?.beat === beat.value ? attempt.value : undefined)
const remaining = computed(() => Math.ceil((gameRoundMs - elapsed.value) / 1000))
const paidMinutes = computed(() => Math.min(gameRewardMinutes, Math.floor(props.playedMs / 60000)))
const pending: GameCheckpoint[] = []
let activeSave: Promise<void> | undefined
let checkpointNumber = 0
let timer: number | undefined
let segmentStart = 0
let segmentWall = 0
let segmentBase = 0
let lastInput = 0
let checkpointAt = 0
let attempts = 0
const engaged = new Set<number>()

function flush() {
  if (activeSave || !pending.length) return activeSave
  activeSave = savePending().finally(() => { activeSave = undefined })
  return activeSave
}

async function savePending() {
  saving.value = true
  error.value = ''
  try {
    while (pending.length) {
      const result = await props.save(pending[0]!, shown)
      reward.value = { coins: reward.value.coins + result.coins, mood: reward.value.mood + result.mood, growth: reward.value.growth + result.growth }
      pending.shift()
    }
  } catch {
    error.value = '游玩进度未保存，可以重试。'
  } finally {
    saving.value = false
    if (state.value === 'finished' && !leaving.value && !error.value) void nextTick(() => playButton.value?.focus({ preventScroll: true }))
  }
}

function checkpoint(completed = false) {
  const until = state.value === 'playing' ? Math.floor(elapsed.value / snowBeatMs) * snowBeatMs : elapsed.value
  const ranges = snowPlayRanges(engaged, checkpointAt, until)
  for (const range of ranges) {
    pending.push({ id: `${sessionId}-${++checkpointNumber}`, elapsedMs: range.until - range.from,
      endedAt: segmentWall + range.until - segmentBase, completed: completed && range.until === until })
  }
  if (completed && ranges.at(-1)?.until !== until) {
    pending.push({ id: `${sessionId}-${++checkpointNumber}`, elapsedMs: 0, endedAt: segmentWall + until - segmentBase, completed: true })
  }
  checkpointAt = Math.max(checkpointAt, until)
  if (pending.length && !error.value) void flush()
}

function stop(next: 'paused' | 'finished') {
  window.clearInterval(timer)
  state.value = next
  checkpoint(next === 'finished' && attempts > 0)
  if (next === 'finished') void nextTick(() => playButton.value?.focus({ preventScroll: true }))
}

function tick(interrupted = false) {
  if (state.value !== 'playing') return
  const now = performance.now()
  elapsed.value = Math.min(gameRoundMs, segmentBase + Math.floor(Math.min(now, lastInput + idleMs) - segmentStart))
  if (elapsed.value === gameRoundMs) stop('finished')
  else if (interrupted || document.hidden || props.block || document.querySelector('dialog[open]') || now >= lastInput + idleMs) stop('paused')
  else if (elapsed.value - checkpointAt >= 5_000) checkpoint()
}

function pause() {
  tick(true)
}

async function back() {
  if (leaving.value) return
  leaving.value = true
  pause()
  await flush()
  leaving.value = false
  if (!error.value) emit('back')
}

function play() {
  if (props.block || document.hidden || error.value || saving.value || leaving.value) return
  if (state.value !== 'paused') {
    elapsed.value = checkpointAt = score.value = attempts = 0
    reward.value = { coins: 0, mood: 0, growth: 0 }
    attempt.value = undefined
    let lane = Math.floor(Math.random() * lanes.length)
    targets.value = Array.from({ length: gameRoundMs / snowBeatMs }, () => {
      lane = (lane + 1 + Math.floor(Math.random() * (lanes.length - 1))) % lanes.length
      return lane
    })
  }
  segmentBase = elapsed.value
  engaged.clear()
  segmentStart = lastInput = performance.now()
  segmentWall = Date.now()
  state.value = 'playing'
  timer = window.setInterval(tick, 100)
  void nextTick(() => firstLane.value?.focus({ preventScroll: true }))
}

function catchFlake(lane: number) {
  tick()
  if (state.value !== 'playing' || target.value === undefined || engaged.has(beat.value)) return
  engaged.add(beat.value)
  lastInput = performance.now()
  if (hit.value) return
  attempt.value = snowAttempt(beat.value, lane, target.value)
  attempts++
  if (attempt.value.caught) score.value++
}

function handleKey(event: KeyboardEvent) {
  const lane = ['1', '2', '3'].indexOf(event.key)
  if (lane < 0 || event.repeat || state.value !== 'playing') return
  event.preventDefault()
  catchFlake(lane)
}

function visibility() {
  if (document.hidden) pause()
}

onMounted(() => {
  document.addEventListener('visibilitychange', visibility)
  window.addEventListener('blur', pause)
  window.addEventListener('pagehide', pause)
})
onBeforeUnmount(() => {
  pause()
  document.removeEventListener('visibilitychange', visibility)
  window.removeEventListener('blur', pause)
  window.removeEventListener('pagehide', pause)
})
watch(() => props.block, block => { if (block) pause() })
</script>

<template>
  <section class="snow-game" aria-labelledby="snow-game-title" @keydown="handleKey">
    <header class="snow-header">
      <h3 id="snow-game-title">雪地接雪花</h3>
      <span>剩余 {{ remaining }} 秒</span>
      <button class="secondary" type="button" :disabled="leaving" @click="back">返回大厅</button>
    </header>
    <p>雪花落到哪一格，就点哪一格。也可以按 1、2、3 接住雪花，每局 30 秒。</p>
    <div class="snow-lanes" role="group" aria-label="接雪花">
      <button v-for="(lane, index) in lanes" :key="lane"
        :ref="element => { if (index === 0) firstLane = element as HTMLButtonElement | undefined }"
        type="button" :disabled="state !== 'playing'" :data-flake="state === 'playing' && index === target || undefined"
        :data-caught="state === 'playing' && hit?.lane === index && hit.caught || undefined"
        :data-missed="state === 'playing' && hit?.lane === index && !hit.caught || undefined"
        :aria-label="lane + '格' + (state === 'playing' && index === target && !hit?.caught ? '，有雪花' : '')" @click="catchFlake(index)">
        <span aria-hidden="true">{{ state === 'playing' && index === target && !hit?.caught ? '❄' : '' }}</span>
        <small>{{ lane }} · {{ index + 1 }}</small>
      </button>
    </div>
    <div class="snow-actions">
      <button v-if="state === 'playing'" class="secondary" type="button" @click="pause">暂停</button>
      <button v-else ref="playButton" class="primary" type="button" :disabled="!!block || !!error || saving || leaving" @click="play">
        {{ state === 'paused' ? '继续这一局' : state === 'finished' ? '再玩一局' : '开始游戏' }}
      </button>
      <span>接到 {{ score }} 片<span v-if="state === 'playing' && hit && !hit.caught"> · 没接住</span></span>
    </div>
    <p v-if="block" role="status">{{ block }}</p>
    <p v-else-if="state === 'paused'" role="status">已暂停。继续这一局可接着计时。</p>
    <p v-else-if="state === 'finished'" role="status">
      {{ saving ? '正在结算…' : '本局结束。' }}
      <template v-if="!saving && !error && (reward.coins || reward.mood || reward.growth)">
        元宝 +{{ reward.coins }} · 心情 +{{ Number(reward.mood.toFixed(2)) }} · 成长 +{{ Number(reward.growth.toFixed(2)) }}
      </template>
    </p>
    <p v-if="error" role="alert">{{ error }} <button class="secondary" type="button" @click="flush">重试保存</button></p>
    <p class="snow-progress">今日已完成 {{ rounds }} 局 · 实际游玩 {{ Math.floor(playedMs / 60000) }} 分 {{ Math.floor(playedMs / 1000) % 60 }} 秒</p>
    <p class="snow-progress" v-if="paidMinutes < gameRewardMinutes">累计每满 1 分钟可得 {{ scaleIncome(gameMinuteCoins, pet.workDifficulty) }} 元宝、{{ gameMinuteMood }} 点心情和 1 分钟成长。今日奖励时长 {{ paidMinutes }} / {{ gameRewardMinutes }} 分钟。</p>
    <p class="snow-progress" v-else>今日游玩奖励已领满，继续游戏仍可推进任务。</p>
  </section>
</template>

<style scoped>
.snow-game { display: grid; gap: 10px; padding: 12px; background: #fff9ec; border: 1px solid #ddc3a0; border-radius: 8px; }
.snow-header, .snow-actions { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.snow-game h3, .snow-game p { margin: 0; }
.snow-header span, .snow-progress { font-variant-numeric: tabular-nums; }
.snow-lanes { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
.snow-lanes button { display: grid; grid-template-rows: 48px auto; justify-items: center; align-items: center; padding: 6px 2px; background: #e6eef6; border: 1px solid #9fafbf; border-radius: 6px; color: #273e57; }
.snow-lanes button[data-flake] { background: #cfe9f4; border-color: #4484a2; }
.snow-lanes button[data-caught] { background: #deebe5; }
.snow-lanes button[data-missed] { background: #f7e0dd; border-color: #b57572; }
.snow-lanes button span { font-size: 2rem; }
.snow-game .snow-progress { color: #655675; font-size: .9rem; }
</style>
