<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, watch } from 'vue'
import type { CareSave } from './classic-care'
import { goodsById, goodsImage } from './classic-catalog'
import ClassicWorkIcon from './ClassicWorkIcon.vue'
import type { Subject } from './classic-study'
import { jobs, jobsById, receiptRead, shiftIdentity, shiftMode, workBlock, workGains, workHistoryFor, workReceiptDetails, workRequirements, workResultText, workWage, type ShiftResult } from './classic-work'

const props = defineProps<{ pet: CareSave; level: number; busy: boolean; notice: string; custodyNotice: string; art: boolean }>()
const emit = defineEmits<{ start: [job: string]; stop: [shiftId: number]; dismiss: [receipt: ShiftResult]; back: []; study: [subject: Subject, job: string]; settings: []; collection: [job: string]; pauseQueue: [] }>()
const pageSize = 4
const selected = shallowRef(jobsById.get(props.pet.shift?.job ?? '') ?? jobs[0]!)
const qualifiedOnly = ref(false)
const listed = computed(() => qualifiedOnly.value ? jobs.filter(job => workRequirements(props.pet, job, props.level).every(item => item.met)) : jobs)
const lastPage = computed(() => Math.max(0, Math.ceil(listed.value.length / pageSize) - 1))
const page = ref(Math.floor(jobs.indexOf(selected.value) / pageSize))
const visible = computed(() => listed.value.slice(page.value * pageSize, (page.value + 1) * pageSize))
const requirements = computed(() => workRequirements(props.pet, selected.value, props.level))
const qualified = computed(() => requirements.value.every(item => item.met))
const blocked = computed(() => workBlock(props.pet))
const activeJob = computed(() => props.pet.shift && jobsById.get(props.pet.shift.job))
const activeMode = computed(() => props.pet.shift && shiftMode(props.pet.shift, props.pet.workHistory))
const artRoot = import.meta.env.BASE_URL + '__classic-pet/'
const receipt = computed(() => props.pet.shiftResult)
const gifts = computed(() => (receipt.value?.gifts ?? []).map(gift => ({ ...gift, good: goodsById.get(gift.id)! })))
const history = computed(() => workHistoryFor(props.pet).filter(entry => !('endedAt' in entry)
  || (entry.shiftId ?? entry.endedAt) !== (receipt.value?.shiftId ?? receipt.value?.endedAt)))
const dateTime = new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
const pendingStart = ref<string>()
const startButton = ref<HTMLButtonElement>()
const confirmStart = ref<HTMLButtonElement>()
const confirming = ref<number>()
const confirmStop = ref<HTMLButtonElement>()
const stopButton = ref<HTMLButtonElement>()

watch(listed, list => {
  const position = list.indexOf(selected.value)
  page.value = position < 0 ? 0 : Math.floor(position / pageSize)
  if (position < 0 && list[0]) select(list[0])
})

function slide(next: number) {
  const job = listed.value[next * pageSize]
  if (next < 0 || next > lastPage.value || !job) return
  page.value = next
  select(job)
}

function select(job: typeof selected.value) {
  selected.value = job
  pendingStart.value = undefined
}

function selectJob(id: string) {
  const job = jobsById.get(id)
  if (!job) return
  qualifiedOnly.value = false
  page.value = Math.floor(jobs.indexOf(job) / pageSize)
  select(job)
}

async function askToStart() {
  pendingStart.value = selected.value.id
  await nextTick()
  confirmStart.value?.focus()
}

async function cancelStart() {
  pendingStart.value = undefined
  await nextTick()
  startButton.value?.focus()
}

function start() {
  if (pendingStart.value !== selected.value.id) return
  emit('start', selected.value.id)
  pendingStart.value = undefined
}

async function requestStop(shiftId: number) {
  if (!props.pet.shift || shiftIdentity(props.pet.shift) !== shiftId) return
  confirming.value = shiftId
  await nextTick()
  confirmStop.value?.focus()
}

async function keepWorking() {
  confirming.value = undefined
  await nextTick()
  stopButton.value?.focus()
}

function stop() {
  if (confirming.value !== undefined) emit('stop', confirming.value)
  confirming.value = undefined
}

defineExpose({ requestStop, selectJob })
</script>

