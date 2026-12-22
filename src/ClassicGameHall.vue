<script setup lang="ts">
import { nextTick, ref } from 'vue'
import ClassicSnowGame from './ClassicSnowGame.vue'
import ClassicRhythmGame from './ClassicRhythmGame.vue'
import ClassicMotionGuess from './ClassicMotionGuess.vue'
import ClassicBubbleGame from './ClassicBubbleGame.vue'
import ClassicRopeGame from './ClassicRopeGame.vue'
import ClassicMouseGame from './ClassicMouseGame.vue'
import ClassicBallGame from './ClassicBallGame.vue'
import ClassicDescentGame from './ClassicDescentGame.vue'
import ClassicParcelGame from './ClassicParcelGame.vue'
import ClassicVaultGame from './ClassicVaultGame.vue'
import ClassicWindGame from './ClassicWindGame.vue'
import ClassicChalkGame from './ClassicChalkGame.vue'
import ClassicInspectionGame from './ClassicInspectionGame.vue'
import ClassicMineGame from './ClassicMineGame.vue'
import ClassicTideGame from './ClassicTideGame.vue'
import ClassicStarlightGame from './ClassicStarlightGame.vue'
import ClassicSnowBubbleGame from './ClassicSnowBubbleGame.vue'
import type { CareSave } from './classic-care'
import sections from './classic-game-catalog.json'
import type { CompanionRound, GameCheckpoint, GameReward } from './classic-work-tasks'

defineProps<{ pet: CareSave; block: string; rounds: number; playedMs: number; still: boolean;
  save: (activity: GameCheckpoint, shown: CareSave) => Promise<GameReward>;
  saveCompanion: (round: CompanionRound, shown: CareSave) => Promise<GameReward> }>()

const sectionIndex = ref(0)
const playing = ref<'snow' | 'rhythm' | 'guess' | 'bubble' | 'rope' | 'mouse' | 'ball' | 'descent' | 'parcel' | 'vault' | 'wind' | 'chalk' | 'inspection' | 'mine' | 'tide' | 'starlight' | 'snowBubble'>()
const gameArea = ref<HTMLDivElement>()
const snowEntry = ref<HTMLButtonElement>()
const rhythmEntry = ref<HTMLButtonElement>()
const guessEntry = ref<HTMLButtonElement>()
const bubbleEntry = ref<HTMLButtonElement>()
const ropeEntry = ref<HTMLButtonElement>()
const mouseEntry = ref<HTMLButtonElement>()
const ballEntry = ref<HTMLButtonElement>()
const descentEntry = ref<HTMLButtonElement>()
const parcelEntry = ref<HTMLButtonElement>()
const vaultEntry = ref<HTMLButtonElement>()
const windEntry = ref<HTMLButtonElement>()
const chalkEntry = ref<HTMLButtonElement>()
const inspectionEntry = ref<HTMLButtonElement>()
const mineEntry = ref<HTMLButtonElement>()
const tideEntry = ref<HTMLButtonElement>()
const starlightEntry = ref<HTMLButtonElement>()
const snowBubbleEntry = ref<HTMLButtonElement>()
const availableSections = sections.slice(0, 2)

async function openGame(game: NonNullable<typeof playing.value>) {
  playing.value = game
  await nextTick()
  const target = gameArea.value?.querySelector<HTMLButtonElement>('button.primary:enabled')
    ?? gameArea.value?.querySelector<HTMLButtonElement>('button.secondary:enabled')
  gameArea.value?.scrollIntoView({ block: 'nearest' })
  target?.focus()
}

async function returnToHall() {
  const previous = playing.value
  playing.value = undefined
  await nextTick()
  const entries = { guess: guessEntry, rhythm: rhythmEntry, snow: snowEntry, bubble: bubbleEntry, rope: ropeEntry, mouse: mouseEntry, ball: ballEntry, descent: descentEntry, parcel: parcelEntry, vault: vaultEntry, wind: windEntry, chalk: chalkEntry, inspection: inspectionEntry, mine: mineEntry, tide: tideEntry, starlight: starlightEntry, snowBubble: snowBubbleEntry }
  if (previous) {
    const entry = entries[previous].value
    entry?.focus({ preventScroll: true })
    entry?.scrollIntoView({ block: 'nearest' })
  }
}
</script>

