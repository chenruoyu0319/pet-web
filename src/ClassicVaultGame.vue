<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import type { CareSave } from './classic-care'
import { actInVault, startVault, vaultIntent, vaultMaxHealth, vaultRoomCount, type VaultAction } from './classic-vault-game'
import { gameRoundMs, type GameCheckpoint, type GameReward } from './classic-work-tasks'

const props = defineProps<{ pet: CareSave; block: string; still: boolean;
  save: (checkpoint: GameCheckpoint, shown: CareSave) => Promise<GameReward> }>()
const emit = defineEmits<{ back: [] }>()
const actions: readonly { id: VaultAction; label: string; key: string }[] = [
  { id: 'strike', label: '打断', key: '1' },
  { id: 'guard', label: '架盾', key: '2' },
  { id: 'evade', label: '侧闪', key: '3' },
]
const signals = {
  brace: { icon: '✦', text: '石像正在蓄力。' },
  sweep: { icon: '◒', text: '碎石即将横扫。' },
  lunge: { icon: '➜', text: '石像即将直线冲撞。' },
}
const shown = props.pet
const token = `vault-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
const run = ref<ReturnType<typeof startVault>>()
const hint = ref('')
const changes = ref(0)
const reward = ref<GameReward>()
const saving = ref(false)
const failed = ref(false)
const actionGroup = ref<HTMLDivElement>()
const resultHeading = ref<HTMLHeadingElement>()
const signal = computed(() => {
  const intent = run.value && vaultIntent(run.value)
  return intent && signals[intent]
})
let elapsed = 0
let previousAction: number | undefined
let round = 0
let pending: GameCheckpoint | undefined

function start() {
  if (props.block || pending || saving.value) return
  run.value = startVault()
  hint.value = ''
  reward.value = undefined
  elapsed = 0
  previousAction = performance.now()
  void nextTick(() => actionGroup.value?.focus({ preventScroll: true }))
}

function resetClock() {
  previousAction = undefined
}

async function settle() {
  if (!pending || saving.value || props.block) return
  saving.value = true
  failed.value = false
  try {
    reward.value = await props.save(pending, shown)
    pending = undefined
  } catch {
    failed.value = true
  } finally {
    saving.value = false
    await nextTick()
    resultHeading.value?.focus({ preventScroll: true })
  }
}

function handleAction(action: VaultAction) {
  const current = run.value
  if (!current || current.outcome !== 'playing' || props.block) return
  const now = performance.now()
  // Credit short decision intervals and exclude idle time between turns.
  elapsed += Math.min(3000, Math.max(0, now - (previousAction ?? now)))
  previousAction = now
  const next = actInVault(current, action)
  run.value = next
  changes.value++
  hint.value = next.blocked ? '应对失误，失去 1 点护具。'
    : next.room !== current.room ? '石门开启，成功通过。' : '应对成功。'
  if (next.outcome === 'playing') return
  pending = { id: `${token}-${++round}`, completed: true, elapsedMs: Math.min(gameRoundMs, Math.round(elapsed)), endedAt: Date.now() }
  void settle()
}

function playKey(event: KeyboardEvent) {
  if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return
  const action = actions.find(item => item.key === event.key)
  if (!action) return
  event.preventDefault()
  handleAction(action.id)
}

onMounted(() => {
  window.addEventListener('blur', resetClock)
  document.addEventListener('visibilitychange', resetClock)
})
onBeforeUnmount(() => {
  window.removeEventListener('blur', resetClock)
  document.removeEventListener('visibilitychange', resetClock)
})
</script>

<template>
  <section class="vault-game" aria-labelledby="vault-game-title" :class="{ 'vault-still': still }">
    <header class="vault-header">
      <h3 id="vault-game-title">回声石窟</h3>
      <button class="secondary" type="button" :disabled="saving || failed" @click="emit('back')">返回大厅</button>
    </header>
    <p v-if="block" role="status">{{ block }}</p>
    <template v-if="!run">
      <p>读取石像的攻击预兆，选择对应动作通过 {{ vaultRoomCount }} 道石门。应对失误会损失护具。</p>
      <p>打断蓄力、架盾挡横扫、侧闪躲冲撞。</p>
      <button class="primary vault-start" type="button" :disabled="!!block" @click="start">进入石窟</button>
    </template>
    <template v-else-if="run.outcome === 'playing' && signal">
      <div class="vault-header"><span>石门 {{ run.room + 1 }} / {{ vaultRoomCount }}</span><span>护具 {{ run.health }} / {{ vaultMaxHealth }}</span></div>
      <div class="vault-scene" aria-hidden="true">
        <span :key="changes" class="vault-signal" :class="{ 'vault-miss': run.blocked }">{{ signal.icon }}</span>
      </div>
      <p class="vault-feedback" role="status">{{ hint }} {{ signal.text }}</p>
      <div ref="actionGroup" class="vault-actions" role="group" aria-label="应对动作，快捷键 1、2、3" tabindex="-1" @keydown="playKey">
        <button v-for="action in actions" :key="action.id" type="button" class="secondary"
          :aria-keyshortcuts="action.key" :disabled="!!block" @click="handleAction(action.id)">{{ action.label }} <kbd>{{ action.key }}</kbd></button>
      </div>
    </template>
    <template v-else>
      <h4 ref="resultHeading" tabindex="-1">{{ run.outcome === 'won' ? '成功走出石窟' : '护具耗尽，探索结束' }}</h4>
      <p>通过 {{ run.room }} / {{ vaultRoomCount }} 道石门</p>
      <p v-if="saving" role="status">正在结算…</p>
      <p v-else-if="failed" role="alert">本局尚未保存。 <button class="secondary" type="button" :disabled="!!block" @click="settle">重试保存</button></p>
      <template v-else-if="reward">
        <p v-if="reward.coins || reward.mood || reward.growth" role="status">元宝 +{{ reward.coins }} · 心情 +{{ Number(reward.mood.toFixed(2)) }} · 成长 +{{ Number(reward.growth.toFixed(2)) }}</p>
        <p v-else role="status">已登记游玩进度。</p>
        <button class="primary vault-start" type="button" :disabled="!!block" @click="start">再走一趟</button>
      </template>
    </template>
  </section>
</template>

<style scoped>
.vault-game { display: grid; gap: .65rem; padding: .8rem; border: 1px solid #89928d; border-radius: .65rem; color: #263a37; background: #eef2eb; }
.vault-game :is(h3,h4,p) { margin: 0; }
.vault-header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .45rem; }
.vault-start { justify-self: start; }
.vault-scene { display: grid; place-items: center; min-height: 7rem; border-radius: .6rem; background: radial-gradient(ellipse at bottom, #446b67, #253939 72%); }
.vault-signal { display: grid; place-items: center; width: 3.5rem; aspect-ratio: 1; border: 2px solid #cae2cb; border-radius: 45% 45% 30% 30%; color: #e1f5d4; font-size: 1.6rem; animation: vault-reveal .26s ease-out; }
.vault-miss { border-color: #ffad97; }
.vault-feedback { min-height: 2.7em; }
.vault-actions { display: flex; flex-wrap: wrap; gap: .35rem; }
.vault-actions kbd { padding-inline: .2rem; }
@keyframes vault-reveal { from { opacity: .45; scale: .88; } to { opacity: 1; scale: 1; } }
.vault-still .vault-signal { animation: none; }
@media (prefers-reduced-motion: reduce) { .vault-signal { animation: none; } }
</style>
