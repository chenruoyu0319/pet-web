<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { accountApi, ApiError, keepPending, type Friend, type TeamCareGoal } from './account-api'
import { pendingOperation } from './pending-operation'

const props = defineProps<{ userId: string; friends: Friend[]; careRevision: number; activityRevision: number }>()
const emit = defineEmits<{ rewarded: [] }>()
const open = ref(false)
const chosen = ref('')
const kind = ref<'care' | 'outing'>('care')
const goals = ref<TeamCareGoal[]>()
const invitations = ref<TeamCareGoal[]>()
const section = ref<HTMLDetailsElement>()
const incomingCount = computed(() => invitations.value?.length ?? 0)
const visibleGoals = computed(() => {
  if (!invitations.value) return goals.value ?? []
  const ids = new Set(invitations.value.map(goal => goal.id))
  return [
    ...invitations.value,
    ...(goals.value ?? []).filter(goal => !ids.has(goal.id) && (goal.status !== 'pending' || goal.initiatedByMe)),
  ]
})
const busy = ref(false)
const error = ref('')
const receipt = pendingOperation<{ friendId: string; requestId: string; kind: 'care' | 'outing' }>(props.userId, 'team-invite')
const pendingInvite = ref(receipt.read())
const friends = computed(() => props.friends.filter(friend => friend.status === 'accepted'))
const labels = { feed: '喂食', clean: '清洁', play: '玩耍', study: '学习', travel: '旅行' }
const statusLabels = { pending: '等待回应', active: '照料中', completed: '已完成', declined: '邀请已拒绝', expired: '已到期' }
const goalLabels = { care: '一起照料', outing: '结伴游学' }
const time = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Shanghai' })
let disposed = false
let timer: number | undefined
let invitationRequest = 0
let refreshQueued = false

async function refreshInvitations() {
  const attempt = ++invitationRequest
  try {
    const current = await accountApi.teamInvitations()
    if (!disposed && attempt === invitationRequest) invitations.value = current
  } catch { /* Keep the most recent results until connectivity returns. */ }
}

async function perform(action?: () => Promise<TeamCareGoal>, reward = false) {
  if (disposed) return
  if (busy.value) {
    if (!action) refreshQueued = true
    return
  }
  busy.value = true
  error.value = ''
  try {
    if (action) {
      const result = await action()
      if (disposed) return
      goals.value = [result, ...(goals.value ?? []).filter(goal => goal.id !== result.id)]
      if (invitations.value && result.status !== 'pending') {
        invitations.value = invitations.value.filter(goal => goal.id !== result.id)
      }
      void refreshInvitations()
      if (reward) emit('rewarded')
    } else {
      const result = await accountApi.teamCare()
      if (!disposed) goals.value = result
    }
  } catch (failure) {
    if (!disposed) error.value = failure instanceof ApiError ? failure.message : '暂时无法更新好友合作'
  } finally {
    if (!disposed) {
      busy.value = false
      if (refreshQueued) {
        refreshQueued = false
        void perform()
      }
    }
  }
}

function invite() {
  if (!pendingInvite.value && !chosen.value) return
  void perform(async () => {
    const request = pendingInvite.value ?? { friendId: chosen.value, requestId: crypto.randomUUID(), kind: kind.value }
    pendingInvite.value = request
    receipt.write(request)
    try {
      const result = await accountApi.inviteTeamCare(request.friendId, request.requestId, request.kind)
      pendingInvite.value = undefined
      receipt.write()
      return result
    } catch (failure) {
      if (!keepPending(failure)) {
        pendingInvite.value = undefined
        receipt.write()
      }
      throw failure
    }
  })
}

function toggle(event: Event) {
  open.value = (event.currentTarget as HTMLDetailsElement).open
  if (open.value) syncInbox()
}

function refreshIfOpen() {
  if (open.value) void perform()
}

function syncInbox() {
  void refreshInvitations()
  refreshIfOpen()
}

async function openInbox() {
  if (!section.value) return
  section.value.open = true
  await nextTick()
  const target = section.value?.querySelector<HTMLElement>('[data-team-incoming]') ?? section.value?.querySelector('summary')
  target?.focus({ preventScroll: true })
  target?.scrollIntoView({ block: 'center' })
}

