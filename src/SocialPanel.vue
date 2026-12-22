<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { accountApi, ApiError, type Account, type Friend, type FurnitureItem, type FurnitureLayout, type FurniturePreset,
  type FurnitureSlot, type InventoryItem, type Room, type RoomSettings } from './account-api'
import RoomFurniture from './RoomFurniture.vue'
import FurniturePresets from './FurniturePresets.vue'
import RoomLook from './RoomLook.vue'
import RoomSettingsPanel from './RoomSettingsPanel.vue'
import GuestbookPanel from './GuestbookPanel.vue'
import GiftPanel from './GiftPanel.vue'
import RecentVisits from './RecentVisits.vue'
import RoomBadgePanel from './RoomBadgePanel.vue'
import TeamCarePanel from './TeamCarePanel.vue'
import { furnitureItems, furnitureSlots } from './furniture'

const props = defineProps<{ account: Account; inventory: InventoryItem[]; inventoryRevision: number; walletRevision: number; careRevision: number; activityRevision: number; giftDisabled: boolean }>()
const emit = defineEmits<{ homeFurniture: [FurnitureLayout]; homeSettings: [RoomSettings]; gifting: [boolean]; giftInventory: [InventoryItem[]]; rewarded: [] }>()

interface Member { userId: string; nickname: string; petId: string }
interface ChatMessage { id: string; senderId: string; nickname: string; content: string }
interface RoomSnapshot { room: Room; members: Member[]; messages: ChatMessage[]; furniture: FurnitureLayout }
type RoomEvent =
  | { type: 'room.snapshot'; payload: RoomSnapshot }
  | { type: 'room.furniture_changed'; payload: FurnitureLayout }
  | { type: 'room.member_presence_changed'; payload: { members: Member[] } }
  | { type: 'room.guestbook_changed' }
  | { type: 'friends.changed' }
  | { type: 'team-care.changed' }
  | { type: 'room.badge_changed'; payload: { code: string | null; revision: number } }
  | { type: 'room.settings_changed'; payload: RoomSettings }
  | { type: 'chat.message_created'; payload: ChatMessage }
  | { type: 'room.pet_action'; senderId: string; payload: { action: 'feed' | 'clean' | 'play' } }
  | { type: 'error' | 'pong' }

const actionLabels = { feed: '喂了宠物', clean: '给宠物洗了澡', play: '和宠物玩了一会儿' }
const friendLabels = { accepted: '好友', incoming: '收到申请', outgoing: '等待同意' }
const badgeLabels: Record<string, string> = { growing: '初长成', weekend_trip: '周末旅行家', cozy_corner: '小屋收藏家' }

const friends = ref<Friend[]>([])
const incomingCount = computed(() => friends.value.filter(friend => friend.status === 'incoming').length)
const orderedFriends = computed(() => [
  ...friends.value.filter(friend => friend.status === 'incoming'),
  ...friends.value.filter(friend => friend.status !== 'incoming'),
])
const teamPanel = ref<InstanceType<typeof TeamCarePanel>>()
const incomingCooperation = computed(() => teamPanel.value?.incomingCount ?? 0)
const unreadNotes = ref(0)
const ownGuestbook = ref<InstanceType<typeof GuestbookPanel>>()
const username = ref('')
const socialMessage = ref('')
const busy = ref(false)
const room = ref<Room>()
const roomHeading = ref<HTMLHeadingElement>()
const joining = ref(false)
const status = ref('连接中')
const roomMessage = ref('')
const activity = ref('')
const members = ref<Member[]>([])
const messages = ref<ChatMessage[]>([])
const draft = ref('')
const chatMuted = ref(false)
const roomIntent = ref<string>()
const visitRevision = ref(0)
const guestbookRevision = ref(0)
const furniture = ref<FurnitureLayout>()
const furnitureDraft = ref<FurnitureLayout>()
const presetName = ref('')
const savingFurniture = ref(false)
const furnitureError = ref('')
const ownRoom = computed(() => room.value?.ownerId === props.account.userId)
const visitContext = computed(() => {
  if (!roomIntent.value || roomIntent.value === props.account.userId) return ''
  const host = room.value?.ownerNickname ?? friends.value.find(friend => friend.roomId === roomIntent.value)?.nickname
  return host ? '正在串门 · ' + host + '的小屋' : '正在串门'
})
const badgeLabel = computed(() => room.value?.badgeCode ? badgeLabels[room.value.badgeCode] : undefined)
const displayedFurniture = computed(() => furnitureDraft.value ?? furniture.value)
const cabinet = computed(() => Object.entries(furnitureItems).map(([itemCode, name]) => {
  const placements = furniture.value?.placements.filter(placement => placement.itemCode === itemCode) ?? []
  const quantity = props.inventory.find(item => item.itemCode === itemCode)?.quantity ?? 0
  return { itemCode, name, placements, quantity, stored: Math.max(0, quantity - placements.length) }
}))
const draftConflict = computed(() => Boolean(furnitureDraft.value && furniture.value
  && furnitureDraft.value.revision !== furniture.value.revision))
