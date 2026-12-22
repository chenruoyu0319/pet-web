<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import ClassicStatMeter from './ClassicStatMeter.vue'
import ClassicPinkDiamond from './ClassicPinkDiamond.vue'
import { pinkStatus, type PinkQuote, type PinkResult } from './classic-pink-diamond'
import { earnedDiplomas } from './classic-study'
import {
  careFatigue, defaultOwner, growthPerHour, growthProgress, moodCap, onlineDayStart, petLuck, validPetName,
  type CareSave, type ProfileNameField,
} from './classic-care'
import { levelBadges } from './classic-looks'
import { shiftIdentity } from './classic-work'
import { tripIdentity } from './classic-travel'
import { pondMasters, pondState } from './classic-pond'
import { escapeEventTitle, escapeTitle } from './classic-escape'

const props = defineProps<{
  pet: CareSave
  portrait?: string
  backdrop?: string
  stageLabel: string
  now: number
  saveName: (field: ProfileNameField, value: string) => Promise<void>
  buyPink: (quote: PinkQuote) => Promise<PinkResult>
  busy: boolean
}>()
const travelBadge = import.meta.env.BASE_URL + '__classic-pet/travel-badge.svg'
const pink = computed(() => pinkStatus(props.pet, props.now))
const fishingMasters = computed(() => pondMasters(pondState(props.pet)))
const emit = defineEmits<{ stopStudy: [startedAt: number]; stopWork: [shiftId: number]; stopTrip: [tripId: number];
  workSettings: []; medical: [view: 'medicine' | 'doctor'] }>()

const fields = [
  { id: 'name', label: '宠物昵称' },
  { id: 'ownerName', label: '主人昵称' },
] as const

const dialog = ref<HTMLDialogElement>()
const title = ref<HTMLHeadingElement>()
const page = ref<'profile' | 'diamond'>('profile')
const editing = ref<ProfileNameField>()
const draft = ref('')
const saving = ref(false)
const error = ref('')
const feedback = ref('')
let trigger: HTMLElement | undefined

function stopStudy() {
  const lesson = props.pet.lesson
  if (!lesson) return
  trigger = undefined
  dialog.value?.close()
  emit('stopStudy', lesson.startedAt)
}

function stopWork() {
  const shift = props.pet.shift
  if (!shift) return
  trigger = undefined
  dialog.value?.close()
  emit('stopWork', shiftIdentity(shift))
}
function stopTravel() {
  const trip = props.pet.trip
  if (!trip) return
  trigger = undefined
  dialog.value?.close()
  emit('stopTrip', tripIdentity(trip))
}
function openWorkSettings() {
  trigger = undefined
  dialog.value?.close()
  emit('workSettings')
}
function openMedical() {
  trigger = undefined
  dialog.value?.close()
  emit('medical', props.pet.health === 0 ? 'doctor' : 'medicine')
}
const petStatus = computed(() => {
  const { health, pausedAt, lesson, shift, trip, mood } = props.pet
  if (health === 0) return '需要急救'
  if (pausedAt !== undefined) return '成长已暂停'
  if (lesson) return `学习中（${lesson.minutesDone} 分钟）`
  if (shift) return `工作中（${shift.minutesDone} 分钟）`
  if (trip) return `旅行中（${trip.minutesDone} 分钟）`
  if (health < 5) return '生病了'
  return mood <= 0 ? '心情耗尽' : '正在成长'
})
const progress = computed(() => growthProgress(props.pet.growth))
const diplomas = computed(() => earnedDiplomas(props.pet))
const fatigue = computed(() => careFatigue(props.pet, progress.value.cap, progress.value.level))
const luck = computed(() => petLuck(props.pet, props.now))
const birthday = computed(() => props.pet.bornAt === undefined ? '未记录'
  : new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(props.pet.bornAt).replaceAll('/', '-'))
const today = computed(() => {
  const online = props.pet.online
  return online && online.through >= onlineDayStart(props.now) ? online.signinTodayMs ?? online.todayMs : 0
})
const metrics = computed(() => [
  { label: '成长', current: progress.value.progress, maximum: progress.value.target,
    text: `${Math.floor(props.pet.growth)} / ${progress.value.nextGrowth}`, wide: true },
  { label: '饱食', current: props.pet.satiety, maximum: progress.value.cap },
  { label: '清洁', current: props.pet.cleanliness, maximum: progress.value.cap },
  { label: '健康', current: props.pet.health, maximum: 5 },
  { label: '心情', current: props.pet.mood, maximum: moodCap },
])

function asset(name: string) {
  return import.meta.env.BASE_URL + '__classic-pet/profile-' + name
}

