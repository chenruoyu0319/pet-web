<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import ClassicTravelMap from './ClassicTravelMap.vue'
import ClassicTaskGifts from './ClassicTaskGifts.vue'
import type { CareSave } from './classic-care'
import { goodsById, goodsImage } from './classic-catalog'
import { tourPrice, travelBlock, travelCounts, travelEncounter, travelMap, travelPhoto, travelPhotoImage, travelPhotos,
  travelTasksFor, tripIdentity, tripMinutes, type TravelShot } from './classic-travel'

const props = defineProps<{ pet: CareSave; art: boolean; now: number; busy: boolean; notice: string; departing: boolean }>()
const emit = defineEmits<{ start: []; stop: [id: number]; due: []; tour: [round: number]; souvenir: [id: number];
  task: [id: string, period: number, target: EventTarget | null]; mail: [id: string] }>()
const tabs = [{ id: 'map', label: '旅行地图' }, { id: 'album', label: '相簿' }, { id: 'tasks', label: '旅游任务' }] as const
type Tab = typeof tabs[number]['id']
const tab = ref<Tab>('map')
const counts = computed(() => travelCounts(props.pet))
const total = computed(() => Object.keys(counts.value).length)
const visited = ref('')
const activeCity = computed(() => visited.value || props.pet.trip?.destination || props.pet.tripResult?.destination || '')
const visitText = computed(() => activeCity.value && `${activeCity.value} · ${counts.value[activeCity.value]
  ? `已到访 ${counts.value[activeCity.value]} 次` : '未到访'}${activeCity.value === props.pet.trip?.destination ? ' · 本次目的地' : ''}`)
const blocked = computed(() => travelBlock(props.pet))
const receipt = computed(() => props.pet.tripResult)
const receiptMail = computed(() => {
  const id = receipt.value?.photoId
  return id && props.pet.mailbox?.find(mail => mail.photoId === id)
})
const encounter = computed(() => receipt.value ? travelEncounter(receipt.value) : undefined)
const pending = computed(() => props.pet.travel?.souvenirs?.filter(item => !item.claimed) ?? [])
const achievements = computed(() => props.pet.travel?.achievements ?? 0)
const readyForTour = computed(() => total.value === travelMap.provinces.length)
const tourRound = ref<number>()
const album = computed(() => [...(props.pet.travel?.album ?? [])].reverse())
const page = ref(1)
const pageSize = 12
const lastPage = computed(() => Math.max(1, Math.ceil(album.value.length / pageSize)))
const visible = computed(() => album.value.slice((page.value - 1) * pageSize, page.value * pageSize))
const tasks = computed(() => travelTasksFor(props.pet, props.now))
const unclaimedMilestones = computed(() => tasks.value.filter(task => task.id.startsWith('cities-')
  && task.done >= task.target && !task.claimed).length)
const photo = ref<TravelShot>()
const expanded = ref(false)
const dialog = ref<HTMLDialogElement>()
const dialogTitle = ref<HTMLElement>()
const tabsElement = ref<HTMLElement>()
const albumList = ref<HTMLUListElement>()
const missing = ref(new Set<string>())
const date = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short' })
const artRoot = import.meta.env.BASE_URL + '__classic-pet/'
const marker = computed(() => props.art ? artRoot + 'travel-star.png' : undefined)
const clock = ref(Date.now())
const secondsLeft = computed(() => {
  const trip = props.pet.trip
  if (!trip) return
  const elapsed = Math.max(trip.minutesDone * 60_000, (props.pet.pausedAt ?? clock.value) - trip.startedAt)
  return Math.max(0, Math.ceil((tripMinutes * 60_000 - elapsed) / 1000))
})
const remaining = computed(() => {
  const seconds = secondsLeft.value ?? 0
  return `${Math.floor(seconds / 60)} 分 ${String(seconds % 60).padStart(2, '0')} 秒`
})
const travelStatus = computed(() => props.pet.pausedAt !== undefined ? '已暂停' : props.departing ? '准备出发'
  : secondsLeft.value === 0 ? '正在结算返程' : '旅行中')
const due = computed(() => props.pet.trip && props.pet.pausedAt === undefined && !props.busy && secondsLeft.value === 0
  ? tripIdentity(props.pet.trip) : undefined)
let timer: number | undefined
let requestedSettlement: number | undefined
let trigger: HTMLElement | undefined

