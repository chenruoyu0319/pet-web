<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { growthProgress, type CareSave } from './classic-care'
import { companionRewardHits, companionRewardMood, type CompanionRound, type GameReward } from './classic-work-tasks'

const props = defineProps<{ pet: CareSave; block: string; still: boolean;
  save: (round: CompanionRound, shown: CareSave) => Promise<GameReward> }>()
const emit = defineEmits<{ back: [] }>()
const shown = props.pet
const sessionId = `rhythm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
const beats = [950, 1900, 2900, 4250, 5100, 6250, 7700, 8600, 9600, 11000]
const tolerance = 210
const lead = 900
const tail = 350
const phase = ref<'ready' | 'playing' | 'paused' | 'result'>('ready')
const marks = ref<('hit' | 'miss')[]>([])
const time = ref(0)
const attempts = ref(0)
const status = ref('')
const reward = ref<GameReward>()
const tap = ref<HTMLButtonElement>()
const start = ref<HTMLButtonElement>()
const saving = ref(false)
const error = ref('')
const hits = computed(() => marks.value.filter(mark => mark === 'hit').length)
const reason = computed(() => props.block || (growthProgress(props.pet.growth).stage === 'egg' ? '企鹅进入幼年后就能陪你打节拍。' : ''))
const cue = computed(() => beats[marks.value.length] ?? beats.at(-1)!)
const inWindow = computed(() => phase.value === 'playing' && Math.abs(time.value - cue.value) <= tolerance)
const marker = computed(() => Math.max(0, Math.min(100, (time.value - cue.value + lead) * 100 / (lead + tail))))
let pending: CompanionRound | undefined
let clock: number | undefined
let startedAt = 0
let sequence = 0

async function saveRound() {
  if (!pending || saving.value) return
  saving.value = true
  error.value = ''
  try {
    reward.value = await props.save(pending, shown)
    pending = undefined
  } catch {
    error.value = '本局尚未保存，可以重试。'
  } finally {
    saving.value = false
    await nextTick()
    if (!error.value) start.value?.focus({ preventScroll: true })
  }
}

function finish() {
  window.clearInterval(clock)
  phase.value = 'result'
  if (!attempts.value) {
    void nextTick(() => start.value?.focus({ preventScroll: true }))
    return
  }
  pending = { id: `${sessionId}-${++sequence}`, endedAt: Date.now(), attempts: attempts.value, hits: hits.value }
  void saveRound()
}

function tick() {
  if (phase.value !== 'playing') return
  time.value = performance.now() - startedAt
  while (marks.value.length < beats.length && time.value > cue.value + tolerance) {
    marks.value.push('miss')
    status.value = '这一拍错过了。'
  }
  if (marks.value.length === beats.length) finish()
}

function pause() {
  if (phase.value !== 'playing') return
  window.clearInterval(clock)
  phase.value = 'paused'
  void nextTick(() => start.value?.focus({ preventScroll: true }))
}

async function play() {
  if (reason.value || saving.value || error.value || document.hidden || phase.value === 'playing') return
  if (phase.value !== 'paused') {
    marks.value = []
    attempts.value = 0
    time.value = 0
    status.value = ''
    reward.value = undefined
  }
  startedAt = performance.now() - time.value
  phase.value = 'playing'
  clock = window.setInterval(tick, 32)
  await nextTick()
  tap.value?.focus({ preventScroll: true })
}

function clap() {
  const index = marks.value.length
  tick()
  if (phase.value !== 'playing' || marks.value.length !== index) return
  const matched = inWindow.value
  attempts.value++
  marks.value.push(matched ? 'hit' : 'miss')
  status.value = matched ? '拍中了！' : '拍早了。'
  if (marks.value.length === beats.length) finish()
}

function onKey(event: KeyboardEvent) {
  if (event.repeat) return
  clap()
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
  window.clearInterval(clock)
  document.removeEventListener('visibilitychange', visibility)
  window.removeEventListener('blur', pause)
  window.removeEventListener('pagehide', pause)
})
watch(reason, value => { if (value) pause() })
</script>

<template>
  <section class="rhythm-game" aria-labelledby="rhythm-title" :data-still="still || undefined">
    <header class="rhythm-header">
      <h3 id="rhythm-title">企鹅打节拍</h3>
      <button class="secondary" type="button" :disabled="saving || !!error" @click="emit('back')">返回大厅</button>
    </header>
    <p>等圆点进入彩带，再点「拍」或按空格。按准 {{ companionRewardHits }} 拍得 1 元宝和 {{ companionRewardMood }} 点心情。</p>

    <div class="rhythm-playfield" :data-window="inWindow || undefined">
      <div class="rhythm-track" aria-hidden="true"><span class="rhythm-window" /><i :style="{ left: marker + '%' }" /></div>
      <ol class="rhythm-marks" aria-label="本局节拍进度">
        <li v-for="(_, index) in beats" :key="index" :data-mark="marks[index]" :data-current="phase === 'playing' && marks.length === index || undefined"
          :aria-label="`第 ${index + 1} 拍${marks[index] === 'hit' ? '命中' : marks[index] === 'miss' ? '失手' : '待拍'}`">
          {{ marks[index] === 'hit' ? '✓' : marks[index] === 'miss' ? '×' : '·' }}
        </li>
      </ol>
      <p role="status" class="rhythm-status">
        <template v-if="reason">{{ reason }}</template>
        <template v-else-if="phase === 'paused'">已暂停。继续后接着打这一局。</template>
        <template v-else-if="phase === 'result'">命中 {{ hits }} / {{ beats.length }} 拍{{ saving ? '，正在结算。' : '。' }}</template>
        <template v-else-if="phase === 'playing'">{{ inWindow ? '现在拍' : status || '等圆点进彩带' }}</template>
      </p>
    </div>

    <div class="rhythm-actions">
      <template v-if="phase === 'playing'">
        <button ref="tap" class="primary rhythm-tap" type="button" @click="clap" @keydown.space.prevent="onKey" @keydown.enter.prevent="onKey">拍</button>
        <button class="secondary" type="button" @click="pause">暂停</button>
      </template>
      <button v-else ref="start" class="primary" type="button" :disabled="!!reason || saving || !!error" @click="play">
        {{ phase === 'ready' ? '开始打节拍' : phase === 'paused' ? '继续这一局' : '再玩一局' }}
      </button>
      <button v-if="error" class="secondary" type="button" @click="saveRound">重试保存</button>
    </div>
    <p v-if="error" role="alert">{{ error }}</p>
    <p v-if="reward" class="rhythm-reward" role="status">元宝 +{{ reward.coins }} · 心情 +{{ Number(reward.mood.toFixed(2)) }}</p>
  </section>
</template>

<style scoped>
.rhythm-game { display: grid; gap: .8rem; padding: .8rem; border: 1px solid #c9c2d5; border-radius: .6rem; background: #f8f4fb; color: #39324e; }
.rhythm-header, .rhythm-actions { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; }
.rhythm-header { justify-content: space-between; }
.rhythm-game h3, .rhythm-game p { margin: 0; }
.rhythm-playfield { display: grid; gap: .75rem; padding: .8rem; border-radius: .5rem; background: #2e3149; color: #f8efd9; }
.rhythm-track { position: relative; height: 1.15rem; border-radius: 1rem; background: #414763; }
.rhythm-window { position: absolute; inset: 0 11.2% 0 55.2%; border-radius: .4rem; background: #7da78a; }
.rhythm-playfield[data-window] .rhythm-window { background: #b9eeab; }
.rhythm-track i { position: absolute; top: 50%; width: 1rem; height: 1rem; translate: -50% -50%; border-radius: 50%; background: #ffdf8e; box-shadow: 0 0 0 2px #24263b; }
.rhythm-marks { display: grid; grid-template-columns: repeat(10, minmax(0, 1fr)); gap: .25rem; margin: 0; padding: 0; list-style: none; }
.rhythm-marks li { display: grid; place-items: center; min-height: 1.35rem; border-radius: .25rem; background: #4b4d68; color: #f8efd9; font-size: .82rem; }
.rhythm-marks li[data-mark='hit'] { background: #316851; }
.rhythm-marks li[data-mark='miss'] { background: #884d5a; }
.rhythm-marks li[data-current] { outline: 1px solid #f9dc9a; }
.rhythm-status { min-height: 1.3em; font-size: .88rem; }
.rhythm-tap { min-width: 5rem; min-height: 2.65rem; }
.rhythm-reward { padding: .45rem .65rem; border-radius: .4rem; color: #235639; background: #e4efde; }
.rhythm-game:not([data-still]) .rhythm-reward { animation: rhythm-reward-in .25s ease-out; }
@keyframes rhythm-reward-in { from { opacity: .25; translate: 0 4px; } to { opacity: 1; translate: 0; } }
@media (prefers-reduced-motion: reduce) { .rhythm-game:not([data-still]) .rhythm-reward { animation: none; } }
</style>
