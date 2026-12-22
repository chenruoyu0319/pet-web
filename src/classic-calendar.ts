import { Solar } from 'lunar-typescript'

export interface PetDay {
  key: string
  holiday?: string
  greeting?: string
  remarks: string[]
}

const solarHolidays: Record<string, string> = { '01-01': '元旦', '05-01': '劳动节', '10-01': '国庆节' }
const lunarHolidays: Record<string, string> = { '1-1': '春节', '5-5': '端午节', '8-15': '中秋节' }
const solarFestivals: Record<string, string> = { '02-14': '情人节', '06-01': '儿童节', '12-24': '平安夜', '12-25': '圣诞节' }
const lunarFestivals: Record<string, string> = { '1-15': '元宵节', '7-7': '七夕', '9-9': '重阳节', '12-8': '腊八节' }
const festivalLines: Record<string, string> = {
  除夕: '今天是除夕，年夜饭记得给我留个位置呀！',
  春节: '新年到啦！[host]，祝你新的一年开开心心。',
  清明节: '今天清明，出去走走的话，记得带件外套。',
  端午节: '端午安康！[host]今天吃甜粽还是咸粽？',
  中秋节: '中秋快乐！今晚一起看月亮吧。',
  元宵节: '元宵节到啦！[host]喜欢什么馅的汤圆？',
}

const hourGreetings = [
  [23, '[host]，夜深了，我陪你坐一会儿。'],
  [19, '[host]，晚上好，来陪我玩一会儿吧。'],
  [17, '[host]，天快黑啦，今天过得怎么样？'],
  [13, '[host]，下午好！抽空伸个懒腰吧。'],
  [11, '[host]，中午好，别忘了吃午饭。'],
  [8, '[host]，早上好！今天也一起加油。'],
  [5, '[host]，天刚亮，你起得真早呀。'],
  [0, '[host]，夜深了，我陪你坐一会儿。'],
] as const

export function timeGreeting(now: Date) {
  return hourGreetings.find(([hour]) => now.getHours() >= hour)![1]
}

const lateGreeting = ['[host]，窗外只剩月亮还亮着呢。', '晚安~'] as const
const arrivalGreetings = [
  [23, lateGreeting],
  [19, ['[host]，放下手里的事，一起听听晚风吧。', '来玩吧']],
  [17, ['[host]，夕阳给窗框镶了金边。', '还不错']],
  [13, ['[host]，午后的阳光刚好照在书桌上。', '好主意']],
  [11, ['饭点到了，[host]，咱们摆好餐具吧。', '好的~']],
  [8, ['[host]，我刚刚把小屋的窗户打开了。', '早上好~']],
  [5, ['[host]，鸟儿的第一场合唱刚刚开始。', '早起的鸟儿']],
  [0, lateGreeting],
] as const

export function arrivalGreeting(now: Date) {
  const [, welcome] = arrivalGreetings.find(([hour]) => now.getHours() >= hour)!
  return Math.random() < .5 ? welcome : [timeGreeting(now), welcome[1]] as const
}

function monthDay(date: Date) {
  return `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function localDateKey(date: Date) {
  return `${date.getFullYear()}-${monthDay(date)}`
}

let cached: { key: string; value: Promise<PetDay> } | undefined

export function petDay(now: Date): Promise<PetDay> {
  const key = localDateKey(now)
  if (cached?.key === key) return cached.value
  const value = Promise.resolve().then((): PetDay => {
    const remarks = now.getDay() === 0 || now.getDay() === 6 ? ['周末啦，[host]，今天慢慢来。'] : []
    const dateIn = (offset: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, 12)
    const lunarOf = (date: Date) => Solar.fromYmd(date.getFullYear(), date.getMonth() + 1, date.getDate()).getLunar()
    const lunarKey = (lunar: ReturnType<typeof lunarOf>) => `${lunar.getMonth()}-${lunar.getDay()}`
    const holidayOf = (date: Date, lunar: ReturnType<typeof lunarOf>) =>
      solarHolidays[monthDay(date)] ?? lunarHolidays[lunarKey(lunar)] ?? (lunar.getJieQi() === '清明' ? '清明节' : undefined)
    const lunar = lunarOf(now)
    const holiday = holidayOf(now, lunar)
    const festival = lunarKey(lunarOf(dateIn(1))) === '1-1' ? '除夕'
      : holiday ?? solarFestivals[monthDay(now)] ?? lunarFestivals[lunarKey(lunar)]
    const term = lunar.getJieQi()
    const greeting = festival ? festivalLines[festival] ?? `[host]，${festival}快乐！`
      : term ? `[host]，今天是${term}，记得照顾好自己呀。` : undefined
    remarks.push(`[host]，今天是农历${lunar.getMonthInChinese()}月${lunar.getDayInChinese()}，星期${'日一二三四五六'[now.getDay()]}。`)
    for (let offset = 1; offset <= 30; offset++) {
      const date = dateIn(offset)
      const next = holidayOf(date, lunarOf(date))
      if (next) {
        remarks.push(`再过 ${offset} 天就是${next}啦，[host]有什么计划吗？`)
        break
      }
    }
    return { key, holiday, greeting, remarks }
  })
  cached = { key, value }
  void value.catch(() => { if (cached?.value === value) cached = undefined })
  return value
}
