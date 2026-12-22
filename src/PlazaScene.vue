<script setup lang="ts">
import { onMounted, ref } from 'vue'
import plazaBackground from './assets/plaza-autumn.png'

const emit = defineEmits<{ home: []; memory: []; pond: [] }>()
const homeButton = ref<HTMLButtonElement>()
const talking = ref(false)
onMounted(() => homeButton.value?.focus({ preventScroll: true }))
</script>

<template>
  <section class="plaza-scene" aria-label="小广场">
    <img class="plaza-backdrop" :src="plazaBackground" alt="" />
    <button ref="homeButton" class="plaza-door" type="button" @click="emit('home')">回小屋</button>
    <button class="plaza-npc" type="button" :aria-expanded="talking" aria-controls="plaza-dialogue" @click="talking = !talking">
      <span class="rabbit" aria-hidden="true"><i /></span>
      和青禾聊聊
    </button>
    <button class="plaza-game" type="button" @click="emit('memory')">记忆配对</button>
    <button class="plaza-pond" type="button" @click="emit('pond')">鱼塘</button>
    <p v-show="talking" id="plaza-dialogue" class="plaza-dialogue" role="status">
      <strong>青禾</strong>　欢迎来广场！右边桌上有一副牌，想玩就翻两张试试。
    </p>
  </section>
</template>

<style scoped>
.plaza-scene { position: relative; aspect-ratio: 16 / 9; isolation: isolate; background: #d9a875; }
.plaza-backdrop { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.plaza-scene button {
  position: absolute; transform: translateX(-50%); min-height: 44px; white-space: nowrap;
  padding: 4px 10px; border: 2px solid #544233; border-radius: 5px;
  color: #392e2b; background: #ffedc9; box-shadow: 0 2px #544233; font: 650 .875rem system-ui, sans-serif;
  cursor: pointer;
}
.plaza-scene button:focus-visible { outline: 3px solid #75426b; outline-offset: 2px; }
.plaza-door { left: 26%; top: 59%; }
.plaza-npc { left: 53%; top: 65%; }
.plaza-game { left: 82%; top: 59%; }
.plaza-pond { left: 83%; bottom: 5%; }
.rabbit {
  position: absolute; pointer-events: none; width: 27px; height: 22px; left: 50%; bottom: calc(100% + 4px);
  transform: translateX(-50%); border: 2px solid #624c4a; border-radius: 7px 7px 5px 5px;
  background: #faf0dc; box-shadow: 0 5px 0 -2px #6c9277;
}
.rabbit::before, .rabbit::after {
  content: ''; position: absolute; bottom: 98%; height: 14px; width: 6px; background: #edc3b6;
  border: 2px solid #624c4a; border-radius: 4px 4px 0 0;
}
.rabbit::before { left: 2px; }
.rabbit::after { right: 2px; }
.rabbit i {
  position: absolute; left: 6px; top: 8px; height: 3px; width: 3px; background: #624c4a;
  box-shadow: 9px 0 #624c4a, 5px 4px #e2a294;
}
.plaza-dialogue {
  position: absolute; inset: 8px 12px auto; width: fit-content; max-width: calc(100% - 42px); margin: 0;
  padding: 6px 8px; border: 1px solid #74573b; border-radius: 5px; background: #fff5dc;
}
@media (max-width: 480px) {
  .plaza-scene button { padding-inline: 4px; font-size: .75rem; }
  .plaza-door { left: 19%; }
  .plaza-game { left: 84%; }
  .plaza-dialogue { font-size: .85rem; }
}
</style>
