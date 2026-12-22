<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import type { ExamMistake, ExamPaper } from './classic-exam'
import type { Subject } from './classic-study'

type ExamOutcome = { error: string } | { mistakes: ExamMistake[] } | { nextCourse: string }
const props = defineProps<{ busy: boolean; grade: (paper: ExamPaper, answers: readonly (string | null)[]) => Promise<ExamOutcome> }>()
const emit = defineEmits<{ retry: [subject: Subject] }>()
const dialog = ref<HTMLDialogElement>()
const heading = ref<HTMLHeadingElement>()
const prompt = ref<HTMLLegendElement>()
const paper = ref<ExamPaper>()
const answers = ref<(string | null)[]>([])
const index = ref(0)
const outcome = ref<ExamOutcome>()
const retryError = ref('')
const question = computed(() => paper.value?.questions[index.value])
const last = computed(() => index.value === (paper.value?.questions.length ?? 0) - 1)
let trigger: HTMLElement | undefined

async function open(attempt: ExamPaper, from?: HTMLElement) {
  if (!dialog.value?.open) trigger = from
  paper.value = attempt
  answers.value = attempt.questions.map(() => null)
  index.value = 0
  outcome.value = undefined
  retryError.value = ''
  if (!dialog.value?.open) dialog.value?.showModal()
  await nextTick()
  heading.value?.focus()
}

function reportRetryError(message: string) {
  if (dialog.value?.open) retryError.value = message
}

defineExpose({ open, reportRetryError })

function close() {
  if (!props.busy) dialog.value?.close()
}

async function restoreFocus() {
  if (dialog.value?.open) return
  const previous = trigger
  const passed = outcome.value && 'nextCourse' in outcome.value
  trigger = undefined
  paper.value = undefined
  await nextTick()
  if (!dialog.value?.open) {
    const next = !passed && previous?.isConnected ? previous : document.querySelector<HTMLElement>('.study .study-card h3')
    next?.focus({ preventScroll: true })
  }
}

async function go(delta: number) {
  index.value += delta
  outcome.value = undefined
  await nextTick()
  prompt.value?.focus()
}

async function submit() {
  if (!paper.value || props.busy || answers.value.some(answer => answer === null)) return
  outcome.value = await props.grade(paper.value, answers.value.slice())
  await nextTick()
  heading.value?.focus()
}
</script>

<template>
  <dialog ref="dialog" class="exam-dialog" aria-labelledby="exam-title" @close="restoreFocus" @cancel="busy && $event.preventDefault()">
    <header class="exam-header">
      <h2 id="exam-title" ref="heading" tabindex="-1">{{ outcome && 'nextCourse' in outcome ? '升学通过' : '升学考试' }}</h2>
      <button type="button" class="secondary" aria-label="关闭考试" :disabled="busy" @click="close">×</button>
    </header>
    <div v-if="paper" class="exam-content">
      <p class="exam-course">{{ paper.title }}</p>
      <template v-if="outcome && 'nextCourse' in outcome">
        <p role="status">答对全部 {{ paper.questions.length }} 题，已解锁{{ outcome.nextCourse }}。</p>
        <button type="button" class="primary" @click="close">返回学习</button>
      </template>
      <template v-else-if="outcome && 'mistakes' in outcome">
        <p role="status">答错 {{ outcome.mistakes.length }} 题，复习后可以再考一次。</p>
        <ol class="exam-review">
          <li v-for="mistake in outcome.mistakes" :key="mistake.title">
            <strong>{{ mistake.title }}</strong>
            <p>你的答案：{{ mistake.selected }}</p>
            <p>正确答案：{{ mistake.answer }}</p>
          </li>
        </ol>
        <p v-if="retryError" class="exam-error" role="alert">{{ retryError }}</p>
        <div class="exam-actions">
          <button type="button" class="secondary" @click="close">返回学习</button>
          <button type="button" class="primary" :disabled="busy" @click="emit('retry', paper.subject)">再考一次</button>
        </div>
      </template>
      <template v-else-if="question">
        <p class="exam-progress">第 {{ index + 1 }} / {{ paper.questions.length }} 题 · 全答对即可升学</p>
        <fieldset :key="index" class="exam-options" :disabled="busy">
          <legend ref="prompt" tabindex="-1">{{ question.title }}</legend>
          <label v-for="option in question.options" :key="option">
            <input v-model="answers[index]" type="radio" :name="`exam-${index}`" :value="option" />
            <span>{{ option }}</span>
          </label>
        </fieldset>
        <p v-if="outcome && 'error' in outcome" class="exam-error" role="alert">{{ outcome.error }}</p>
        <nav class="exam-actions" aria-label="考卷操作">
          <button type="button" class="secondary" :disabled="busy || index === 0" @click="go(-1)">上一题</button>
          <button v-if="last" type="button" class="primary" :disabled="busy || answers.some(answer => answer === null)" @click="submit">交卷</button>
          <button v-else type="button" class="primary" :disabled="busy || answers[index] === null" @click="go(1)">下一题</button>
        </nav>
      </template>
    </div>
  </dialog>
</template>

<style scoped>
.exam-dialog { box-sizing: border-box; width: min(590px, calc(100% - 28px)); max-height: calc(100% - 28px); padding: 0; border: 1px solid #aa927d; border-radius: 10px; background: #fff2d9; color: #303044; }
.exam-dialog::backdrop { background: #262134a8; }
.exam-header { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 18px; background: #ebd9b8; }
.exam-header h2 { margin: 0; font-size: 1.1rem; }
.exam-content { display: grid; gap: 12px; padding: 18px; }
.exam-course { font-weight: 650; }
.exam-progress { color: #5e516d; font-size: .92rem; }
.exam-options { display: grid; gap: 7px; min-width: 0; padding: 0; margin: 0; border: 0; }
.exam-options legend { margin-bottom: 8px; padding: 0; font-weight: 650; }
.exam-options label { display: flex; gap: 8px; align-items: center; padding: 7px 10px; border: 1px solid #dbc4a9; border-radius: 5px; background: #fff9eb; cursor: pointer; }
.exam-options label:has(:checked) { border-color: #796187; background: #f0e5f3; }
.exam-review { display: grid; gap: 8px; margin: 0; padding-inline-start: 22px; }
.exam-review p, .exam-error { color: #813b34; }
.exam-review p:last-child { color: #315c4d; }
.exam-actions { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; }
.exam-content > .primary { justify-self: start; }
</style>
