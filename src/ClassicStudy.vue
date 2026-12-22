<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import type { CareSave } from './classic-care'
import { companionActive } from './classic-work'
import ClassicWorkIcon from './ClassicWorkIcon.vue'
import { courseFor, studyAttributes, studyResultText, subjects, type Subject } from './classic-study'

const props = defineProps<{ pet: CareSave; now: number; art: boolean; busy: boolean; notice: string; fromJob?: string }>()
const emit = defineEmits<{ start: [subject: Subject]; stop: [startedAt: number]; exam: [subject: Subject, trigger: HTMLElement]; returnToJob: [] }>()
const autoExam = computed(() => props.pet.workAuto?.care?.exam && companionActive(props.pet.workAuto, props.now))
const page = ref(0)
const subject = ref<Subject>(props.pet.lesson?.subject ?? 'chinese')
const course = computed(() => courseFor(props.pet, subject.value))
const pageSize = 4
const lastPage = Math.ceil(subjects.length / pageSize) - 1
if (props.pet.lesson) page.value = Math.floor(subjects.findIndex(([key]) => key === subject.value) / pageSize)
const visible = computed(() => subjects.slice(page.value * pageSize, (page.value + 1) * pageSize)
  .map(([key]) => courseFor(props.pet, key)))
const artRoot = import.meta.env.BASE_URL + '__classic-pet/study-'
const confirming = ref<number>()
const stopConfirmation = ref<HTMLButtonElement>()
const courseHeading = ref<HTMLElement>()
const examButton = ref<HTMLButtonElement>()

async function requestStop(startedAt: number) {
  if (props.pet.lesson?.startedAt !== startedAt) return
  confirming.value = startedAt
  await nextTick()
  stopConfirmation.value?.focus()
}

function selectSubject(next: Subject) {
  page.value = Math.floor(subjects.findIndex(([key]) => key === next) / pageSize)
  subject.value = next
}

async function focusSubject(next: Subject) {
  selectSubject(next)
  await nextTick()
  if (examButton.value && !examButton.value.disabled) examButton.value.focus()
  else courseHeading.value?.focus()
}

defineExpose({ requestStop, selectSubject, focusSubject })

function slide(next: number) {
  if (next < 0 || next > lastPage) return
  page.value = next
  subject.value = subjects[next * pageSize]![0]
}

function stop() {
  if (confirming.value !== undefined) emit('stop', confirming.value)
  confirming.value = undefined
}
</script>

<template>
  <div class="study">
    <button v-if="fromJob" class="secondary" type="button" @click="emit('returnToJob')">返回{{ fromJob }}岗位</button>
    <div class="study-carousel" aria-label="课程列表">
      <button class="secondary" type="button" aria-label="上一组课程" :disabled="page === 0" @click="slide(page - 1)">‹</button>
      <div class="study-tiles">
        <button v-for="item in visible" :key="item.subject" class="secondary" type="button"
          :aria-pressed="item.subject === subject" @click="subject = item.subject">
          <img v-if="art" :src="artRoot + item.icon" alt="" width="48" height="48" />
          {{ item.name }}
        </button>
      </div>
      <button class="secondary" type="button" aria-label="下一组课程" :disabled="page === lastPage" @click="slide(page + 1)">›</button>
    </div>
    <section class="study-card" :aria-label="course.title">
      <h3 ref="courseHeading" tabindex="-1">{{ course.title }}</h3>
      <p class="study-description">{{ course.description }}</p>
      <dl>
        <div><dt>已学课时</dt><dd>{{ course.done }} / {{ course.lessons }}</dd></div>
        <div><dt>本节时长</dt><dd>{{ course.minutes }} 分钟</dd></div>
        <div><dt>完成奖励</dt><dd>{{ studyAttributes[course.attribute] }} +{{ course.gain }}</dd></div>
      </dl>
      <template v-if="course.done >= course.lessons">
        <p>{{ course.key === 'xwzj' ? '已修完' : '课时已修满，可以参加升学考试。' }}</p>
        <button v-if="course.key !== 'xwzj'" ref="examButton" class="primary" type="button" :disabled="busy"
          @click="emit('exam', subject, $event.currentTarget as HTMLElement)">{{ autoExam ? '贴心宝贝代考' : '我要考试' }}</button>
      </template>
      <p v-else-if="pet.pausedAt !== undefined">恢复成长后就可以学习。</p>
      <button v-else class="primary" type="button" :disabled="busy" @click="emit('start', course.subject)">
        <ClassicWorkIcon v-if="art" kind="work-study" />开始学习
      </button>
    </section>
    <section v-if="pet.lesson" class="study-card" aria-label="当前课程">
      <h3>{{ courseFor(pet, pet.lesson.subject).title }} · {{ pet.pausedAt !== undefined ? '学习已暂停' : '学习中' }}</h3>
      <p>已上课 {{ pet.lesson.minutesDone }} 分钟 · 剩余 {{ courseFor(pet, pet.lesson.subject).minutes - pet.lesson.minutesDone }} 分钟</p>
      <p v-if="pet.pausedAt === undefined">上课期间每分钟多消耗 1 点饱食、清洁和心情。</p>
      <p v-else>恢复成长后，继续这节课。</p>
      <template v-if="confirming === pet.lesson.startedAt">
        <p>提前停课，这节课没有课时和奖励。</p>
        <div class="study-actions">
          <button ref="stopConfirmation" class="secondary" type="button" :disabled="busy" @click="stop">确认停止</button>
          <button class="secondary" type="button" @click="confirming = undefined">继续学习</button>
        </div>
      </template>
      <button v-else class="secondary" type="button" :disabled="busy" @click="requestStop(pet.lesson.startedAt)">停止学习</button>
    </section>
    <p v-if="notice || pet.lessonResult" class="feedback" role="status">{{ notice || studyResultText(pet) }}</p>
  </div>
</template>

<style scoped>
.study { display: grid; gap: 10px; min-width: 0; }
.study-carousel { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 5px; align-items: center; }
.study-carousel > button { padding-inline: 7px; font-size: 1.25rem; }
.study-tiles { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px; }
.study-tiles button { display: grid; justify-items: center; padding: 4px 1px; font-size: .92rem; }
.study-tiles img { display: block; width: min(100%, 48px); height: auto; aspect-ratio: 1; object-fit: contain; }
.study-card { display: grid; gap: 7px; padding: 10px; border: 1px solid #dbc4a9; border-radius: 6px; background: #fff9eb; }
.study-card > button { justify-self: start; }
.study-description { color: #5e516d; }
.study-card dl { display: grid; gap: 4px; margin: 0; }
.study-card dl div { display: flex; gap: 12px; flex-wrap: wrap; }
.study-card dd { margin: 0; }
.study-actions { display: flex; gap: 6px; flex-wrap: wrap; }
</style>
