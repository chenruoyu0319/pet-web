export const maxBubblePressure = 7

const gates = [
  { width: 3, wind: 0 }, { width: 5, wind: 1 }, { width: 3, wind: -1 }, { width: 6, wind: 2 },
  { width: 4, wind: -2 }, { width: 2, wind: 1 }, { width: 6, wind: -1 }, { width: 5, wind: 0 },
  { width: 4, wind: 2 }, { width: 2, wind: -2 },
] as const

export function bubbleCourse(random = Math.random) {
  const shuffled = [...gates]
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!]
  }
  return shuffled
}

export function releaseBubble(pressure: number, gate: (typeof gates)[number]) {
  const width = Math.max(0, pressure + gate.wind)
  const outcome = width === gate.width ? 'pass' : width > gate.width ? 'burst' : 'sink'
  return { width, outcome } as const
}
