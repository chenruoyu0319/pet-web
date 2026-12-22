export const ropeTurns = [1500, 3000, 4500, 5800, 7100, 8400, 9500, 10600, 11700, 12800] as const
export const ropeJumpMs = 600
export const ropeAirStart = 120
export const ropeAirEnd = 480

export function ropeCleared(crossing: number, jump: number) {
  const airborne = crossing - jump
  return airborne >= ropeAirStart && airborne <= ropeAirEnd
}

export function ropeJumpHeight(elapsed: number, jump: number) {
  const fraction = (elapsed - jump) / ropeJumpMs
  return fraction > 0 && fraction < 1 ? 4 * fraction * (1 - fraction) : 0
}