const draftChanged = computed(() => Boolean(furnitureDraft.value && furniture.value && Object.keys(furnitureSlots).some(slot =>
  furnitureDraft.value?.placements.find(entry => entry.slot === slot)?.itemCode
    !== furniture.value?.placements.find(entry => entry.slot === slot)?.itemCode)))

let active = true
let generation = 0
let retries = 0
let socket: WebSocket | undefined
let retryTimer: number | undefined
let heartbeatTimer: number | undefined
let friendsGeneration = 0
let notesGeneration = 0
let returnedFromClosedRoom = false

function explanation(error: unknown) {
  return error instanceof ApiError ? error.message : '连接没有完成，请重试'
}

async function updateFriends() {
  const attempt = ++friendsGeneration
  const next = await accountApi.friends()
  if (active && attempt === friendsGeneration) friends.value = next
}

async function refreshUnreadNotes() {
  const attempt = ++notesGeneration
  try {
    const result = await accountApi.guestbookUnread(props.account.userId)
    if (active && attempt === notesGeneration) unreadNotes.value = result.count
  } catch {
    // Retain the most recent count until the session reconnects.
  }
}

function refreshUnread() {
  void updateFriends().catch(() => undefined)
  void refreshUnreadNotes()
}

async function showOwnGuestbook() {
  if (!ownRoom.value) await enterRoom(props.account.userId)
  await nextTick()
  ownGuestbook.value?.openGuestbook()
}

function showTeamInvitations() {
  void teamPanel.value?.openInbox()
}

defineExpose({ unreadNotes, incomingCount, incomingCooperation, showOwnGuestbook, showTeamInvitations, visitContext, returnHome })

async function requestFriend() {
  if (!username.value || busy.value) return
  busy.value = true
  socialMessage.value = ''
  try {
    const result = await accountApi.requestFriend(username.value)
    socialMessage.value = result.status === 'accepted' ? '你们已是好友'
      : result.status === 'incoming' ? '对方已向你发出申请' : '好友申请已发送'
    username.value = ''
    await updateFriends()
  } catch (error) {
    socialMessage.value = explanation(error)
  } finally {
    busy.value = false
  }
}

async function acceptFriend(friend: Friend) {
  busy.value = true
  socialMessage.value = ''
  try {
    await accountApi.acceptFriend(friend.userId)
    await updateFriends()
  } catch (error) {
    socialMessage.value = explanation(error)
  } finally {
    busy.value = false
  }
}

async function refreshFriends() {
  if (busy.value) return
  busy.value = true
  socialMessage.value = ''
  try {
    await updateFriends()
  } catch (error) {
    socialMessage.value = explanation(error)
  } finally {
    busy.value = false
  }
}

function stopConnection() {
  window.clearTimeout(retryTimer)
  window.clearInterval(heartbeatTimer)
  const previous = socket
  socket = undefined
  previous?.close()
}

