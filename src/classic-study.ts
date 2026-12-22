import type { CareSave } from './classic-care.ts'

export const subjects = [
  ['chinese', '语文', 'intelligence', '学习阅读、写作和语言表达。'],
  ['mathematics', '数学', 'intelligence', '练习计算和逻辑推理。'],
  ['politics', '政治', 'intelligence', '学习社会常识和公共生活规则。'],
  ['music', '音乐', 'charm', '学习节奏、旋律和演唱。'],
  ['art', '艺术', 'charm', '练习绘画和艺术欣赏。'],
  ['manner', '礼仪', 'charm', '学习日常礼节和待人接物。'],
  ['pe', '体育', 'strength', '参加运动，锻炼体力。'],
  ['labouring', '劳技', 'strength', '练习动手制作和生活技能。'],
  ['wushu', '武术', 'strength', '练习武术动作和身体协调。'],
] as const
export type Subject = typeof subjects[number][0]
export const schools = [
  { key: 'xx', label: '小学', offset: 0, lessons: 9, minutes: 45, gain: 10 },
  { key: 'zx', label: '中学', offset: 10, lessons: 20, minutes: 45, gain: 15 },
  { key: 'dx', label: '大学', offset: 31, lessons: 40, minutes: 55, gain: 20 },
  { key: 'yjs', label: '研究生', offset: 72, lessons: 95, minutes: 55, gain: 25 },
  { key: 'xwzj', label: '学无止境', offset: 168, lessons: 9999998, minutes: 55, gain: 50 },
] as const
export const studyFiles = schools.slice(0, 4).flatMap(school => subjects.map(([key]) => `${school.key}-${key}.png`))
export const studyAttributes = { intelligence: '智力', charm: '魅力', strength: '体力' } as const
export type Lesson = { subject: Subject; startedAt: number; minutesDone: number }
export type LessonResult = { subject: Subject; endedAt: number; autoPassed?: true; status: 'finished' | 'early' | 'stopped' | 'mood' | 'health' }

export function courseFor(save: Pick<CareSave, 'lessons'>, subject: Subject) {
  const [, name, attribute, description] = subjects.find(([key]) => key === subject)!
  const total = save.lessons?.[subject] ?? 0
  const school = [...schools].reverse().find(entry => total >= entry.offset)!
  return { ...school, subject, name, attribute, description, title: school.label + (school.key === 'xwzj' ? ' · ' : '') + name,
    done: Math.min(school.lessons, total - school.offset), icon: `${school.key === 'xwzj' ? 'yjs' : school.key}-${subject}.png` }
}

export function studyBlock(save: CareSave, subject: Subject) {
  const blocked = studyAvailability(save)
  if (blocked) return blocked
  const course = courseFor(save, subject)
  if (course.done >= course.lessons) return {
    reason: 'completed', message: course.key === 'xwzj' ? '这门课已经修完。' : '课时已修满，等待升学考试。',
  } as const
}

export function studyAvailability(save: CareSave) {
  if (save.hatching) return { reason: 'hatching', message: '孵化后就可以上课。' } as const
  if (save.health === 0) return { reason: 'critical', message: '企鹅需要急救才能继续学习。' } as const
  if (save.health !== 5) return { reason: 'ill', message: '企鹅需要恢复健康才能学习。' } as const
  if (save.pausedAt !== undefined) return { reason: 'paused', message: '恢复成长后就可以学习。' } as const
  if (save.mood <= 0) return { reason: 'mood', message: '企鹅现在没有心情学习。' } as const
  if (save.lesson) return { reason: 'busy', message: '企鹅正在上课，等下课再说吧。' } as const
  if (save.shift) return { reason: 'working', message: '企鹅还在打工，等下班后再学习。' } as const
  if (save.trip) return { reason: 'travelling', message: '企鹅在外旅行，回来后再学习。' } as const
}

export function earnedDiplomas(save: Pick<CareSave, 'lessons'>) {
  return subjects.flatMap(([subject]) => {
    const course = courseFor(save, subject)
    const previous = schools[schools.findIndex(school => school.key === course.key) - 1]
    return previous ? [{ subject, title: previous.label + course.name }] : []
  })
}

export function validStudy(save: Partial<CareSave>) {
  const isSubject = (value: unknown) => subjects.some(([key]) => key === value)
  const isStamp = (value: number) => Number.isSafeInteger(value) && value >= 0 && value <= 8.64e15
  const { lessons, lesson, lessonResult } = save
  if (lessons !== undefined && (!lessons || typeof lessons !== 'object' || Array.isArray(lessons)
    || Object.entries(lessons).some(([key, value]) => !isSubject(key) || !Number.isInteger(value) || value < 0 || value > 10000166))) return false
  if (lesson !== undefined && (!lesson || !isSubject(lesson.subject) || !isStamp(lesson.startedAt)
    || !Number.isInteger(lesson.minutesDone) || lesson.minutesDone < 0 || lesson.minutesDone >= courseFor(save, lesson.subject).minutes)) return false
  return lessonResult === undefined || !!lessonResult && isSubject(lessonResult.subject) && isStamp(lessonResult.endedAt)
    && (lessonResult.autoPassed === undefined || (lessonResult.autoPassed === true && ['early', 'finished'].includes(lessonResult.status)))
    && ['finished', 'early', 'stopped', 'mood', 'health'].includes(lessonResult.status)
}

export function studyResultText(save: CareSave) {
  const result = save.lessonResult
  if (!result) return ''
  const course = courseFor(save, result.subject)
  if (result.autoPassed) {
    const previous = schools[schools.findIndex(school => school.key === course.key) - 1]
    if (previous) return `${previous.label}${course.name}${result.status === 'early' ? '提前下课' : '下课'} · ${studyAttributes[course.attribute]} +${previous.gain} · 贴心宝贝已通过考试，升入${course.title}。`
  }
  if (result.status === 'stopped') return `${course.title}已停止。`
  if (result.status === 'mood') return '企鹅没有心情继续学习，这节课已停止。'
  if (result.status === 'health') return '企鹅需要休息和治疗，这节课已停止。'
  return `${course.title}${result.status === 'early' ? '提前下课' : '下课'}。课时 +1 · ${studyAttributes[course.attribute]} +${course.gain}${course.done >= course.lessons && course.key !== 'xwzj' ? ' · 等待升学考试' : ''}`
}
