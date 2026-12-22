<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import { growthProgress, type CareSave } from './classic-care'
import { mouseBoardWidth, mouseCourses, mouseRoute } from './classic-mouse-game'
import { companionRewardHits, companionRewardMood, type CompanionRound, type GameReward } from './classic-work-tasks'

const props = defineProps<{ pet: CareSave; block: string; still: boolean;
  save: (round: CompanionRound, shown: CareSave) => Promise<GameReward> }>()
const emit = defineEmits<{ back: [] }>()
const shown = props.pet
const session = `mouse-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
const labels = { up: ['↑', '上'], down: ['↓', '下'], left: ['←', '左'], right: ['→', '右'] } as const
const courses = ref<ReturnType<typeof mouseCourses>>([])
const index = ref(0)
const trap = ref<number>()
const step = ref(0)
const hits = ref(0)
const resolving = ref(false)
const checked = ref(false)
const finishing = ref(false)
const saving = ref(false)
const failed = ref(false)
const reward = ref<GameReward>()
const board = ref<HTMLElement>()
const nextButton = ref<HTMLButtonElement>()
const resultHeading = ref<HTMLHeadingElement>()
const course = computed(() => courses.value[index.value])
const route = computed(() => course.value ? mouseRoute(course.value) : [])
const mouse = computed(() => route.value[step.value])
const caught = computed(() => checked.value && trap.value === mouse.value)
const block = computed(() => props.block || (growthProgress(props.pet.growth).stage === 'egg' ? '企鹅进入幼年后就能来守奶酪。' : ''))
let timer: number | undefined
let round = 0
let pending: CompanionRound | undefined

function focusBoard() {
  void nextTick(() => board.value?.querySelector<HTMLButtonElement>('button:enabled')?.focus({ preventScroll: true }))
}

function resetTurn() {
  trap.value = undefined
  checked.value = false
  step.value = 0
  focusBoard()
}

function start() {
  if (block.value || pending || saving.value) return
  courses.value = mouseCourses()
  index.value = hits.value = 0
  finishing.value = failed.value = false
  reward.value = undefined
  resetTurn()
}

function setTrap(cell: number) {
  if (block.value || checked.value || resolving.value || cell === course.value?.wall) return
  trap.value = cell
}

function showStep() {
  if (step.value < route.value.length - 1) {
    step.value++
    timer = window.setTimeout(showStep, 220)
    return
  }
  resolving.value = false
  checked.value = true
  if (caught.value) hits.value++
  void nextTick(() => nextButton.value?.focus({ preventScroll: true }))
}

function release() {
  if (block.value || trap.value === undefined || checked.value || resolving.value) return
  resolving.value = true
  if (props.still || window.matchMedia('(prefers-reduced-motion: reduce)').matches) step.value = route.value.length - 1
  showStep()
}

async function settle() {
  if (!pending || saving.value || block.value) return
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
  if (block.value || !checked.value || finishing.value) return
  if (index.value + 1 === courses.value.length) {
    finishing.value = true
    pending = { id: `${session}-${++round}`, endedAt: Date.now(), attempts: courses.value.length, hits: hits.value }
    void settle()
    return
  }
  index.value++
  resetTurn()
}

function cellLabel(cell: number) {
  const coordinate = `第 ${Math.floor(cell / mouseBoardWidth) + 1} 行，第 ${cell % mouseBoardWidth + 1} 列`
  if (cell === course.value?.wall) return `${coordinate}，木箱`
  return coordinate + (cell === mouse.value ? '，有小鼠' : '') + (cell === trap.value ? '，已放奶酪' : '')
}

onBeforeUnmount(() => window.clearTimeout(timer))
</script>

<template>
  <section class="mouse-game" aria-labelledby="mouse-game-title">
    <header class="mouse-header">
      <h3 id="mouse-game-title">奶酪路口</h3>
      <button class="secondary" type="button" :disabled="saving || failed" @click="emit('back')">返回大厅</button>
    </header>
    <p v-if="block" role="status">{{ block }}</p>
    <template v-if="finishing">
      <h4 ref="resultHeading" tabindex="-1">引到 {{ hits }} / {{ courses.length }} 只小鼠</h4>
      <p v-if="saving" role="status">正在结算…</p>
      <p v-else-if="failed" role="alert">本局尚未保存。 <button class="secondary" type="button" :disabled="!!block" @click="settle">重试保存</button></p>
      <p v-else-if="reward" class="mouse-reward" role="status">元宝 +{{ reward.coins }} · 心情 +{{ Number(reward.mood.toFixed(2)) }}</p>
      <button v-if="reward" class="primary mouse-start" type="button" :disabled="!!block" @click="start">再守一局</button>
    </template>
    <template v-else-if="course">
      <div class="mouse-header"><span>第 {{ index + 1 }} / {{ courses.length }} 轮</span><span>已引到 {{ hits }} 只</span></div>
      <p class="mouse-route">路线 <span class="mouse-route-text">{{ course.moves.map(move => labels[move][1]).join('、') }}</span><span v-for="(move, i) in course.moves" :key="i" aria-hidden="true">{{ labels[move][0] }}</span></p>
      <div ref="board" class="mouse-board" role="group" aria-label="放置奶酪">
        <button v-for="cell in mouseBoardWidth ** 2" :key="cell" type="button" :aria-label="cellLabel(cell - 1)"
          :aria-pressed="trap === cell - 1" :disabled="!!block || resolving || checked || cell - 1 === course.wall"
          :data-mouse="mouse === cell - 1 || undefined" :data-wall="cell - 1 === course.wall || undefined"
          :data-selected="trap === cell - 1 || undefined" @click="setTrap(cell - 1)">
          <span v-if="cell - 1 === course.wall" class="mouse-crate" aria-hidden="true" />
          <span v-if="trap === cell - 1" class="mouse-cheese" aria-hidden="true" />
          <span v-if="mouse === cell - 1" class="mouse-token" aria-hidden="true" />
        </button>
      </div>
      <template v-if="checked">
        <p role="status">{{ caught ? '小鼠找到奶酪了！' : '小鼠从另一格溜走了。' }}</p>
        <button ref="nextButton" class="primary mouse-start" type="button" :disabled="!!block" @click="next">{{ index + 1 === courses.length ? '完成并结算' : '下一轮' }}</button>
      </template>
      <button v-else class="primary mouse-start" type="button" :disabled="trap === undefined || resolving || !!block" @click="release">{{ resolving ? '小鼠出发了' : '摆好奶酪' }}</button>
    </template>
    <template v-else>
      <p>按箭头顺序预判小鼠的落点，把奶酪放在那里。遇到木箱或边缘时，小鼠会留在原格，接着走下一支箭头。每引到 {{ companionRewardHits }} 只，获得 1 元宝和最多 {{ companionRewardMood }} 点心情。</p>
      <button class="primary mouse-start" type="button" :disabled="!!block" @click="start">开始守奶酪</button>
    </template>
  </section>
</template>

<style scoped>
.mouse-game { display: grid; gap: .65rem; padding: .8rem; border: 1px solid #c9bb9b; border-radius: .65rem; background: #fbf5e7; color: #51412e; }
.mouse-game :is(h3,h4,p) { margin: 0; }
.mouse-header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
.mouse-start { justify-self: start; }
.mouse-route { display: flex; align-items: center; gap: .4rem; }
.mouse-route span { display: grid; place-items: center; width: 1.65rem; aspect-ratio: 1; border-radius: 50%; background: #dbebdd; color: #254f3d; }
.mouse-route .mouse-route-text { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.mouse-board { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: .26rem; width: min(100%, 16rem); padding: .3rem; border-radius: .5rem; background: #a78865; }
.mouse-board button { display: grid; place-items: center; position: relative; aspect-ratio: 1; padding: .15rem; min-width: 0; border: 1px solid #ccb597; border-radius: .3rem; background: #f8ecd7; }
.mouse-board button[data-wall] { background: #ae896b; }
.mouse-board button:disabled { opacity: 1; }
.mouse-board button[data-selected] { border: 2px solid #39745e; background: #e3efd9; }
.mouse-board button:focus-visible { outline: 2px solid #183e36; outline-offset: -3px; }
.mouse-crate { width: 67%; aspect-ratio: 1; border: 2px solid #866144; border-radius: .25rem; background: repeating-linear-gradient(45deg,#9e7352 0 .4rem,#bf936d .4rem .62rem); }
.mouse-cheese { position: absolute; width: 34%; height: 30%; right: 12%; bottom: 15%; clip-path: polygon(0 100%, 100% 100%, 77% 0); background: #d89029; }
.mouse-token { position: relative; width: 56%; height: 45%; border-radius: 52% 55% 48% 50%; background: radial-gradient(circle at 68% 43%, #29263a 9%, transparent 10%), #806b8d; box-shadow: -4px -5px 0 -1px #b798ba; }
.mouse-reward { padding: .4rem .55rem; border-radius: .4rem; background: #e4efd9; }
</style>
