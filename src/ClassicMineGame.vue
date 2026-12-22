<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { CareSave } from './classic-care'
import { digMine, mineHasMove, mineMaterials, minePower, mineReachable, mineScans, mineTarget, mineWidth, newMine, scanMine } from './classic-mine-game'
import { gameRoundMs, type GameCheckpoint, type GameReward } from './classic-work-tasks'

const props = defineProps<{ pet: CareSave; block: string; still: boolean;
  save: (checkpoint: GameCheckpoint, shown: CareSave) => Promise<GameReward> }>()
const emit = defineEmits<{ back: [] }>()
const shown = props.pet
const session = `mine-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
const roundSeed = Math.floor(Math.random() * 10)
const phase = ref<'ready' | 'work' | 'paused' | 'result'>('ready')
const run = ref(newMine(roundSeed))
const selection = ref(0)
const selected = computed(() => run.value.cells[selection.value]!)
const material = computed(() => mineMaterials[selected.value.material])
const remaining = ref(gameRoundMs / 1000)
const notice = ref('')
const outcome = ref('')
const saving = ref(false)
const failed = ref(false)
const reward = ref<GameReward>()
const board = ref<HTMLDivElement>()
const resumeButton = ref<HTMLButtonElement>()
const resultHeading = ref<HTMLHeadingElement>()
let interval: number | undefined
let until = 0
let clockLeft = gameRoundMs
let engagedMs = 0
let lastAction = 0
let round = 0
let pending: GameCheckpoint | undefined

function focusCell() {
  void nextTick(() => board.value?.querySelector<HTMLElement>('[tabindex="0"]')?.focus({ preventScroll: true }))
}

function stopClock() {
  if (interval !== undefined) window.clearInterval(interval)
  interval = undefined
}

function tick() {
  if (phase.value !== 'work') return
  clockLeft = Math.max(0, until - performance.now())
  remaining.value = Math.ceil(clockLeft / 1000)
  if (!clockLeft) finish('班次时间已到。')
}

function startClock() {
  if (props.block || document.hidden) return
  phase.value = 'work'
  notice.value = ''
  lastAction = performance.now()
  until = lastAction + clockLeft
  interval = window.setInterval(tick, 100)
  focusCell()
}

function start() {
  if (props.block || document.hidden || saving.value || pending) return
  run.value = newMine(roundSeed + round++)
  selection.value = 0
  clockLeft = gameRoundMs
  remaining.value = gameRoundMs / 1000
  engagedMs = 0
  reward.value = undefined
  startClock()
}

function pause() {
  if (phase.value !== 'work') return
  tick()
  if (phase.value !== 'work') return
  stopClock()
  phase.value = 'paused'
  void nextTick(() => resumeButton.value?.focus({ preventScroll: true }))
}

function onVisibility() {
  if (document.hidden) pause()
}

function recordAction() {
  const now = performance.now()
  engagedMs += Math.min(3000, Math.max(0, now - lastAction))
  lastAction = now
}

function scan() {
  tick()
  if (props.block || phase.value !== 'work') return
  const next = scanMine(run.value, selection.value)
  if (next === run.value) return
  recordAction()
  run.value = next
  notice.value = `探测到${material.value.name}，需 ${material.value.cost} 点钻力。`
}

function dig() {
  tick()
  if (props.block || phase.value !== 'work' || !mineReachable(run.value, selection.value)) return
  const next = digMine(run.value, selection.value)
  if (next === run.value) {
    notice.value = '钻力不足，可以改挖其他露出的地层。'
    return
  }
  recordAction()
  run.value = next
  notice.value = material.value.points ? `挖到${material.value.name}，得 ${material.value.points} 分。` : '地层已挖通。'
  if (!mineHasMove(next)) finish('剩余钻力无法继续开采。')
}

function move(event: KeyboardEvent) {
  if (event.ctrlKey || event.altKey || event.metaKey) return
  const current = selection.value
  const col = current % mineWidth
  let next = current
  if (event.key === 'ArrowLeft' && col > 0) next--
  else if (event.key === 'ArrowRight' && col < mineWidth - 1) next++
  else if (event.key === 'ArrowUp' && current >= mineWidth) next -= mineWidth
  else if (event.key === 'ArrowDown' && current + mineWidth < run.value.cells.length) next += mineWidth
  else if ((event.key.toLowerCase() === 's' || event.key.toLowerCase() === 'd') && !event.repeat) {
    event.preventDefault()
    if (event.key.toLowerCase() === 's') scan()
    else dig()
    return
  }
  else return
  event.preventDefault()
  selection.value = next
  notice.value = ''
  focusCell()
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

function finish(reason: string) {
  if (phase.value !== 'work' && phase.value !== 'paused') return
  stopClock()
  phase.value = 'result'
  outcome.value = reason
  if (run.value.excavated) {
    pending = { id: `${session}-${round}`, completed: true, elapsedMs: Math.min(gameRoundMs, Math.round(engagedMs)), endedAt: Date.now() }
    void settle()
  } else {
    void nextTick(() => resultHeading.value?.focus({ preventScroll: true }))
  }
}

function cellLabel(index: number) {
  const cell = run.value.cells[index]!
  const coordinate = `第 ${Math.floor(index / mineWidth) + 1} 层第 ${index % mineWidth + 1} 格`
  if (cell.dug) return `${coordinate}，已挖通`
  if (cell.scanned) return `${coordinate}，${mineMaterials[cell.material].name}`
  return `${coordinate}，${mineReachable(run.value, index) ? '可开采' : '未露出'}`
}

onMounted(() => {
  window.addEventListener('blur', pause)
  document.addEventListener('visibilitychange', onVisibility)
})
onBeforeUnmount(() => {
  stopClock()
  window.removeEventListener('blur', pause)
  document.removeEventListener('visibilitychange', onVisibility)
})
watch(() => props.block, block => { if (block) pause() })
</script>

<template>
  <section class="mine-game" aria-labelledby="mine-title" :class="{ 'mine-static': still }">
    <header class="mine-header">
      <h3 id="mine-title">晶脉探采</h3>
      <button class="secondary" type="button" :disabled="saving || failed" @click="emit('back')">返回大厅</button>
    </header>
    <p v-if="block" role="status">{{ block }}</p>
    <template v-if="phase === 'ready'">
      <p>从地表挖入矿层，只能开采已挖通地块旁的格子。每班 30 秒，有 {{ minePower }} 点钻力、{{ mineScans }} 次探测机会，目标 {{ mineTarget }} 分。</p>
      <button class="primary mine-start" type="button" :disabled="!!block" @click="start">下矿</button>
    </template>
    <template v-else-if="phase === 'result'">
      <h4 ref="resultHeading" tabindex="-1">采矿 {{ run.score }} 分 · {{ run.score >= mineTarget ? '达标' : '未达标' }}</h4>
      <p>{{ outcome }} 开采 {{ run.excavated }} 格。</p>
      <p v-if="saving" role="status">正在结算…</p>
      <p v-else-if="failed" role="alert">本局尚未保存。 <button class="secondary" type="button" :disabled="!!block" @click="settle">重试保存</button></p>
      <template v-else>
        <p v-if="reward && (reward.coins || reward.mood || reward.growth)" role="status">元宝 +{{ reward.coins }} · 心情 +{{ Number(reward.mood.toFixed(2)) }} · 成长 +{{ Number(reward.growth.toFixed(2)) }}</p>
        <p v-else role="status">{{ reward ? '已登记游玩进度。' : '本局未开采。' }}</p>
        <button class="primary mine-start" type="button" :disabled="!!block" @click="start">再下一班</button>
      </template>
    </template>
    <template v-else>
      <div class="mine-stats"><span>剩余 {{ remaining }} 秒</span><span>钻力 {{ run.power }}</span><span>探测 {{ run.scans }}</span><span>得分 {{ run.score }} / {{ mineTarget }}</span></div>
      <template v-if="phase === 'paused'">
        <p role="status">班次已暂停。</p>
        <button ref="resumeButton" class="primary mine-start" type="button" :disabled="!!block" @click="startClock">继续开采</button>
      </template>
      <template v-else>
        <div ref="board" class="mine-board" role="group" aria-label="矿层，方向键选择地块，S 键探测，D 键开采" :style="{ '--mine-width': mineWidth }" @keydown="move">
          <button v-for="(cell,index) in run.cells" :key="index" type="button" class="mine-cell"
            :class="{ 'mine-dug': cell.dug, 'mine-revealed': cell.scanned || cell.dug, 'mine-reachable': mineReachable(run,index) }"
            :aria-label="cellLabel(index)" :aria-pressed="selection === index" :tabindex="selection === index ? 0 : -1"
            @click="selection = index; notice = ''">{{ cell.scanned || cell.dug ? mineMaterials[cell.material].symbol : mineReachable(run,index) ? '·' : ' ' }}</button>
        </div>
        <p role="status">{{ notice || (selected.dug ? '这格已经挖通。' : !mineReachable(run, selection) ? '先挖通相邻地层。' : selected.scanned ? `${material.name} · 钻力消耗 ${material.cost}` : '已露出的地层，可以探测或开采。') }}</p>
        <div class="mine-actions">
          <button class="secondary" type="button" aria-keyshortcuts="S" :disabled="!!block || !run.scans || selected.scanned || !mineReachable(run,selection)" @click="scan">探测</button>
          <button class="primary" type="button" aria-keyshortcuts="D" :disabled="!!block || !mineReachable(run,selection) || (selected.scanned && run.power < material.cost)" @click="dig">开采</button>
          <button class="secondary" type="button" @click="pause">暂停</button>
          <button class="secondary" type="button" :disabled="!run.excavated || !!block" @click="finish('本班提前收工。')">收工</button>
        </div>
      </template>
    </template>
  </section>
</template>

<style scoped>
.mine-game { display: grid; gap: .65rem; padding: .8rem; border: 1px solid #8f88a4; border-radius: .65rem; color: #40364d; background: #eeebf4; }
.mine-game :is(h3,h4,p) { margin: 0; }
.mine-header, .mine-stats, .mine-actions { display: flex; flex-wrap: wrap; align-items: center; gap: .45rem; }
.mine-header, .mine-stats { justify-content: space-between; }
.mine-start { justify-self: start; }
.mine-board { display: grid; grid-template-columns: repeat(var(--mine-width),minmax(0,1fr)); gap: .28rem; padding: .42rem; border-radius: .45rem; background: #50455e; }
.mine-board .mine-cell { min-height: 2.2rem; padding: .16rem; border: 1px solid #877895; border-radius: .25rem; background: #6b5b79; color: #fff9e5; }
.mine-board .mine-reachable { background: #9b816d; border-color: #c4a890; }
.mine-board .mine-dug { background: #3c4252; border-color: #6f8095; color: #d1f2ec; }
.mine-board [aria-pressed="true"] { outline: 2px solid #e5c986; outline-offset: -2px; }
.mine-revealed { animation: mine-reveal .25s ease-out; }
@keyframes mine-reveal { from { opacity: .5; } to { opacity: 1; } }
.mine-static .mine-revealed { animation: none; }
@media (prefers-reduced-motion: reduce) { .mine-revealed { animation: none; } }
</style>