<template>
  <div v-if="playing" ref="gameArea" class="game-hall">
    <ClassicSnowGame v-if="playing === 'snow'" :pet="pet" :block="block" :rounds="rounds" :played-ms="playedMs" :save="save" @back="returnToHall" />
    <ClassicRhythmGame v-else-if="playing === 'rhythm'" :pet="pet" :block="block" :still="still" :save="saveCompanion" @back="returnToHall" />
    <ClassicMotionGuess v-else-if="playing === 'guess'" :pet="pet" :block="block" :still="still" :save="saveCompanion" @back="returnToHall" />
    <ClassicBubbleGame v-else-if="playing === 'bubble'" :pet="pet" :block="block" :still="still" :save="saveCompanion" @back="returnToHall" />
    <ClassicRopeGame v-else-if="playing === 'rope'" :pet="pet" :block="block" :still="still" :save="saveCompanion" @back="returnToHall" />
    <ClassicMouseGame v-else-if="playing === 'mouse'" :pet="pet" :block="block" :still="still" :save="saveCompanion" @back="returnToHall" />
    <ClassicBallGame v-else-if="playing === 'ball'" :pet="pet" :block="block" :still="still" :save="saveCompanion" @back="returnToHall" />
    <ClassicDescentGame v-else-if="playing === 'descent'" :pet="pet" :block="block" :still="still" :save="saveCompanion" @back="returnToHall" />
    <ClassicParcelGame v-else-if="playing === 'parcel'" :pet="pet" :block="block" :still="still" :save="saveCompanion" @back="returnToHall" />
    <ClassicVaultGame v-else-if="playing === 'vault'" :pet="pet" :block="block" :still="still" :save="save" @back="returnToHall" />
    <ClassicWindGame v-else-if="playing === 'wind'" :pet="pet" :block="block" :still="still" :save="save" @back="returnToHall" />
    <ClassicChalkGame v-else-if="playing === 'chalk'" :pet="pet" :block="block" :still="still" :save="save" @back="returnToHall" />
    <ClassicInspectionGame v-else-if="playing === 'inspection'" :pet="pet" :block="block" :still="still" :save="save" @back="returnToHall" />
    <ClassicMineGame v-else-if="playing === 'mine'" :pet="pet" :block="block" :still="still" :save="save" @back="returnToHall" />
    <ClassicTideGame v-else-if="playing === 'tide'" :pet="pet" :block="block" :still="still" :save="save" @back="returnToHall" />
    <ClassicStarlightGame v-else-if="playing === 'starlight'" :pet="pet" :block="block" :still="still" :save="save" @back="returnToHall" />
    <ClassicSnowBubbleGame v-else :pet="pet" :block="block" :still="still" :save="save" @back="returnToHall" />
  </div>
  <section v-else class="game-hall" aria-label="游戏大厅">
    <nav class="game-categories" aria-label="游戏分类">
      <button v-for="(entry, index) in availableSections" :key="entry.name" type="button" class="secondary"
        :aria-pressed="sectionIndex === index" @click="sectionIndex = index">{{ entry.name }}</button>
    </nav>
    <div v-if="sectionIndex === 0" class="hall-playable">
      <button ref="snowEntry" class="game-entry" type="button" @click="openGame('snow')">
        <span class="game-entry-icon" aria-hidden="true">❄</span>
        <span><strong>雪地接雪花</strong><small>每局 30 秒</small></span>
        <span class="game-entry-start">开始</span>
      </button>
      <button ref="rhythmEntry" class="game-entry rhythm-entry" type="button" @click="openGame('rhythm')">
        <span class="game-entry-icon" aria-hidden="true">♪</span>
        <span><strong>企鹅打节拍</strong><small>幼年解锁 · 每局 10 拍</small></span>
        <span class="game-entry-start">开始</span>
      </button>
      <button ref="guessEntry" class="game-entry guess-entry" type="button" @click="openGame('guess')">
        <span class="game-entry-icon" aria-hidden="true">↻</span>
        <span><strong>企鹅动作剧场</strong><small>猜动作 · 幼年解锁</small></span>
        <span class="game-entry-start">开始</span>
      </button>
      <button ref="bubbleEntry" class="game-entry bubble-entry" type="button" @click="openGame('bubble')">
        <span class="game-entry-icon" aria-hidden="true">○</span>
        <span><strong>泡泡邮差</strong><small>吹泡泡 · 幼年解锁</small></span>
        <span class="game-entry-start">开始</span>
      </button>
      <button ref="ropeEntry" class="game-entry rope-entry" type="button" @click="openGame('rope')">
        <span class="game-entry-icon" aria-hidden="true">⌁</span>
        <span><strong>溪边跳绳</strong><small>跳绳 · 幼年解锁</small></span>
        <span class="game-entry-start">开始</span>
      </button>
      <button ref="mouseEntry" class="game-entry mouse-entry" type="button" @click="openGame('mouse')">
        <span class="game-entry-icon" aria-hidden="true">◈</span>
        <span><strong>奶酪路口</strong><small>捉老鼠 · 幼年解锁</small></span>
        <span class="game-entry-start">开始</span>
      </button>
      <button ref="ballEntry" class="game-entry toss-entry" type="button" @click="openGame('ball')">
        <span class="game-entry-icon" aria-hidden="true">●</span>
        <span><strong>庭院托球</strong><small>颠球 · 幼年解锁</small></span>
        <span class="game-entry-start">开始</span>
      </button>
      <button ref="descentEntry" class="game-entry descent-entry" type="button" @click="openGame('descent')">
        <span class="game-entry-icon" aria-hidden="true">↓</span>
        <span><strong>灯塔下行</strong><small>下一百层 · 幼年解锁</small></span>
        <span class="game-entry-start">开始</span>
      </button>
      <button ref="parcelEntry" class="game-entry parcel-entry" type="button" @click="openGame('parcel')">
        <span class="game-entry-icon" aria-hidden="true">▣</span>
        <span><strong>弹弹邮包</strong><small>丢丢乐 · 幼年解锁</small></span>
        <span class="game-entry-start">开始</span>
      </button>
      <p class="game-meta">今日完成 {{ rounds }} 局 · 游玩 {{ Math.floor(playedMs / 60000) }} 分 {{ Math.floor(playedMs / 1000) % 60 }} 秒</p>
    </div>
    <div v-else-if="sectionIndex === 1" class="hall-playable">
      <button ref="vaultEntry" class="game-entry vault-entry" type="button" @click="openGame('vault')">
        <span class="game-entry-icon" aria-hidden="true">⬢</span>
        <span><strong>回声石窟</strong><small>预判石像动作 · 通过三道石门</small></span>
        <span class="game-entry-start">开始</span>
      </button>
      <button ref="windEntry" class="game-entry wind-entry" type="button" @click="openGame('wind')">
        <span class="game-entry-icon" aria-hidden="true">⌃</span>
        <span><strong>风铃栈桥</strong><small>借风起跳 · 八段栈桥</small></span>
        <span class="game-entry-start">开始</span>
      </button>
      <button ref="chalkEntry" class="game-entry chalk-entry" type="button" @click="openGame('chalk')">
        <span class="game-entry-icon" aria-hidden="true">✎</span>
        <span><strong>黑板补格</strong><small>找规律 · 八道题</small></span>
        <span class="game-entry-start">开始</span>
      </button>
      <button ref="inspectionEntry" class="game-entry inspection-entry" type="button" @click="openGame('inspection')">
        <span class="game-entry-icon" aria-hidden="true">▤</span>
        <span><strong>码头验货</strong><small>核对封签与运单 · 八箱货物</small></span>
        <span class="game-entry-start">开始</span>
      </button>
      <button ref="mineEntry" class="game-entry mine-entry" type="button" @click="openGame('mine')">
        <span class="game-entry-icon" aria-hidden="true">◆</span>
        <span><strong>晶脉探采</strong><small>探测矿层 · 限时开采</small></span>
        <span class="game-entry-start">开始</span>
      </button>
      <button ref="tideEntry" class="game-entry tide-entry" type="button" @click="openGame('tide')">
        <span class="game-entry-icon" aria-hidden="true">≋</span>
        <span><strong>潮汐抄网</strong><small>看准网区 · 每波一次下网</small></span>
        <span class="game-entry-start">开始</span>
      </button>
      <button ref="starlightEntry" class="game-entry starlight-entry" type="button" @click="openGame('starlight')">
        <span class="game-entry-icon" aria-hidden="true">✦</span>
        <span><strong>折光摘星</strong><small>旋转镜片 · 点亮三盏星灯</small></span>
        <span class="game-entry-start">开始</span>
      </button>
      <button ref="snowBubbleEntry" class="game-entry snow-bubble-entry" type="button" @click="openGame('snowBubble')">
        <span class="game-entry-icon" aria-hidden="true">◌</span>
        <span><strong>雪顶泡泡机</strong><small>调节气压 · 九个喷口</small></span>
        <span class="game-entry-start">开始</span>
      </button>
    </div>
  </section>
