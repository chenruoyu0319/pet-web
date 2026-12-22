<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import ClassicTaskGifts from './ClassicTaskGifts.vue'
import type { CareSave } from './classic-care'
import { taskBoardFor, taskTabs, type TaskActivity, type TaskTab } from './classic-work-tasks'

const props = defineProps<{ pet: CareSave; now: number; busy: boolean; notice: string; art: boolean }>()
const emit = defineEmits<{ claim: [tab: TaskTab, id: string, period: number, target: EventTarget | null]; close: []; clear: [];
  activity: [activity: TaskActivity]; collection: [] }>()
const dialog = ref<HTMLDialogElement>()
const title = ref<HTMLHeadingElement>()
const tab = ref<TaskTab>('daily')
const items = computed(() => taskBoardFor(props.pet, tab.value, props.now))
const shortcuts: Record<TaskActivity, string> = {
  food: '去喂食', clean: '去清洁', toy: '去玩玩具', amuse: '去逗企鹅', study: '去学习', work: '去打工', travel: '去旅行',
  gameRound: '去玩游戏', gameTime: '去玩游戏',
}

onMounted(() => {
  dialog.value?.showModal()
  title.value?.focus()
})

</script>

<template>
  <dialog ref="dialog" class="task-dialog" aria-labelledby="task-title" @cancel.prevent="emit('close')">
    <header class="task-header">
      <h2 id="task-title" ref="title" tabindex="-1">活动任务</h2>
      <button class="secondary task-close" type="button" aria-label="关闭任务" @click="emit('close')">×</button>
    </header>
    <div class="task-content">
      <nav class="task-tabs" aria-label="任务分类">
        <button v-for="(label, key) in taskTabs" :key="key" class="secondary" type="button"
          :aria-pressed="tab === key" @click="tab = key; emit('clear')">{{ label }}</button>
      </nav>
      <p class="task-note">{{ tab === 'travel' ? '每天北京时间 06:00 更新旅行次数。地点奖励按环游轮次领取。' : '每日任务在北京时间 06:00 更新。' }}</p>
      <p v-if="notice" class="feedback" role="status">{{ notice }}</p>
      <p v-if="!items.length" role="status">正在更新任务。</p>
      <ul v-else class="task-list">
        <li v-for="task in items" :key="task.id" class="task-row" :data-task-id="task.id">
          <div class="task-description">
            <h3 tabindex="-1">{{ task.title }} <span>{{ Math.min(task.done, task.target) }} / {{ task.target }}</span></h3>
            <p>{{ task.description }}</p>
          </div>
          <ClassicTaskGifts :gifts="task.gifts" :art="art" />
          <div class="task-action">
            <button v-if="!task.claimed && task.done < task.target" class="secondary" type="button" :disabled="busy"
              @click="emit('activity', task.activity)">{{ shortcuts[task.activity] }}</button>
            <button v-else class="primary" type="button" :disabled="busy || task.claimed"
              :aria-label="task.title + (task.claimed ? '已领取' : '领取奖励')"
              @click="emit('claim', tab, task.id, task.period, $event.currentTarget)">{{ task.claimed ? '已领取' : '领取奖励' }}</button>
          </div>
        </li>
      </ul>
      <button v-if="tab === 'growth'" class="secondary collection-link" type="button" @click="emit('collection')">餐补图鉴</button>
    </div>
  </dialog>
</template>

<style scoped>
.task-dialog { box-sizing: border-box; width: min(870px, calc(100% - 30px)); max-height: calc(100% - 30px); padding: 0; border: 1px solid #ad967e; border-radius: 10px; background: #fff2d9; color: #322b41; }
.task-dialog::backdrop { background: #262134ac; }
.task-header { position: sticky; z-index: 1; top: 0; display: flex; gap: 12px; justify-content: space-between; align-items: center; padding: 10px 18px; background: #ead9b8; border-bottom: 1px solid #d4bc9b; }
h2, h3, p { margin: 0; }
h2 { font-size: 1.17rem; }
h3 { font-size: 1rem; }
.task-close { min-width: 38px; font-size: 1.2rem; }
.task-content { display: grid; gap: 12px; padding: 16px; }
.task-tabs { display: flex; gap: 6px; flex-wrap: wrap; }
.task-tabs [aria-pressed='true'] { outline: 2px solid #795d88; outline-offset: -2px; background: #f2e5f4; }
.task-note, .task-description p { color: #655675; font-size: .9rem; }
.task-list { display: grid; gap: 6px; list-style: none; padding: 0; margin: 0; }
.task-row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(112px, .58fr) auto; gap: 10px; align-items: center; padding: 10px; border: 1px solid #dcc4a5; border-radius: 7px; background: #fff9eb; }
.task-description h3 { display: flex; flex-wrap: wrap; gap: 4px 8px; }
.task-description h3 span { font-weight: 500; font-variant-numeric: tabular-nums; color: #684c78; }
.task-description p { margin-top: 3px; }
.task-action { min-width: 86px; text-align: right; }
.collection-link { justify-self: start; }
@media (max-width: 540px) {
  .task-content { padding: 10px; }
  .task-row { grid-template-columns: minmax(0, 1fr) auto; }
  .task-description { grid-column: 1 / -1; }
}
</style>