async function enterRoom(id: string) {
  if (id !== props.account.userId) returnedFromClosedRoom = false
  const attempt = ++generation
  stopConnection()
  room.value = undefined
  furniture.value = undefined
  furnitureDraft.value = undefined
  presetName.value = ''
  furnitureError.value = ''
  savingFurniture.value = false
  joining.value = true
  roomMessage.value = ''
  activity.value = ''
  members.value = []
  messages.value = []
  if (roomIntent.value !== id) draft.value = ''
  roomIntent.value = id
  readChatMute()
  retries = 0
  status.value = '连接中'
  try {
    const next = await accountApi.room(id)
    if (active && attempt === generation) {
      room.value = next
      if (next.settings && ownRoom.value) emit('homeSettings', next.settings)
      if (navigator.onLine) connect(next.roomId, attempt)
      else status.value = '网络已断开'
    }
  } catch (error) {
    if (active && attempt === generation) {
      if (id !== props.account.userId && error instanceof ApiError && error.status === 404) {
        returnFromVisit()
      } else {
        roomMessage.value = explanation(error)
      }
    }
  } finally {
    if (active && attempt === generation) joining.value = false
  }
}

async function visitFriend(id: string) {
  await enterRoom(id)
  if (active && room.value?.roomId === id) {
    await nextTick()
    roomHeading.value?.focus()
  }
}

async function returnHome() {
  if (joining.value) return
  await visitFriend(props.account.userId)
}

function connect(id: string, attempt: number) {
  const url = new URL('/api/v1/live', location.href)
  url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
  url.searchParams.set('roomId', id)
  url.searchParams.set('accountId', props.account.userId)
  const current = new WebSocket(url)
  socket = current
  current.addEventListener('open', () => {
    if (socket !== current) return
    heartbeatTimer = window.setInterval(() => {
      if (current.readyState === WebSocket.OPEN) current.send(JSON.stringify({ type: 'ping' }))
    }, 25000)
  })
  current.addEventListener('message', ({ data }) => {
    if (socket === current && typeof data === 'string') handleEvent(JSON.parse(data) as RoomEvent)
  })
  current.addEventListener('close', ({ code }) => {
    if (!active || socket !== current || attempt !== generation) return
    socket = undefined
    window.clearInterval(heartbeatTimer)
    if (code === 4003 && id !== props.account.userId) {
      returnFromVisit()
      return
    }
    if (code === 1008) {
      status.value = '访问已结束'
      roomMessage.value = '请检查账号会话或重新进入小屋'
      return
    }

    status.value = '正在重连'
    const delay = Math.min(1000 * 2 ** retries++, 10000)
    retryTimer = window.setTimeout(() => {
      if (active && attempt === generation) void reconnect(id, attempt)
    }, delay)
  })
}

async function reconnect(id: string, attempt: number) {
  try {
    await accountApi.room(id)
  } catch (error) {
    if (active && attempt === generation && error instanceof ApiError && [401, 404].includes(error.status)) {
      if (error.status === 404 && id !== props.account.userId) {
        returnFromVisit()
        return
      }
      status.value = '访问已结束'
      roomMessage.value = explanation(error)
      return
    }
  }
  if (active && attempt === generation) connect(id, attempt)
}

function returnFromVisit() {
  void refreshFriends()
  returnedFromClosedRoom = true
  socialMessage.value = '好友的小屋已关闭串门，正在返回自己的小屋'
  void enterRoom(props.account.userId)
}

function handleEvent(event: RoomEvent) {
  switch (event.type) {
    case 'room.snapshot':
      room.value = event.payload.room
      if (event.payload.room.settings && ownRoom.value) emit('homeSettings', event.payload.room.settings)
      applyFurniture(event.payload.furniture)
      members.value = event.payload.members
      messages.value = event.payload.messages
      visitRevision.value += 1
      guestbookRevision.value += 1
      retries = 0
      status.value = '已连接'
      roomMessage.value = ''
      if (returnedFromClosedRoom && ownRoom.value) {
        returnedFromClosedRoom = false
        socialMessage.value = '好友的小屋已关闭串门，已返回自己的小屋'
      }
      refreshUnread()
      teamPanel.value?.syncInbox()
      break
    case 'room.furniture_changed':
      applyFurniture(event.payload)
      break
    case 'room.member_presence_changed':
      members.value = event.payload.members
      visitRevision.value += 1
      break
    case 'room.guestbook_changed':
      guestbookRevision.value += 1
      void refreshUnreadNotes()
      break
    case 'friends.changed':
      void updateFriends().catch(() => undefined)
      break
    case 'team-care.changed':
      teamPanel.value?.syncInbox()
      break
    case 'room.badge_changed':
      applyBadge(event.payload)
      break
    case 'room.settings_changed':
      applyRoomSettings(event.payload)
      break
    case 'chat.message_created':
      if (!messages.value.some(message => message.id === event.payload.id)) {
        messages.value = [...messages.value.slice(-29), event.payload]
      }
      break
    case 'room.pet_action': {
      const actor = members.value.find(member => member.userId === event.senderId)?.nickname
        ?? (room.value?.ownerId === event.senderId ? room.value.ownerNickname : '房间里的玩家')
      activity.value = actor + ' ' + actionLabels[event.payload.action]
      break
    }
    case 'error':
      roomMessage.value = '消息未发送，请检查内容'
      break
  }
}

