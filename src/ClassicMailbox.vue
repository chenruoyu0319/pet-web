<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import ClassicMailAttachments from './ClassicMailAttachments.vue'
import type { MailAttachments, PetMail } from './classic-mail'
import { travelPhoto, travelPhotoImage, type TravelShot } from './classic-travel'

const props = defineProps<{ messages: PetMail[]; album: TravelShot[]; coins: number; diamonds: number; owner: string; art: boolean;
  busy: boolean; notice: string; focusId?: string; receipt?: { title: string; dialogue: string; rewards: MailAttachments } }>()
const emit = defineEmits<{ update: [action: 'claim' | 'archive', id?: string]; close: []; wallet: [] }>()
const hasCurrencyItems = computed(() => props.receipt?.rewards.goods.some(item => item.id === 'yb' || item.id === 'diamond'))
const page = ref(1)
const pageSize = 3
const ordered = computed(() => props.messages.slice().sort((a, b) => b.receivedAt - a.receivedAt))
const pages = computed(() => Math.max(1, Math.ceil(ordered.value.length / pageSize)))
const currentPage = computed(() => Math.min(page.value, pages.value))
const visible = computed(() => ordered.value.slice((currentPage.value - 1) * pageSize, currentPage.value * pageSize))
const pending = computed(() => props.messages.filter(mail => !mail.claimed).length)
const processed = computed(() => props.messages.length - pending.value)
const dateFormat = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short' })
const artRoot = import.meta.env.BASE_URL + '__classic-pet/'
const dialog = ref<HTMLDialogElement>()
const heading = ref<HTMLHeadingElement>()
const confirmation = ref<HTMLElement>()
const photo = ref<PetMail>()
const photoHeading = ref<HTMLHeadingElement>()
const shot = computed(() => props.album.find(item => item.id === photo.value?.photoId))
const missing = ref(new Set<string>())
let restoreId: string | undefined
let restoreFocus = false

function picture(id: string) {
  return props.art && !missing.value.has(id) ? travelPhotoImage(id) : undefined
}

function focusMail(id: string) {
  return dialog.value?.querySelector<HTMLElement>(`[data-mail-id="${CSS.escape(id)}"] h3`)
}

async function goTo(next: number) {
  page.value = next
  await nextTick()
  dialog.value?.querySelector<HTMLElement>('.mail-list h3')?.focus()
}

function update(action: 'claim' | 'archive', event: MouseEvent, id?: string) {
  restoreFocus = document.activeElement === event.currentTarget
  restoreId = id
  emit('update', action, id)
}

async function showPhoto(mail: PetMail) {
  photo.value = mail
  if (!mail.claimed) emit('update', 'claim', mail.id)
  await nextTick()
  photoHeading.value?.focus()
}

async function backToInbox() {
  const id = photo.value?.id
  photo.value = undefined
  await nextTick()
  const target = id && focusMail(id)
  if (target) target.focus()
  else heading.value?.focus()
}

function close() {
  if (photo.value) void backToInbox()
  else emit('close')
}

watch(pages, count => { if (page.value > count) page.value = count })
watch(() => props.focusId, async id => {
  if (!id) return
  const index = ordered.value.findIndex(mail => mail.id === id)
  if (index < 0) return
  page.value = Math.floor(index / pageSize) + 1
  await nextTick()
  focusMail(id)?.focus()
})
watch(() => props.receipt, receipt => {
  if (receipt && !photo.value) confirmation.value?.focus()
}, { flush: 'post' })
watch(() => props.busy, busy => {
  if (busy || !restoreFocus) return
  restoreFocus = false
  if (!props.receipt && document.activeElement === document.body) {
    const target = (restoreId ? focusMail(restoreId) : undefined) ?? dialog.value?.querySelector<HTMLElement>('.mail-list h3') ?? heading.value
    target?.focus()
  }
}, { flush: 'post' })
onMounted(() => {
  dialog.value?.showModal()
  heading.value?.focus()
  if (!props.focusId) return
  const index = ordered.value.findIndex(mail => mail.id === props.focusId)
  if (index < 0) return
  page.value = Math.floor(index / pageSize) + 1
  void nextTick(() => { if (props.focusId) focusMail(props.focusId)?.focus() })
})
onBeforeUnmount(() => dialog.value?.close())
</script>

