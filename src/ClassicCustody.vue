<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { custodyLabel, queue } from './classic-custody'
import { jobs } from './classic-work'
import { subjects } from './classic-study'

const props = defineProps<{ state?: queue.Custody; active: boolean; busy: boolean; paused: boolean; notice: string; blocked?: string }>()
const emit = defineEmits<{ update: [state: queue.Custody, expected?: queue.Custody] }>()
const state = computed(() => props.state ?? queue.emptyCustody())
const kind = ref<queue.CustodyKind>('work')
const options = computed(() => kind.value === 'work' ? jobs.map(job => [job.id, job.name] as const)
  : kind.value === 'study' ? subjects.map(([id, name]) => [id, name] as const) : [['', '随机目的地']] as const)
const target = ref(options.value[0]![0])
watch(options, choices => target.value = choices[0]![0])
function change(next: queue.Custody) { emit('update', next, props.state) }
</script>

<template>
  <section class="custody" aria-label="循环托管">
    <h3>循环托管</h3>
    <p v-if="!active">开通贴心宝贝后可运行托管队列。</p>
    <p v-else-if="state.running && paused">成长已暂停，恢复后继续。</p>
    <p v-else-if="state.running && !state.seen && state.launched">{{ blocked || '条件已满足，等待再次尝试。' }} 约五分钟重试一次。</p>
    <p v-else-if="state.running">第 {{ state.cur + 1 }} 项，共 {{ state.queue.length }} 项 · 完成 {{ state.rounds }} 轮</p>
    <p v-else>托管已停止 · 完成 {{ state.rounds }} 轮</p>
    <ol v-if="state.queue.length">
      <li v-for="(item, index) in state.queue" :key="index">
        <span>{{ index + 1 }}. {{ custodyLabel(item) }}{{ state.cur === index ? '（当前项）' : '' }}</span>
        <div class="custody-buttons">
          <button type="button" class="secondary" :aria-label="`上移第 ${index + 1} 项`" :disabled="busy || index === 0" @click="change(queue.moveItem(state, index, -1))">↑</button>
          <button type="button" class="secondary" :aria-label="`下移第 ${index + 1} 项`" :disabled="busy || index === state.queue.length - 1" @click="change(queue.moveItem(state, index, 1))">↓</button>
          <button type="button" class="secondary" :disabled="busy" @click="change(queue.removeItem(state, index))">删除</button>
        </div>
      </li>
    </ol>
    <form class="custody-buttons" @submit.prevent="change(queue.addItem(state, { kind, target }))">
      <label>类型 <select v-model="kind"><option value="work">打工</option><option value="study">学习</option><option value="trip">旅行</option></select></label>
      <label>项目 <select v-model="target"><option v-for="[id, name] in options" :key="id" :value="id">{{ name }}</option></select></label>
      <button type="submit" class="secondary" :disabled="busy || state.queue.length >= 30">添加项目</button>
    </form>
    <label><input type="checkbox" :disabled="busy" :checked="state.loop" @change="change({ ...state, loop: !state.loop })" /> 执行完毕后循环</label>
    <label><input type="checkbox" :disabled="busy" :checked="state.autoExam" @change="change({ ...state, autoExam: !state.autoExam })" /> 满课时可自动升学</label>
    <div class="custody-buttons">
      <button type="button" class="primary" :disabled="busy || !active || state.running || !state.queue.length" @click="change(queue.start(state))">开始托管</button>
      <button type="button" class="secondary" :disabled="busy || !state.running" @click="change(queue.pause(state))">暂停后续项目</button>
      <button type="button" class="secondary" :disabled="busy || !state.queue.length" @click="change(queue.reset(state))">重置进度</button>
    </div>
    <p>编辑会暂停队列，当前活动继续。队列运行时优先于低余额自动打工。</p>
    <p v-if="notice" role="status">{{ notice }}</p>
  </section>
</template>

<style scoped>
.custody { display: grid; gap: 7px; padding: 9px; border: 1px solid #dbc4a9; border-radius: 6px; background: #fff9eb; }
.custody-buttons, .custody li { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.custody ol { display: grid; gap: 5px; list-style: none; margin: 0; padding: 0; }
.custody li { justify-content: space-between; }
</style>
