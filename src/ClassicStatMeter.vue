<script setup lang="ts">
import { computed } from 'vue'
import { statBand } from './classic-care'
import { meterTextures } from './classic-meter'

const props = defineProps<{ label: string; value: number; max: number; art: boolean; growth?: boolean }>()
const band = computed(() => props.growth ? 'growth' : statBand(props.value, props.max))
const fill = computed(() => Math.min(100, Math.max(0, props.value / props.max * 100)))
const assetRoot = import.meta.env.BASE_URL + '__classic-pet/'
</script>

<template>
  <span class="stat-meter" :data-skin="art || undefined" :data-band="band">
    <progress :aria-label="label" :data-band="band" :value="value" :max="max" />
    <span v-if="art" class="meter-track" aria-hidden="true">
      <span v-if="fill" class="meter-fill" :style="{ width: `${fill}%` }">
        <span v-for="([file, width], index) in meterTextures[band]" :key="file"
          :class="{ 'meter-center': index === 1 }"
          :style="{ backgroundImage: `url(${assetRoot}meter-${file})`, '--part-width': `${width}px` }" />
      </span>
    </span>
  </span>
</template>

<style scoped>
.stat-meter { position: relative; display: block; width: 100%; height: 14px; color: #426d92; }
.stat-meter[data-band="low"] { color: #a66a19; }
.stat-meter[data-band="critical"] { color: #a54b43; }
.stat-meter[data-band="growth"] { color: #547c67; }
.stat-meter progress { display: block; width: 100%; height: 100%; accent-color: currentColor; }
.stat-meter[data-skin] progress { opacity: 0; }
.meter-track { position: absolute; inset: 0; display: block; overflow: hidden; border-radius: 20px; background: #403e49; pointer-events: none; }
.meter-fill { height: 100%; display: flex; background: currentColor; }
@media (prefers-reduced-motion: no-preference) {
  .meter-fill { transition: width .32s ease-out; }
}
.meter-fill > span { flex: 0 1 var(--part-width); min-width: 0; background-size: var(--part-width) 100%; background-repeat: no-repeat; }
.meter-fill > .meter-center { flex: 1 1 0; background-repeat: repeat-x; }
@media (forced-colors: active) {
  .stat-meter[data-skin] progress { opacity: 1; }
  .meter-track { display: none; }
}
</style>