onMounted(() => { timer = window.setInterval(() => { clock.value = Date.now() }, 1000) })
onUnmounted(() => window.clearInterval(timer))
watch(lastPage, value => { page.value = Math.min(page.value, value) })
watch(achievements, () => { tourRound.value = undefined })
watch(due, id => {
  if (id === undefined || id === requestedSettlement || document.hidden) return
  requestedSettlement = id
  emit('due')
}, { immediate: true })

function picture(id: string) {
  return props.art && !missing.value.has(id) ? travelPhotoImage(id) : undefined
}

function selectCity(city: string) { visited.value = city }
function chooseTab(next: Tab) {
  tab.value = next
  tourRound.value = undefined
}

async function showDialog(opener?: HTMLElement) {
  trigger = opener
  await nextTick()
  if (!dialog.value?.open) dialog.value?.showModal()
  dialogTitle.value?.focus()
}

async function showPhoto(shot: TravelShot, opener?: HTMLElement) {
  expanded.value = false
  photo.value = shot
  await showDialog(opener)
}

async function showAlbum(id?: string) {
  chooseTab('album')
  if (!id) return
  const index = album.value.findIndex(shot => shot.id === id)
  if (index < 0) return
  page.value = Math.floor(index / pageSize) + 1
  const shot = album.value[index]!
  await nextTick()
  const opener = albumList.value?.querySelector<HTMLButtonElement>(`[data-photo-id="${CSS.escape(id)}"]`) ?? undefined
  await showPhoto(shot, opener)
}

async function showMap(event: MouseEvent) {
  expanded.value = true
  photo.value = undefined
  await showDialog(event.currentTarget as HTMLElement)
}

function closeDialog() {
  expanded.value = false
  photo.value = undefined
  const focus = trigger?.isConnected ? trigger : tabsElement.value?.querySelector<HTMLElement>('[aria-pressed="true"]')
  focus?.focus({ preventScroll: true })
  trigger = undefined
}

defineExpose({ chooseTab, showAlbum })
</script>

