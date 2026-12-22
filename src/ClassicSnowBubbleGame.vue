<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import type { CareSave } from './classic-care'
import { bubbleMachineMax, bubbleMachineStart, bubbleNozzles, bubblePulse, type BubbleValve } from './classic-snow-bubble-game'
import { gameRoundMs, type GameCheckpoint, type GameReward } from './classic-work-tasks'

const props = defineProps<{ pet: CareSave; block: string; still: boolean;
  save: (checkpoint: GameCheckpoint, shown: CareSave) => Promise<GameReward> }>()
const emit = defineEmits<{ back: [] }>()
const shown = props.pet
const session = `snow-bubble-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
const valves: readonly { id: BubbleValve; label: string; key: string }[] = [
  { id: 'boost', label: '增压 +2', key: '1' },
  { id: 'hold', label: '保压', key: '2' },
  { id: 'vent', label: '泄压 −2', key: '3' },
]
const phase = ref<'ready' | 'tune' | 'feedback' | 'result'>('ready')
const index = ref(0)
const pressure = ref(bubbleMachineStart)
const clear = ref(0)
const burst = ref(0)
const weak = ref(0)
const feedback = ref<ReturnType<typeof bubblePulse>>()
const reward = ref<GameReward>()
const saving = ref(false)
const failed = ref(false)
const controls = ref<HTMLDivElement>()
const nextButton = ref<HTMLButtonElement>()
const resultHeading = ref<HTMLHeadingElement>()
const nozzle = computed(() => bubbleNozzles[index.value]!)
const gaugeValue = computed(() => Math.max(0, Math.min(bubbleMachineMax, feedback.value?.measured ?? pressure.value)))
let lastAction: number | undefined
let elapsed = 0
let round = 0
let pending: GameCheckpoint | undefined

function prepare() {
  phase.value = 'tune'
  feedback.value = undefined
  lastAction = performance.now()
  void nextTick(() => controls.value?.focus({ preventScroll: true }))
}

function start() {
  if (props.block || pending || saving.value) return
  index.value = clear.value = burst.value = weak.value = elapsed = 0
  pressure.value = bubbleMachineStart
  reward.value = undefined
  prepare()
}

function apply(action: BubbleValve) {
  if (props.block || phase.value !== 'tune') return
  const now = performance.now()
  elapsed += Math.min(3000, Math.max(0, now - (lastAction ?? now)))
  const pulse = bubblePulse(pressure.value, nozzle.value, action)
  if (pulse.outcome === 'clear') clear.value++
  else if (pulse.outcome === 'burst') burst.value++
  else weak.value++
  feedback.value = pulse
  phase.value = 'feedback'
  void nextTick(() => nextButton.value?.focus({ preventScroll: true }))
}

function onKey(event: KeyboardEvent) {
  if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return
  const valve = valves.find(entry => entry.key === event.key)
  if (!valve) return
  event.preventDefault()
  apply(valve.id)
}

function resetClock() {
  lastAction = undefined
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

function next() {
  if (props.block || phase.value !== 'feedback' || !feedback.value) return
  if (index.value + 1 < bubbleNozzles.length) {
    index.value++
    pressure.value = feedback.value.carried
    prepare()
    return
  }
  phase.value = 'result'
  pending = { id: `${session}-${++round}`, completed: true, elapsedMs: Math.min(gameRoundMs, Math.round(elapsed)), endedAt: Date.now() }
  void settle()
}

onMounted(() => {
  window.addEventListener('blur', resetClock)
  document.addEventListener('visibilitychange', resetClock)
})
onBeforeUnmount(() => {
  window.removeEventListener('blur', resetClock)
  document.removeEventListener('visibilitychange', resetClock)
})
</script>

<template>
  <section class="snow-bubble-game" aria-labelledby="snow-bubble-title" :class="{ 'snow-bubble-still': still }">
    <header class="snow-bubble-header">
      <h3 id="snow-bubble-title">雪顶泡泡机</h3>
      <button class="secondary" type="button" :disabled="saving || failed" @click="emit('back')">返回大厅</button>
    </header>
    <p v-if="block" role="status">{{ block }}</p>
    <template v-if="phase === 'ready'">
      <p>把喷口的压力调到标示范围内。天气会改变压力，调完的压力会带到下一喷口。压力过高时泡泡爆裂，机器自动复位。</p>
      <button class="primary snow-bubble-start" type="button" :disabled="!!block" @click="start">启动泡泡机</button>
    </template>
    <template v-else-if="phase === 'result'">
      <h4 ref="resultHeading" tabindex="-1">吹成 {{ clear }} / {{ bubbleNozzles.length }} 只</h4>
      <p>压力不足 {{ weak }} 次 · 爆裂 {{ burst }} 次</p>
      <p v-if="saving" role="status">正在结算…</p>
      <p v-else-if="failed" role="alert">本局尚未保存。 <button class="secondary" type="button" :disabled="!!block" @click="settle">重试保存</button></p>
      <template v-else-if="reward">
        <p v-if="reward.coins || reward.mood || reward.growth" role="status">元宝 +{{ reward.coins }} · 心情 +{{ Number(reward.mood.toFixed(2)) }} · 成长 +{{ Number(reward.growth.toFixed(2)) }}</p>
        <p v-else role="status">已登记游玩进度。</p>
        <button class="primary snow-bubble-start" type="button" :disabled="!!block" @click="start">再开一轮</button>
      </template>
    </template>
    <template v-else>
      <div class="snow-bubble-header"><span>{{ nozzle.chamber }} · 第 {{ index + 1 }} / {{ bubbleNozzles.length }} 喷口</span><span>吹成 {{ clear }} 只</span></div>
      <div class="snow-bubble-machine" :class="feedback?.outcome" aria-hidden="true">
        <span class="snow-bubble-orb" :style="{ '--bubble-size': `${1.2 + gaugeValue * .23}rem` }" />
      </div>
      <div class="snow-bubble-gauge" aria-hidden="true" :style="{ '--target-low': nozzle.low * 10 + '%', '--target-span': (nozzle.high - nozzle.low) * 10 + '%', '--pressure': gaugeValue * 10 + '%' }">
        <span class="snow-bubble-target" /><span class="snow-bubble-pointer" />
      </div>
      <p>压力 {{ feedback?.measured ?? pressure }} · 工作范围 {{ nozzle.low }}–{{ nozzle.high }} · 天气 {{ nozzle.drift > 0 ? '+' : '' }}{{ nozzle.drift }}</p>
      <div v-if="phase === 'tune'" ref="controls" class="snow-bubble-valves" role="group" tabindex="-1"
        aria-label="调压阀门，1 增压，2 保压，3 泄压" @keydown="onKey">
        <button v-for="valve in valves" :key="valve.id" class="secondary" type="button"
          :disabled="!!block" :aria-keyshortcuts="valve.key" @click="apply(valve.id)">{{ valve.label }} <kbd>{{ valve.key }}</kbd></button>
      </div>
      <template v-else-if="feedback">
        <p role="status">{{ feedback.outcome === 'clear' ? '泡泡吹成了。' : feedback.outcome === 'weak' ? '压力不足，泡泡没能成形。' : `压力过高，泡泡爆裂。机器恢复到 ${feedback.carried}。` }}</p>
        <button ref="nextButton" class="primary snow-bubble-start" type="button" :disabled="!!block"
          @click="next">{{ index + 1 === bubbleNozzles.length ? '完成并结算' : '下一喷口' }}</button>
      </template>
    </template>
  </section>
</template>

<style scoped>
.snow-bubble-game { display: grid; gap: .65rem; padding: .8rem; border: 1px solid #9a9bbb; border-radius: .65rem; color: #383d61; background: #edf0f8; }
.snow-bubble-game :is(h3,h4,p) { margin: 0; }
.snow-bubble-header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: .4rem; }
.snow-bubble-start { justify-self: start; }
.snow-bubble-machine { display: grid; place-items: center; min-height: 5rem; border: 1px solid #9dadc7; border-radius: .5rem; background: linear-gradient(#dfe9f8,#c0d0e9); }
.snow-bubble-orb { width: var(--bubble-size); aspect-ratio: 1; border: 2px solid #6a89a9; border-radius: 50%; background: radial-gradient(circle at 34% 28%,#fff 2%,#e5effa 12%,#c3dcea 55%,#d5c8ee 77%); }
.snow-bubble-machine.clear .snow-bubble-orb { animation: snow-bubble-rise .3s ease-out; }
.snow-bubble-machine.weak .snow-bubble-orb { opacity: .45; }
.snow-bubble-machine.burst .snow-bubble-orb { opacity: .35; scale: 1.2; border-style: dashed; animation: snow-bubble-pop .26s ease-out; }
.snow-bubble-gauge { position: relative; margin-inline: .3rem; height: .65rem; border-radius: .3rem; background: #aeb8ce; }
.snow-bubble-target { position: absolute; inset-block: 0; left: var(--target-low); width: var(--target-span); background: #527f71; }
.snow-bubble-pointer { position: absolute; inset-block: -.18rem; left: var(--pressure); width: .22rem; border-radius: .1rem; background: #352f51; translate: -50% 0; }
.snow-bubble-valves { display: flex; flex-wrap: wrap; gap: .4rem; }
.snow-bubble-valves button { flex: 1 1 auto; }
.snow-bubble-valves kbd { font-size: .76em; }
@keyframes snow-bubble-rise { from { translate: 0 .55rem; scale: .85; } to { translate: 0 0; scale: 1; } }
@keyframes snow-bubble-pop { from { opacity: 1; scale: .8; } to { opacity: .35; scale: 1.2; } }
.snow-bubble-still .snow-bubble-machine .snow-bubble-orb { animation: none; }
@media (prefers-reduced-motion: reduce) { .snow-bubble-machine:is(.clear,.burst) .snow-bubble-orb { animation: none; } }
</style>
