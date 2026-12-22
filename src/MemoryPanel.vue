<script setup lang="ts">
import { onUnmounted, ref } from 'vue'
import { accountApi, ApiError, keepPending, type MemoryFlip, type MemoryHistory, type MemoryRecord, type MemoryView } from './account-api'
import { LocalMemory, memorySymbols } from './local-memory'

const props = defineProps<{ userId?: string }>()
const emit = defineEmits<{ rewarded: [] }>()
const game = ref<MemoryView>()
const history = ref<MemoryHistory>()
const board = ref<HTMLElement>()
const details = ref<HTMLDetailsElement>()
const focused = ref(0)
const busy = ref(false)
const error = ref('')
const time = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Shanghai' })
const guestKey = 'pet-reborn:memory-history:v1'
const pendingKey = props.userId ? 'pet-reborn:memory-flip:' + props.userId : undefined
const pending = ref<{ gameId: string } & MemoryFlip>()
let local: LocalMemory | undefined
let startId: string | undefined
let disposed = false
let historyOpen = false
let guestRecords: MemoryRecord[] = []

function readSaved() {
  try {
    if (pendingKey) {
      const candidate = JSON.parse(sessionStorage.getItem(pendingKey) ?? 'null') as typeof pending.value | null
      if (candidate && typeof candidate.gameId === 'string' && typeof candidate.requestId === 'string'
        && Number.isInteger(candidate.card) && Number.isInteger(candidate.revision)) pending.value = candidate
    } else {
      const existing: unknown = JSON.parse(localStorage.getItem(guestKey) ?? '[]')
      if (Array.isArray(existing)) guestRecords = existing.filter((entry): entry is MemoryRecord => Boolean(entry)
        && typeof entry.id === 'string' && Number.isInteger(entry.moves) && Number.isFinite(entry.elapsedMs)
        && Number.isFinite(Date.parse(entry.completedAt))).slice(0, 20)
    }
  } catch {
    // Invalid or unavailable browser storage does not prevent a new game.
  }
}

function writePending(next: typeof pending.value) {
  pending.value = next
  if (!pendingKey) return
  try {
    if (next) sessionStorage.setItem(pendingKey, JSON.stringify(next))
    else sessionStorage.removeItem(pendingKey)
  } catch {
    // The server still retains the currently visible game and any applied flip.
  }
}

readSaved()

async function perform(task: () => Promise<void>) {
  if (busy.value || disposed) return
  busy.value = true
  error.value = ''
  try { await task() }
  catch (failure) { if (!disposed) error.value = failure instanceof ApiError ? failure.message : '暂时无法更新配对游戏' }
  finally { if (!disposed) busy.value = false }
}

function apply(next?: MemoryView, notify = false) {
  if (disposed) return
  const previous = game.value
  if (previous && next?.id === previous.id && next.revision < previous.revision) return
  game.value = next
  if (next?.id !== previous?.id) focused.value = 0
  if (notify && next?.status === 'completed' && previous?.status !== 'completed') {
    if (props.userId) {
      if (next.reward) emit('rewarded')
    } else {
      guestRecords = [{ id: next.id, moves: next.moves, elapsedMs: next.elapsedMs ?? 0, reward: 0,
        completedAt: new Date().toISOString() }, ...guestRecords].slice(0, 20)
      try { localStorage.setItem(guestKey, JSON.stringify(guestRecords)) } catch { /* history is still available in this page */ }
    }
    if (historyOpen) void loadHistory()
  }
}

async function readCurrent() {
  const result = await accountApi.memory()
  if (disposed) return
  apply(result.game ?? undefined)
  if (pending.value && pending.value.gameId !== result.game?.id) writePending(undefined)
}

function toggle(event: Event) {
  if ((event.currentTarget as HTMLDetailsElement).open && props.userId) void perform(readCurrent)
}

function start() {
  return perform(async () => {
    if (props.userId) {
      startId ??= crypto.randomUUID()
      const next = await accountApi.startMemory(startId)
      startId = undefined
      apply(next)
    } else {
      local = new LocalMemory()
      apply(local.view())
    }
  })
}

function canFlip(index: number) {
  const current = game.value
  const card = current?.cards[index]
  if (!current || !card || current.status !== 'playing' || card.matched || busy.value || pending.value) return false
  const exposed = current.cards.filter(card => !card.matched && card.symbol !== null).length
  return exposed !== 1 || card.symbol === null
}

function flip(index?: number) {
  if (index !== undefined && !canFlip(index)) return
  void perform(async () => {
    const current = game.value
    if (!current) return
    if (!props.userId) {
      if (index !== undefined && local) apply(local.flip(index), true)
      return
    }
    if (!pending.value && index === undefined) return
    const request = pending.value ?? { gameId: current.id, requestId: crypto.randomUUID(), card: index!, revision: current.revision }
    writePending(request)
    try {
      const next = await accountApi.flipMemory(request.gameId, request)
      if (!disposed) {
        writePending(undefined)
        apply(next, true)
      }
    } catch (failure) {
      if (disposed) return
      if (failure instanceof ApiError && !keepPending(failure)) {
        writePending(undefined)
        if (failure.code === 'MEMORY_CHANGED' || failure.code === 'MEMORY_NOT_FOUND') await readCurrent()
      }
      throw failure
    }
  })
}