<template>
  <section class="travel" aria-label="企鹅旅行">
    <nav ref="tabsElement" class="travel-actions" aria-label="旅行内容">
      <button v-for="entry in tabs" :key="entry.id" class="secondary" type="button" :aria-pressed="tab === entry.id"
        @click="chooseTab(entry.id)">{{ entry.label }}</button>
    </nav>
    <template v-if="tab === 'map'">
      <div class="travel-actions">
        <strong>已点亮 {{ total }} / {{ travelMap.provinces.length }} 个地点</strong>
        <span class="travel-badge" :data-unlocked="achievements > 0">
          <img v-if="art" :src="artRoot + 'travel-badge.svg'" alt="" width="22" height="24" />
          旅行成就 {{ achievements }}
        </span>
      </div>
      <div class="travel-card map-card">
        <ClassicTravelMap :counts="counts" :destination="pet.trip?.destination" :selected="activeCity" :marker="marker" @select="selectCity" />
        <div class="travel-actions">
          <label>查看地点
            <select :value="activeCity" @change="selectCity(($event.target as HTMLSelectElement).value)">
              <option value="">选择地点</option>
              <option v-for="place in travelMap.provinces" :key="place.name" :value="place.name">{{ place.name }}</option>
            </select>
          </label>
          <button class="secondary" type="button" @click="showMap">放大地图</button>
        </div>
        <p v-if="visitText" aria-live="polite">{{ visitText }}</p>
      </div>
      <section v-if="pet.trip" class="travel-card" aria-label="旅行进度">
        <strong>{{ pet.trip.destination }} · {{ travelStatus }}</strong>
        <template v-if="!departing || pet.pausedAt !== undefined">
          <p>已旅行 {{ pet.trip.minutesDone }} / {{ tripMinutes }} 分钟</p>
          <p class="travel-time">剩余 {{ remaining }}</p>
          <progress :max="tripMinutes" :value="pet.trip.minutesDone" aria-label="已旅行分钟" />
        </template>
        <button class="secondary" type="button" :disabled="busy" @click="emit('stop', tripIdentity(pet.trip))">停止旅行</button>
      </section>
      <div v-else class="travel-actions">
        <button class="primary" type="button" :disabled="busy || !!blocked" @click="emit('start')">去旅行</button>
        <span>{{ blocked || '随机前往一个地点，通常 60 分钟后返程。' }}</span>
      </div>
      <section v-if="receipt" class="travel-card" aria-label="最近一次旅行">
        <template v-if="receipt.status === 'finished' || receipt.status === 'early'">
          <strong>{{ receipt.status === 'early' ? '奇遇提前返程' : '旅行归来' }} · {{ receipt.destination }}</strong>
          <p v-if="receipt.moodGain">心情 +{{ Number(receipt.moodGain.toFixed(1)) }}</p>
          <p v-if="encounter">{{ encounter.tolk.replaceAll('[host]', pet.ownerName || '主人') }}</p>
          <div v-if="receipt.photoId" class="travel-actions">
            <button class="secondary" type="button" @click="showAlbum(receipt.photoId)">查看相簿</button>
            <button v-if="receiptMail" class="secondary" type="button" @click="emit('mail', receiptMail.id)">打开邮箱</button>
          </div>
          <p v-else>这次旅行没有拍到新照片。</p>
        </template>
        <p v-else>{{ receipt.status === 'stopped' ? '已停止旅行。' : receipt.status === 'mood' ? '心情耗尽，企鹅提前回家了。' : '企鹅身体不适，旅行已中止。' }}</p>
      </section>
      <section v-if="pending.length" class="travel-card" aria-label="旅行奇遇礼物">
        <h3>带回的纪念品</h3>
        <div v-for="entry in pending" :key="entry.tripId" class="travel-actions">
          <img v-if="art && goodsImage(goodsById.get(entry.id))" :src="goodsImage(goodsById.get(entry.id))" alt="" width="24" height="24" />
          <span>{{ entry.destination }} · {{ goodsById.get(entry.id)?.name }}</span>
          <button class="secondary" type="button" :disabled="busy" @click="emit('souvenir', entry.tripId)">收下纪念品</button>
        </div>
      </section>
      <div v-if="readyForTour" class="travel-card">
        <button v-if="tourRound === undefined" class="secondary" type="button" :disabled="busy"
          @click="tourRound = achievements">完成旅游成就</button>
        <template v-else>
          <p>花费 {{ tourPrice }} 元宝点亮成就后，这一轮地图和地点任务会清零。相簿和今日旅行次数保留。</p>
          <p v-if="unclaimedMilestones">还有 {{ unclaimedMilestones }} 档地点奖励待领取，重开后需要重新达成。</p>
          <p v-if="pet.trip">企鹅正在前往{{ pet.trip.destination }}，完成返程后会计入新一轮地图。</p>
          <p v-if="pet.coins < tourPrice">当前余额 {{ pet.coins }} 元宝。</p>
          <div class="travel-actions">
            <button v-if="unclaimedMilestones" class="secondary" type="button" @click="chooseTab('tasks')">先去领奖</button>
            <button class="primary" type="button" :disabled="busy || pet.coins < tourPrice" @click="emit('tour', tourRound!)">确认完成成就</button>
            <button class="secondary" type="button" @click="tourRound = undefined">取消</button>
          </div>
        </template>
      </div>
    </template>
    <template v-else-if="tab === 'album'">
      <p>已收集 {{ album.length }} / {{ travelPhotos.length }} 张旅行照片</p>
      <p v-if="!album.length" class="travel-card">还没有照片哦，让宠物去旅行吧。</p>
      <ul v-else ref="albumList" class="album-grid">
        <li v-for="shot in visible" :key="shot.id">
          <button class="secondary album-card" type="button" :data-photo-id="shot.id" @click="showPhoto(shot, $event.currentTarget as HTMLElement)">
            <img v-if="picture(shot.id)" :src="picture(shot.id)" alt="" loading="lazy" @error="missing.add(shot.id)" />
            <span v-else class="album-placeholder">旅行明信片</span>
            <strong>{{ shot.city }}</strong>
            <span v-if="travelPhoto(shot.id)?.b">和旅游搭子</span>
            <time>{{ date.format(shot.at) }}</time>
          </button>
        </li>
      </ul>
      <nav v-if="lastPage > 1" class="travel-actions" aria-label="相簿分页">
        <button class="secondary" type="button" :disabled="page === 1" @click="page--">上一页</button>
        <span>第 {{ page }} / {{ lastPage }} 页</span>
        <button class="secondary" type="button" :disabled="page === lastPage" @click="page++">下一页</button>
      </nav>
    </template>
    <template v-else>
      <p>每日旅游任务在北京时间 06:00 更新。</p>
      <section v-for="task in tasks" :key="task.id" class="travel-card" :data-task-id="task.id">
        <h3 tabindex="-1">{{ task.title }}</h3>
        <p class="task-description">{{ task.description }}</p>
        <p>{{ Math.min(task.done, task.target) }} / {{ task.target }} {{ task.id.startsWith('daily') ? '次旅行' : '个地点' }}</p>
        <ClassicTaskGifts v-if="task.gifts.length" :gifts="task.gifts" :art="art" />
        <p v-else>随机道具 × 2</p>
        <button class="secondary" type="button" :disabled="busy || task.claimed || task.done < task.target"
          :aria-label="task.title + (task.claimed ? '已领取' : '领取奖励')"
          @click="emit('task', task.id, task.period, $event.currentTarget)">{{ task.claimed ? '已领取' : '领取奖励' }}</button>
      </section>
    </template>
    <p v-if="notice" class="feedback" role="status">{{ notice }}</p>

    <dialog ref="dialog" class="travel-dialog" aria-labelledby="travel-preview-title" @close="closeDialog">
      <header class="travel-actions">
        <h3 id="travel-preview-title" ref="dialogTitle" tabindex="-1">{{ expanded ? '旅行地图' : photo ? photo.city + ' · 旅行明信片' : '旅行明信片' }}</h3>
        <button class="secondary" type="button" aria-label="关闭旅行预览" @click="dialog?.close()">×</button>
      </header>
      <template v-if="expanded">
        <ClassicTravelMap :counts="counts" :destination="pet.trip?.destination" :selected="activeCity" :marker="marker" @select="selectCity" />
        <div v-if="pet.trip" class="travel-route">
          <strong>{{ pet.trip.destination }} · {{ travelStatus }}</strong>
          <span class="travel-time">剩余 {{ remaining }}</span>
        </div>
        <label>查看地点
          <select :value="activeCity" @change="selectCity(($event.target as HTMLSelectElement).value)">
            <option value="">选择地点</option>
            <option v-for="place in travelMap.provinces" :key="place.name" :value="place.name">{{ place.name }}</option>
          </select>
        </label>
        <p v-if="visitText" aria-live="polite">{{ visitText }}</p>
      </template>
      <template v-else-if="photo">
        <img v-if="picture(photo.id)" class="album-full" :src="picture(photo.id)" :alt="`${photo.city}旅行照片`" @error="missing.add(photo.id)" />
        <p v-else class="album-placeholder">原照片暂不可用</p>
        <p>{{ date.format(photo.at) }}{{ travelPhoto(photo.id)?.b ? ' · 和旅游搭子' : '' }}</p>
      </template>
    </dialog>
  </section>
