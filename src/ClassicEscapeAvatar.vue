<script setup lang="ts">
defineProps<{ skin: 'blue' | 'violet'; stage: 'egg' | 'young' | 'adult'; result: 'hit' | 'clear'; animate: boolean }>()
</script>

<template>
  <span class="escape-avatar" :data-skin="skin" :data-stage="stage" :data-result="result" :data-animate="animate || undefined" aria-hidden="true">
    <span class="avatar-shadow" />
    <span class="avatar-motion">
      <span v-if="stage !== 'egg'" class="avatar-wing wing-left" />
      <span v-if="stage !== 'egg'" class="avatar-wing wing-right" />
      <span class="avatar-body"><span class="avatar-face"><i /><i /></span><span v-if="stage !== 'egg'" class="avatar-beak" /></span>
      <span v-if="stage === 'egg'" class="avatar-shell">◆</span>
      <span v-else class="avatar-feet"><i /><i /></span>
    </span>
  </span>
</template>

<style scoped>
.escape-avatar { --crest: #75cfef; --trim: #25829c; display: block; position: relative; width: 86px; height: 78px; }
.escape-avatar[data-skin='violet'] { --crest: #d8b0ee; --trim: #854994; }
.avatar-shadow { position: absolute; left: 17%; bottom: 6%; width: 66%; height: 13%; border-radius: 50%; background: #12111a80; }
.avatar-motion { position: absolute; inset: 0; }
.avatar-body { position: absolute; z-index: 1; inset: 14% 20% 16%; border: 2px solid var(--crest); border-radius: 48% 48% 42% 42%; background: #25303b; box-shadow: inset 0 -8px var(--trim); }
.avatar-face { display: flex; justify-content: center; align-items: flex-start; gap: 6px; position: absolute; inset: 15% 15% 13%; padding-top: 24%; border-radius: 50%; background: #f7eddb; }
.avatar-face i { width: 4px; height: 6px; border-radius: 50%; background: #382c49; }
.avatar-beak { position: absolute; width: 16%; height: 10%; left: 42%; top: 56%; border-radius: 50%; background: #ebae68; }
.avatar-feet { display: flex; position: absolute; z-index: 2; inset: auto 24% 11%; justify-content: space-between; }
.avatar-feet i { background: #ebae68; width: 43%; height: 8px; border-radius: 50%; }
.avatar-wing { position: absolute; top: 40%; width: 22%; height: 37%; border: 2px solid var(--trim); background: #263443; border-radius: 50%; }
.wing-left { left: 12%; transform-origin: right top; rotate: 21deg; }
.wing-right { right: 12%; transform-origin: left top; rotate: -21deg; }
[data-stage='egg'] .avatar-body { inset: 15% 24% 11%; border-radius: 49% 49% 43% 43%; background: var(--crest); }
[data-stage='egg'] .avatar-face { inset: 25% 20% 28%; padding-top: 21%; background: #343142; }
[data-stage='egg'] .avatar-face i { background: #fff1e4; }
.avatar-shell { position: absolute; z-index: 2; inset: auto 30% 17%; text-align: center; color: #f8f2e7; font-size: 12px; }
[data-stage='young'] .avatar-motion { scale: .86; transform-origin: center bottom; }
[data-stage='adult'] .avatar-body { inset: 8% 19% 15%; box-shadow: inset 0 -12px var(--trim); }
[data-skin='violet'] .avatar-body { border-style: double; border-width: 3px; }
[data-animate][data-stage='egg'][data-result='hit'] .avatar-motion { animation: egg-rock .59s ease-out; }
[data-animate][data-stage='egg'][data-result='clear'] .avatar-motion { animation: egg-hop .7s ease-out; }
[data-animate][data-stage='young'][data-result='hit'] .avatar-motion { animation: young-flinch .55s ease-out; }
[data-animate][data-stage='young'][data-result='clear'] .avatar-motion { animation: young-hop .7s ease-out; }
[data-animate][data-stage='adult'][data-result='hit'] .avatar-motion { animation: adult-lean .6s ease-out; }
[data-animate][data-stage='adult'][data-result='clear'] .wing-right { animation: adult-salute .7s ease-out; }
@keyframes egg-rock { 20% { transform: rotate(-19deg); } 45% { transform: rotate(12deg); } 75% { transform: rotate(-5deg); } }
@keyframes egg-hop { 33% { transform: translateY(-17px) rotate(-8deg); } 76% { transform: translateY(-8px) rotate(4deg); } }
@keyframes young-flinch { 30% { transform: translateX(-13px) rotate(-13deg); } 60% { transform: translateX(3px); } }
@keyframes young-hop { 26% { transform: translateY(-17px) scale(.91, 1.08); } 50% { transform: scale(1.1, .89); } 72% { transform: translateY(-12px); } }
@keyframes adult-lean { 32% { transform: translateY(8px) rotate(12deg); } 64% { transform: translateY(3px) rotate(4deg); } }
@keyframes adult-salute { 32%, 63% { transform: rotate(-62deg); } 49% { transform: rotate(-78deg); } }
@media (prefers-reduced-motion: reduce) { [data-animate] .avatar-motion, [data-animate] .wing-right { animation: none !important; } }
</style>
