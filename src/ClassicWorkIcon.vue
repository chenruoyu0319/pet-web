<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ kind: 'work' | 'work-study' | 'back' }>()
const root = import.meta.env.BASE_URL + '__classic-pet/'
const frames = computed(() => Object.fromEntries([0, 1, 2, 3].map(frame =>
  [`--frame-${frame}`, `url("${root}${props.kind}-button-${frame}.png")`])))
</script>

<template><span class="button-icon" :style="frames" aria-hidden="true" /></template>

<style scoped>
.button-icon { display: inline-block; width: 23px; height: 23px; flex: 0 0 23px; vertical-align: middle; background: var(--frame-0) center / contain no-repeat; }
button:hover .button-icon,
button:focus-visible .button-icon { background-image: var(--frame-1); }
button:active .button-icon { background-image: var(--frame-2); }
button:disabled .button-icon { background-image: var(--frame-3); }
</style>
