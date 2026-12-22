<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import type { CareSave } from './classic-care'
import { lightCellCount, lightStages, lightWidth, traceStarlight, turnLightMirror } from './classic-starlight-game'
import { gameRoundMs, type GameCheckpoint, type GameReward } from './classic-work-tasks'

const props = defineProps<{ pet: CareSave; block: string; still: boolean;
  save: (checkpoint: GameCheckpoint, shown: CareSave) => Promise<GameReward> }>()
const emit = defineEmits<{ back: [] }>()
const shown = props.pet
const session = `starlight-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
const phase = ref<'ready' | 'play' | 'result'>('ready')
const index = ref(0)
const stage = computed(() => lightStages[index.value]!)
const mirrors = ref(stage.value.mirrors)
const trace = ref<ReturnType<typeof traceStarlight>>()
const selected = ref(0)
const shots = ref(0)
const sweep = ref(0)
const reward = ref<GameReward>()
const saving = ref(false)
const failed = ref(false)
const board = ref<HTMLDivElement>()
const nextButton = ref<HTMLButtonElement>()
const resultHeading = ref<HTMLHeadingElement>()
let lastAction: number | undefined
let elapsed = 0
let round = 0
let pending: GameCheckpoint | undefined

const feedback = computed(() => {
  if (!trace.value) return '旋转镜片调整光路。'
  if (trace.value.complete) return '星星全部点亮，成功抵达星灯。'
  if (trace.value.reason === 'lamp') return `光束抵达星灯，还差 ${stage.value.stars.length - trace.value.stars} 颗星星。`
  if (trace.value.reason === 'wall') return '光束撞上树墙。'
  if (trace.value.reason === 'loop') return '光束在镜片之间循环。'
  return '光束从边缘离开。'
})

function recordAction() {
  const now = performance.now()
  elapsed += Math.min(3000, Math.max(0, now - (lastAction ?? now)))
  lastAction = now
}

function focusMirror() {
  void nextTick(() => board.value?.querySelector<HTMLElement>('[tabindex="0"]')?.focus({ preventScroll: true }))
}

function loadStage() {
  mirrors.value = stage.value.mirrors
  trace.value = undefined
  selected.value = Number(Object.keys(mirrors.value)[0])
  lastAction = performance.now()
  focusMirror()
}

function start() {
  if (props.block || pending || saving.value) return
  phase.value = 'play'
  index.value = shots.value = elapsed = 0
  reward.value = undefined
  loadStage()
}

function rotate(cell: number) {
  if (props.block || phase.value !== 'play' || trace.value?.complete) return
  const next = turnLightMirror(mirrors.value, cell)
  if (next === mirrors.value) return
  recordAction()
  selected.value = cell
  mirrors.value = next
  trace.value = undefined
}

function emitLight() {
  if (props.block || phase.value !== 'play' || trace.value?.complete) return
  recordAction()
  shots.value++
  sweep.value++
  const next = traceStarlight(stage.value, mirrors.value)
  trace.value = next
  if (next.complete) void nextTick(() => nextButton.value?.focus({ preventScroll: true }))
}

function onKey(event: KeyboardEvent) {
  if (event.ctrlKey || event.altKey || event.metaKey || trace.value?.complete) return
  if (event.key.toLowerCase() === 'f') {
    event.preventDefault()
    if (!event.repeat) emitLight()
    return
  }
  const step = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1
    : event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : 0
  if (!step) return
  event.preventDefault()
  const places = Object.keys(mirrors.value).map(Number)
  const next = places.indexOf(selected.value) + step
  selected.value = places[(next + places.length) % places.length]!
  focusMirror()
}

function loseFocus() {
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
  if (props.block || phase.value !== 'play' || !trace.value?.complete) return
  if (index.value + 1 < lightStages.length) {
    index.value++
    loadStage()
    return
  }
  phase.value = 'result'
  pending = { id: `${session}-${++round}`, completed: true, elapsedMs: Math.min(gameRoundMs, Math.round(elapsed)), endedAt: Date.now() }
  void settle()
}

function cellDisplay(cell: number) {
  if (stage.value.entry === cell) return '➜'
  if (stage.value.lamp === cell) return '◈'
  if (stage.value.stars.includes(cell)) return '★'
  if (stage.value.walls.includes(cell)) return '▧'
  return '·'
}

onMounted(() => {
  window.addEventListener('blur', loseFocus)
  document.addEventListener('visibilitychange', loseFocus)
})
onBeforeUnmount(() => {
  window.removeEventListener('blur', loseFocus)
  document.removeEventListener('visibilitychange', loseFocus)
})
</script>

<template>
  <section class="starlight-game" aria-labelledby="starlight-title" :class="{ 'starlight-still': still }">
    <header class="starlight-header">
      <h3 id="starlight-title">折光摘星</h3>
      <button class="secondary" type="button" :disabled="saving || failed" @click="emit('back')">返回大厅</button>
    </header>
    <p v-if="block" role="status">{{ block }}</p>
    <template v-if="phase === 'ready'">
      <p>转动镜片，再发射光束。光束经过全部星星并抵达星灯，才能通过这一关。</p>
      <button class="primary starlight-start" type="button" :disabled="!!block" @click="start">进入星径</button>
    </template>
    <template v-else-if="phase === 'result'">
      <h4 ref="resultHeading" tabindex="-1">点亮 {{ lightStages.length }} 盏星灯</h4>
      <p>本轮试照 {{ shots }} 次。</p>
      <p v-if="saving" role="status">正在结算…</p>
      <p v-else-if="failed" role="alert">本局尚未保存。 <button class="secondary" type="button" :disabled="!!block" @click="settle">重试保存</button></p>
      <template v-else-if="reward">
        <p v-if="reward.coins || reward.mood || reward.growth" role="status">元宝 +{{ reward.coins }} · 心情 +{{ Number(reward.mood.toFixed(2)) }} · 成长 +{{ Number(reward.growth.toFixed(2)) }}</p>
        <p v-else role="status">已登记游玩进度。</p>
        <button class="primary starlight-start" type="button" :disabled="!!block" @click="start">再走一趟</button>
      </template>
    </template>
    <template v-else>
      <div class="starlight-header"><span>第 {{ index + 1 }} / {{ lightStages.length }} 关</span><span>点亮 {{ trace?.stars ?? 0 }} / {{ stage.stars.length }} 颗星</span></div>
      <div ref="board" class="starlight-board" role="group" aria-label="镜阵，方向键切换镜片，空格旋转，F 发光"
        :style="{ '--starlight-width': lightWidth }" @keydown="onKey">
        <div v-for="n in lightCellCount" :key="n" class="starlight-cell" :class="{ 'starlight-star': stage.stars.includes(n - 1), 'starlight-lamp': stage.lamp === n - 1 }">
          <span v-if="trace?.path.has(n - 1)" :key="sweep" class="starlight-lit" aria-hidden="true" />
          <button v-if="mirrors[n - 1]" class="starlight-mirror" type="button" :tabindex="selected === n - 1 ? 0 : -1"
            :disabled="!!block || !!trace?.complete" :aria-label="`第 ${Math.floor((n - 1) / lightWidth) + 1} 行第 ${(n - 1) % lightWidth + 1} 列镜片，${mirrors[n - 1] === '/' ? '右斜' : '左斜'}`"
            @click="rotate(n - 1)">{{ mirrors[n - 1] }}</button>
          <span v-else class="starlight-mark" aria-hidden="true">{{ cellDisplay(n - 1) }}</span>
        </div>
      </div>
      <p role="status">{{ feedback }}</p>
      <div class="starlight-actions">
        <button v-if="trace?.complete" ref="nextButton" class="primary" type="button" :disabled="!!block"
          @click="next">{{ index + 1 === lightStages.length ? '完成并结算' : '下一关' }}</button>
        <template v-else>
          <button class="primary" type="button" :disabled="!!block" @click="emitLight">发射光束</button>
          <button class="secondary" type="button" :disabled="!!block" @click="loadStage">重置镜片</button>
        </template>
      </div>
    </template>
  </section>
</template>

<style scoped>
.starlight-game { display: grid; gap: .65rem; padding: .8rem; border: 1px solid #a69abb; border-radius: .65rem; color: #41394f; background: #f0edf7; }
.starlight-game :is(h3,h4,p) { margin: 0; }
.starlight-header, .starlight-actions { display: flex; align-items: center; gap: .45rem; flex-wrap: wrap; }
.starlight-header { justify-content: space-between; }
.starlight-start { justify-self: start; }
.starlight-board { display: grid; grid-template-columns: repeat(var(--starlight-width), minmax(0,1fr)); gap: .25rem; padding: .48rem; border-radius: .45rem; background: #2f3148; }
.starlight-cell { min-height: 2.25rem; position: relative; display: grid; place-items: center; border-radius: .2rem; color: #c5c1dd; background: #3f4560; }
.starlight-board .starlight-mirror { position: relative; align-self: stretch; width: 100%; border: 1px solid #98a8c1; border-radius: .2rem; padding: 0; background: #71839c; color: #fff; font-weight: 800; font-size: 1.15rem; }
.starlight-mirror:focus-visible { outline: 2px solid #ffe7a2; outline-offset: -3px; }
.starlight-mark { position: relative; font-size: 1.15rem; }
.starlight-star { color: #ffe7a2; }
.starlight-lamp { color: #c8f2dd; }
.starlight-lit { position: absolute; inset: 0; border-radius: inherit; border: 1px solid #eee2a5; background: #c1a65b99; animation: starlight-pulse .26s ease-out; }
.starlight-lit + .starlight-mirror { background: #ac8f43; }
@keyframes starlight-pulse { from { opacity: .4; } to { opacity: 1; } }
.starlight-still .starlight-lit { animation: none; }
@media (prefers-reduced-motion: reduce) { .starlight-lit { animation: none; } }
</style>