function displayName(field: ProfileNameField) {
  return props.pet[field] ?? defaultOwner
}

function duration(milliseconds: number) {
  const minutes = Math.floor(milliseconds / 60_000)
  const hours = Math.floor(minutes / 60)
  return hours ? `${hours}小时${minutes % 60}分钟` : `${minutes}分钟`
}

async function open(from: HTMLElement) {
  if (!dialog.value || dialog.value.open) return
  trigger = from
  page.value = 'profile'
  editing.value = undefined
  error.value = feedback.value = ''
  dialog.value.showModal()
  await nextTick()
  title.value?.focus({ preventScroll: true })
}

defineExpose({ open })

function restoreFocus() {
  if (trigger?.isConnected) trigger.focus({ preventScroll: true })
  trigger = undefined
}

async function showPage(choice: 'profile' | 'diamond') {
  page.value = choice
  await nextTick()
  dialog.value?.scrollTo(0, 0)
  title.value?.focus({ preventScroll: true })
}

async function edit(field: ProfileNameField) {
  editing.value = field
  draft.value = displayName(field)
  error.value = feedback.value = ''
  await nextTick()
  const input = dialog.value?.querySelector<HTMLInputElement>('.name-editor input')
  input?.focus()
  input?.select()
}

async function endEdit(field: ProfileNameField) {
  editing.value = undefined
  error.value = ''
  await nextTick()
  dialog.value?.querySelector<HTMLButtonElement>(`[data-edit="${field}"]`)?.focus()
}

async function commit(field: ProfileNameField) {
  if (saving.value) return
  const name = draft.value.trim()
  if (!validPetName(name)) {
    error.value = '请输入 1 到 16 个字符的昵称。'
    return
  }
  saving.value = true
  error.value = ''
  try {
    await props.saveName(field, name)
    feedback.value = `${field === 'name' ? '宠物' : '主人'}昵称已保存。`
  } catch {
    error.value = '昵称没有保存，请重试。'
    return
  } finally {
    saving.value = false
  }
  await endEdit(field)
}
</script>