<template>
  <div class="work">
    <div class="work-actions">
      <button class="secondary" type="button" @click="emit('back')">
        <ClassicWorkIcon v-if="art" kind="back" />返回养成
      </button>
      <button class="secondary" type="button" @click="emit('collection', selected.id)">餐补图鉴</button>
    </div>
    <section v-if="pet.shift && activeJob" class="job-card" aria-label="当前班次">
      <h3>{{ activeJob.name }} · {{ pet.pausedAt !== undefined ? '工作已暂停' : '工作中' }}</h3>
      <p v-if="pet.shift.automatic">{{ activeMode === 'queued' ? '循环托管安排了这次打工。' : '贴心宝贝安排了这次打工。' }}</p>
      <p>已工作 {{ pet.shift.minutesDone }} 分钟 · 剩余 {{ activeJob.minutes - pet.shift.minutesDone }} 分钟</p>
      <progress :value="pet.shift.minutesDone" :max="activeJob.minutes" aria-label="工作进度" />
      <p>{{ pet.pausedAt !== undefined ? '恢复成长后继续当前班次。' : '工作时每分钟多消耗 1 点饱食、清洁和心情。' }}</p>
      <template v-if="confirming === shiftIdentity(pet.shift)">
        <p>提前停止将取消这一班的工资、属性和道具奖励。</p>
        <div class="work-actions">
          <button ref="confirmStop" class="secondary" type="button" :disabled="busy" @click="stop">确认停止</button>
          <button class="secondary" type="button" @click="keepWorking">继续打工</button>
        </div>
      </template>
      <button v-else ref="stopButton" class="secondary" type="button" :disabled="busy"
        @click="requestStop(shiftIdentity(pet.shift))">停止工作</button>
      <template v-if="pet.custody?.running">
        <button class="secondary" type="button" :disabled="busy" @click="emit('pauseQueue')">暂停后续托管</button>
        <p>暂停后续安排时，当前班次仍会照常结算。</p>
      </template>
      <p v-else-if="activeMode === 'queued' && pet.custody?.queue.length">后续托管已暂停，当前班次仍可完成。
        <button class="secondary" type="button" @click="emit('settings')">管理托管</button>
      </p>
      <p v-if="custodyNotice" role="status">{{ custodyNotice }}</p>
    </section>
    <label><input v-model="qualifiedOnly" type="checkbox" /> 只看可上岗</label>
    <p v-if="!listed.length">当前没有符合等级、属性和学历要求的岗位。</p>
    <div v-else class="job-carousel" aria-label="岗位列表">
      <button class="secondary" type="button" aria-label="上一组岗位" :disabled="page === 0" @click="slide(page - 1)">‹</button>
      <div class="job-tiles">
        <button v-for="job in visible" :key="job.id" class="secondary" type="button"
          :aria-pressed="job.id === selected.id" :aria-label="job.name"
          :aria-description="`${job.minutes} 分钟，${workWage(job, pet.workDifficulty)} 元宝`" @click="select(job)">
          <img v-if="art" class="job-icon" :src="artRoot + 'job-' + job.id + '.png'" alt="" width="48" height="48" />
          <span v-else class="job-icon" aria-hidden="true">{{ job.icon }}</span>
          <span>{{ job.name }}</span>
          <small>{{ job.minutes }} 分钟 · {{ workWage(job, pet.workDifficulty) }} 元宝</small>
        </button>
      </div>
      <button class="secondary" type="button" aria-label="下一组岗位" :disabled="page === lastPage" @click="slide(page + 1)">›</button>
    </div>
    <p v-if="listed.length" class="job-page">{{ page + 1 }} / {{ lastPage + 1 }}</p>
    <section v-if="listed.length" class="job-card" :aria-label="selected.name + '岗位详情'">
      <h3 class="job-heading"><img v-if="art" :src="artRoot + 'work-panel.svg'" alt="" width="24" height="24" />{{ selected.name }}</h3>
      <p class="job-description">{{ selected.description }}</p>
      <dl>
        <div><dt>工时</dt><dd>{{ selected.minutes }} 分钟</dd></div>
        <div><dt>工资</dt><dd>{{ workWage(selected, pet.workDifficulty) }} 元宝<span v-if="pet.workDifficulty === 'standard'">（标准）</span></dd></div>
        <div><dt>属性奖励</dt><dd>{{ workGains(selected) }}</dd></div>
      </dl>
      <ul class="job-requirements" aria-label="岗位要求">
        <li v-for="item in requirements" :key="item.label + item.target" :data-unmet="!item.met || undefined">
          <span>{{ item.label }} {{ item.target }}</span><span>{{ item.met ? '已满足' : '未满足' }}</span>
          <button v-if="!item.met && item.subject" class="secondary" type="button"
            :aria-label="'查看' + item.target + '课程'" @click="emit('study', item.subject, selected.id)">查看课程</button>
        </li>
      </ul>
      <p v-if="blocked">{{ blocked }}</p>
      <template v-if="pendingStart === selected.id">
        <p>确定开始「{{ selected.name }}」？按时下班后，工资和道具会自动到账。</p>
        <div class="work-actions">
          <button ref="confirmStart" class="primary" type="button" :disabled="busy || !qualified || !!blocked" @click="start">
            <ClassicWorkIcon v-if="art" kind="work" />确认开工
          </button>
          <button class="secondary" type="button" @click="cancelStart">取消</button>
        </div>
      </template>
      <button v-else ref="startButton" class="primary" type="button" :disabled="busy || !qualified || !!blocked" @click="askToStart">
        <ClassicWorkIcon v-if="art" kind="work" />开始打工
      </button>
    </section>
    <details v-if="history.length" class="job-card work-history">
      <summary>打工记录</summary>
      <ol>
        <li v-for="entry in history" :key="`${entry.status}-${'endedAt' in entry ? entry.shiftId ?? entry.endedAt : entry.startedAt}`">
          <time>{{ dateTime.format('endedAt' in entry ? entry.endedAt : entry.startedAt) }}</time>
          <p>{{ 'endedAt' in entry ? workResultText(entry) : `${entry.status === 'queued' ? '循环托管' : '贴心宝贝'}安排了「${jobsById.get(entry.job)?.name}」` }}</p>
          <p v-if="'endedAt' in entry && workReceiptDetails(entry)">{{ workReceiptDetails(entry) }}</p>
          <ul v-if="'endedAt' in entry && entry.gifts?.length" aria-label="该班奖品">
            <li v-for="gift in entry.gifts" :key="gift.id">
              <img v-if="art && goodsImage(goodsById.get(gift.id))" :src="goodsImage(goodsById.get(gift.id))" alt="" width="24" height="24" />
              {{ goodsById.get(gift.id)?.name }} × {{ gift.quantity }}
            </li>
          </ul>
        </li>
      </ol>
    </details>
    <p v-if="notice" class="feedback" role="status">{{ notice }}</p>
    <section v-if="receipt" class="job-card" aria-label="最近一次打工">
      <p class="feedback" role="status">{{ workResultText(receipt) }}</p>
      <p v-if="workReceiptDetails(receipt)">{{ workReceiptDetails(receipt) }}</p>
      <ul v-if="gifts.length" class="receipt-gifts" aria-label="已到账的道具">
        <li v-for="gift in gifts" :key="gift.id">
          <img v-if="art && goodsImage(gift.good)" :src="goodsImage(gift.good)" alt="" width="32" height="32" />
          <div><strong>{{ gift.good.name }} × {{ gift.quantity }}</strong><br />{{ gift.good.category === 'medicine' ? '已放入药品背包' : '已放入背包' }}</div>
        </li>
      </ul>
      <button v-if="!receiptRead(pet, receipt)" class="secondary" type="button" :disabled="busy"
        @click="emit('dismiss', receipt)">知道了</button>
    </section>
  </div>