<template>
  <dialog ref="dialog" class="mailbox" aria-labelledby="mailbox-title" @cancel.prevent="close" @keydown.esc.stop.prevent="close">
    <header class="mail-header">
      <h2 id="mailbox-title" ref="heading" tabindex="-1">邮箱</h2>
      <div class="mail-wallet"><span>元宝 <strong>{{ coins }}</strong></span><span>钻石 <strong>{{ diamonds }}</strong></span></div>
      <button class="secondary mail-close" type="button" :aria-label="photo ? '返回邮箱' : '关闭邮箱'" @click="close">×</button>
    </header>
    <div v-if="photo?.photoId" class="mail-preview">
      <button type="button" class="secondary" @click="backToInbox">返回邮箱</button>
      <h3 ref="photoHeading" tabindex="-1">{{ photo.title }}</h3>
      <img v-if="picture(photo.photoId)" :src="picture(photo.photoId)" :alt="photo.title" @error="missing.add(photo.photoId)" />
      <p v-else class="mail-no-image">照片当前不可显示。</p>
      <p class="mail-meta">
        {{ shot?.city }} {{ dateFormat.format(shot?.at ?? photo.receivedAt) }}{{ travelPhoto(photo.photoId)?.b ? ' · 和旅游搭子' : '' }}
      </p>
      <p>{{ photo.message.replaceAll('[host]', () => owner) }}</p>
      <p v-if="notice" class="feedback" role="status">{{ notice }}</p>
    </div>
    <template v-else>
      <div class="mail-content">
        <p class="mail-meta">共 {{ messages.length }} 封 · {{ pending }} 封待处理</p>
        <section v-if="receipt" ref="confirmation" class="mail-receipt" role="status" tabindex="-1">
          <h3>{{ receipt.title }}</h3>
          <p v-if="receipt.dialogue" class="mail-dialogue">{{ receipt.dialogue }}</p>
          <ClassicMailAttachments v-if="receipt.rewards.goods.length || receipt.rewards.coins || receipt.rewards.diamonds"
            :attachments="receipt.rewards" :art="art" label="实际到账" />
          <button v-if="hasCurrencyItems" class="secondary" type="button" @click="emit('wallet')">去背包使用</button>
        </section>
        <p v-if="notice" class="feedback" role="status">{{ notice }}</p>
        <ul v-if="visible.length" class="mail-list" aria-label="邮件">
          <li v-for="mail in visible" :key="mail.id" class="mail-card" :data-mail-id="mail.id" :data-processed="mail.claimed || undefined">
            <div class="mail-envelope" aria-hidden="true">
              <img v-if="art" :src="artRoot + (mail.claimed ? 'mail-claimed.png' : 'mail-pending.png')" alt="" width="30" height="28" />
              <span v-else>✉</span>
            </div>
            <div class="mail-letter">
              <h3 tabindex="-1">{{ mail.title }}</h3>
              <p class="mail-meta"><time :datetime="new Date(mail.receivedAt).toISOString()">{{ dateFormat.format(mail.receivedAt) }}</time>
                <span>{{ mail.photoId ? (mail.claimed ? '已读' : '未读') : (mail.claimed ? '已领取' : '待领取') }}</span></p>
              <p>{{ mail.message.replaceAll('[host]', () => owner) }}</p>
              <button v-if="mail.photoId" type="button" class="secondary mail-postcard" :disabled="busy"
                :aria-label="'查看明信片 · ' + mail.title" @click="showPhoto(mail)">
                <img v-if="picture(mail.photoId)" :src="picture(mail.photoId)" alt="" width="65" height="44" loading="lazy" @error="missing.add(mail.photoId)" />
                <span>查看明信片</span>
              </button>
              <ClassicMailAttachments v-else :attachments="mail" :art="art" label="邮件附件" />
            </div>
            <div class="mail-card-actions">
              <button v-if="mail.claimed" type="button" class="secondary" :disabled="busy"
                :aria-label="'删除 · ' + mail.title" @click="update('archive', $event, mail.id)">删除</button>
              <button v-else type="button" :class="mail.photoId ? 'secondary' : 'primary'" :disabled="busy"
                :aria-label="(mail.photoId ? '标为已读 · ' : '领取 · ') + mail.title"
                @click="update('claim', $event, mail.id)">{{ mail.photoId ? '标为已读' : '领取' }}</button>
            </div>
          </li>
        </ul>
        <p v-else class="mail-empty">暂无邮件</p>
      </div>
      <footer class="mail-footer">
        <nav aria-label="邮箱分页">
          <button type="button" class="secondary" :disabled="currentPage === 1" @click="goTo(currentPage - 1)">上一页</button>
          <output aria-live="polite">{{ currentPage }} / {{ pages }}</output>
          <button type="button" class="secondary" :disabled="currentPage === pages" @click="goTo(currentPage + 1)">下一页</button>
        </nav>
        <div class="mail-batch">
          <button type="button" class="primary" :disabled="busy || !pending" @click="update('claim', $event)">一键领取</button>
          <button type="button" class="secondary" :disabled="busy || !processed" @click="update('archive', $event)">删除已处理</button>
        </div>
      </footer>
    </template>
  </dialog>
