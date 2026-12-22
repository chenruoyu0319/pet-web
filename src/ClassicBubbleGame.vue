<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { growthProgress, type CareSave } from './classic-care'
import { bubbleCourse, maxBubblePressure, releaseBubble } from './classic-bubble-game'
import { companionRewardHits, companionRewardMood, type CompanionRound, type GameReward } from './classic-work-tasks'

const props = defineProps<{ pet: CareSave; block: string; still: boolean;
  save: (round: CompanionRound, shown: CareSave) => Promise<GameReward> }>()
const emit = defineEmits<{ back: [] }>()
const shown = props.pet
const session = `bubble-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
const course = ref<ReturnType<typeof bubbleCourse>>([])
const index = ref(0)
const pressure = ref(3)
const hits = ref(0)
const release = ref<ReturnType<typeof releaseBubble>>()
const ending = ref(false)
const saving = ref(false)
const error = ref(false)
const reward = ref<GameReward>()
const slider = ref<HTMLInputElement>()
const nextButton = ref<HTMLButtonElement>()
const resultHeading = ref<HTMLHeadingElement>()
const gate = computed(() => course.value[index.value])
const block = computed(() => props.block || (growthProgress(props.pet.growth).stage === 'egg' ? '企鹅进入幼年后就能送泡泡。' : ''))
let round = 0
let pending: CompanionRound | undefined

function focusSlider() {
  void nextTick(() => slider.value?.focus({ preventScroll: true }))
}

function start() {
  if (block.value || pending || saving.value) return
  course.value = bubbleCourse()
  index.value = hits.value = 0
  pressure.value = 3
  ending.value = error.value = false
  release.value = undefined
  reward.value = undefined
  focusSlider()
}

function sendBubble() {
  if (!gate.value || release.value || ending.value || block.value) return
  release.value = releaseBubble(pressure.value, gate.value)
  if (release.value.outcome === 'pass') hits.value++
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
  if (!release.value || ending.value || block.value) return
  if (index.value + 1 === course.value.length) {
    ending.value = true
    pending = { id: `${session}-${++round}`, endedAt: Date.now(), attempts: course.value.length, hits: hits.value }
    void settle()
    return
  }
  index.value++
  pressure.value = 3
  release.value = undefined
  focusSlider()
}
</script>

<template>
  <section class="bubble-game" aria-labelledby="bubble-game-title" :data-still="still || undefined">
    <header class="bubble-header">
      <h3 id="bubble-game-title">泡泡邮差</h3>
      <button class="secondary" type="button" :disabled="saving || error" @click="emit('back')">返回大厅</button>
    </header>
    <p v-if="block" role="status">{{ block }}</p>
    <template v-if="ending">
      <h4 ref="resultHeading" tabindex="-1">送达 {{ hits }} / {{ course.length }} 个泡泡</h4>
      <p v-if="saving" role="status">正在结算…</p>
      <p v-else-if="error" role="alert">本局尚未保存。 <button class="secondary" type="button" :disabled="!!block" @click="settle">重试保存</button></p>
      <p v-else-if="reward" class="bubble-reward" role="status">元宝 +{{ reward.coins }} · 心情 +{{ Number(reward.mood.toFixed(2)) }}</p>
      <button v-if="reward" class="primary bubble-start" type="button" :disabled="!!block" @click="start">再送一轮</button>
    </template>
    <template v-else-if="gate">
      <div class="bubble-progress"><span>第 {{ index + 1 }} / {{ course.length }} 站</span><span>已送达 {{ hits }}</span></div>
      <div class="bubble-board" :data-outcome="release?.outcome" :data-tone="index % 3" aria-hidden="true">
        <div class="bubble-flight"><i class="bubble-orb" :style="{ '--size': release?.width ?? pressure }" /></div>
        <span class="bubble-chute" :style="{ '--width': gate.width }" />
      </div>
      <p class="bubble-conditions">邮口 {{ gate.width }} 格 · {{ gate.wind === 0 ? '无风' : gate.wind > 0 ? `顺风膨胀 ${gate.wind} 格` : `逆风缩小 ${-gate.wind} 格` }}</p>
      <template v-if="!release">
        <label class="bubble-pressure">充气 {{ pressure }} 格
          <input ref="slider" v-model.number="pressure" type="range" :min="1" :max="maxBubblePressure" step="1" :disabled="!!block" />
        </label>
        <button class="primary bubble-start" type="button" :disabled="!!block" @click="sendBubble">放飞泡泡</button>
      </template>
      <template v-else>
        <p role="status">泡泡到达时是 {{ release.width }} 格。{{ release.outcome === 'pass' ? '顺利送达。' : release.outcome === 'burst' ? '泡泡太大，碰破了。' : '泡泡太小，掉下去了。' }}</p>
        <button ref="nextButton" class="primary bubble-start" type="button" :disabled="!!block" @click="next">{{ index + 1 === course.length ? '完成并结算' : '下一站' }}</button>
      </template>
    </template>
    <template v-else>
      <p>风会改变泡泡大小。调整充气量，让泡泡抵达时与邮口一样宽。每送达 {{ companionRewardHits }} 个，获得 1 元宝和最多 {{ companionRewardMood }} 点心情。</p>
      <button class="primary bubble-start" type="button" :disabled="!!block" @click="start">开始送泡泡</button>
    </template>
  </section>
</template>

<style scoped>
.bubble-game { display: grid; gap: .65rem; padding: .8rem; border: 1px solid #a9ced0; border-radius: .65rem; background: #eef9f5; color: #224b50; }
.bubble-game :is(h3,h4,p) { margin: 0; }
.bubble-header, .bubble-progress { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: .45rem; }
.bubble-progress { font-size: .86rem; }
.bubble-start { justify-self: start; }
.bubble-board { --orb: #57abc4; display: grid; grid-template-columns: 1fr 1fr; place-items: center; height: 7rem; position: relative; border-radius: .5rem; overflow: hidden; background: linear-gradient(#bfe4e2 76%, #a8ccc1 77%); }
.bubble-board[data-tone='1'] { --orb: #b470a7; }
.bubble-board[data-tone='2'] { --orb: #789d48; }
.bubble-flight { width: 100%; display: grid; place-items: center; z-index: 1; }
.bubble-orb { width: calc(.72rem + .33rem * var(--size)); aspect-ratio: 1; border: 1px solid #f6fff8; border-radius: 50%; background: radial-gradient(circle at 30% 28%, #f9ffff 6%, transparent 27%), var(--orb); box-shadow: 0 0 0 2px #26575f30; opacity: .82; }
.bubble-chute { width: calc(.72rem + .33rem * var(--width)); aspect-ratio: 1; box-sizing: content-box; border: .32rem solid #447473; border-radius: 50%; box-shadow: inset 0 0 .65rem #2a4b50a0; background: #629596; }
.bubble-pressure { display: grid; gap: .2rem; }
.bubble-pressure input { width: 100%; accent-color: #39767e; }
.bubble-conditions { font-weight: 600; }
.bubble-reward { padding: .48rem .6rem; border-radius: .4rem; background: #d6eee3; }
.bubble-board[data-outcome='pass'] .bubble-flight { translate: 100% 0; }
.bubble-board[data-outcome='burst'] .bubble-flight { translate: 85% 0; opacity: .32; }
.bubble-board[data-outcome='sink'] .bubble-flight { translate: 75% 2rem; }
.bubble-game:not([data-still]) .bubble-board[data-outcome] .bubble-flight { transition: translate .55s ease-out, opacity .55s ease-out; }
@media (prefers-reduced-motion: reduce) { .bubble-game:not([data-still]) .bubble-board[data-outcome] .bubble-flight { transition: none; } }
</style>
