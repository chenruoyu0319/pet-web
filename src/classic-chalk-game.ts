export type ChalkQuestion = {
  sequence: readonly number[]
  choices: readonly number[]
  answer: number
  explanation: string
}

function question(sequence: number[], explanation: string, gap: number, rotate: number): ChalkQuestion {
  const answer = sequence.pop()!
  const choices = [answer - gap, answer, answer + gap]
  return { sequence, answer, explanation, choices: [...choices.slice(rotate), ...choices.slice(0, rotate)] }
}

export function chalkQuestions(seed: number): ChalkQuestion[] {
  const start = 2 + seed % 7
  const step = 2 + seed % 3
  const jump = step + 2
  const offset = seed % 4
  const rotation = seed % 3
  return [
    question([start, start + step, start + 2 * step, start + 3 * step], `每一格加 ${step}。`, 1, rotation),
    question([start + 4 * jump, start + 3 * jump, start + 2 * jump, start + jump], `每一格减 ${jump}。`, 1, (rotation + 2) % 3),
    question([start, start * 2, start * 4, start * 8], '每一格都是前一格的两倍。', start, (rotation + 1) % 3),
    question([start, start + step, start + step + jump, start + 2 * step + jump, start + 2 * step + 2 * jump],
      `交替加 ${step}、加 ${jump}。`, 2, (rotation + 1) % 3),
    question(Array.from({ length: 5 }, (_, index) => (index + 1 + offset) ** 2), '依次写下连续整数的平方。', 3, rotation),
    question([start, start + 1, start + 3, start + 6, start + 10], '相邻两格分别增加 1、2、3、4。', 2, (rotation + 2) % 3),
    question([start, jump, start + 1, jump + 2, start + 2, jump + 4],
      '单数格每次加 1，双数格每次加 2。空格是双数格。', 1, rotation),
    question([step, start, step + start, step + 2 * start, 2 * step + 3 * start],
      '从第三格起，每一格等于前两格之和。', 3, (rotation + 1) % 3),
  ]
}
