export const tossLanes = ['左', '中', '右'] as const

export function nextToss(from: number, streak: number, now: number, random = Math.random) {
  const to = (from + 1 + Math.floor(random() * (tossLanes.length - 1))) % tossLanes.length
  return { from, to, start: now, end: now + 1350 - Math.min(streak, 5) * 95 }
}

export function tossPosition(toss: ReturnType<typeof nextToss>, time: number) {
  const fraction = Math.max(0, Math.min(1, (time - toss.start) / (toss.end - toss.start)))
  return { lane: toss.from + (toss.to - toss.from) * fraction, height: 4 * fraction * (1 - fraction) }
}

export function tossResult(toss: ReturnType<typeof nextToss>, lane: number, streak: number) {
  const caught = lane === toss.to
  return { caught, streak: caught ? streak + 1 : 0 }
}
