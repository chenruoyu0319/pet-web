<script setup lang="ts">
import { computed, ref } from 'vue'
import type { TravelDestination } from './account-api'

const props = defineProps<{ destinations: TravelDestination[]; disabled: boolean }>()
const emit = defineEmits<{ destination: [string]; journal: [string] }>()
const highlighted = ref('')
const chosen = computed(() => props.destinations.find(site => site.code === highlighted.value))
const visited = computed(() => props.destinations.filter(site => site.visited).length)
</script>

<template>
  <details class="travel-map">
    <summary>旅行地图 · 到访 {{ visited }}/{{ destinations.length }}</summary>
    <ol aria-label="旅行路线">
      <li v-for="site in destinations" :key="site.code">
        <button type="button" :aria-pressed="highlighted === site.code" @click="highlighted = site.code">
          <strong>{{ site.label }}</strong>
          <span>{{ site.visited ? '已到访' : site.unlock?.unlocked === false ? '未解锁' : '可前往' }}</span>
        </button>
      </li>
    </ol>
    <div v-if="chosen" class="travel-stop" aria-label="目的地详情">
      <p v-if="chosen.unlock?.unlocked === false">
        {{ chosen.unlock.requirement }}（{{ chosen.unlock.progress }}/{{ chosen.unlock.target }}）
      </p>
      <p v-else>{{ chosen.durationSeconds / 60 }} 分钟 · {{ chosen.itemName }}</p>
      <button v-if="chosen.unlock?.unlocked !== false" type="button" :disabled="disabled" @click="emit('destination', chosen.code)">选择此目的地</button>
      <button v-if="chosen.visited" type="button" @click="emit('journal', chosen.code)">查看此地旅行记录</button>
    </div>
  </details>
</template>

<style scoped>
.travel-map { margin-block: 12px; }
summary { cursor: pointer; }
ol { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px 14px; padding: 8px; margin: 8px 0; list-style: none; background: #e6e3c1; }
li { position: relative; }
li:nth-child(odd)::after { content: ''; position: absolute; inset: 50% -14px auto 100%; border-top: 2px dotted #897243; }
li button { width: 100%; min-height: 44px; display: grid; justify-items: start; background: #fff5db; border: 1px solid #957b5d; border-radius: 4px; cursor: pointer; }
li button[aria-pressed="true"] { outline: 2px solid #694e71; outline-offset: -2px; }
li span { font-size: .75rem; color: #4c5540; }
.travel-stop p { margin-block: 4px; }
.travel-stop button { margin: 0 4px 4px 0; min-height: 34px; font: inherit; }
</style>
