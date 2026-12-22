<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { growthProgress, type CareSave } from './classic-care'
import { companionRewardHits, companionRewardMood, companionRoundBeats, type CompanionRound, type GameReward } from './classic-work-tasks'

const props = defineProps<{ pet: CareSave; block: string; still: boolean;
  save: (round: CompanionRound, shown: CareSave) => Promise<GameReward> }>()
const emit = defineEmits<{ back: [] }>()
const moves = [
  { id: 'hop', name: '跳起来', trail: '↑', clue: '身体离开地面，又回到原处。' },
  { id: 'slide', name: '向旁边滑', trail: '→', clue: '身体贴着地面向右移动。' },
  { id: 'turn', name: '转一圈', trail: '↻', clue: '身体绕中心改变朝向，最后朝向正面。' },
] as const
const shown = props.pet
const session = `motion-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
const question = ref(0)
const questions = ref<number[]>([])
const selected = ref<number>()
const hits = ref(0)
const replay = ref(0)
const reward = ref<GameReward>()
const ending = ref(false)
const saving = ref(false)
const error = ref(false)
const firstChoice = ref<HTMLButtonElement>()
const nextButton = ref<HTMLButtonElement>()
const resultHeading = ref<HTMLHeadingElement>()
const block = computed(() => props.block || (growthProgress(props.pet.growth).stage === 'egg' ? '企鹅进入幼年后就能来猜动作。' : ''))
const move = computed(() => moves[questions.value[question.value] ?? -1])
let number = 0
let pending: CompanionRound | undefined

function focusChoice() {
  void nextTick(() => firstChoice.value?.focus({ preventScroll: true }))
}

function start() {
  if (block.value || saving.value || pending) return
  const order: number[] = []
  while (order.length < companionRoundBeats) {
    const bag = [0, 1, 2]
    while (bag.length) order.push(bag.splice(Math.floor(Math.random() * bag.length), 1)[0]!)
  }
  questions.value = order.slice(0, companionRoundBeats)
  question.value = hits.value = 0
  selected.value = reward.value = undefined
  ending.value = false
  error.value = false
  replay.value++
  focusChoice()
}

function answer(index: number) {
  if (selected.value !== undefined || !move.value || block.value) return
  selected.value = index
  if (index === questions.value[question.value]) hits.value++
  void nextTick(() => nextButton.value?.focus({ preventScroll: true }))
}

async function settle() {
  if (!pending || saving.value || block.value) return
  saving.value = true
  error.value = false
  try {
    reward.value = await props.save(pending, shown)
    pending = undefined
  } catch {
    error.value = true
  } finally {
    saving.value = false
    await nextTick()
    resultHeading.value?.focus({ preventScroll: true })
  }
}

function next() {
  if (selected.value === undefined || block.value || ending.value) return
  if (question.value + 1 === companionRoundBeats) {
    ending.value = true
    pending = { id: `${session}-${++number}`, endedAt: Date.now(), attempts: companionRoundBeats, hits: hits.value }
    void settle()
  } else {
    question.value++
    selected.value = undefined
    focusChoice()
  }
}
</script>

<template>
  <section class="guess-game" aria-labelledby="guess-title" :data-still="still || undefined" :data-skin="pet.egg">
    <header class="guess-header">
      <h3 id="guess-title">企鹅动作剧场</h3>
      <button class="secondary" type="button" :disabled="saving || error" @click="emit('back')">返回大厅</button>
    </header>
    <p v-if="block" role="status">{{ block }}</p>
    <template v-if="ending">
      <h4 ref="resultHeading" tabindex="-1">答对 {{ hits }} / {{ companionRoundBeats }} 题</h4>
      <p v-if="saving" role="status">正在结算…</p>
      <p v-else-if="error" role="alert">本局尚未保存。 <button class="secondary" type="button" :disabled="!!block" @click="settle">重试保存</button></p>
      <p v-else-if="reward" class="guess-reward" role="status">元宝 +{{ reward.coins }} · 心情 +{{ Number(reward.mood.toFixed(2)) }}</p>
      <button v-if="reward" class="primary guess-start" type="button" :disabled="!!block" @click="start">再玩一局</button>
    </template>
    <template v-else-if="move">
      <div class="guess-board" :data-move="move.id">
        <span class="guess-progress">第 {{ question + 1 }} / {{ companionRoundBeats }} 题</span>
        <span id="guess-motion-clue" class="guess-clue">{{ move.clue }}</span>
        <div class="guess-scene" aria-hidden="true"><span class="guess-trail">{{ move.trail }}</span><i :key="`${question}-${replay}`" class="guess-actor" /></div>
      </div>
      <div class="guess-actions" role="group" aria-label="动作选项" aria-describedby="guess-motion-clue">
        <button v-for="(choice, index) in moves" :key="choice.id" :ref="el => { if (!index) firstChoice = el as HTMLButtonElement }"
          type="button" class="secondary" :disabled="selected !== undefined || !!block"
          :data-answer="selected === undefined ? undefined : choice.id === move.id ? 'correct' : selected === index ? 'wrong' : undefined" @click="answer(index)">{{ choice.name }}</button>
      </div>
      <div class="guess-actions">
        <button v-if="selected === undefined" class="secondary" type="button" :disabled="!!block" @click="replay++">再看一次</button>
        <template v-else>
          <p role="status">{{ selected === questions[question] ? '猜对了！' : `刚才的动作是「${move.name}」。` }}</p>
          <button ref="nextButton" class="primary" type="button" :disabled="!!block" @click="next">{{ question + 1 === companionRoundBeats ? '完成并结算' : '下一题' }}</button>
        </template>
      </div>
    </template>
    <template v-else>
      <p>看企鹅的动作，从三个选项里选一个。答对 {{ companionRewardHits }} 题可得 1 元宝和最多 {{ companionRewardMood }} 点心情。</p>
      <button class="primary guess-start" type="button" :disabled="!!block" @click="start">开始猜动作</button>
    </template>
  </section>
</template>

<style scoped>
.guess-game { display: grid; gap: .75rem; padding: .85rem; border: 1px solid #c3cfbd; border-radius: .65rem; color: #263c38; background: #f6f8ed; }
.guess-game :is(h3,h4,p) { margin: 0; }
.guess-header, .guess-actions { display: flex; flex-wrap: wrap; align-items: center; gap: .45rem; }
.guess-header { justify-content: space-between; }
.guess-start { justify-self: start; }
.guess-board { --plumage: #355170; position: relative; overflow: hidden; min-height: 8rem; padding: .5rem; border-radius: .5rem; background: linear-gradient(#dceee9 66%, #b1cdbc 67%); }
[data-skin='violet'] .guess-board { --plumage: #684a78; }
.guess-progress { position: relative; z-index: 1; font-size: .82rem; }
.guess-scene { display: grid; place-items: center; position: absolute; inset: 1rem 0 0; }
.guess-actor { width: 3rem; height: 3.65rem; border: .35rem solid var(--plumage); border-radius: 47% 47% 42% 42%; background: radial-gradient(circle at 34% 31%, #202834 7%, transparent 8%), radial-gradient(circle at 66% 31%, #202834 7%, transparent 8%), radial-gradient(ellipse at 50% 51%, #e4a34c 17%, transparent 18%), #fffbef; box-shadow: 0 .2rem #46615d40; }
.guess-clue { position: absolute; width: 1px; height: 1px; clip-path: inset(50%); overflow: hidden; white-space: nowrap; }
.guess-trail { display: none; position: absolute; left: calc(50% + 2.15rem); color: #244b43; font-size: 2rem; font-weight: 700; }
.guess-game[data-still] .guess-trail { display: block; }
.guess-actions button[data-answer='correct'] { background: #deebd9; color: #214d38; opacity: 1; }
.guess-actions button[data-answer='wrong'] { background: #f3dbd7; color: #793738; opacity: 1; }
.guess-reward { color: #285838; }
.guess-game:not([data-still]) [data-move='hop'] .guess-actor { animation: guess-hop .85s ease-in-out; }
.guess-game:not([data-still]) [data-move='slide'] .guess-actor { animation: guess-slide .85s ease-in-out; }
.guess-game:not([data-still]) [data-move='turn'] .guess-actor { animation: guess-turn .85s ease-in-out; }
@keyframes guess-hop { 50% { transform: translateY(-1.4rem); } }
@keyframes guess-slide { 50% { transform: translateX(2.1rem); } }
@keyframes guess-turn { to { transform: rotate(1turn); } }
@media (prefers-reduced-motion: reduce) {
  .guess-game:not([data-still]) .guess-board[data-move] .guess-actor { animation: none; }
  .guess-trail { display: block; }
}
</style>