</template>

<style scoped>
.mailbox { box-sizing: border-box; width: min(760px, calc(100% - 28px)); max-height: calc(100% - 28px); padding: 0; border: 1px solid #ad967e; border-radius: 10px; background: #fff2d9; color: #322b41; }
.mailbox::backdrop { background: #262134ac; }
.mail-header, .mail-footer { position: sticky; z-index: 1; display: flex; align-items: center; gap: 10px; padding: 10px 16px; background: #ead9b8; }
.mail-header { top: 0; border-bottom: 1px solid #d4bc9b; }
.mail-header h2, .mailbox h3, .mailbox p { margin: 0; }
.mail-header h2 { font-size: 1.15rem; }
.mail-wallet, .mail-meta { display: flex; align-items: center; gap: 4px 12px; flex-wrap: wrap; color: #5e516d; font-size: .9rem; }
.mail-wallet { margin-left: auto; }
.mail-close { min-width: 36px; font-size: 1.15rem; }
.mail-content, .mail-preview { display: grid; align-content: start; gap: 10px; padding: 14px 16px; }
.mail-content { min-block-size: 280px; }
.mail-list { display: grid; gap: 8px; list-style: none; padding: 0; margin: 0; }
.mail-card { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 9px; padding: 10px; border-radius: 7px; border: 1px solid #dbc4a9; background: #fff9eb; }
.mail-card[data-processed] { background: #fff6e5; }
.mail-letter { display: grid; gap: 5px; min-width: 0; overflow-wrap: anywhere; }
.mail-letter h3, .mail-receipt h3, .mail-preview h3 { font-size: 1rem; }
.mail-envelope { padding-top: 3px; color: #735a89; font-size: 1.35rem; }
.mail-envelope img { object-fit: contain; image-rendering: pixelated; }
.mail-card-actions { align-self: center; }
.mail-postcard { justify-self: start; display: flex; align-items: center; gap: 8px; }
.mail-postcard img { object-fit: cover; border-radius: 3px; }
.mail-receipt { display: grid; gap: 6px; padding: 8px 10px; border: 1px solid #afc49e; border-radius: 6px; background: #edf3e2; }
.mail-receipt button { justify-self: start; }
.mail-dialogue { color: #4d5946; }
.mail-empty { align-self: center; padding: 18px 0; text-align: center; color: #5e516d; }
.mail-footer { bottom: 0; flex-wrap: wrap; justify-content: space-between; border-top: 1px solid #d4bc9b; }
.mail-footer nav, .mail-batch { display: flex; gap: 5px; align-items: center; }
.mail-footer output { text-align: center; min-width: 40px; font-variant-numeric: tabular-nums; }
.mail-preview button { justify-self: start; }
.mail-preview img { justify-self: center; width: auto; max-width: 100%; max-height: 65dvh; border: 1px solid #dbc4a9; border-radius: 6px; }
.mail-no-image { padding: 12px; background: #fff9eb; }
@media (max-width: 540px) {
  .mail-header, .mail-content, .mail-footer, .mail-preview { padding-inline: 10px; }
  .mail-card { grid-template-columns: auto minmax(0, 1fr); }
  .mail-card-actions { grid-column: 2; justify-self: end; }
}
</style>
