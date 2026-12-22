<script setup lang="ts">
import { travelMap } from './classic-travel'

defineProps<{ counts: Record<string, number>; destination?: string; selected: string; marker?: string }>()
const emit = defineEmits<{ select: [city: string] }>()
</script>

<template>
  <div class="travel-map-frame">
    <svg class="travel-map" :viewBox="`0 0 ${travelMap.w} ${travelMap.h}`" aria-hidden="true">
      <path v-for="place in travelMap.provinces" :key="place.name" :d="place.d"
        :class="{ visited: counts[place.name], selected: selected === place.name, destination: destination === place.name }"
        @click="emit('select', place.name)">
        <title>{{ place.name }} · {{ counts[place.name] ? `已到访 ${counts[place.name]} 次` : '未到访' }}{{ destination === place.name ? ' · 本次目的地' : '' }}</title>
      </path>
      <g v-for="place in travelMap.provinces" :key="place.name">
        <image v-if="marker && counts[place.name]" :href="marker" :x="place.x - 4.5" :y="place.y - 17" width="9" height="9" />
        <text :x="place.x" :y="place.y">{{ place.name }}</text>
        <circle v-if="destination === place.name" class="travel-location" :cx="place.x" :cy="place.y + 5" r="2.8" />
      </g>
    </svg>
    <ul class="travel-legend" aria-label="地图图例">
      <li>未到访</li>
      <li class="visited">已到访</li>
      <li class="destination">本次目的地</li>
    </ul>
  </div>
</template>

<style scoped>
.travel-map-frame { --unvisited: #eee0c6; --visited: #eca67e; --destination: #82b5aa; }
.travel-map { display: block; width: 100%; max-height: 100%; }
.travel-map path { fill: var(--unvisited); stroke: #fff8e9; stroke-width: 1.1; cursor: pointer; }
.travel-map path.visited { fill: var(--visited); }
.travel-map path.destination { fill: var(--destination); }
.travel-map path.selected, .travel-map path:hover { stroke: #784d47; stroke-width: 2; }
.travel-map g { pointer-events: none; }
.travel-map text { fill: #563b41; font-size: 8.3px; text-anchor: middle; pointer-events: none; paint-order: stroke; stroke: #fff8e9; stroke-width: 1.3; }
.travel-location { fill: #285c54; stroke: #fff8e9; stroke-width: 1.2; }
.travel-legend { display: flex; flex-wrap: wrap; gap: 6px 14px; list-style: none; margin: 3px 0 0; padding: 0; font-size: .9rem; }
.travel-legend li { display: inline-flex; align-items: center; gap: 5px; }
.travel-legend li::before { content: ''; width: 10px; height: 10px; border: 1px solid #837363; border-radius: 3px; background: var(--unvisited); }
.travel-legend li.visited::before { background: var(--visited); }
.travel-legend li.destination::before { background: var(--destination); border-radius: 50%; }
</style>