<template>
  <dialog ref="dialog" class="profile-dialog" aria-labelledby="profile-title" @close="restoreFocus">
    <header class="profile-header">
      <h2 id="profile-title" ref="title" tabindex="-1">{{ page === 'profile' ? '宠物档案' : '粉钻' }}</h2>
      <button class="profile-close" type="button" :aria-label="page === 'profile' ? '关闭档案' : '关闭粉钻'"
        @click="dialog?.close()">×</button>
    </header>
    <div v-if="page === 'profile'" class="profile-content">
      <div class="identity">
        <figure class="portrait-card">
          <div class="portrait-image" :style="portrait ? { backgroundImage: `url(${backdrop || asset('frame.svg')})` } : undefined">
            <img v-if="portrait" :src="portrait" alt="" width="140" height="140" />
            <span v-else>{{ stageLabel }}</span>
          </div>
          <figcaption>{{ displayName('ownerName') }}家的{{ pet.name }}</figcaption>
          <button class="secondary companion-label" type="button" @click="openWorkSettings">
            <img v-if="portrait" :src="asset('heart.png')" alt="贴心宝贝" width="67" height="15" />
            <span v-else>贴心宝贝</span>
            {{ (pet.workAuto?.until ?? 0) > now ? '已开通' : '未开通' }}
          </button>
          <dl class="portrait-numbers">
            <div><dt>幸运值</dt><dd>{{ luck }}</dd></div>
            <div><dt>疲倦值</dt><dd>{{ fatigue }}</dd></div>
            <div v-if="pet.amused"><dt><img v-if="portrait" :src="asset('amused.svg')" alt="" width="19" height="19" />逗宠成就</dt><dd>{{ pet.amused }} 次</dd></div>
            <div v-if="pet.travel?.achievements"><dt><img v-if="portrait" :src="travelBadge" alt="" width="19" height="19" />旅行成就</dt><dd>{{ pet.travel.achievements }} 次</dd></div>
            <div v-if="fishingMasters"><dt><img v-if="portrait" :src="asset('pond-master.svg')" alt="" width="19" height="19" />养鱼大师</dt><dd>{{ fishingMasters }} 次</dd></div>
            <div v-if="pet.escape?.title"><dt>密室称号</dt><dd>{{ escapeTitle }}</dd></div>
            <div v-if="pet.escape?.eventTitle"><dt>密室活动称号</dt><dd>{{ escapeEventTitle }}</dd></div>
          </dl>
        </figure>
        <div class="identity-details">
          <div class="names">
            <div v-for="field in fields" :key="field.id" class="name-row">
              <form v-if="editing === field.id" class="name-editor" @submit.prevent="commit(field.id)">
                <label :for="`profile-name-${field.id}`">{{ field.label }}</label>
                <input :id="`profile-name-${field.id}`" v-model="draft" type="text" maxlength="32" autocomplete="off" />
                <div class="name-actions">
                  <button class="secondary" type="submit" :disabled="saving">保存</button>
                  <button class="secondary" type="button" :disabled="saving" @click="endEdit(field.id)">取消</button>
                </div>
              </form>
              <template v-else>
                <span>{{ field.label }}</span><strong>{{ displayName(field.id) }}</strong>
                <button class="secondary" type="button" :data-edit="field.id" :disabled="saving"
                  :aria-label="`修改${field.label}`" @click="edit(field.id)">修改</button>
              </template>
            </div>
            <p v-if="error" class="profile-error" role="alert">{{ error }}</p>
            <p class="name-feedback" role="status">{{ feedback }}</p>
          </div>
          <dl class="facts">
            <div><dt>性别</dt><dd>{{ pet.egg === 'violet' ? 'MM' : 'GG' }}</dd></div>
            <div><dt>生日</dt><dd>{{ birthday }}</dd></div>
            <div><dt>等级</dt><dd>Lv. {{ progress.level }} · {{ stageLabel }}
              <span v-if="portrait" class="level-badges" aria-hidden="true">
                <img v-for="(icon, index) in levelBadges(progress.level)" :key="index" :src="asset(icon)" alt="" width="16" height="16" />
              </span>
            </dd></div>
            <div><dt>元宝</dt><dd>{{ pet.coins }}</dd></div>
          </dl>
          <section>
            <h3>个人能力</h3>
            <dl class="facts">
              <div><dt>智力</dt><dd>{{ pet.intelligence ?? '未记录' }}</dd></div>
              <div><dt>体力</dt><dd>{{ pet.strength }}</dd></div>
              <div><dt>魅力</dt><dd>{{ pet.charm }}</dd></div>
            </dl>
          </section>
          <section>
            <h3>学历获得</h3>
            <ul v-if="diplomas.length" class="diplomas">
              <li v-for="diploma in diplomas" :key="diploma.subject">{{ diploma.title }}</li>
            </ul>
            <p v-else class="muted">暂无学历</p>
          </section>
        </div>
      </div>
      <section class="profile-status">
        <h3>宠物状态</h3>
        <div class="meter-grid">
          <div v-for="meter in metrics" :key="meter.label" class="meter" :class="{ 'growth-meter': meter.wide }">
            <span>{{ meter.label }}</span><output>{{ meter.text ?? `${Math.floor(meter.current)} / ${meter.maximum}` }}</output>
            <ClassicStatMeter :label="meter.label" :value="meter.current" :max="meter.maximum" :art="!!portrait" :growth="meter.wide" />
            <button v-if="meter.label === '健康'" class="meter-shortcut" type="button"
              :aria-label="`健康 ${pet.health} / 5，${pet.health === 0 ? '查看急救' : '打开药品背包'}`"
              :title="pet.health === 0 ? '查看急救' : '打开药品背包'" @click="openMedical" />
          </div>
        </div>
        <dl class="facts">
          <div><dt>年龄</dt><dd>{{ pet.bornAt === undefined ? '未记录' : duration(pet.online?.totalMs ?? 0) }}</dd></div>
          <div><dt>成长速度</dt><dd>{{ pet.health ? Math.round(growthPerHour(pet.mood, pet, now) * 10) / 10 : 0 }} / 小时</dd></div>
          <div><dt>状态</dt><dd>{{ petStatus }}</dd></div>
          <div><dt>今日在线</dt><dd>{{ duration(today) }}</dd></div>
        </dl>
        <div class="profile-actions">
          <button v-if="pet.lesson" class="secondary" type="button" @click="stopStudy">停止学习</button>
          <button v-if="pet.shift" class="secondary" type="button" @click="stopWork">停止工作</button>
          <button v-if="pet.trip" class="secondary" type="button" @click="stopTravel">停止旅行</button>
          <button class="secondary diamond-link" type="button" @click="showPage('diamond')">
            <img v-if="portrait" :src="asset(`pink-${pink.active ? 'u' : 'n'}${pink.level}.svg`)" width="22" height="22" alt="" />
            粉钻{{ pink.active ? ` Lv. ${pink.level}${pink.annual ? ' · 年费' : ''}` : ' · 未开通' }}
          </button>
        </div>
      </section>
    </div>
    <div v-else class="profile-content">
      <ClassicPinkDiamond :pet="pet" :now="now" :busy="busy" :buy="buyPink" />
      <button class="secondary diamond-link" type="button" @click="showPage('profile')">返回档案</button>
    </div>
  </dialog>
