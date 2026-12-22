<script setup lang="ts">
import type { FurnitureLayout } from './account-api'
import { furnitureItems, furnitureSlots } from './furniture'

defineProps<{ layout?: FurnitureLayout }>()
</script>

<template>
  <div class="room-furniture" aria-label="小屋摆设">
    <div v-for="entry in layout?.placements" :key="entry.slot" class="piece"
      :class="[entry.slot, entry.itemCode]" :data-slot="entry.slot" :data-item="entry.itemCode"
      role="img" :aria-label="furnitureSlots[entry.slot] + ' · ' + furnitureItems[entry.itemCode]">
      <i /><b />
    </div>
  </div>
</template>

<style scoped>
.room-furniture {
  position: absolute;
  inset: 0;
  pointer-events: none;
  container-type: inline-size;
}
.piece {
  position: absolute;
  bottom: 10%;
  transform: translateX(-50%);
  filter: drop-shadow(0.35cqw 0.45cqw 0 #703b4150);
}
.left { left: 20%; }
.middle { left: 50%; }
.right { left: 80%; }
.far_left { left: 9%; bottom: 3%; }
.far_right { left: 91%; bottom: 3%; }
.furniture_lamp {
  width: 7%;
  aspect-ratio: 0.86;
}
.furniture_lamp i {
  position: absolute;
  inset: 0 0 46%;
  z-index: 1;
  background: linear-gradient(90deg, #85423f, #e4a65f 27% 70%, #af6452);
  clip-path: polygon(22% 0, 78% 0, 78% 14%, 86% 14%, 86% 35%, 94% 35%, 94% 62%, 100% 62%, 100% 100%, 0 100%, 0 62%, 6% 62%, 6% 35%, 14% 35%, 14% 14%, 22% 14%);
  box-shadow: inset 0 -0.5cqw #733f47;
}
.furniture_lamp b {
  position: absolute;
  inset: 42% 41% 10%;
  background: #a66b42;
  border-inline: 0.22cqw solid #5f4038;
}
.furniture_lamp::after {
  content: '';
  position: absolute;
  inset: 84% 16% 0;
  background: #794f39;
  border: 0.22cqw solid #5f4038;
}
.furniture_cushion {
  width: 10%;
  aspect-ratio: 2.5;
  overflow: hidden;
  border-radius: 28% 30% 20% 20%;
  border: 0.3cqw solid #583d55;
  background: #c589a1;
  box-shadow: inset 0 -0.55cqw #926778;
}
.furniture_cushion i {
  position: absolute;
  inset: 0;
  background: repeating-linear-gradient(90deg, #f1bc9d80 0 1.3cqw, transparent 1.3cqw 2.55cqw),
    repeating-linear-gradient(0deg, #7e536880 0 0.7cqw, transparent 0.7cqw 1.5cqw);
}
.furniture_plant { width: 8%; aspect-ratio: .8; }
.furniture_plant i {
  position: absolute;
  inset: 0 0 26%;
  background: radial-gradient(ellipse at 25% 35%, #8fac63 0 23%, transparent 24%),
    radial-gradient(ellipse at 71% 28%, #5d884f 0 22%, transparent 23%),
    radial-gradient(ellipse at 54% 61%, #426344 0 36%, transparent 37%);
}
.furniture_plant b {
  position: absolute;
  inset: 65% 20% 0;
  clip-path: polygon(0 0, 100% 0, 82% 100%, 18% 100%);
  background: linear-gradient(#e0a87a 0 20%, #af664a 20% 85%, #804a44 85%);
}
.furniture_radio {
  width: 11%;
  aspect-ratio: 1.6;
  border: .38cqw solid #694534;
  border-radius: .7cqw;
  background: #c38857;
  box-shadow: inset 0 0 0 .3cqw #9b5b3d;
}
.furniture_radio i {
  position: absolute;
  inset: 20% 54% 18% 11%;
  background: repeating-linear-gradient(#7e5039 0 .5cqw, #b97e56 .5cqw .9cqw);
}
.furniture_radio b {
  position: absolute;
  inset: 22% 11% 43% 62%;
  background: #f2d497;
  border-bottom: .42cqw solid #633b36;
}
</style>
