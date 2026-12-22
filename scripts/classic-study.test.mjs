import assert from 'node:assert/strict'
import test from 'node:test'
import { careFatigue, createCareSave, growthPerHour, recordOnline, settleCare, setGrowthPaused, useGood } from '../src/classic-care.ts'
import { goodsById } from '../src/classic-catalog.ts'
import { examCourse, gradeExam, prepareExam } from '../src/classic-exam.ts'
import { courseFor, earnedDiplomas, studyBlock, studyFiles, subjects, validStudy } from '../src/classic-study.ts'

const minute = 60_000
const start = 1_800_000_000_000
const pet = () => ({ ...createCareSave('企鹅', 'blue', start), intelligence: 25 })
const studying = (extra = {}) => ({
  ...pet(), ...extra, lesson: { subject: 'chinese', startedAt: start, minutesDone: 0 },
})

test('all subjects require three correct answers at every promotion boundary', () => {
  for (const [subject, name] of subjects) {
    for (const [threshold, graduated, next] of [[9, '小学', '中学'], [30, '中学', '大学'], [71, '大学', '研究生'], [167, '研究生', '学无止境']]) {
      const ready = { ...pet(), lessons: { [subject]: threshold } }
      assert.equal(prepareExam({ ...ready, lessons: { [subject]: threshold - 1 } }, subject), undefined)
      assert.equal(prepareExam({ ...ready, health: 4 }, subject), undefined)
      assert.equal(prepareExam({ ...ready, pausedAt: start }, subject), undefined)
      const paper = prepareExam(ready, subject)
      assert.equal(paper.questions.length, 3)
      assert.equal(new Set(paper.questions.map(question => question.title)).size, 3)
      assert.equal(gradeExam(ready, paper, []).error, '请先答完所有题目。')
      const answers = paper.questions.map(question => question.answer)
      const wrong = paper.questions[0].options.find(option => option !== answers[0])
      assert.deepEqual(gradeExam(ready, paper, [wrong, ...answers.slice(1)]).mistakes, [{
        title: paper.questions[0].title, selected: wrong, answer: answers[0],
      }])
      const result = gradeExam(ready, paper, answers)
      assert.equal(result.save.lessons[subject], threshold + 1)
      assert.equal(result.save.intelligence, ready.intelligence)
      assert.equal(ready.lessons[subject], threshold)
      assert.ok(result.nextCourse.startsWith(next))
      assert.equal(earnedDiplomas(result.save)[0].title, graduated + name)
      assert.equal(gradeExam(result.save, paper, answers).error, '课程进度已变化，请返回学习页。')
      assert.equal(gradeExam({ ...ready, egg: 'violet' }, paper, answers).error, '当前企鹅已变化，请返回学习页。')
      assert.equal(examCourse(result.save, subject), undefined)
    }
  }
})

test('all nine subjects have their original course stages and images', () => {
  assert.equal(subjects.length, 9)
  assert.equal(studyFiles.length, 36)
  assert.deepEqual([0, 10, 31, 72, 168].map(count => {
    const c = courseFor({ lessons: { chinese: count } }, 'chinese')
    return [c.minutes, c.gain]
  }), [[45, 10], [45, 15], [55, 20], [55, 25], [55, 50]])
  assert.match(studyBlock({ ...pet(), lessons: { chinese: 9 } }, 'chinese').message, /考试/)
  assert.equal(studyBlock({ ...pet(), health: 4 }, 'chinese').reason, 'ill')
  assert.equal(studyBlock({ ...pet(), health: 0 }, 'chinese').reason, 'critical')
  assert.equal(studyBlock({ ...pet(), mood: 0 }, 'chinese').reason, 'mood')
  assert.equal(studyBlock(studying(), 'art').reason, 'busy')
  assert.equal(studyBlock(pet(), 'chinese'), undefined)
})

test('studying adds decay and a completed offline lesson is settled once', t => {
  t.mock.method(Math, 'random', () => .99)
  const original = studying()
  const one = settleCare(original, start + minute)
  assert.equal(one.lesson.minutesDone, 1)
  assert.equal(one.mood, 997.5)
  assert.equal(one.satiety, 1096.5)
  assert.equal(one.cleanliness, 1096.5)
  const offline = settleCare(one, start + 46 * minute)
  assert.equal(offline.lesson, undefined)
  assert.equal(offline.lessonResult.status, 'finished')
  assert.equal(offline.lessonResult.endedAt, start + 45 * minute)
  assert.equal(offline.lessons.chinese, 1)
  assert.equal(offline.intelligence, 35)
  assert.equal(settleCare(offline, start + 47 * minute).intelligence, 35)
  assert.equal(validStudy(JSON.parse(JSON.stringify(offline))), true)
})

