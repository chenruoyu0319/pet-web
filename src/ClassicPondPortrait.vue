<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { ClassicPet } from './classic-pet'
import type { pondModelIds } from './classic-pond'

const props = defineProps<{ model: typeof pondModelIds[number]; still: boolean; muted: boolean; portrait: string }>()
const host = ref<HTMLElement>()
let player: ClassicPet | undefined

function playback() {
  player?.setPlaying(!props.still && !document.hidden)
}

watch([host, () => props.model], ([target, model], _, cleanup) => {
  if (!target) return
  const active = new ClassicPet(target)
  player = active
  active.setMuted(props.muted)
  cleanup(() => {
    if (player === active) player = undefined
    active.destroy()
  })
  void active.startMovie(`pond-pet-${model}.swf`).then(() => {
    if (player === active) playback()
  }).catch(() => {
    if (player === active) {
      player = undefined
      active.destroy()
    }
  })
}, { flush: 'post' })
watch(() => props.still, playback)
watch(() => props.muted, muted => player?.setMuted(muted))
onMounted(() => document.addEventListener('visibilitychange', playback))
onUnmounted(() => document.removeEventListener('visibilitychange', playback))
</script>

<template>
  <span class="bank-portrait" aria-hidden="true">
    <span ref="host" class="bank-movie" />
    <img :src="portrait" alt="" width="82" height="82" />
  </span>
</template>

<style scoped>
.bank-portrait { overflow: hidden; }
/* The six shore models are positioned in the middle of a 550 × 400 Flash stage. */
.bank-movie { display: block; position: absolute; width: 550px; height: 400px; left: calc(50% - 255px); top: -104px; pointer-events: none; }
.bank-movie:not([data-ready]) { opacity: 0; }
.bank-portrait img { display: block; width: 100%; height: 100%; object-fit: contain; }
.bank-movie[data-ready] + img { visibility: hidden; }
</style>
