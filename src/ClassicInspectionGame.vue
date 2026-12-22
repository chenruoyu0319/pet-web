<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import type { CareSave } from './classic-care'
import { crateIssues, inspectionCount, inspectionCrates, type InspectionCrate } from './classic-inspection-game'
import { gameRoundMs, type GameCheckpoint, type GameReward } from './classic-work-tasks'

const props = defineProps<{ pet: CareSave; block: string; still: boolean;
  save: (checkpoint: GameCheckpoint, shown: CareSave) => Promise<GameReward> }>()
const emit = defineEmits<{ back: [] }>()
const shown = props.pet
const session = `inspection-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
type Verdict = 'release' | 'hold'
type DocumentKind = 'seal' | 'manifest'
const phase = ref<'ready' | 'inspect' | 'checked' | 'result'>('ready')
const crates = ref<InspectionCrate[]>([])
const index = ref(0)
const opened = ref({ seal: false, manifest: false })
const verdict = ref<Verdict>()
const correct = ref(0)
const missedReleases = ref(0)
const missedHolds = ref(0)
const reward = ref<GameReward>()
const saving = ref(false)
const failed = ref(false)
const controls = ref<HTMLDivElement>()
const nextButton = ref<HTMLButtonElement>()
const resultHeading = ref<HTMLHeadingElement>()
const crate = computed(() => crates.value[index.value])
const issues = computed(() => crate.value ? crateIssues(crate.value) : [])
const expected = computed<Verdict>(() => issues.value.length ? 'hold' : 'release')
const inspected = computed(() => opened.value.seal && opened.value.manifest)
const startSeed = Math.floor(Math.random() * 24)
let elapsed = 0
let lastAction: number | undefined
let round = 0
let pending: GameCheckpoint | undefined

function openCrate() {
  phase.value = 'inspect'
  opened.value = { seal: false, manifest: false }
  verdict.value = undefined
  lastAction = performance.now()
  void nextTick(() => controls.value?.focus({ preventScroll: true }))
}

function start() {
  if (props.block || pending || saving.value) return
  crates.value = inspectionCrates(startSeed + round)
  index.value = elapsed = correct.value = missedReleases.value = missedHolds.value = 0
  reward.value = undefined
  openCrate()
}

function clearClock() {
  lastAction = undefined
}

function recordAction(limit: number) {
  const now = performance.now()
  elapsed += Math.min(limit, Math.max(0, now - (lastAction ?? now)))
  lastAction = now
}

function inspect(kind: DocumentKind) {
  if (props.block || phase.value !== 'inspect' || opened.value[kind]) return
  recordAction(1250)
  opened.value[kind] = true
}

function decide(choice: Verdict) {
  if (props.block || phase.value !== 'inspect' || !inspected.value) return
  recordAction(1250)
  verdict.value = choice
  if (choice === expected.value) correct.value++
  else if (choice === 'release') missedReleases.value++
  else missedHolds.value++
  phase.value = 'checked'
  void nextTick(() => nextButton.value?.focus({ preventScroll: true }))
}

function onKey(event: KeyboardEvent) {
  if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return
  if (event.key === '1' || event.key === '2') {
    event.preventDefault()
    inspect(event.key === '1' ? 'seal' : 'manifest')
  } else if (event.key === '3' || event.key === '4') {
    event.preventDefault()
    decide(event.key === '3' ? 'release' : 'hold')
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
  if (props.block || phase.value !== 'checked') return
  if (index.value + 1 < inspectionCount) {
    index.value++
    openCrate()
    return
  }
  phase.value = 'result'
  pending = { id: `${session}-${++round}`, completed: true, elapsedMs: Math.min(gameRoundMs, Math.round(elapsed)), endedAt: Date.now() }
  void settle()
}

onMounted(() => {
  window.addEventListener('blur', clearClock)
  document.addEventListener('visibilitychange', clearClock)
})
onBeforeUnmount(() => {
  window.removeEventListener('blur', clearClock)
  document.removeEventListener('visibilitychange', clearClock)
})
</script>

<template>
  <section class="inspection-game" aria-labelledby="inspection-title" :class="{ 'inspection-static': still }">
    <header class="inspection-header">
      <h3 id="inspection-title">码头验货</h3>
      <button class="secondary" type="button" :disabled="saving || failed" @click="emit('back')">返回大厅</button>
    </header>
    <p v-if="block" role="status">{{ block }}</p>
    <template v-if="phase === 'ready'">
      <p>核对封签、运单和货箱重量。封签完好、目的地与航线一致、重量在限重内，三项都满足才能放行。</p>
      <button class="primary inspection-start" type="button" :disabled="!!block" @click="start">开始验货</button>
    </template>
    <template v-else-if="phase === 'result'">
      <h4 ref="resultHeading" tabindex="-1">判对 {{ correct }} / {{ inspectionCount }} 箱</h4>
      <p>误放 {{ missedReleases }} 箱 · 误扣 {{ missedHolds }} 箱</p>
      <p v-if="saving" role="status">正在结算…</p>
      <p v-else-if="failed" role="alert">本局尚未保存。 <button class="secondary" type="button" :disabled="!!block" @click="settle">重试保存</button></p>
      <template v-else-if="reward">
        <p v-if="reward.coins || reward.mood || reward.growth" role="status">元宝 +{{ reward.coins }} · 心情 +{{ Number(reward.mood.toFixed(2)) }} · 成长 +{{ Number(reward.growth.toFixed(2)) }}</p>
        <p v-else role="status">已登记游玩进度。</p>
        <button class="primary inspection-start" type="button" :disabled="!!block" @click="start">检查新一批</button>
      </template>
    </template>
    <template v-else-if="crate">
      <div class="inspection-header"><span>第 {{ index + 1 }} / {{ inspectionCount }} 箱</span><span>判对 {{ correct }} 箱</span></div>
      <div class="inspection-crate">
        <span>航线 <strong>{{ crate.route.name }}</strong></span>
        <span>重量 <strong>{{ crate.weight }}</strong> / 限重 {{ crate.route.limit }} 公斤</span>
      </div>
      <div v-if="phase === 'inspect'" ref="controls" class="inspection-controls" role="group" tabindex="-1"
        aria-label="检查货箱。1 查封签，2 查运单，3 放行，4 留检" @keydown="onKey">
        <button class="secondary" type="button" aria-keyshortcuts="1" :aria-pressed="opened.seal" :disabled="!!block" @click="inspect('seal')">查封签 <kbd>1</kbd></button>
        <button class="secondary" type="button" aria-keyshortcuts="2" :aria-pressed="opened.manifest" :disabled="!!block" @click="inspect('manifest')">查运单 <kbd>2</kbd></button>
        <p role="status" class="inspection-facts">封签 {{ opened.seal ? (crate.brokenSeal ? '破损' : '完好') : '待查' }} · 运单目的地 {{ opened.manifest ? crate.manifest : '待查' }}</p>
        <button class="primary" type="button" aria-keyshortcuts="3" :disabled="!!block || !inspected" @click="decide('release')">放行 <kbd>3</kbd></button>
        <button class="secondary" type="button" aria-keyshortcuts="4" :disabled="!!block || !inspected" @click="decide('hold')">留检 <kbd>4</kbd></button>
      </div>
      <template v-else>
        <p class="inspection-stamp" :class="{ 'inspection-wrong': verdict !== expected }" role="status">
          <strong>{{ verdict === expected ? '判对了。' : verdict === 'release' ? '误放。' : '误扣。' }}</strong>
          {{ issues.length ? `${issues.join('、')}，应留检。` : '三项合格，可以放行。' }}
        </p>
        <button ref="nextButton" class="primary inspection-start" type="button" :disabled="!!block"
          @click="next">{{ index + 1 === inspectionCount ? '完成并结算' : '下一箱' }}</button>
      </template>
    </template>
  </section>
</template>

<style scoped>
.inspection-game { display: grid; gap: .65rem; padding: .8rem; border: 1px solid #b7a58f; border-radius: .65rem; color: #503e31; background: #f5ede3; }
.inspection-game :is(h3,h4,p) { margin: 0; }
.inspection-header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .45rem; }
.inspection-start { justify-self: start; }
.inspection-crate { display: grid; gap: .3rem; padding: .65rem .85rem; border: 2px solid #a47b55; border-radius: .3rem; color: #312418; background: linear-gradient(#e7cba6,#e7cba6 96%,#b2875f 96%); background-size: 100% 1.2rem; }
.inspection-controls { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: .4rem; }
.inspection-controls kbd { padding-inline: .25rem; font-size: .8em; }
.inspection-facts { grid-column: 1 / -1; min-height: 1.5em; }
.inspection-stamp { padding: .45rem .6rem; border: 1px solid #7b9275; border-radius: .3rem; color: #2d5236; background: #e5eee0; animation: inspection-reveal .25s ease-out; }
.inspection-wrong { border-color: #a9795f; color: #733c27; background: #f5e3d8; }
@keyframes inspection-reveal { from { opacity: .45; scale: .98; } to { opacity: 1; scale: 1; } }
.inspection-static .inspection-stamp { animation: none; }
@media (prefers-reduced-motion: reduce) { .inspection-stamp { animation: none; } }
</style>
