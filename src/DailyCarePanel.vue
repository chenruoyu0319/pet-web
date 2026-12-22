<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { accountApi, ApiError, type CareCalendar, type DailyCareStatus } from './account-api'

const props = defineProps<{ careRevision: number; activityRevision: number }>()
const emit = defineEmits<{ claimed: [] }>()
const daily = ref<DailyCareStatus>()
const busy = ref(false)
const error = ref('')
const tick = ref(Date.now())
const calendar = ref<CareCalendar>()
const calendarError = ref('')
let calendarOpened = false
let calendarRequest = 0
const labels = { feed: '喂食', play: '玩耍', clean: '清洁' }
const reportLabels = { ...labels, rest: '休息', work: '打工', study: '学习', travel: '旅行' }
const reportKinds = Object.keys(reportLabels) as (keyof typeof reportLabels)[]
const report = computed(() => reportKinds.map(kind => ({ kind, total: calendar.value?.days.reduce(
  (total, day) => total + (day.counts?.[kind] ?? 0), 0) ?? 0 })))
const hasReport = computed(() => calendar.value?.days.some(day => day.counts !== undefined))
const canClaim = computed(() => {
  const task = daily.value
  return task && !task.claimed && task.completed.length === task.actions.length
})
const homeProgress = computed(() => {
  const task = daily.value
  if (!task || tick.value >= Date.parse(task.resetsAt)) return
  return { completed: task.completed.length, total: task.actions.length, claimed: task.claimed,
    rewardReady: Boolean(canClaim.value) }
})
defineExpose({ homeProgress, claim, busy })
let disposed = false
let refreshRequested = false
let refreshAfter = 0
let timer: number | undefined

async function update() {
  if (disposed) return
  if (busy.value) {
    refreshRequested = true
    return
  }
  busy.value = true
  try {
    const state = await accountApi.dailyCare()
    if (!disposed) {
      daily.value = state
      error.value = ''
      if (calendarOpened) void loadCalendar()
    }
  } catch (failure) {
    if (!disposed) error.value = failure instanceof ApiError ? failure.message : '暂时无法载入今日任务'
  } finally {
    finish()
  }
}

async function loadCalendar() {
  const attempt = ++calendarRequest
  calendarError.value = ''
  try {
    const result = await accountApi.careCalendar()
    if (!disposed && calendarRequest === attempt) calendar.value = result
  } catch (failure) {
    if (!disposed && calendarRequest === attempt) {
      calendarError.value = failure instanceof ApiError ? failure.message : '暂时无法查看照料日历'
    }
  }
}

function toggleCalendar(event: Event) {
  calendarOpened = (event.currentTarget as HTMLDetailsElement).open
  if (calendarOpened) void loadCalendar()
}

function finish() {
  if (disposed) return
  busy.value = false
  if (refreshRequested) {
    refreshRequested = false
    void update()
  }
}

async function claim() {
  if (!canClaim.value || busy.value || !daily.value) return
  busy.value = true
  try {
    const state = await accountApi.claimDailyCare(daily.value.date)
    if (!disposed) {
      daily.value = state
      error.value = ''
      emit('claimed')
    }
  } catch (failure) {
    if (!disposed) {
      error.value = failure instanceof ApiError ? failure.message : '暂时无法领奖'
      if (failure instanceof ApiError && failure.code === 'DAILY_DAY_CHANGED') refreshRequested = true
    }
  } finally {
    finish()
  }
}

watch(() => props.careRevision, update)
watch(() => props.activityRevision, () => { if (calendarOpened) void loadCalendar() })
onMounted(() => {
  void update()
  window.addEventListener('focus', update)
  timer = window.setInterval(() => {
    tick.value = Date.now()
    if (!busy.value && daily.value && tick.value >= Date.parse(daily.value.resetsAt) && tick.value >= refreshAfter) {
      refreshAfter = tick.value + 15000
      void update()
    }
  }, 5000)
})
onUnmounted(() => {
  disposed = true
  window.clearInterval(timer)
  window.removeEventListener('focus', update)
})
</script>

