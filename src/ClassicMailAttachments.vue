<script setup lang="ts">
import { goodsById, goodsImage } from './classic-catalog'
import { signinRetiredIds } from './classic-signin'
import type { MailAttachments } from './classic-mail'

defineProps<{ attachments: MailAttachments; art: boolean; label: string }>()
</script>

<template>
  <ul class="mail-attachments" :aria-label="label">
    <li v-if="attachments.coins">元宝余额 +{{ attachments.coins }}</li>
    <li v-if="attachments.diamonds">钻石余额 +{{ attachments.diamonds }}</li>
    <li v-for="(item, index) in attachments.goods" :key="index">
      <img v-if="art && goodsImage(goodsById.get(item.id))" :src="goodsImage(goodsById.get(item.id))"
        alt="" width="24" height="24" loading="lazy" />
      <span>{{ item.id === 'yb' ? '元宝道具' : goodsById.get(item.id)?.name }} × {{ item.quantity }}</span>
      <small v-if="signinRetiredIds.has(item.id)">绝版</small>
    </li>
  </ul>
</template>

<style scoped>
.mail-attachments { display: flex; flex-wrap: wrap; gap: 4px 7px; margin: 0; padding: 0; list-style: none; }
.mail-attachments li { display: flex; align-items: center; gap: 4px; padding: 2px 6px; border-radius: 4px; background: #f3e7ce; font-size: .9rem; }
.mail-attachments img { flex: none; object-fit: contain; image-rendering: pixelated; }
.mail-attachments small { color: #704322; }
</style>