function end() {
  const current = game.value
  if (!current || pending.value) return
  void perform(async () => {
    if (props.userId) apply(await accountApi.endMemory(current.id))
    else if (local) apply(local.end())
  })
}

function navigate(event: KeyboardEvent, index: number) {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    if (!event.repeat) flip(index)
    return
  }
  const count = game.value?.cards.length ?? 0
  if (!count) return
  const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 }[event.key]
  if (step === undefined && event.key !== 'Home' && event.key !== 'End') return
  event.preventDefault()
  focused.value = event.key === 'Home' ? 0 : event.key === 'End' ? count - 1 : (index + (step ?? 0) + count) % count
  board.value?.querySelectorAll<HTMLButtonElement>('button')[focused.value]?.focus()
}

async function loadHistory() {
  try {
    const next = props.userId ? await accountApi.memoryHistory() : {
      recent: guestRecords, best: [...guestRecords].sort((a, b) => a.moves - b.moves || a.elapsedMs - b.elapsedMs)[0] ?? null,
    }
    if (!disposed) history.value = next
  } catch (failure) {
    if (!disposed) error.value = failure instanceof ApiError ? failure.message : '暂时无法读取游戏记录'
  }
}

function historyToggle(event: Event) {
  historyOpen = (event.currentTarget as HTMLDetailsElement).open
  if (historyOpen) void loadHistory()
}

function openPanel() {
  if (!details.value) return
  details.value.open = true
  const summary = details.value.querySelector('summary')
  summary?.focus({ preventScroll: true })
  summary?.scrollIntoView({ block: 'nearest' })
}

defineExpose({ openPanel })

onUnmounted(() => { disposed = true })
</script>

<template>
  <details ref="details" class="memory-panel" @toggle="toggle">
    <summary>记忆配对</summary>
    <p>翻开两张牌，找出六对相同图案。用方向键可以在牌之间移动。</p>
    <p v-if="error" role="alert">{{ error }}</p>
    <button v-if="pending" type="button" :disabled="busy" @click="flip()">确认上次翻牌</button>
    <button v-if="!game || game.status !== 'playing'" type="button" :disabled="busy || Boolean(pending)" @click="start">
      {{ game ? '再玩一局' : '开始配对' }}
    </button>
    <template v-if="game">
      <p v-if="game.status === 'completed'" role="status" aria-label="配对结果">配对完成，用了 {{ game.moves }} 次尝试<span v-if="game.reward">，获得 {{ game.reward }} 元宝</span>。</p>
      <p v-else-if="game.status === 'ended'" role="status">这一局已结束。</p>
      <template v-else>
        <p>已配对 {{ game.cards.filter(card => card.matched).length / 2 }} / 6 · 已尝试 {{ game.moves }} 次</p>
        <div ref="board" class="memory-board" role="group" aria-label="配对棋盘" :aria-busy="busy">
          <button v-for="(card, index) in game.cards" :key="index" type="button" :tabindex="focused === index ? 0 : -1"
            :aria-label="`第 ${index + 1} 张，${card.symbol === null ? '未翻开' : memorySymbols[card.symbol]?.label ?? ''}${card.matched ? '，已配对' : ''}`"
            :aria-disabled="!canFlip(index)" :class="{ matched: card.matched, revealed: card.symbol !== null }"
            @focus="focused = index" @keydown="navigate($event, index)" @click="flip(index)">
            <span aria-hidden="true">{{ card.symbol === null ? '？' : memorySymbols[card.symbol]?.icon }}</span>
          </button>
        </div>
        <button type="button" :disabled="busy || Boolean(pending)" @click="end">结束本局</button>
      </template>
    </template>
    <details class="memory-history" @toggle="historyToggle">
      <summary>配对记录</summary>
      <p v-if="history?.best" aria-label="配对最佳成绩">最好成绩 {{ history.best.moves }} 次尝试 · {{ Math.round(history.best.elapsedMs / 1000) }} 秒</p>
      <p v-else-if="history">完成一局后即可查看成绩。</p>
      <ol v-if="history?.recent.length" aria-label="最近完成的配对">
        <li v-for="entry in history.recent" :key="entry.id">
          <time :datetime="entry.completedAt">{{ time.format(new Date(entry.completedAt)) }}</time> · {{ entry.moves }} 次尝试
        </li>
      </ol>
    </details>
  </details>
</template>

<style scoped>
.memory-panel { border-block-start: 1px solid #a58e78; padding: 14px 20px; }
summary { cursor: pointer; }
button { font: inherit; min-height: 34px; }
.memory-board { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; max-width: 320px; margin-block: 10px; }
.memory-board button { min-height: 48px; font-size: 1.4rem; color: #513552; background: #e4b990; border: 1px solid #845c4b; border-radius: 6px; }
.memory-board .revealed { background: #f3dcbb; }
.memory-board .matched { background: #c9d8aa; }
.memory-board button:focus-visible { outline: 3px solid #435d45; outline-offset: 2px; }
.memory-history { margin-block-start: 12px; }
</style>
