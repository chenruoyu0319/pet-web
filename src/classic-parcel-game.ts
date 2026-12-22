export const parcelMaxPower = 7
export const parcelMinDrag = 18

const wallLeft = 6
const wallRight = 94
const bounceLoss = .55

export function parcelPosition(power: number, progress: number) {
  const t = Math.max(0, Math.min(1, progress))
  const straight = 50 + power * 18 * t
  const x = straight > wallRight ? wallRight - (straight - wallRight) * bounceLoss
    : straight < wallLeft ? wallLeft + (wallLeft - straight) * bounceLoss : straight
  return { x, height: 4 * t * (1 - t) }
}

export function parcelPower(drag: number) {
  if (Math.abs(drag) < parcelMinDrag) return 0
  return Math.sign(drag) * Math.min(parcelMaxPower, Math.round(Math.abs(drag) / parcelMinDrag))
}

const deliveryOrder = [2, -3, 4, -5, 6, -7, 1, -1, 7, -6] as const
export const parcelStops = deliveryOrder.map((power, index) => ({ target: parcelPosition(power, 1).x, tolerance: index < 4 ? 6 : 4 }))

export function parcelLanded(power: number, stop: (typeof parcelStops)[number]) {
  return Math.abs(parcelPosition(power, 1).x - stop.target) <= stop.tolerance
}
