<script setup lang="ts">
import { goodsById, goodsImage } from './classic-catalog'
import { signinRetiredIds } from './classic-signin'
import type { WorkGift } from './classic-work'

defineProps<{ gifts: WorkGift[]; art: boolean }>()
</script>

<template>
  <ul class="task-gifts" aria-label="任务奖励">
    <li v-for="(gift, index) in gifts" :key="index">
      <img v-if="art && goodsImage(goodsById.get(gift.id))" :src="goodsImage(goodsById.get(gift.id))"
        alt="" width="26" height="26" loading="lazy" />
      <span>{{ gift.id === 'yb' ? '元宝道具' : goodsById.get(gift.id)?.name }} × {{ gift.quantity }}</span>
      <span v-if="signinRetiredIds.has(gift.id)" class="task-retired">绝版</span>
    </li>
  </ul>
</template>

<style scoped>
.task-gifts { display: flex; flex-wrap: wrap; gap: 4px 10px; list-style: none; margin: 0; padding: 0; }
.task-gifts li { display: flex; align-items: center; gap: 4px; font-size: .9rem; }
.task-gifts img { object-fit: contain; image-rendering: pixelated; }
.task-retired { color: #704322; background: #f3e3c9; border-radius: 4px; padding: 1px 4px; font-size: .8rem; }
</style>