defineExpose({ incomingCount, syncInbox, openInbox })

watch(() => [props.careRevision, props.activityRevision], refreshIfOpen)
onMounted(() => {
  syncInbox()
  window.addEventListener('focus', syncInbox)
  window.addEventListener('online', syncInbox)
  timer = window.setInterval(() => {
    if (!document.hidden && navigator.onLine) syncInbox()
  }, 15000)
})
onUnmounted(() => {
  disposed = true
  window.clearInterval(timer)
  window.removeEventListener('focus', syncInbox)
  window.removeEventListener('online', syncInbox)
})
</script>

<template>
  <details ref="section" class="team-care" @toggle="toggle">
    <summary>好友共同目标</summary>
    <p>接受后双方各自完成任务，再分别领取 4 元宝。新合作在邀请后 48 小时到期。</p>
    <button type="button" :disabled="busy" @click="perform()">刷新合作</button>
    <p v-if="error" role="alert">{{ error }}</p>
    <form v-if="friends.length" @submit.prevent="invite">
      <label>合作好友
        <select v-model="chosen" :disabled="busy || Boolean(pendingInvite)">
          <option value="">选择好友</option>
          <option v-for="friend in friends" :key="friend.userId" :value="friend.userId">{{ friend.nickname }}</option>
        </select>
      </label>
      <label>合作目标 <select v-model="kind" :disabled="busy || Boolean(pendingInvite)">
        <option value="care">一起照料</option>
        <option value="outing">结伴游学</option>
      </select></label>
      <p>{{ kind === 'outing' ? '每人完成并领取一次学习和一次旅行。' : '每人完成一次喂食、清洁和玩耍。' }}</p>
      <button type="submit" :disabled="busy || (!pendingInvite && !chosen)">{{ pendingInvite ? '重试邀请' : '邀请合作' }}</button>
    </form>
    <ul v-if="visibleGoals.length" aria-label="合作进度" class="team-goals">
      <li v-for="goal in visibleGoals" :key="goal.id"
        :tabindex="goal.status === 'pending' && !goal.initiatedByMe ? -1 : undefined"
        :data-team-incoming="goal.status === 'pending' && !goal.initiatedByMe ? '' : undefined">
        <strong>{{ goal.friend.nickname }} · {{ goal.kind === 'outing' && goal.status === 'active' ? '游学中' : statusLabels[goal.status] }} · {{ goalLabels[goal.kind ?? 'care'] }}</strong>
        <p v-if="goal.expiresAt && (goal.status === 'pending' || goal.status === 'active')">截止 {{ time.format(new Date(goal.expiresAt)) }}</p>
        <template v-if="goal.status === 'pending' && !goal.initiatedByMe">
          <button type="button" :disabled="busy" @click="perform(() => accountApi.answerTeamCare(goal.id, true))">接受合作</button>
          <button type="button" :disabled="busy" @click="perform(() => accountApi.answerTeamCare(goal.id, false))">拒绝合作</button>
        </template>
        <template v-if="goal.status === 'active' || goal.status === 'completed'">
          <p>我 {{ goal.mine.completed.length }}/{{ goal.actions.length }} · {{ goal.mine.completed.map(action => labels[action]).join('、') || (goal.kind === 'outing' ? '待游学' : '待照料') }}</p>
          <p>好友 {{ goal.friend.completed.length }}/{{ goal.actions.length }} · {{ goal.friend.completed.map(action => labels[action]).join('、') || (goal.kind === 'outing' ? '待游学' : '待照料') }}</p>
          <p v-if="goal.mine.claimed">已领取合作奖励</p>
          <button v-else type="button" :disabled="busy || !goal.canClaim" @click="perform(() => accountApi.claimTeamCare(goal.id), true)">领取合作奖励</button>
        </template>
      </li>
    </ul>
  </details>
</template>

<style scoped>
.team-care { margin-block-start: 12px; }
summary { cursor: pointer; }
p { margin-block: 6px; }
form { display: flex; flex-wrap: wrap; gap: 8px; margin-block: 8px; align-items: center; }
button, select { min-height: 32px; font: inherit; }
.team-goals { padding-inline-start: 1.2rem; }
.team-goals li { margin-block: 8px; }
</style>