function applyBadge(badge: { code: string | null; revision: number }) {
  if (room.value && badge.revision >= (room.value.badgeRevision ?? 0)) {
    room.value = { ...room.value, badgeCode: badge.code, badgeRevision: badge.revision }
  }
}

function applyFurniture(layout: FurnitureLayout) {
  if (furniture.value && layout.revision < furniture.value.revision) return
  furniture.value = layout
  if (ownRoom.value) emit('homeFurniture', layout)
}

function applyRoomSettings(settings: RoomSettings) {
  if (!room.value || settings.revision < (room.value.settings?.revision ?? 0)) return
  room.value = { ...room.value, settings }
  if (ownRoom.value) emit('homeSettings', settings)
}

function placedAt(slot: FurnitureSlot) {
  return displayedFurniture.value?.placements.find(entry => entry.slot === slot)?.itemCode ?? ''
}

function canPlace(itemCode: FurnitureItem, slot: FurnitureSlot) {
  const owned = props.inventory.find(item => item.itemCode === itemCode)?.quantity ?? 0
  const used = displayedFurniture.value?.placements.filter(entry => entry.slot !== slot && entry.itemCode === itemCode).length ?? 0
  return owned > used || placedAt(slot) === itemCode
}

function placeFurniture(slot: FurnitureSlot, event: Event) {
  const select = event.currentTarget as HTMLSelectElement
  const choice = select.value
  const original = placedAt(slot)
  select.value = original
  const layout = displayedFurniture.value
  if (!ownRoom.value || !room.value || !layout || savingFurniture.value || draftConflict.value) return
  const placements = layout.placements.filter(entry => entry.slot !== slot)
  if (choice.startsWith('move:')) {
    const target = choice.slice(5) as FurnitureSlot
    if (!original || target === slot || !Object.hasOwn(furnitureSlots, target) || placedAt(target)) return
    placements.push({ slot: target, itemCode: original })
  } else if (choice && Object.hasOwn(furnitureItems, choice)) {
    placements.push({ slot, itemCode: choice as FurnitureItem })
  }
  const proposed = { revision: layout.revision, placements }
  if (furnitureDraft.value) furnitureDraft.value = proposed
  else void saveFurniture(proposed)
}

function startPreview() {
  if (!savingFurniture.value && furniture.value) {
    furnitureError.value = ''
    furnitureDraft.value = { ...furniture.value }
  }
}

function previewPreset(preset: FurniturePreset) {
  if (!ownRoom.value || !furniture.value || furnitureDraft.value || savingFurniture.value) return
  furnitureError.value = ''
  presetName.value = preset.name
  furnitureDraft.value = { revision: furniture.value.revision, placements: preset.placements }
}

function storeFurniture(slot: FurnitureSlot) {
  const layout = furniture.value
  if (!layout || furnitureDraft.value) return
  void saveFurniture({ revision: layout.revision, placements: layout.placements.filter(entry => entry.slot !== slot) })
}

function cancelPreview() {
  furnitureDraft.value = undefined
  presetName.value = ''
  furnitureError.value = ''
}

