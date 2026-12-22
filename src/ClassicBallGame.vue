<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { growthProgress, type CareSave } from './classic-care'
import { nextToss, tossLanes, tossPosition, tossResult } from './classic-toss-game'
import { companionRewardHits, companionRewardMood, companionRoundBeats, type CompanionRound, type GameReward } from './classic-work-tasks'

const props = defineProps<{ pet: CareSave; block: string; still: boolean;
  save: (round: CompanionRound, shown: CareSave) => Promise<GameReward> }>()
const emit = defineEmits<{ back: [] }>()
const shown = props.pet
const session = `toss-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
const phase = ref<'ready' | 'playing' | 'paused' | 'result'>('ready')
const time = ref(0)
const paddle = ref(1)
const toss = ref(nextToss(1, 0, 0))
const marks = ref<boolean[]>([])
const streak = ref(0)
const best = ref(0)
const reward = ref<GameReward>()
const saving = ref(false)
const error = ref(false)
const status = ref('')
const board = ref<HTMLElement>()
const startButton = ref<HTMLButtonElement>()
const resultHeading = ref<HTMLHeadingElement>()
const stage = computed(() => growthProgress(props.pet.growth).stage)
const blocked = computed(() => props.block || (stage.value === 'egg' ? '企鹅进入幼年后就能来托球。' : ''))
const ball = computed(() => tossPosition(toss.value, time.value))
const hits = computed(() => marks.value.filter(Boolean).length)
let round = 0
let startedAt = 0
let timer: number | undefined
let participated = false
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
  if (participated) {
    pending = { id: `${session}-${++round}`, endedAt: Date.now(), attempts: marks.value.length, hits: hits.value }
    void settle()
  } else void nextTick(() => resultHeading.value?.focus({ preventScroll: true }))
}

function tick() {
  if (phase.value !== 'playing') return
  time.value = performance.now() - startedAt
  while (marks.value.length < companionRoundBeats && time.value >= toss.value.end) {
    const result = participated ? tossResult(toss.value, paddle.value, streak.value) : { caught: false, streak: 0 }
    marks.value.push(result.caught)
    streak.value = result.streak
    best.value = Math.max(best.value, streak.value)
    status.value = result.caught ? `接住了，连续托起 ${streak.value} 次。` : '球落地了，连击归零。'
    if (marks.value.length === companionRoundBeats) {
      finish()
      return
    }
    toss.value = nextToss(toss.value.to, streak.value, toss.value.end)
  }
}

function play() {
  if (blocked.value || pending || saving.value || document.hidden || phase.value === 'playing') return
  if (phase.value !== 'paused') {
    time.value = streak.value = best.value = 0
    paddle.value = 1
    toss.value = nextToss(1, 0, 0)
    marks.value = []
    status.value = ''
    reward.value = undefined
    participated = false
  }
  startedAt = performance.now() - time.value
  phase.value = 'playing'
  timer = window.setInterval(tick, 32)
  void nextTick(() => board.value?.querySelector<HTMLButtonElement>('button[aria-pressed=true]')?.focus({ preventScroll: true }))
}

function position(lane: number, fromKeyboard = false) {
  tick()
  if (phase.value !== 'playing' || blocked.value) return
  paddle.value = lane
  participated = true
  if (fromKeyboard) void nextTick(() => board.value?.querySelector<HTMLButtonElement>('button[aria-pressed=true]')?.focus({ preventScroll: true }))
}

function handleKey(event: KeyboardEvent) {
  if (phase.value !== 'playing' || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
  const direct = ['1', '2', '3'].indexOf(event.key)
  const lane = direct >= 0 ? direct : event.key === 'ArrowLeft' ? Math.max(0, paddle.value - 1)
    : event.key === 'ArrowRight' ? Math.min(tossLanes.length - 1, paddle.value + 1) : -1
  if (lane < 0) return
  event.preventDefault()
  position(lane, true)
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
  <section class="toss-game" aria-labelledby="toss-title" :data-still="still || undefined" :data-stage="stage" @keydown="handleKey">
    <header class="toss-header">
      <h3 id="toss-title">庭院托球</h3>
      <button class="secondary" type="button" :disabled="saving || error" @click="emit('back')">返回大厅</button>
    </header>
    <p v-if="blocked" role="status">{{ blocked }}</p>
    <template v-if="phase === 'result'">
      <h4 ref="resultHeading" tabindex="-1">接住 {{ hits }} / {{ companionRoundBeats }} 球 · 最长连击 {{ best }}</h4>
      <p v-if="saving" role="status">正在结算…</p>
      <p v-else-if="error" role="alert">本局尚未保存。 <button class="secondary" type="button" :disabled="!!blocked" @click="settle">重试保存</button></p>
      <p v-else-if="reward" class="toss-reward" role="status">元宝 +{{ reward.coins }} · 心情 +{{ Number(reward.mood.toFixed(2)) }}</p>
      <p v-else>这一局没有移动托球板。</p>
      <button v-if="!saving && !error" class="primary toss-start" type="button" :disabled="!!blocked" @click="play">再托一局</button>
    </template>
    <template v-else>
      <p>看球的落点，把托球板移到对应一格。可以点击格子，或按 ←、→、1、2、3。每接住 {{ companionRewardHits }} 球得 1 元宝和最多 {{ companionRewardMood }} 点心情。</p>
      <template v-if="phase !== 'ready'">
        <div class="toss-header"><span>第 {{ marks.length + 1 }} / {{ companionRoundBeats }} 球</span><span>连击 {{ streak }}</span></div>
        <div class="toss-field" aria-hidden="true" :style="{ '--lane': ball.lane, '--height': ball.height, '--landing': toss.to, '--paddle': paddle }">
          <span class="toss-ball" /><span class="toss-shadow" /><span class="toss-paddle" />
        </div>
        <p role="status">{{ phase === 'paused' ? '已暂停。' : `落点 ${tossLanes[toss.to]}格。${status}` }}</p>
        <div ref="board" class="toss-lanes" role="group" aria-label="托球板位置">
          <button v-for="(lane, index) in tossLanes" :key="lane" class="secondary" type="button" :aria-pressed="paddle === index"
            :disabled="phase !== 'playing' || !!blocked" @click="position(index)">{{ lane }}格 · {{ index + 1 }}</button>
        </div>
      </template>
      <button v-if="phase === 'playing'" class="secondary toss-start" type="button" @click="pause">暂停</button>
      <button v-else ref="startButton" class="primary toss-start" type="button" :disabled="!!blocked" @click="play">{{ phase === 'paused' ? '继续这一局' : '开始托球' }}</button>
    </template>
  </section>
</template>

<style scoped>
.toss-game { display: grid; gap: .65rem; padding: .8rem; border: 1px solid #bfc9ae; border-radius: .65rem; color: #34493d; background: #f3f7e9; }
.toss-game :is(h3,h4,p) { margin: 0; }
.toss-header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: .45rem; }
.toss-start { justify-self: start; }
.toss-field { position: relative; height: 7rem; overflow: hidden; border-radius: .5rem; background: linear-gradient(#cee7ed 72%,#a9c7a0 73%); }
.toss-ball, .toss-shadow, .toss-paddle { position: absolute; translate: -50% 0; }
.toss-ball { width: 1.15rem; aspect-ratio: 1; left: calc((var(--lane) + .5) * 100% / 3); bottom: calc(1.3rem + 3.8rem * var(--height)); border-radius: 50%; border: 1px solid #8e5932; background: radial-gradient(circle at 32% 32%,#fff6d2 7%,transparent 38%), #e39d4f; }
.toss-shadow { width: 1.4rem; height: .3rem; left: calc((var(--landing) + .5) * 100% / 3); bottom: .45rem; border-radius: 50%; background: #547761; }
.toss-paddle { width: 2.8rem; height: .28rem; left: calc((var(--paddle) + .5) * 100% / 3); bottom: 1.05rem; border-radius: .4rem; background: #325542; }
[data-stage='adult'] .toss-paddle { border-inline: .3rem solid #ebc97e; }
.toss-lanes { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: .35rem; }
.toss-lanes button[aria-pressed='true'] { background: #315e48; color: #fff; }
.toss-game[data-still] .toss-ball { display: none; }
.toss-reward { padding: .4rem .55rem; border-radius: .4rem; background: #e0edda; }
@media (prefers-reduced-motion: reduce) { .toss-game .toss-ball { display: none; } }
</style>
