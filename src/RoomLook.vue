<script setup lang="ts">
import type { RoomSettings } from './account-api'
import roomBackground from './assets/room-warm-bedroom.png'

defineProps<{ settings?: RoomSettings }>()
</script>

<template>
  <div class="room-look" :data-backdrop="settings?.backdrop ?? 'warm'" :data-lighting="settings?.lighting ?? 'day'">
    <img :src="roomBackground" alt="" />
    <slot />
    <div class="room-light" aria-hidden="true" />
  </div>
</template>

<style scoped>
.room-look { position: relative; aspect-ratio: 16 / 9; background: #f1d9b5; overflow: hidden; }
img { position: absolute; inset: 0; width: 100%; height: 100%; image-rendering: pixelated; pointer-events: none; }
[data-backdrop="garden"] img { filter: hue-rotate(64deg) saturate(.78); }
.room-light { position: absolute; inset: 0; pointer-events: none; }
[data-lighting="lamplight"] .room-light { background: radial-gradient(ellipse at 22% 41%, #ffdf854d, #6c352839 75%); }
[data-lighting="moonlight"] .room-light { background: linear-gradient(145deg, #6b83de46, #211b5866); }
</style>
