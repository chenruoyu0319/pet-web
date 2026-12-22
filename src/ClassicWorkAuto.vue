<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { companionActive, defaultWorkAuto, type WorkAuto } from './classic-work'

const props = defineProps<{ settings?: WorkAuto; coins: number; diamonds: number; now: number; busy: boolean; notice: string; status: string }>()
const emit = defineEmits<{ settings: [enabled: boolean, below: number, selfCare: boolean]; buy: [currency: 'coins' | 'diamonds', units: number] }>()
const settings = computed(() => props.settings ?? defaultWorkAuto)
const enabled = ref(settings.value.enabled)
const below = ref(settings.value.below)
const selfCare = ref(settings.value.selfCare !== false)
watch(() => settings.value.enabled, value => enabled.value = value)
watch(() => settings.value.below, value => below.value = value)
watch(() => settings.value.selfCare, value => selfCare.value = value !== false)
const units = ref(1)
const currency = ref<'coins' | 'diamonds'>('coins')
const active = computed(() => companionActive(settings.value, props.now))
const validUnits = computed(() => Number.isInteger(units.value) && units.value >= 1 && units.value <= 30)
const validThreshold = computed(() => Number.isInteger(below.value) && below.value >= 1 && below.value <= 100000)
const cost = computed(() => units.value * (currency.value === 'coins' ? 300 : 1))
const expiry = computed(() => active.value ? new Date(settings.value.until).toLocaleString('zh-CN', {
  year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit',
}) : '')
</script>

<template>
  <section class="work-auto" aria-label="贴心宝贝自动打工">
    <h3>贴心宝贝 · 自动打工</h3>
    <p>{{ active ? `有效至 ${expiry}` : '未开通' }}</p>
    <p>有效期内成长 +10%，幸运 +2。</p>
    <form class="auto-controls" @submit.prevent="emit('settings', enabled, below, selfCare)">
      <label><input v-model="enabled" type="checkbox" /> 元宝不足时自动打工</label>
      <label>低于 <input v-model.number="below" type="number" min="1" max="100000" required /> 元宝</label>
      <label><input v-model="selfCare" type="checkbox" /> 打工和旅行时自动使用背包道具照料</label>
      <button class="secondary" type="submit" :disabled="busy || !validThreshold || (enabled === settings.enabled && below === settings.below && selfCare === (settings.selfCare !== false))">保存</button>
    </form>
    <p>开通后，小屋会在空闲时挑选每小时收入最高且能胜任的岗位。</p>
    <p class="feedback" aria-live="polite">{{ status }}</p>
    <form class="auto-controls" @submit.prevent="emit('buy', currency, units)">
      <label>支付方式
        <select v-model="currency">
          <option value="coins">元宝 · 300 / 天</option>
          <option value="diamonds">钻石 · 1 颗 / 3 天</option>
        </select>
      </label>
      <label>{{ currency === 'coins' ? '天数' : '钻石数量' }} <input v-model.number="units" type="number" min="1" max="30" required /></label>
      <button class="secondary" type="submit" :disabled="busy || !validUnits || cost > (currency === 'coins' ? coins : diamonds)">
        {{ active ? '续期' : '开通' }} · {{ cost }} {{ currency === 'coins' ? '元宝' : '钻石' }}
      </button>
    </form>
    <p v-if="notice" class="feedback" role="status">{{ notice }}</p>
  </section>
</template>

<style scoped>
.work-auto { display: grid; gap: 7px; padding: 9px; border: 1px solid #dbc4a9; border-radius: 6px; background: #fff9eb; }
.auto-controls { display: flex; align-items: center; flex-wrap: wrap; gap: 7px; }
.auto-controls input[type='number'] { width: 5.4em; }
</style>
