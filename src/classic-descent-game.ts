export const descentLaneCount = 4
export const descentBrakeMs = 500
export const descentBrakeUses = 3

export const descentFloors = [
  { lanes: [2, 3], duration: 1600 }, { lanes: [0, 1], duration: 1520 }, { lanes: [3], duration: 1440 },
  { lanes: [1, 2], duration: 1380 }, { lanes: [0], duration: 1320 }, { lanes: [2], duration: 1280 },
  { lanes: [0, 1], duration: 1220 }, { lanes: [3], duration: 1160 }, { lanes: [1], duration: 1100 },
  { lanes: [2, 3], duration: 1040 },
] as const

export function descentTravel(elapsed: number, brakeAt?: number) {
  const held = brakeAt === undefined ? 0 : Math.max(0, Math.min(descentBrakeMs, elapsed - brakeAt))
  return Math.max(0, elapsed - held)
}
