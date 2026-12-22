export const bubbleMachineStart = 5
export const bubbleMachineMax = 10
export type BubbleValve = 'boost' | 'hold' | 'vent'
const valveSteps: Record<BubbleValve, number> = { boost: 2, hold: 0, vent: -2 }

type BubbleNozzle = { chamber: string; low: number; high: number; drift: number }
export const bubbleNozzles: readonly BubbleNozzle[] = [
  { chamber: '山脚', low: 5, high: 7, drift: -1 },
  { chamber: '山脚', low: 6, high: 7, drift: 1 },
  { chamber: '山脚', low: 7, high: 9, drift: 1 },
  { chamber: '松林', low: 5, high: 6, drift: 0 },
  { chamber: '松林', low: 3, high: 5, drift: -1 },
  { chamber: '松林', low: 3, high: 4, drift: -1 },
  { chamber: '雪顶', low: 4, high: 5, drift: 0 },
  { chamber: '雪顶', low: 5, high: 6, drift: 1 },
  { chamber: '雪顶', low: 7, high: 8, drift: 1 },
]

export function bubblePulse(pressure: number, nozzle: BubbleNozzle, action: BubbleValve) {
  const measured = Math.max(0, pressure + nozzle.drift + valveSteps[action])
  const outcome = measured > nozzle.high ? 'burst' : measured < nozzle.low ? 'weak' : 'clear'
  const carried = outcome === 'burst' ? bubbleMachineStart : Math.min(bubbleMachineMax, measured)
  return { measured, carried, outcome } as const
}
