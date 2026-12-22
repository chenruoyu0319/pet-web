import questionBanks from './data/exam.json' with { type: 'json' }
import type { CareSave } from './classic-care.ts'
import { courseFor, studyAvailability, type Subject } from './classic-study.ts'

type Question = { title: string; options: readonly string[]; answer: string }
type ExamBank = keyof typeof questionBanks
export type ExamPaper = {
  pet: Pick<CareSave, 'egg' | 'bornAt'>
  subject: Subject
  bank: ExamBank
  title: string
  questions: readonly Question[]
}
export type ExamMistake = { title: string; selected: string; answer: string }

export function examCourse(save: CareSave, subject: Subject) {
  const course = courseFor(save, subject)
  return course.key !== 'xwzj' && course.done === course.lessons ? course : undefined
}

function shuffle<T>(items: readonly T[]) {
  const shuffled = [...items]
  for (let index = shuffled.length - 1; index > 0; index--) {
    const picked = Math.floor(Math.random() * (index + 1))
    const item = shuffled[index]!
    shuffled[index] = shuffled[picked]!
    shuffled[picked] = item
  }
  return shuffled
}

export function prepareExam(save: CareSave, subject: Subject): ExamPaper | undefined {
  const course = examCourse(save, subject)
  if (!course || studyAvailability(save)) return
  const bank = `${course.key}-${subject}` as ExamBank
  const questions = shuffle(questionBanks[bank]).slice(0, 3)
    .map(question => ({ ...question, options: shuffle(question.options) }))
  return { pet: { egg: save.egg, bornAt: save.bornAt }, subject, bank, title: course.title, questions }
}

export function gradeExam(save: CareSave, paper: ExamPaper, answers: readonly (string | null)[]):
  { error: string } | { mistakes: ExamMistake[] } | { save: CareSave; nextCourse: string } {
  if (save.egg !== paper.pet.egg || save.bornAt !== paper.pet.bornAt) return { error: '当前企鹅已变化，请返回学习页。' } as const
  const blocked = studyAvailability(save)
  if (blocked) return { error: blocked.message } as const
  const course = examCourse(save, paper.subject)
  if (!course || `${course.key}-${paper.subject}` !== paper.bank) return { error: '课程进度已变化，请返回学习页。' } as const
  if (answers.length !== paper.questions.length || paper.questions.some((question, index) => !question.options.some(option => option === answers[index]))) {
    return { error: '请先答完所有题目。' } as const
  }
  const mistakes = paper.questions.flatMap((question, index) => answers[index] === question.answer ? [] : [{
    title: question.title, selected: answers[index]!, answer: question.answer,
  }])
  if (mistakes.length) return { mistakes } as const
  const promoted: CareSave = {
    ...save, lessons: { ...save.lessons, [paper.subject]: course.offset + course.lessons + 1 },
    lessonResult: save.lessonResult?.subject === paper.subject ? undefined : save.lessonResult,
  }
  return { save: promoted, nextCourse: courseFor(promoted, paper.subject).title } as const
}