test('the documented early-dismissal window and zero-mood interruption award correctly', t => {
  t.mock.method(Math, 'random', () => 0)
  const early = settleCare(studying(), start + 41 * minute)
  assert.equal(early.lessonResult.status, 'early')
  assert.equal(early.lessons.chinese, 1)
  const stopped = settleCare(studying({ mood: 1 }), start + minute)
  assert.equal(stopped.lessonResult.status, 'mood')
  assert.equal(stopped.lessons, undefined)
  assert.equal(stopped.intelligence, 25)
})

test('an off-minute lesson completes at its own deadline across polls and reloads', t => {
  t.mock.method(Math, 'random', () => .99)
  const begun = start + 30_000
  const original = { ...pet(), lesson: { subject: 'chinese', startedAt: begun, minutesDone: 0 } }
  const firstCareTick = settleCare(original, start + minute)
  assert.equal(firstCareTick.lesson.minutesDone, 0)
  const firstLessonTick = settleCare(firstCareTick, begun + minute)
  assert.equal(firstLessonTick.lesson.minutesDone, 1)
  assert.equal(firstLessonTick.settledAt, start + minute)
  assert.equal(firstLessonTick.mood, 997.5)
  const deadline = begun + 45 * minute
  const before = settleCare(firstLessonTick, deadline - 1)
  assert.equal(before.lesson.minutesDone, 44)
  const after = settleCare(JSON.parse(JSON.stringify(before)), deadline)
  assert.equal(after.lessonResult.endedAt, deadline)
  assert.equal(after.lessons.chinese, 1)
  assert.equal(after.intelligence, 35)
  assert.equal(settleCare(after, deadline + 5_000).intelligence, 35)
})

test('zero mood stops growth and the last minute counts only the portion with mood left', t => {
  t.mock.method(Math, 'random', () => .99)
  const atZero = { ...pet(), growth: 100, mood: 0 }
  assert.equal(settleCare(atZero, start + 12 * minute).growth, 100)
  assert.equal(growthPerHour(0, atZero), 0)
  const falling = settleCare({ ...atZero, mood: .75 }, start + minute)
  assert.equal(falling.growth, 100 + 10 / 120)
  assert.equal(settleCare(falling, start + 2 * minute).growth, falling.growth)
})

test('studying adds fatigue only when the penguin is already tired', t => {
  const tired = { ...pet(), satiety: 100, mood: 450 }
  const lesson = studying().lesson
  assert.equal(careFatigue({ ...pet(), lesson }, 1100, 1), 0)
  assert.equal(careFatigue(tired, 1100, 1), 4)
  assert.equal(careFatigue({ ...tired, lesson }, 1100, 1), 6)
  assert.equal(careFatigue({ ...tired, lesson, strength: 501 }, 1100, 1), 4)
  t.mock.method(Math, 'random', () => .00025)
  assert.equal(settleCare(tired, start + minute).health, 5)
  assert.equal(settleCare({ ...tired, lesson }, start + minute).health, 4)
})

test('pause survives reload and holds progress without charging paused minutes on resume', t => {
  t.mock.method(Math, 'random', () => .99)
  const pauseTime = start + 10 * minute + 30_000
  const resumeTime = pauseTime + 3 * 60 * minute
  const paused = setGrowthPaused(studying(), true, pauseTime)
  assert.equal(paused.lesson.minutesDone, 10)
  assert.equal(growthPerHour(paused.mood, paused), 0)
  assert.equal(studyBlock({ ...paused, lesson: undefined }, 'art').reason, 'paused')
  assert.equal(useGood(paused, goodsById.get('10013006'), resumeTime), undefined)
  assert.equal(settleCare(paused, resumeTime), paused)
  assert.equal(recordOnline(paused, pauseTime, resumeTime), paused)
  const withEffect = { ...paused, timed: { background: { id: 'b0000001', until: pauseTime + minute } } }
  const duringPause = settleCare(withEffect, resumeTime)
  assert.equal(duringPause.timed.background.expired, true)
  assert.equal(duringPause.growth, paused.growth)
  assert.equal(duringPause.lesson.minutesDone, 10)
  const resumed = setGrowthPaused(JSON.parse(JSON.stringify(paused)), false, resumeTime)
  assert.equal(resumed.lesson.minutesDone, 10)
  assert.equal(resumed.mood, paused.mood)
  assert.equal(resumed.pausedAt, undefined)
  const deadline = start + (3 * 60 + 45) * minute
  assert.equal(settleCare(resumed, deadline - 1).lesson.minutesDone, 44)
  const after = settleCare(resumed, deadline)
  assert.equal(after.lessonResult.endedAt, deadline)
  assert.equal(after.intelligence, 35)
})