</template>

<style scoped>
.profile-dialog { box-sizing: border-box; width: min(728px, calc(100% - 28px)); max-height: calc(100% - 28px); padding: 0; border: 1px solid #aa927d; border-radius: 10px; color: #303044; background: #fff2d9; font-size: 1rem; line-height: 1.45; }
.profile-dialog::backdrop { background: #262134a8; }
.profile-header { position: sticky; top: 0; z-index: 1; display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 12px 6px 16px; background: #ebd9b8; }
.profile-header h2 { font-size: 1.25rem; }
.profile-close {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  padding: 0;
  border: 1px solid #c4a682;
  border-radius: 5px;
  background: #f8ecd3;
  color: inherit;
  font-size: 1.45rem;
  line-height: 1;
}
.profile-close:hover { background: #fff8e9; }
.profile-content { display: grid; gap: 15px; padding: 16px; }
.identity { display: grid; grid-template-columns: 176px minmax(0, 1fr); align-items: start; gap: 18px; }
.portrait-card { display: grid; justify-items: center; gap: 7px; margin: 0; text-align: center; overflow-wrap: anywhere; }
.portrait-image { display: grid; place-items: center; width: min(100%, 158px); aspect-ratio: 1; border-radius: 8px; background: #f1e0bd center / contain no-repeat; }
.portrait-image img { width: 100%; height: auto; transform: translateY(-7%); }
.portrait-card figcaption { font-weight: 650; }
.companion-label, .muted { color: #5e516d; font-size: .94rem; }
.companion-label { display: flex; align-items: center; justify-content: center; gap: 5px; }
.portrait-numbers { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 10px; margin: 0; font-size: .94rem; }
.portrait-numbers div, .facts div { display: flex; align-items: baseline; gap: 6px; }
.portrait-numbers dt, .facts dt, .name-row label, .name-row > span { color: #5e516d; white-space: nowrap; }
.portrait-numbers dt img { margin-inline-end: 4px; vertical-align: middle; }
.portrait-numbers dd, .facts dd { margin: 0; overflow-wrap: anywhere; }
.identity-details { display: grid; gap: 11px; min-width: 0; }
.names { display: grid; gap: 5px; }
.name-row { min-height: 34px; display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 8px; }
.name-row strong { overflow-wrap: anywhere; }
.name-row .secondary { min-height: 34px; }
.name-editor { display: grid; grid-column: 1 / -1; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 8px; }
.name-editor input { box-sizing: border-box; width: 100%; min-width: 0; padding: 5px 7px; border: 1px solid #b79a7b; border-radius: 4px; background: #fff9eb; color: inherit; font: inherit; }
.name-actions { display: flex; flex-wrap: wrap; gap: 4px; }
.profile-error, .name-feedback { font-size: .94rem; }
.profile-error { color: #813b34; }
.name-feedback { color: #41674e; }
.name-feedback:empty { display: none; }
.facts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px 12px; margin: 0; }
.identity-details section { padding-top: 8px; border-top: 1px solid #e0c9a7; }
.identity-details h3 { margin-bottom: 6px; }
.diplomas { display: flex; flex-wrap: wrap; gap: 4px 12px; padding: 0; margin: 0; list-style: none; }
.profile-status { display: grid; gap: 10px; padding: 12px; border: 1px solid #e0c9a7; border-radius: 6px; background: #fff9eb; }
.profile-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.meter-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px 13px; }
.meter { position: relative; display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 3px 6px; align-items: baseline; }
.meter-shortcut { position: absolute; inset: -2px; border: 0; border-radius: 4px; background: transparent; cursor: pointer; }
.meter-shortcut:hover { outline: 1px solid #927657; }
.meter-shortcut:focus-visible { outline: 2px solid #604678; }
.meter output { justify-self: end; color: #5e516d; font-variant-numeric: tabular-nums; white-space: nowrap; }
.meter .stat-meter { grid-column: 1 / -1; }
.level-badges { display: inline-flex; flex-wrap: wrap; gap: 2px; margin-inline-start: 4px; vertical-align: middle; }
.level-badges img { object-fit: contain; }
.growth-meter { grid-column: 1 / -1; }
.diamond-link { justify-self: start; }
@media (max-width: 540px) {
  .profile-content { padding: 12px; }
  .identity { grid-template-columns: 1fr; gap: 11px; }
  .portrait-image { width: 128px; }
}
@media (max-width: 390px) {
  .name-editor { grid-template-columns: auto minmax(0, 1fr); }
  .name-actions { grid-column: 2; }
  .facts div { align-items: start; flex-direction: column; gap: 1px; }
}
</style>
