import * as queue from './custody-core.ts'
import type { CareSave } from './classic-care.ts'
import { courseFor, subjects, type Subject } from './classic-study.ts'
import { appendWorkHistory, beginShift, companionActive, jobsById, workBlock, workRequirements } from './classic-work.ts'
import { beginTrip } from './classic-travel.ts'

export { queue }
const stamp = (value: number) => Number.isSafeInteger(value) && value >= 0 && value <= 8.64e15

export function validCustody(save: Partial<CareSave>) {
  const { custody } = save
  return custody === undefined || !!custody && Array.isArray(custody.queue) && custody.queue.length <= 30
    && custody.queue.every(validItem) && Number.isInteger(custody.cur) && custody.cur >= 0
    && custody.cur < Math.max(1, custody.queue.length) && stamp(custody.tried) && Number.isSafeInteger(custody.rounds) && custody.rounds >= 0
    && [custody.loop, custody.autoExam, custody.running, custody.launched, custody.seen].every(value => typeof value === 'boolean')
}

export function validItem(item: queue.CustodyItem) {
  return !!item && (item.kind === 'work' && jobsById.has(item.target)
    || item.kind === 'study' && subjects.some(([key]) => key === item.target) || item.kind === 'trip' && item.target === '')
}

export function custodyLabel(item: queue.CustodyItem) {
  if (item.kind === 'trip') return '旅行 · 随机目的地'
  return item.kind === 'work' ? '打工 · ' + jobsById.get(item.target)?.name
    : '学习 · ' + subjects.find(([key]) => key === item.target)?.[1]
}

export function custodyBlock(save: CareSave, level: number) {
  const item = save.custody?.queue[save.custody.cur]
  if (!item) return
  const blocked = workBlock(save)
  if (blocked) return blocked
  if (item.kind !== 'work') return
  const job = jobsById.get(item.target)!
  const missing = workRequirements(save, job, level).filter(requirement => !requirement.met)
  if (missing.length) return `${job.name}还需要${missing.map(requirement => `${requirement.label} ${requirement.target}`).join('、')}。`
}

export function tickCustody(save: CareSave, level: number, now: number): CareSave {
  const state = save.custody
  if (!state) return save
  const busy = !!(save.shift || save.lesson || save.trip)
  const step = queue.step(state, busy, companionActive(save.workAuto, now) && save.pausedAt === undefined && !save.hatching, now)
  if (step === 'advance') return { ...save, custody: queue.advance(state) }
  if (step !== 'launch') return save
  const item = state.queue[state.cur]!
  const tried = { ...state, tried: now, launched: true, seen: false }
  const started = { ...tried, seen: true }
  if (custodyBlock(save, level)) return { ...save, custody: tried }
  if (item.kind === 'work') {
    const job = jobsById.get(item.target)!
    return { ...save, custody: started, shift: beginShift(save, job.id, now, 'queued'),
      workHistory: appendWorkHistory(save, { job: job.id, startedAt: now, status: 'queued' }) }
  }
  if (item.kind === 'trip') return { ...save, custody: started, trip: beginTrip(save, now) }
  const subject = item.target as Subject
  const course = courseFor(save, subject)
  if (course.done < course.lessons) return { ...save, custody: started,
    lesson: { subject, startedAt: now, minutesDone: 0 }, lessonResult: undefined }
  if (!state.autoExam || course.key === 'xwzj') return { ...save, custody: queue.advance(state) }
  return { ...save, custody: queue.advance(state), lessons: { ...save.lessons, [subject]: course.offset + course.lessons + 1 } }
}