async function saveFurniture(layout: FurnitureLayout) {
  if (!ownRoom.value || !room.value || savingFurniture.value || draftConflict.value) return
  const id = room.value.roomId
  const attempt = generation
  furnitureError.value = ''
  savingFurniture.value = true
  try {
    const saved = await accountApi.saveFurniture(id, layout)
    if (active && attempt === generation) {
      furnitureDraft.value = undefined
      presetName.value = ''
      applyFurniture(saved)
    }
  } catch (error) {
    if (!active || attempt !== generation) return
    furnitureError.value = explanation(error)
    try {
      const latest = await accountApi.furniture(id)
      if (active && attempt === generation) applyFurniture(latest)
    } catch {
      // The WebSocket snapshot will refresh the layout when the connection returns.
    }
  } finally {
    if (active && attempt === generation) savingFurniture.value = false
  }
}

function sendChat() {
  const content = draft.value.trim()
  if (!content || socket?.readyState !== WebSocket.OPEN || status.value !== '已连接') return
  roomMessage.value = ''
  socket.send(JSON.stringify({ type: 'chat.send', content }))
  draft.value = ''
}

function chatMuteKey() {
  return `pet-reborn:room-chat-muted:${props.account.userId}:${roomIntent.value}`
}

function readChatMute() {
  try {
    chatMuted.value = Boolean(roomIntent.value && localStorage.getItem(chatMuteKey()) === 'true')
  } catch {
    chatMuted.value = false
  }
}

function toggleChatMute() {
  chatMuted.value = !chatMuted.value
  try {
    if (chatMuted.value) localStorage.setItem(chatMuteKey(), 'true')
    else localStorage.removeItem(chatMuteKey())
  } catch {
    // The current tab can still hide its messages.
  }
}

function syncChatMute(event: StorageEvent) {
  if (event.key === chatMuteKey() || event.key === null) readChatMute()
}

function handleNetworkChange() {
  const id = roomIntent.value
  if (!id) return
  if (!navigator.onLine) {
    stopConnection()
    status.value = '网络已断开'
    return
  }
  if (status.value === '网络已断开') reconnectCurrentRoom()
}

function reconnectCurrentRoom() {
  const id = roomIntent.value
  if (!navigator.onLine || !id || joining.value) return
  if (!room.value) {
    void enterRoom(id)
    return
  }
  stopConnection()
  status.value = '正在重连'
  void reconnect(id, ++generation)
}

onMounted(() => {
  void refreshFriends()
  void refreshUnreadNotes()
  void enterRoom(props.account.userId)
  window.addEventListener('focus', refreshUnread)
  window.addEventListener('online', refreshUnread)
  window.addEventListener('online', handleNetworkChange)
  window.addEventListener('offline', handleNetworkChange)
  window.addEventListener('storage', syncChatMute)
})
onUnmounted(() => {
  active = false
  generation += 1
  stopConnection()
  window.removeEventListener('focus', refreshUnread)
  window.removeEventListener('online', refreshUnread)
  window.removeEventListener('online', handleNetworkChange)
  window.removeEventListener('offline', handleNetworkChange)
  window.removeEventListener('storage', syncChatMute)
})
</script>

