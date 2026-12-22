<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { growthProgress, type CareSave } from './classic-care'
import { ropeAirEnd, ropeAirStart, ropeCleared, ropeJumpHeight, ropeJumpMs, ropeTurns } from './classic-rope-game'
import { companionRewardHits, companionRewardMood, type CompanionRound, type GameReward } from './classic-work-tasks'

const props = defineProps<{ pet: CareSave; block: string; still: boolean;
  save: (round: CompanionRound, shown: CareSave) => Promise<GameReward> }>()
const emit = defineEmits<{ back: [] }>()
const shown = props.pet
const session = `rope-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
const phase = ref<'ready' | 'running' | 'paused' | 'finished'>('ready')
const elapsed = ref(0)
const marks = ref<boolean[]>([])
const lastJump = ref(-Infinity)
const reward = ref<GameReward>()
const saving = ref(false)
const error = ref(false)
const jumpButton = ref<HTMLButtonElement>()
const startButton = ref<HTMLButtonElement>()
const resultHeading = ref<HTMLHeadingElement>()
const stage = computed(() => growthProgress(props.pet.growth).stage)
const blocked = computed(() => props.block || (stage.value === 'egg' ? '企鹅进入幼年后就能来跳绳。' : ''))
const hits = computed(() => marks.value.filter(Boolean).length)
const turn = computed(() => ropeTurns[marks.value.length] ?? ropeTurns.at(-1)!)
const remaining = computed(() => Math.max(0, turn.value - elapsed.value))
const swing = computed(() => {
  const previous = ropeTurns[marks.value.length - 1] ?? 0
  return Math.sin(Math.max(0, elapsed.value - previous) * Math.PI / (turn.value - previous || 1))
})
const readyToJump = computed(() => phase.value === 'running' && ropeCleared(turn.value, elapsed.value))
const height = computed(() => ropeJumpHeight(elapsed.value, lastJump.value))
let started = 0
let timer: number | undefined
let input = false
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
  phase.value = 'finished'
  if (input) {
    pending = { id: `${session}-${++round}`, endedAt: Date.now(), attempts: ropeTurns.length, hits: hits.value }
    void settle()
  } else void nextTick(() => resultHeading.value?.focus({ preventScroll: true }))
}

function tick() {
  if (phase.value !== 'running') return
  elapsed.value = performance.now() - started
  while (marks.value.length < ropeTurns.length && elapsed.value >= turn.value) {
    marks.value.push(ropeCleared(turn.value, lastJump.value))
  }
  if (marks.value.length === ropeTurns.length) finish()
}

function play() {
  if (blocked.value || pending || saving.value || document.hidden || phase.value === 'running') return
  if (phase.value !== 'paused') {
    elapsed.value = 0
    lastJump.value = -Infinity
    marks.value = []
    reward.value = undefined
    input = false
  }
  started = performance.now() - elapsed.value
  phase.value = 'running'
  timer = window.setInterval(tick, 32)
  void nextTick(() => jumpButton.value?.focus({ preventScroll: true }))
}

function jump(event: MouseEvent | KeyboardEvent) {
  if ('repeat' in event && event.repeat) return
  tick()
  if (phase.value !== 'running' || blocked.value || elapsed.value - lastJump.value < ropeJumpMs) return
  lastJump.value = elapsed.value
  input = true
}

function pause() {
  if (phase.value !== 'running') return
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
  <section class="rope-game" aria-labelledby="rope-title" :data-still="still || undefined" :data-stage="stage">
    <header class="rope-header">
      <h3 id="rope-title">溪边跳绳</h3>
      <button class="secondary" type="button" :disabled="saving || error" @click="emit('back')">返回大厅</button>
    </header>
    <p v-if="blocked" role="status">{{ blocked }}</p>
    <template v-if="phase === 'finished'">
      <h4 ref="resultHeading" tabindex="-1">跳过 {{ hits }} / {{ ropeTurns.length }} 次</h4>
      <p v-if="saving" role="status">正在结算…</p>
      <p v-else-if="error" role="alert">本局尚未保存。 <button class="secondary" type="button" :disabled="!!blocked" @click="settle">重试保存</button></p>
      <p v-else-if="reward" class="rope-reward" role="status">元宝 +{{ reward.coins }} · 心情 +{{ Number(reward.mood.toFixed(2)) }}</p>
      <p v-else>这一局没有起跳。</p>
      <button v-if="!saving && !error" class="primary rope-start" type="button" :disabled="!!blocked" @click="play">再跳一局</button>
    </template>
    <template v-else>
      <p>绳子扫过脚边时要在空中。出现「现在起跳」后按空格或点击跳跃。每跳过 {{ companionRewardHits }} 次得 1 元宝和最多 {{ companionRewardMood }} 点心情。</p>
      <div v-if="phase !== 'ready'" class="rope-field" :data-window="readyToJump || undefined" :style="{ '--swing': swing, '--jump': height }">
        <span aria-hidden="true" class="rope-arc" />
        <span aria-hidden="true" class="rope-penguin" />
        <div class="rope-indicators">
          <span>第 {{ marks.length + 1 }} / {{ ropeTurns.length }} 圈 · 成功 {{ hits }}</span>
          <span role="status">{{ phase === 'paused' ? '已暂停' : readyToJump ? '现在起跳' : marks.at(-1) === false ? '上一圈没跳过' : '等待绳子靠近' }}</span>
        </div>
      </div>
      <div class="rope-actions">
        <template v-if="phase === 'running'">
          <button ref="jumpButton" class="primary" type="button" @click="jump" @keydown.space.prevent="jump" @keydown.enter.prevent="jump">跳跃</button>
          <button class="secondary" type="button" @click="pause">暂停</button>
        </template>
        <button v-else ref="startButton" class="primary" type="button" :disabled="!!blocked" @click="play">{{ phase === 'paused' ? '继续这一局' : '开始跳绳' }}</button>
      </div>
    </template>
  </section>
</template>

<style scoped>
.rope-game { display: grid; gap: .65rem; padding: .8rem; border: 1px solid #a5cabb; border-radius: .65rem; color: #21463d; background: #eef6e8; }
.rope-game :is(h3,h4,p) { margin: 0; }
.rope-header, .rope-actions, .rope-indicators { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; }
.rope-header, .rope-indicators { justify-content: space-between; }
.rope-start { justify-self: start; }
.rope-field { position: relative; min-height: 8.5rem; padding: .6rem; overflow: hidden; border-radius: .5rem; background: linear-gradient(#cadaed 63%, #abc9a0 64%); }
.rope-indicators { position: relative; z-index: 2; font-size: .88rem; }
.rope-indicators [role='status'] { background: #f8f7e2; padding: .25rem .45rem; border-radius: .3rem; }
.rope-field[data-window] [role='status'] { background: #244e3c; color: #fff; }
.rope-penguin { position: absolute; z-index: 1; left: 50%; bottom: 1.6rem; width: 2.6rem; height: 3rem; border: .3rem solid #334960; border-radius: 50% 50% 44% 44%; background: radial-gradient(circle at 34% 30%, #2b3741 7%, transparent 8%), radial-gradient(circle at 66% 30%, #2b3741 7%, transparent 8%), radial-gradient(ellipse at 50% 49%, #e6a545 17%, transparent 18%), #fffaea; translate: -50% calc(-1.8rem * var(--jump)); }
[data-stage='adult'] .rope-penguin { width: 2.95rem; height: 3.25rem; }
.rope-arc { position: absolute; left: 50%; bottom: 1.1rem; width: 68%; height: 3.6rem; border-top: .24rem solid #9a402d; border-radius: 50%; transform-origin: center bottom; transform: translateX(-50%) scaleY(var(--swing)); }
.rope-game[data-still] :is(.rope-arc,.rope-penguin) { display: none; }
.rope-reward { padding: .45rem .6rem; border-radius: .4rem; background: #d6ead8; }
@media (prefers-reduced-motion: reduce) { .rope-game :is(.rope-arc,.rope-penguin) { display: none; } }
</style>
