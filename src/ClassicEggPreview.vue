<script setup lang="ts">
import { ref, watch } from 'vue'
import { ClassicPet, type ClassicAppearance } from './classic-pet'

const props = defineProps<{ look: ClassicAppearance; portrait: string; selected: boolean; still: boolean; muted: boolean }>()
const emit = defineEmits<{ retiring: [pending: Promise<void>] }>()
const host = ref<HTMLElement>()
let player: ClassicPet | undefined

function release(active: ClassicPet) {
  if (player !== active) return
  player = undefined
  const pending = active.destroy()
  if (pending) emit('retiring', pending)
}

watch([host, () => props.still], ([target, still], _, cleanup) => {
  if (!target || still) return
  const active = new ClassicPet(target, () => props.selected && !props.still)
  active.setMuted(props.muted)
  player = active
  cleanup(() => release(active))
  void active.start('stand', props.look).catch(() => release(active))
}, { flush: 'post' })

watch(() => props.muted, muted => player?.setMuted(muted))

watch(() => props.selected, selected => {
  const active = player
  if (!active) return
  if (selected) void active.play('greet', true).catch(() => release(active))
  else active.finishAnimation()
})
</script>

<template>
  <span class="egg-preview" aria-hidden="true">
    <span ref="host" class="egg-player" />
    <img class="egg-portrait" :src="portrait" alt="" width="140" height="140" fetchpriority="high" />
  </span>
</template>

<style scoped>
.egg-player, .egg-portrait { position: absolute; inset: 0; width: 100%; height: 100%; }
.egg-player { display: block; pointer-events: none; }
.egg-player:not([data-ready]) { opacity: 0; }
.egg-player[data-ready] + .egg-portrait { visibility: hidden; }
</style>
