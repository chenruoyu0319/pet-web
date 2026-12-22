<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import type { CareSave } from './classic-care'
import { chalkQuestions, type ChalkQuestion } from './classic-chalk-game'
import { gameRoundMs, type GameCheckpoint, type GameReward } from './classic-work-tasks'

const props = defineProps<{ pet: CareSave; block: string; still: boolean;
  save: (checkpoint: GameCheckpoint, shown: CareSave) => Promise<GameReward> }>()
const emit = defineEmits<{ back: [] }>()
const shown = props.pet
const session = `chalk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
const phase = ref<'ready' | 'question' | 'feedback' | 'result'>('ready')
const questions = ref<ChalkQuestion[]>([])
const answers = ref<number[]>([])
const index = ref(0)
const correct = ref(0)
const reward = ref<GameReward>()
const saving = ref(false)
const failed = ref(false)
const board = ref<HTMLDivElement>()
const advance = ref<HTMLButtonElement>()
const resultHeading = ref<HTMLHeadingElement>()
const question = computed(() => questions.value[index.value])
let elapsed = 0
let questionAt: number | undefined
let round = 0
let pending: GameCheckpoint | undefined
const firstSeed = Math.floor(Math.random() * 84)

function openQuestion() {
  phase.value = 'question'
  questionAt = performance.now()
  void nextTick(() => board.value?.focus({ preventScroll: true }))
}

function start() {
  if (props.block || pending || saving.value) return
  questions.value = chalkQuestions(firstSeed + round)
  answers.value = []
  index.value = correct.value = elapsed = 0
  reward.value = undefined
  openQuestion()
}

function clearClock() {
  questionAt = undefined
}

function pick(value: number) {
  const shownQuestion = question.value
  if (phase.value !== 'question' || !shownQuestion?.choices.includes(value) || props.block) return
  const now = performance.now()
  elapsed += Math.min(3750, Math.max(0, now - (questionAt ?? now)))
  answers.value.push(value)
  if (value === shownQuestion.answer) correct.value++
  phase.value = 'feedback'
  void nextTick(() => advance.value?.focus({ preventScroll: true }))
}

function onKey(event: KeyboardEvent) {
  if (event.repeat || event.ctrlKey || event.altKey || event.metaKey || !/^[1-3]$/.test(event.key)) return
  const value = question.value?.choices[Number(event.key) - 1]
  if (value === undefined) return
  event.preventDefault()
  pick(value)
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
  if (phase.value !== 'feedback' || props.block) return
  if (index.value + 1 < questions.value.length) {
    index.value++
    openQuestion()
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
  <section class="chalk-game" aria-labelledby="chalk-title" :class="{ 'chalk-static': still }">
    <header class="chalk-header">
      <h3 id="chalk-title">黑板补格</h3>
      <button class="secondary" type="button" :disabled="saving || failed" @click="emit('back')">返回大厅</button>
    </header>
    <p v-if="block" role="status">{{ block }}</p>
    <template v-if="phase === 'ready'">
      <p>找出数字的排列规律，选出空格里的数。每局八题，答完可以回看错题。</p>
      <button class="primary chalk-primary" type="button" :disabled="!!block" @click="start">开始答题</button>
    </template>
    <template v-else-if="phase === 'result'">
      <h4 ref="resultHeading" tabindex="-1">答对 {{ correct }} / {{ questions.length }} 题</h4>
      <p v-if="saving" role="status">正在结算…</p>
      <p v-else-if="failed" role="alert">本局尚未保存。 <button class="secondary" type="button" :disabled="!!block" @click="settle">重试保存</button></p>
      <template v-else-if="reward">
        <p v-if="reward.coins || reward.mood || reward.growth" role="status">元宝 +{{ reward.coins }} · 心情 +{{ Number(reward.mood.toFixed(2)) }} · 成长 +{{ Number(reward.growth.toFixed(2)) }}</p>
        <p v-else role="status">已登记游玩进度。</p>
        <details v-if="correct < questions.length" class="chalk-review">
          <summary>回看错题</summary>
          <ol>
            <template v-for="(item, itemIndex) in questions" :key="itemIndex">
              <li v-if="item.answer !== answers[itemIndex]" :value="itemIndex + 1">
                {{ item.sequence.join('、') }}、？ 选了 {{ answers[itemIndex] }}，答案 {{ item.answer }}。{{ item.explanation }}
              </li>
            </template>
          </ol>
        </details>
        <button class="primary chalk-primary" type="button" :disabled="!!block" @click="start">换一组题</button>
      </template>
    </template>
    <template v-else-if="question">
      <div class="chalk-header"><span>第 {{ index + 1 }} / {{ questions.length }} 题</span><span>答对 {{ correct }}</span></div>
      <div class="chalk-board">
        <span class="chalk-number" v-for="(number, position) in question.sequence" :key="position">{{ number }}</span>
        <span class="chalk-number chalk-blank" :class="{ 'chalk-filled': phase === 'feedback' }">{{ phase === 'feedback' ? question.answer : '？' }}</span>
      </div>
      <div v-if="phase === 'question'" ref="board" class="chalk-choices" role="group" tabindex="-1"
        :aria-label="`第 ${index + 1} 题，${question.sequence.join('、')}，空格。用 1 到 3 选择答案`" @keydown="onKey">
        <button v-for="(value, choice) in question.choices" :key="value" type="button" class="secondary"
          :aria-keyshortcuts="String(choice + 1)" :disabled="!!block" @click="pick(value)">{{ value }} <kbd aria-hidden="true">{{ choice + 1 }}</kbd></button>
      </div>
      <template v-else>
        <p role="status">{{ answers[index] === question.answer ? '答对了。' : `你选了 ${answers[index]}，正确答案是 ${question.answer}。` }} {{ question.explanation }}</p>
        <button ref="advance" class="primary chalk-primary" type="button" :disabled="!!block"
          @click="next">{{ index + 1 === questions.length ? '完成并结算' : '下一题' }}</button>
      </template>
    </template>
  </section>
</template>

<style scoped>
.chalk-game { display: grid; gap: .65rem; padding: .8rem; border: 1px solid #a7ab89; border-radius: .65rem; color: #333829; background: #f4f1e4; }
.chalk-game :is(h3,h4,p) { margin: 0; }
.chalk-header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .45rem; }
.chalk-primary { justify-self: start; }
.chalk-board { display: grid; grid-template-columns: repeat(auto-fit,minmax(1.8rem,1fr)); gap: .3rem; padding: .7rem; border: 3px solid #b98c62; border-radius: .35rem; color: #f8f2d6; background: #344c3d; }
.chalk-number { display: grid; place-items: center; min-height: 2.2rem; font-weight: 700; font-variant-numeric: tabular-nums; }
.chalk-blank { border: 1px dashed #e3d29c; border-radius: .25rem; }
.chalk-filled { background: #5e714c; animation: chalk-fill .24s ease-out; }
.chalk-choices { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: .35rem; }
.chalk-choices button { display: flex; align-items: center; justify-content: space-between; gap: .25rem; }
.chalk-choices kbd { font-size: .75em; color: #5a554a; }
.chalk-review { padding: .35rem .5rem; border: 1px solid #c0bd9d; border-radius: .35rem; }
.chalk-review summary { cursor: pointer; }
.chalk-review ol { margin: .4rem 0 0; padding-inline-start: 1.25rem; }
@keyframes chalk-fill { from { opacity: .4; } to { opacity: 1; } }
.chalk-static .chalk-filled { animation: none; }
@media (prefers-reduced-motion: reduce) { .chalk-filled { animation: none; } }
</style>