<template>
  <section id="pet-social" class="social" aria-label="好友与小屋联机" tabindex="-1">
    <header class="section-heading">
      <h2>好友与串门</h2>
      <button type="button" :disabled="busy" @click="refreshFriends">刷新好友</button>
    </header>
    <nav v-if="incomingCount || unreadNotes || incomingCooperation" aria-label="好友与小屋未读" class="social-unread">
      <a v-if="incomingCount" href="#pet-friend-list">好友申请 · {{ incomingCount }} 待处理</a>
      <button v-if="incomingCooperation" type="button" @click="showTeamInvitations">合作邀请 · {{ incomingCooperation }} 待处理</button>
      <button v-if="unreadNotes" type="button" :disabled="joining" @click="showOwnGuestbook">小屋留言 · {{ unreadNotes }} 未读</button>
    </nav>
    <form class="inline-form" @submit.prevent="requestFriend">
      <label>好友用户名 <input v-model.trim="username" required maxlength="32" /></label>
      <button type="submit" :disabled="busy || !username">发送申请</button>
    </form>
    <p v-if="socialMessage" role="status">{{ socialMessage }}</p>
    <ul v-if="friends.length" id="pet-friend-list" class="friends" tabindex="-1">
      <li v-for="friend in orderedFriends" :key="friend.userId">
        <span>{{ friend.nickname }} <small>{{ friendLabels[friend.status] }}</small></span>
        <button v-if="friend.status === 'incoming'" type="button" :disabled="busy" @click="acceptFriend(friend)">接受</button>
        <button v-if="friend.roomId" type="button" :disabled="joining" @click="visitFriend(friend.roomId)">去串门</button>
        <small v-else-if="friend.status === 'accepted'">暂未开放串门</small>
      </li>
    </ul>
    <p v-else>还没有好友，输入用户名发送申请。</p>

    <GiftPanel :user-id="account.userId" :friends="friends" :inventory="inventory" :inventory-revision="inventoryRevision"
      :disabled="giftDisabled" @sending="emit('gifting', $event)" @inventory-updated="emit('giftInventory', $event)" />
    <TeamCarePanel ref="teamPanel" :user-id="account.userId" :friends="friends" :care-revision="careRevision" :activity-revision="activityRevision"
      @rewarded="emit('rewarded')" />

    <div id="pet-live-room" class="live-room" tabindex="-1">
      <header class="section-heading">
        <h3 ref="roomHeading" tabindex="-1">{{ visitContext || (ownRoom ? '我的小屋 · ' + room?.ownerNickname : '连接小屋') }}</h3>
        <button v-if="room?.ownerId !== account.userId" type="button" :disabled="joining" @click="returnHome">
          回我的小屋
        </button>
      </header>
      <p v-if="room" aria-label="房间连接状态">{{ status }}</p>
      <button v-if="roomIntent && !joining && status !== '已连接'" type="button" @click="reconnectCurrentRoom">重新连接小屋</button>
      <p v-if="badgeLabel" class="displayed-badge" aria-label="小屋展示徽章">{{ badgeLabel }}</p>
      <p v-if="roomMessage" role="alert">{{ roomMessage }}</p>
      <div v-if="room">
        <RoomLook class="room-preview" :settings="room.settings">
          <RoomFurniture :layout="displayedFurniture" />
        </RoomLook>
        <fieldset v-if="ownRoom && furniture" class="furniture-editor" :disabled="savingFurniture">
          <legend>布置小屋</legend>
          <p v-if="presetName" class="preset-preview" role="status">正在预览「{{ presetName }}」</p>
          <label v-for="(label, slot) in furnitureSlots" :key="slot">
            {{ label }}
            <select :value="placedAt(slot)" :disabled="draftConflict" @change="placeFurniture(slot, $event)">
              <option value="">留空</option>
              <option v-for="(name, itemCode) in furnitureItems" :key="itemCode" :value="itemCode"
                :disabled="!canPlace(itemCode, slot)">{{ name }}</option>
              <template v-if="placedAt(slot)">
                <option v-for="(targetLabel, target) in furnitureSlots" :key="target" :value="'move:' + target"
                  :disabled="Boolean(placedAt(target))">移到{{ targetLabel }}</option>
              </template>
            </select>
          </label>
          <button v-if="!furnitureDraft" type="button" @click="startPreview">预览布置</button>
          <template v-else>
            <button type="button" :disabled="draftConflict || (!draftChanged && !presetName)" @click="saveFurniture(furnitureDraft)">
              {{ presetName ? '套用方案' : '保存布置' }}
            </button>
            <button type="button" @click="cancelPreview">取消预览</button>
          </template>
        </fieldset>
        <p v-if="draftConflict" role="alert">小屋布置已在其他页面更新。取消当前预览后，可从最新布置重新编辑。</p>
        <p v-if="furnitureError" role="alert">{{ furnitureError }}</p>
        <FurniturePresets v-if="ownRoom && displayedFurniture" :key="room.roomId" :room-id="room.roomId" :user-id="account.userId"
          :layout="displayedFurniture" :previewing="Boolean(furnitureDraft)" :disabled="savingFurniture || draftConflict" @preview="previewPreset" />
        <details v-if="ownRoom && furniture" class="furniture-cabinet">
          <summary>家具收纳</summary>
          <ul aria-label="家具收纳清单">
            <li v-for="item in cabinet" :key="item.itemCode">
              <span>{{ item.name }} · 拥有 {{ item.quantity }} · 收纳 {{ item.stored }}</span>
              <button v-for="placement in item.placements" :key="placement.slot" type="button"
                :disabled="savingFurniture || Boolean(furnitureDraft)" @click="storeFurniture(placement.slot)">
                收起{{ furnitureSlots[placement.slot] }}的{{ item.name }}
              </button>
            </li>
          </ul>
        </details>
        <RoomSettingsPanel v-if="ownRoom && room.settings" :key="room.roomId" :room-id="room.roomId"
          :settings="room.settings" @updated="applyRoomSettings" />
        <RoomBadgePanel v-if="ownRoom" :key="room.roomId" :room-id="room.roomId" :selected="room.badgeCode"
          :wallet-revision="walletRevision" @selected="applyBadge" />
        <p aria-label="在线成员">在线 · {{ members.map(member => member.nickname).join('、') || '等待连接' }}</p>
        <p v-if="activity" aria-label="房间动作" aria-live="polite">{{ activity }}</p>
        <button type="button" :aria-pressed="chatMuted" @click="toggleChatMute">{{ chatMuted ? '取消聊天静音' : '静音当前小屋聊天' }}</button>
        <p v-if="chatMuted" role="status">当前小屋聊天已静音，取消后可查看记录。</p>
        <ol v-else class="chat-log" aria-label="聊天记录" aria-live="polite">
          <li v-for="entry in messages" :key="entry.id"><strong>{{ entry.nickname }}</strong> {{ entry.content }}</li>
        </ol>
        <form class="inline-form" @submit.prevent="sendChat">
          <label>房间聊天 <input v-model="draft" :disabled="status !== '已连接'" maxlength="280" /></label>
          <button type="submit" :disabled="status !== '已连接' || !draft.trim()">发送</button>
        </form>
        <RecentVisits v-if="ownRoom" :key="room.roomId" :room-id="room.roomId" :visit-revision="visitRevision" @visit="visitFriend" />
        <GuestbookPanel ref="ownGuestbook" :key="room.roomId" :room-id="room.roomId" :is-owner="ownRoom" :revision="guestbookRevision" />
      </div>
    </div>
  </section>
