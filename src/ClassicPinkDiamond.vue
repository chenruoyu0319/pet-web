<script setup lang="ts">
import { computed, ref } from 'vue'
import type { CareSave } from './classic-care'
import { pinkMonthlyCost, pinkQuote, pinkStatus, type PinkQuote, type PinkResult } from './classic-pink-diamond'

const props = defineProps<{ pet: CareSave; now: number; busy: boolean; buy: (quote: PinkQuote) => Promise<PinkResult> }>()
const months = ref<number | ''>(1)
const notice = ref('')
const failed = ref(false)
const status = computed(() => pinkStatus(props.pet, props.now))
const date = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', dateStyle: 'medium', timeStyle: 'short', hour12: false })
const cost = computed(() => (months.value || 0) * pinkMonthlyCost)
const valid = computed(() => typeof months.value === 'number' && Number.isInteger(months.value) && months.value >= 1 && months.value <= 12)

async function purchase() {
  if (!valid.value || months.value === '' || props.busy) return
  const result = await props.buy(pinkQuote(props.pet, months.value, props.now))
  failed.value = 'error' in result
  notice.value = 'error' in result ? result.error : `已开通，到期时间 ${date.format(result.save.pinkDiamond!.until)}。`
}
</script>

<template>
  <section class="pink-plan" aria-label="粉钻会员">
    <p v-if="status.active"><strong>粉钻 Lv. {{ status.level }}{{ status.annual ? ' · 年费' : '' }}</strong> · {{ date.format(status.until) }} 到期</p>
    <p v-else>粉钻未开通</p>
    <p>粉钻成长 {{ status.points }}<span v-if="status.next"> / {{ status.next }}</span> · 有效期内每天增加 20 点</p>
    <p>商城八折，可购买粉钻专属道具。成长每小时额外 +10，幸运每级 +2。</p>
    <p>每日可多抽一次成长值，在线礼包每次获得两件道具。</p>
    <form class="pink-order" @submit.prevent="purchase">
      <label>月数 <input v-model.number="months" type="number" min="1" max="12" step="1" required /></label>
      <span>钻石 {{ pet.diamonds ?? 0 }} · 本次 {{ cost }}</span>
      <button class="primary" type="submit" :disabled="busy || !valid || cost > (pet.diamonds ?? 0)">
        {{ status.active ? '确认续费' : '确认开通' }}
      </button>
    </form>
    <p v-if="valid && cost > (pet.diamonds ?? 0)">还差 {{ cost - (pet.diamonds ?? 0) }} 颗钻石。</p>
    <p>10 钻石有效 30 天。一次开通 12 个月，有效 365 天。</p>
    <p v-if="notice" :role="failed ? 'alert' : 'status'">{{ notice }}</p>
  </section>
</template>

<style scoped>
.pink-plan { display: grid; gap: 8px; }
.pink-plan p { margin: 0; }
.pink-order { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.pink-order input { width: 4em; font: inherit; }
</style>