<template>
  <section id="pet-daily-care" class="daily" aria-label="日常照料任务" tabindex="-1">
    <h2>今日照料</h2>
    <p v-if="error" role="alert">{{ error }}</p>
    <button v-if="!daily && !busy" type="button" @click="update">重新载入</button>
    <template v-if="daily">
      <ul aria-label="照料任务进度">
        <li v-for="action in daily.actions" :key="action">
          <span>{{ labels[action] }}</span>
          <strong>{{ daily.completed.includes(action) ? '已完成' : '待完成' }}</strong>
        </li>
      </ul>
      <p v-if="daily.claimed">今日奖励已领取</p>
      <button v-else type="button" :disabled="!canClaim || busy" @click="claim">领取 {{ daily.reward }} 元宝</button>
      <p class="reset">每天北京时间 00:00 更新</p>
      <details class="care-calendar" @toggle="toggleCalendar">
        <summary>最近 7 天照料</summary>
        <p v-if="calendarError" role="alert">{{ calendarError }} <button type="button" @click="loadCalendar">重新载入</button></p>
        <p v-if="calendar?.completedDays !== undefined" aria-label="照料习惯">
          近 7 天完成 {{ calendar.completedDays }} 天 · 已连续完成 {{ calendar.streakDays }} 天
        </p>
        <table v-if="calendar" aria-label="照料日历">
          <thead><tr><th scope="col">日期</th><th v-for="action in daily.actions" :key="action" scope="col">{{ labels[action] }}</th></tr></thead>
          <tbody>
            <tr v-for="day in calendar.days" :key="day.date">
              <th scope="row"><time :datetime="day.date">{{ day.date }}</time></th>
              <td v-for="action in daily.actions" :key="action">{{ day.completed.includes(action) ? '已完成' : '待完成' }}</td>
            </tr>
          </tbody>
        </table>
        <section v-if="calendar && hasReport" aria-label="照料周报">
          <h3>照料周报</h3>
          <ul aria-label="七天合计">
            <li v-for="entry in report" :key="entry.kind">{{ reportLabels[entry.kind] }} {{ entry.total }} 次</li>
          </ul>
          <p>按北京时间统计成功的照料和已结束的活动。无记录表示当天没有这两类记录。</p>
          <ol class="report-days">
            <li v-for="day in calendar.days" :key="day.date">
              <time :datetime="day.date">{{ day.date }}</time>
              <span v-for="kind in reportKinds.filter(kind => day.counts?.[kind])" :key="kind">
                {{ reportLabels[kind] }} {{ day.counts?.[kind] }} 次
              </span>
              <span v-if="!Object.keys(day.counts ?? {}).length">无记录</span>
            </li>
          </ol>
          <button type="button" @click="loadCalendar">刷新照料周报</button>
        </section>
      </details>
    </template>
  </section>
</template>

<style scoped>
.daily {
  border-block-start: 1px solid #a58e78;
  padding: 14px 20px 16px;
}
h2 { margin: 0; font-size: 1rem; }
ul { display: flex; gap: 8px 18px; flex-wrap: wrap; padding: 0; list-style: none; }
li { display: flex; gap: 6px; }
button { font: inherit; min-height: 32px; }
.reset { margin: 8px 0 0; color: #66566c; font-size: .875rem; }
.care-calendar { margin-block-start: 12px; }
.care-calendar summary { cursor: pointer; }
table { border-collapse: collapse; margin-block-start: 8px; }
th, td { border-block-end: 1px solid #a58e78; padding: 4px 8px; text-align: left; }
.report-days { padding: 0; list-style: none; }
.report-days li { flex-wrap: wrap; gap: 4px 10px; margin-block: 5px; }
</style>