</template>

<style scoped>
.social {
  padding: 16px 20px;
  border-block-start: 2px solid #51475b;
}
.section-heading,
.inline-form,
.friends li {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 12px;
}
.section-heading h2,
.section-heading h3 {
  margin: 0;
  font-size: 1rem;
}
.section-heading button {
  margin-inline-start: auto;
}
.social-unread { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; margin-block: 8px; }
.inline-form,
.live-room {
  margin-top: 12px;
}
.room-preview {
  position: relative;
  max-width: 480px;
}
.displayed-badge {
  width: fit-content;
  padding: 3px 9px;
  border: 1px solid #a57944;
  background: #ffe0a7;
  color: #563f51;
  font-weight: 700;
}
.furniture-editor {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  margin: 12px 0 0;
  border: 1px solid #ad987f;
}
.furniture-editor select {
  font: inherit;
  min-height: 30px;
}
.preset-preview { flex-basis: 100%; margin: 0; }
.furniture-cabinet { margin-block: 12px; }
.furniture-cabinet ul { list-style: none; padding: 0; margin-block: 8px; }
.furniture-cabinet li { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; }
.furniture-cabinet li + li { margin-block-start: 6px; }
.friends,
.chat-log {
  padding-inline-start: 1.2rem;
}
.friends li + li,
.chat-log li + li {
  margin-block-start: 6px;
}
.friends small {
  color: #66566c;
}
.live-room {
  border: 1px solid #ad987f;
  padding: 12px;
  background: #f9eacb;
}
.chat-log {
  max-height: 12rem;
  overflow-y: auto;
  overflow-wrap: anywhere;
}
.chat-log:empty {
  display: none;
}
button,
input {
  font: inherit;
  min-height: 30px;
}
input {
  width: min(200px, 100%);
}
</style>

