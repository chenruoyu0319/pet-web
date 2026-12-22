import { HolidayUtil } from 'lunar-typescript'
import type { CareSave } from './classic-care.ts'
import type { PetDay } from './classic-calendar.ts'
import { catalog, goodsById, type TimedCategory } from './classic-catalog.ts'
import { scaleIncome } from './classic-economy.ts'
import { travelPhoto } from './classic-travel.ts'

export interface MailAttachments {
  goods: { id: string; quantity: number }[]
  coins: number
  diamonds: number
}

export interface PetMail extends MailAttachments {
  id: string
  receivedAt: number
  title: string
  message: string
  photoId?: string
  claimed?: true
}

export function validMailbox(mailbox: unknown): mailbox is PetMail[] {
  if (!Array.isArray(mailbox)) return false
  const ids = new Set<string>()
  return mailbox.every((mail: PetMail) => {
    if (!mail || typeof mail.id !== 'string' || ids.has(mail.id) || typeof mail.title !== 'string'
      || typeof mail.message !== 'string' || !Number.isSafeInteger(mail.receivedAt) || mail.receivedAt < 0 || mail.receivedAt > 8.64e15
      || !Number.isSafeInteger(mail.coins) || mail.coins < 0 || !Number.isSafeInteger(mail.diamonds) || mail.diamonds < 0
      || (mail.claimed !== undefined && mail.claimed !== true) || !Array.isArray(mail.goods)) return false
    ids.add(mail.id)
    if (mail.photoId !== undefined && (!travelPhoto(mail.photoId) || mail.id !== `travel-photo-${mail.photoId}`
      || mail.coins || mail.diamonds || mail.goods.length)) return false
    return mail.goods.every(item => item && (item.id === 'yb' || item.id === 'diamond'
      || Object.hasOwn(giftPools, goodsById.get(item.id)?.category ?? ''))
      && Number.isSafeInteger(item.quantity) && item.quantity > 0)
  })
}

const giftPools: Record<TimedCategory, typeof catalog> = {
  food: catalog.filter(good => good.category === 'food'),
  clean: catalog.filter(good => good.category === 'clean'),
  toy: catalog.filter(good => good.category === 'toy'),
  background: catalog.filter(good => good.category === 'background' && good.price === undefined),
}

function giftGoods(category: TimedCategory, count: number) {
  const pool = giftPools[category].slice()
  const original = category === 'food' || category === 'toy'
  return Array.from({ length: Math.min(pool.length, count) }, () => {
    const index = original ? Math.round(Math.random() * (pool.length - 1)) : Math.floor(Math.random() * pool.length)
    const [good] = pool.splice(index, 1)
    const quantity = category === 'background' ? 1
      : 1 + (original ? Math.round(Math.random() * 2) : Math.floor(Math.random() * 3))
    return { id: good!.id, quantity }
  })
}

function giftMail(id: string, title: string, message: string, coins: number, now: Date, diamonds = 0): PetMail {
  const goods = [...giftGoods('food', 3), ...giftGoods('toy', 2)]
  if (diamonds) goods.push(...giftGoods('clean', 1), ...giftGoods('background', 1))
  goods.push({ id: 'yb', quantity: coins })
  if (diamonds) goods.push({ id: 'diamond', quantity: diamonds })
  return { id, title, message, coins: 0, diamonds: 0, receivedAt: now.getTime(), goods }
}

export function deliverWelcomeMail(save: CareSave, now: Date): CareSave {
  if (save.hatching || save.buriedAt !== undefined || save.archivedMailIds?.includes('welcome') || save.mailbox?.some(mail => mail.id === 'welcome')) return save
  const welcome = giftMail('welcome', '欢迎来到企鹅小屋', '[host]，欢迎回家！这份见面礼，请收下吧。', scaleIncome(100, save.workDifficulty), now)
  return { ...save, mailbox: [welcome, ...(save.mailbox ?? [])] }
}

function holidayMailDate(day: PetDay | undefined, now: Date) {
  const year = now.getFullYear()
  const calendar = HolidayUtil.getHoliday(year, now.getMonth() + 1, now.getDate())
  if (!calendar) return day?.holiday ? { year, name: day.holiday } : undefined
  if (calendar.isWork()) return
  const name = calendar.getName()
  return { year: Number(calendar.getTarget().slice(0, 4)), name: name === '元旦节' ? '元旦' : name }
}