</template>

<style scoped>
.travel, .travel-card { display: grid; gap: 8px; min-width: 0; }
.travel-card { padding: 10px; border: 1px solid #dbc4a9; border-radius: 7px; background: #fff9eb; }
.travel-card p, .travel-card h3 { margin: 0; }
.travel-card > button { justify-self: start; }
.travel-card progress { width: 100%; accent-color: #527661; }
.map-card { background: #faf1df; }
.travel-actions, .travel-badge { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.travel-badge, .album-card time { color: #5e516d; font-size: .9rem; }
.travel-badge img { object-fit: contain; }
.travel-badge[data-unlocked='false'] img { filter: grayscale(90%); opacity: .6; }
.travel-time { font-variant-numeric: tabular-nums; }
.album-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; list-style: none; margin: 0; padding: 0; }
.album-card { display: grid; gap: 3px; justify-items: stretch; align-content: start; width: 100%; height: 100%; text-align: left; }
.album-card img { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; }
.album-placeholder { display: grid; place-items: center; min-height: 55px; padding: 8px; background: #f0dfc2; border-radius: 4px; text-align: center; }
.travel-dialog { width: min(740px, calc(100vw - 32px)); max-height: calc(100dvh - 36px); padding: 14px; border: 1px solid #bc977b; border-radius: 10px; background: #fff4dd; color: #2e2637; }
.travel-dialog::backdrop { background: #241d31ae; }
.travel-dialog header { justify-content: space-between; }
.travel-dialog :deep(.travel-map) { max-height: min(62dvh, 560px); }
.travel-route { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 6px 16px; padding: 8px 0; }
.task-description { color: #5e516d; }
.album-full { display: block; max-width: 100%; max-height: 66dvh; margin-inline: auto; object-fit: contain; }
</style>
