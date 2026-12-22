<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { CareSave } from './classic-care'
import { inTideNet, tideCatch, tideCount, tideFish, tideMs, tideNetEnd, tideNetStart, tidePosition, tideWave } from './classic-tide-game'
import { type GameCheckpoint, type GameReward } from './classic-work-tasks'

const props = defineProps<{ pet: CareSave; block: string; still: boolean;
  save: (checkpoint: GameCheckpoint, shown: CareSave) => Promise<GameReward> }>()
const emit = defineEmits<{ back: [] }>()
const shown = props.pet
const session = `tide-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
const firstSeed = Math.floor(Math.random() * tideCount)
const phase = ref<'ready' | 'work' | 'paused' | 'result'>('ready')
const index = ref(0)
const seed = ref(firstSeed)
const elapsed = ref(0)
const score = ref(0)
const caught = ref(0)
const released = ref(0)
const misses = ref(0)
const feedback = ref('')
const used = ref(false)
const nettedLane = ref<number>()
const reduced = ref(false)
const saving = ref(false)
const failed = ref(false)
const reward = ref<GameReward>()
const controls = ref<HTMLDivElement>()
const resumeButton = ref<HTMLButtonElement>()
const resultHeading = ref<HTMLHeadingElement>()
const wave = computed(() => tideWave(index.value, seed.value))
const waveElapsed = computed(() => Math.min(tideMs, Math.max(0, elapsed.value - index.value * tideMs)))
const totalDuration = tideCount * tideMs
const stillMotion = computed(() => props.still || reduced.value)
let activeMs = 0
let timer: number | undefined
let base = 0
let started = 0
let round = 0
let pending: GameCheckpoint | undefined
let media: MediaQueryList | undefined

function updateMotion() {
  reduced.value = media?.matches ?? false
}

function stopTimer() {
  if (timer !== undefined) window.clearInterval(timer)
  timer = undefined
}

function tick() {
  if (phase.value !== 'work') return
  elapsed.value = Math.min(totalDuration, base + Math.max(0, performance.now() - started))
  if (elapsed.value >= totalDuration) return finish()
  const next = Math.floor(elapsed.value / tideMs)
  if (next !== index.value) {
    index.value = next
    used.value = false
    nettedLane.value = undefined
    feedback.value = ''
  }
}

function startTimer() {
  if (props.block || document.hidden || phase.value === 'work') return
  phase.value = 'work'
  base = elapsed.value
  started = performance.now()
  timer = window.setInterval(tick, 40)
  void nextTick(() => controls.value?.focus({ preventScroll: true }))
}

function start() {
  if (props.block || document.hidden || pending || saving.value) return
  seed.value = (firstSeed + round++) % tideCount
  score.value = caught.value = released.value = misses.value = elapsed.value = index.value = activeMs = 0
  used.value = false
  nettedLane.value = undefined
  feedback.value = ''
  reward.value = undefined
  startTimer()
}

function pause() {
  if (phase.value !== 'work') return
  tick()
  if (phase.value !== 'work') return
  stopTimer()
  phase.value = 'paused'
  void nextTick(() => resumeButton.value?.focus({ preventScroll: true }))
}

function onVisibility() {
  if (document.hidden) pause()
}

function cast(lane: 0 | 1) {
  tick()
  if (props.block || phase.value !== 'work' || used.value) return
  const duration = waveElapsed.value
  const result = tideCatch(wave.value[lane], duration)
  used.value = true
  if (result !== 'miss') nettedLane.value = lane
  activeMs += duration
  if (controls.value?.contains(document.activeElement)) {
    void nextTick(() => { if (phase.value === 'work') controls.value?.focus({ preventScroll: true }) })
  }
  if (result === 'miss') {
    misses.value++
    feedback.value = '空网。鱼还没游到网区，或已经游过去了。'
  } else if (result === 'young') {
    released.value++
    feedback.value = '捉到幼鱼，已放回水中。'
  } else {
    caught.value++
    const fish = tideFish[result]
    score.value += fish.points
    feedback.value = `捉到${fish.name}，得 ${fish.points} 分。`
  }
}

function onKey(event: KeyboardEvent) {
  if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return
  if (event.key === '1' || event.key === '2') {
    event.preventDefault()
    cast(event.key === '1' ? 0 : 1)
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
    void nextTick(() => resultHeading.value?.focus({ preventScroll: true }))
  }
}

function finish() {
  if (phase.value !== 'work') return
  stopTimer()
  phase.value = 'result'
  if (caught.value + released.value + misses.value) {
    pending = { id: `${session}-${round}`, completed: true, elapsedMs: Math.round(activeMs), endedAt: Date.now() }
    void settle()
  } else void nextTick(() => resultHeading.value?.focus({ preventScroll: true }))
}

onMounted(() => {
  media = window.matchMedia('(prefers-reduced-motion: reduce)')
  updateMotion()
  media.addEventListener('change', updateMotion)
  window.addEventListener('blur', pause)
  document.addEventListener('visibilitychange', onVisibility)
})
onBeforeUnmount(() => {
  stopTimer()
  media?.removeEventListener('change', updateMotion)
  window.removeEventListener('blur', pause)
  document.removeEventListener('visibilitychange', onVisibility)
})
watch(() => props.block, block => { if (block) pause() })
</script>

<template>
  <section class="tide-game" aria-labelledby="tide-title">
    <header class="tide-header">
      <h3 id="tide-title">潮汐抄网</h3>
      <button class="secondary" type="button" :disabled="saving || failed" @click="emit('back')">返回大厅</button>
    </header>
    <p v-if="block" role="status">{{ block }}</p>
    <template v-if="phase === 'ready'">
      <p>等鱼进入网区再下网。每波只能下网一次，捉到成鱼得分，幼鱼会放流。</p>
      <button class="primary tide-start" type="button" :disabled="!!block" @click="start">开始捉鱼</button>
    </template>
    <template v-else-if="phase === 'result'">
      <h4 ref="resultHeading" tabindex="-1">本轮 {{ score }} 分</h4>
      <p>捉到 {{ caught }} 条 · 放流 {{ released }} 条 · 空网 {{ misses }} 次</p>
      <p v-if="saving" role="status">正在结算…</p>
      <p v-else-if="failed" role="alert">本局尚未保存。 <button class="secondary" type="button" :disabled="!!block" @click="settle">重试保存</button></p>
      <template v-else>
        <p v-if="reward && (reward.coins || reward.mood || reward.growth)" role="status">元宝 +{{ reward.coins }} · 心情 +{{ Number(reward.mood.toFixed(2)) }} · 成长 +{{ Number(reward.growth.toFixed(2)) }}</p>
        <p v-else role="status">{{ reward ? '已登记游玩进度。' : '本轮没有下网。' }}</p>
        <button class="primary tide-start" type="button" :disabled="!!block" @click="start">再捉一轮</button>
      </template>
    </template>
    <template v-else>
      <div class="tide-header"><span>第 {{ index + 1 }} / {{ tideCount }} 波</span><span>{{ score }} 分</span></div>
      <template v-if="phase === 'paused'">
        <p role="status">水道已暂停。</p>
        <button ref="resumeButton" class="primary tide-start" type="button" :disabled="!!block" @click="startTimer">继续捉鱼</button>
      </template>
      <template v-else>
        <div ref="controls" class="tide-controls" role="group" tabindex="-1" aria-label="水道，1 上层下网，2 下层下网" @keydown="onKey">
          <div v-for="(fish,lane) in wave" :key="lane" class="tide-lane">
            <p>{{ lane === 0 ? '上层' : '下层' }} · {{ tideFish[fish.kind].name }}
              <strong v-if="nettedLane === lane">已收网</strong>
              <strong v-else-if="inTideNet(tidePosition(fish, waveElapsed))" class="tide-in-net">在网区</strong>
              <span v-else>在网区外</span>
            </p>
            <div class="tide-water" aria-hidden="true" :class="{ 'tide-still': stillMotion }"
              :style="{ '--tide-position': tidePosition(fish, waveElapsed) + '%', '--tide-net-start': tideNetStart + '%', '--tide-net-width': (tideNetEnd - tideNetStart) + '%' }">
              <span class="tide-net" /><span v-if="nettedLane !== lane" class="tide-fish" :class="{ 'tide-young': fish.kind === 'young' }">{{ tideFish[fish.kind].symbol }}</span>
            </div>
            <button type="button" class="secondary" :aria-label="`${lane === 0 ? '上层' : '下层'}下网`"
              :aria-keyshortcuts="String(lane + 1)" :disabled="used || !!block" @click="cast(lane === 0 ? 0 : 1)">下网 <kbd>{{ lane + 1 }}</kbd></button>
          </div>
        </div>
        <p class="tide-feed" role="status">{{ feedback }}</p>
        <button class="secondary tide-start" type="button" @click="pause">暂停</button>
      </template>
    </template>
  </section>
</template>

<style scoped>
.tide-game { display: grid; gap: .65rem; padding: .8rem; border: 1px solid #7ea6aa; border-radius: .65rem; color: #214c54; background: #eaf4f1; }
.tide-game :is(h3,h4,p) { margin: 0; }
.tide-header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .45rem; }
.tide-start { justify-self: start; }
.tide-controls { display: grid; gap: .55rem; }
.tide-lane { display: grid; grid-template-columns: minmax(0,1fr) auto; gap: .35rem; align-items: center; }
.tide-lane p { grid-column: 1 / -1; }
.tide-lane kbd { font-size: .8em; }
.tide-in-net { color: #265a35; }
.tide-water { position: relative; height: 2.25rem; overflow: hidden; border-radius: .35rem; background: repeating-linear-gradient(0deg,#407c87 0 9px,#45838d 9px 10px); }
.tide-net { position: absolute; top: 0; left: var(--tide-net-start); width: var(--tide-net-width); height: 100%; background: #d1dfaa66; border-inline: 2px dashed #e7eeaf; }
.tide-fish { position: absolute; top: 50%; left: var(--tide-position); translate: -50% -50%; color: #ffe3a6; line-height: 1; font-size: 1.2rem; }
.tide-young { font-size: 1.5rem; }
.tide-still .tide-fish { display: none; }
.tide-feed { min-height: 2.2em; }
</style>
