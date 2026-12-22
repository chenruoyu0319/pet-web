export const lightWidth = 5
export const lightCellCount = lightWidth * lightWidth

type Direction = 0 | 1 | 2 | 3
type Mirror = '/' | '\\'
type LightStage = {
  entry: number
  lamp: number
  stars: readonly number[]
  walls: readonly number[]
  mirrors: Readonly<Partial<Record<number, Mirror>>>
}

// Directions are right, down, left, up.
const bounce: Record<Mirror, readonly Direction[]> = {
  '/': [3, 2, 1, 0],
  '\\': [1, 0, 3, 2],
}

export const lightStages: readonly LightStage[] = [
  { entry: 10, lamp: 2, stars: [11, 7], walls: [17, 18], mirrors: { 12: '\\' } },
  { entry: 15, lamp: 9, stars: [16, 8], walls: [6, 22], mirrors: { 17: '\\', 7: '\\', 14: '/' } },
  { entry: 5, lamp: 9, stars: [11, 17, 13], walls: [23], mirrors: { 1: '/', 4: '\\', 6: '/', 16: '/', 18: '\\', 8: '\\' } },
]

function nextCell(index: number, direction: Direction) {
  if (direction === 0) return index % lightWidth < lightWidth - 1 ? index + 1 : -1
  if (direction === 1) return index + lightWidth < lightCellCount ? index + lightWidth : -1
  if (direction === 2) return index % lightWidth > 0 ? index - 1 : -1
  return index >= lightWidth ? index - lightWidth : -1
}

export function turnLightMirror(mirrors: LightStage['mirrors'], cell: number): LightStage['mirrors'] {
  const mirror = mirrors[cell]
  return mirror ? { ...mirrors, [cell]: mirror === '/' ? '\\' : '/' } : mirrors
}

export function traceStarlight(stage: LightStage, mirrors: LightStage['mirrors']) {
  const path = new Set<number>()
  const visited = new Set<number>()
  let cell = stage.entry
  let direction: Direction = 0
  let reason: 'edge' | 'wall' | 'loop' | 'lamp' = 'edge'
  while (cell >= 0) {
    const state = cell * 4 + direction
    if (visited.has(state)) {
      reason = 'loop'
      break
    }
    visited.add(state)
    path.add(cell)
    if (stage.walls.includes(cell)) {
      reason = 'wall'
      break
    }
    if (cell === stage.lamp) {
      reason = 'lamp'
      break
    }
    const mirror = mirrors[cell]
    if (mirror) direction = bounce[mirror][direction]!
    cell = nextCell(cell, direction)
  }
  const stars = stage.stars.filter(star => path.has(star)).length
  return { path, reason, stars, complete: reason === 'lamp' && stars === stage.stars.length }
}