</template>

<style scoped>
.work { display: grid; gap: 8px; min-width: 0; }
.job-carousel { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 5px; align-items: center; }
.job-carousel > button { padding-inline: 7px; font-size: 1.25rem; }
.job-tiles { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px; }
.job-tiles button { display: grid; justify-items: center; gap: 3px; padding: 5px 2px; font-size: .92rem; overflow-wrap: anywhere; }
.job-icon { display: grid; place-items: center; width: 2.35rem; max-width: 100%; aspect-ratio: 1; font-size: 1.3rem; border-radius: 8px; background: #ecd9b7; }
.job-tiles img.job-icon { display: block; width: min(100%, 48px); height: auto; object-fit: contain; background: none; }
.job-tiles button:nth-child(2) .job-icon { background: #e8dded; }
.job-tiles button:nth-child(3) .job-icon { background: #e9d6cd; }
.job-tiles button:nth-child(4) .job-icon { background: #dbe2cc; }
.job-page { font-size: .85rem; text-align: center; color: #5e516d; }
.job-card { display: grid; gap: 7px; padding: 10px; border: 1px solid #dbc4a9; border-radius: 6px; background: #fff9eb; }
.job-card > button { justify-self: start; }
.job-card progress { width: 100%; height: 7px; accent-color: #527661; }
.job-description { color: #5e516d; }
.job-card dl { display: grid; gap: 4px; margin: 0; }
.job-card dl div, .job-requirements li { display: flex; gap: 8px; flex-wrap: wrap; }
.job-card dd { margin: 0; }
.job-requirements { display: grid; gap: 4px; margin: 0; padding: 7px 0 0; border-top: 1px solid #dbc4a9; list-style: none; }
.job-requirements li { justify-content: space-between; }
.job-requirements li[data-unmet] { color: #8b392a; }
.work-actions { display: flex; gap: 6px; flex-wrap: wrap; }
.receipt-gifts { display: grid; gap: 5px; margin: 0; padding: 0; list-style: none; }
.receipt-gifts li { display: flex; align-items: center; gap: 8px; font-size: .9rem; }
.receipt-gifts img { object-fit: contain; image-rendering: pixelated; }
.job-heading { display: flex; align-items: center; gap: 7px; }
.work-history ol, .work-history ul { list-style: none; padding: 0; }
.work-history ol { display: grid; gap: 8px; margin: 7px 0 0; }
.work-history ol > li { padding-top: 7px; border-top: 1px solid #dbc4a9; }
.work-history ul { display: flex; flex-wrap: wrap; gap: 6px; }
.work-history ul li { display: flex; align-items: center; gap: 5px; }
.work-history time { font-size: .85rem; color: #5e516d; }
</style>