</template>

<style scoped>
.game-hall { display: grid; gap: .75rem; color: #3b3444; }
.game-hall h3, .game-hall p { margin: 0; }
.game-categories { display: flex; flex-wrap: wrap; gap: .35rem; }
.game-categories button { padding: .42rem .64rem; font-size: .9rem; }
.game-categories button[aria-pressed='true'] { background: #554968; color: #fff6df; border-color: #554968; }
.hall-playable { display: grid; gap: .45rem; }
.game-entry { display: grid; grid-template-columns: auto 1fr auto; gap: .65rem; align-items: center; text-align: left; padding: .7rem; border-radius: .6rem; border: 1px solid #9ca9bb; background: #e6eff5; color: #273953; }
.game-entry-icon { display: grid; place-items: center; width: 2.4rem; aspect-ratio: 1; border-radius: .5rem; background: #d2e3f3; color: #3d6191; font-size: 1.35rem; }
.game-entry strong, .game-entry small { display: block; }
.game-entry small, .game-meta { color: #645676; font-size: .82rem; }
.game-entry-start { color: #365579; font-size: .9rem; }
.game-entry:hover { background: #dbe9f3; }
.rhythm-entry { background: #ece6f2; border-color: #b3a2c1; color: #49385c; }
.rhythm-entry:hover { background: #e4d9ed; }
.rhythm-entry .game-entry-icon { background: #ddcdea; color: #674981; }
.rhythm-entry .game-entry-start { color: #5b3c70; }
.guess-entry { background: #e7eee0; color: #2e5148; border-color: #a1b6a5; }
.guess-entry:hover, .guess-entry .game-entry-icon { background: #d8e6d2; }
.guess-entry .game-entry-icon, .guess-entry .game-entry-start { color: #366455; }
.bubble-entry { background: #e1f0ed; color: #224b50; border-color: #a2c6c5; }
.bubble-entry:hover, .bubble-entry .game-entry-icon { background: #cde8e2; }
.bubble-entry .game-entry-icon, .bubble-entry .game-entry-start { color: #236770; }
.rope-entry { background: #f2eadc; color: #533a2e; border-color: #cbb69a; }
.rope-entry:hover, .rope-entry .game-entry-icon { background: #e9dbc0; }
.rope-entry .game-entry-icon, .rope-entry .game-entry-start { color: #75462d; }
.mouse-entry { background: #efe6d6; color: #51412e; border-color: #bdac8b; }
.mouse-entry:hover, .mouse-entry .game-entry-icon { background: #e9d6b6; }
.mouse-entry .game-entry-icon, .mouse-entry .game-entry-start { color: #704921; }
.toss-entry { background: #edf0dd; color: #40553a; border-color: #b7c3a4; }
.toss-entry:hover, .toss-entry .game-entry-icon { background: #dde6c8; }
.toss-entry .game-entry-icon, .toss-entry .game-entry-start { color: #46643b; }
.descent-entry { background: #e3eef3; color: #294c64; border-color: #aac4d2; }
.descent-entry:hover, .descent-entry .game-entry-icon { background: #d5e5ed; }
.descent-entry .game-entry-icon, .descent-entry .game-entry-start { color: #335e76; }
.parcel-entry { background: #f2e8d9; color: #5d4430; border-color: #c9ad8b; }
.parcel-entry:hover, .parcel-entry .game-entry-icon { background: #e9d9be; }
.parcel-entry .game-entry-icon, .parcel-entry .game-entry-start { color: #745432; }
.vault-entry { background: #e3ece6; color: #263a37; border-color: #97a89c; }
.vault-entry:hover, .vault-entry .game-entry-icon { background: #d0e0d7; }
.vault-entry .game-entry-icon, .vault-entry .game-entry-start { color: #365c50; }
.wind-entry { background: #e2f0ee; color: #24444a; border-color: #8da9a8; }
.wind-entry:hover, .wind-entry .game-entry-icon { background: #cae5df; }
.wind-entry .game-entry-icon, .wind-entry .game-entry-start { color: #345f62; }
.chalk-entry { background: #eeeedc; color: #384331; border-color: #a8ab8a; }
.chalk-entry:hover, .chalk-entry .game-entry-icon { background: #e0e3ca; }
.chalk-entry .game-entry-icon, .chalk-entry .game-entry-start { color: #4b6646; }
.inspection-entry { background: #f0e9de; color: #503e31; border-color: #b7a58f; }
.inspection-entry:hover, .inspection-entry .game-entry-icon { background: #e9dac6; }
.inspection-entry .game-entry-icon, .inspection-entry .game-entry-start { color: #765b46; }
.mine-entry { background: #efebf4; color: #40364d; border-color: #a299af; }
.mine-entry:hover, .mine-entry .game-entry-icon { background: #e3dbee; }
.mine-entry .game-entry-icon, .mine-entry .game-entry-start { color: #615273; }
.tide-entry { background: #e4f1ef; color: #23464e; border-color: #88aeb2; }
.tide-entry:hover, .tide-entry .game-entry-icon { background: #cde7e5; }
.tide-entry .game-entry-icon, .tide-entry .game-entry-start { color: #316778; }
.starlight-entry { background: #eee8f6; color: #413750; border-color: #ac9cb9; }
.starlight-entry:hover, .starlight-entry .game-entry-icon { background: #e3d9f0; }
.starlight-entry .game-entry-icon, .starlight-entry .game-entry-start { color: #65507e; }
.snow-bubble-entry { background: #e9edf7; color: #394369; border-color: #a6aec3; }
.snow-bubble-entry:hover, .snow-bubble-entry .game-entry-icon { background: #dbe2f2; }
.snow-bubble-entry .game-entry-icon, .snow-bubble-entry .game-entry-start { color: #53628f; }
:is(.game-categories button, .game-entry):focus-visible { outline: 2px solid #675688; outline-offset: 2px; }
</style>
