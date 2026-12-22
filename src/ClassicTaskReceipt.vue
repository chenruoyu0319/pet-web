<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import ClassicTaskGifts from './ClassicTaskGifts.vue'
import type { WorkGift } from './classic-work'

defineProps<{ title: string; gifts: WorkGift[]; art: boolean }>()
const emit = defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement>()
const confirm = ref<HTMLButtonElement>()

onMounted(() => {
  dialog.value?.showModal()
  confirm.value?.focus()
})
onBeforeUnmount(() => dialog.value?.close())
</script>

<template>
  <dialog ref="dialog" class="task-receipt" aria-labelledby="task-receipt-title"
    aria-describedby="task-receipt-description" @keydown.esc.stop.prevent="emit('close')" @cancel.prevent="emit('close')">
    <h2 id="task-receipt-title">「{{ title }}」完成</h2>
    <p id="task-receipt-description">奖励已放进背包。</p>
    <ClassicTaskGifts :gifts="gifts" :art="art" />
    <button ref="confirm" class="primary" type="button" @click="emit('close')">确定</button>
  </dialog>
</template>

<style scoped>
.task-receipt { box-sizing: border-box; width: min(420px, calc(100% - 28px)); max-height: calc(100% - 28px); padding: 20px; border: 1px solid #ad967e; border-radius: 10px; background: #fff2d9; color: #322b41; }
.task-receipt::backdrop { background: #26213480; }
.task-receipt h2 { font-size: 1.15rem; margin: 0; }
.task-receipt p { margin: 8px 0 14px; }
.task-receipt .task-gifts { padding: 12px; background: #fffaed; border: 1px solid #dcc4a5; border-radius: 7px; }
.task-receipt button { display: block; min-width: 82px; margin: 16px 0 0 auto; }
</style>