export function deliverPetMail(save: CareSave, day: PetDay | undefined, now: Date): CareSave {
  if (save.hatching || save.buriedAt !== undefined) return save
  let mailbox = save.mailbox ?? []
  const sent = (id: string) => save.archivedMailIds?.includes(id) || mailbox.some(mail => mail.id === id)
  const send = (id: string, title: string, message: string, coins: number, diamonds = 0) => {
    if (sent(id)) return
    mailbox = [giftMail(id, title, message, scaleIncome(coins, save.workDifficulty), now, diamonds), ...mailbox]
  }
  const year = now.getFullYear()
  if (save.bornAt !== undefined) {
    const born = new Date(save.bornAt)
    const age = year - born.getFullYear()
    if (age > 0 && born.getMonth() === now.getMonth() && born.getDate() === now.getDate()) {
      send(`birthday-${year}`, `${save.name}的 ${age} 周岁生日`, '谢谢你陪我又长大了一岁。生日礼物，我们一起拆吧！', 300)
    }
  }
  const holiday = holidayMailDate(day, now)
  if (holiday) {
    const { name, year } = holiday
    const prefix = `holiday-${year}-`
    // Older saves used separate keys for National Day and Mid-Autumn even if their holiday periods were combined.
    const combinedAlreadySent = name === '国庆中秋' && ['国庆节', '中秋节'].some(previous => sent(prefix + previous))
    if (!combinedAlreadySent) {
      const diamonds = 10 + [...name].reduce((sum, character) => sum + character.charCodeAt(0), 0) % 11
      send(prefix + name, `${name}礼物`, `[host]，${name}快乐！我们收到节日礼物啦。`, 200, diamonds)
    }
  }
  return mailbox !== save.mailbox && mailbox.length ? { ...save, mailbox } : save
}

export function claimPetMail(save: CareSave, id: string): CareSave | undefined {
  return claimPetMails(save, id)
}

export function claimPetMails(save: CareSave, id?: string): CareSave | undefined {
  return settleMailboxClaim(save, id)?.save
}

export function settleMailboxClaim(save: CareSave, id?: string) {
  if (save.hatching || save.buriedAt !== undefined || !save.mailbox) return
  const claims = save.mailbox.filter(mail => !mail.claimed && (id === undefined || mail.id === id))
  if (!claims.length) return
  const cap = Number.MAX_SAFE_INTEGER
  const inventory = { ...save.inventory }
  const goods = new Map<string, number>()
  const claimed = new Set(claims.map(mail => mail.id))
  let coins = save.coins
  let diamonds = save.diamonds ?? 0
  for (const mail of claims) {
    for (const good of mail.goods) {
      const before = inventory[good.id] ?? 0
      const after = Math.min(cap, before + good.quantity)
      inventory[good.id] = after
      if (after > before) goods.set(good.id, (goods.get(good.id) ?? 0) + (after - before))
    }
    coins = Math.min(cap, coins + mail.coins)
    diamonds = Math.min(cap, diamonds + mail.diamonds)
  }
  const updated: CareSave = {
    ...save, inventory, coins, diamonds, mailbox: save.mailbox.map(entry => claimed.has(entry.id) ? { ...entry, claimed: true } : entry),
  }
  const rewards: MailAttachments = {
    coins: coins - save.coins, diamonds: diamonds - (save.diamonds ?? 0),
    goods: Array.from(goods, ([id, quantity]) => ({ id, quantity })),
  }
  return { save: updated, rewards, claims }
}

export function archivePetMails(save: CareSave, id?: string): CareSave | undefined {
  if (save.hatching || save.buriedAt !== undefined || !save.mailbox) return
  const archived = save.mailbox.filter(mail => mail.claimed && (id === undefined || mail.id === id))
  if (!archived.length) return
  const ids = new Set(archived.map(mail => mail.id))
  return {
    ...save,
    mailbox: save.mailbox.filter(mail => !ids.has(mail.id)),
    archivedMailIds: [...new Set([...(save.archivedMailIds ?? []), ...ids])],
  }
}
