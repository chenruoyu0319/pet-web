export const mouseBoardWidth = 4

const offsets = { up: -mouseBoardWidth, down: mouseBoardWidth, left: -1, right: 1 }
export type MouseDirection = keyof typeof offsets
export type MouseCourse = { start: number; wall: number; moves: readonly MouseDirection[] }

const courses = [
  { start: 4, wall: 10, moves: ['right', 'down'] },
  { start: 14, wall: 7, moves: ['up', 'left'] },
  { start: 1, wall: 6, moves: ['down', 'right'] },
  { start: 11, wall: 1, moves: ['up', 'left'] },
  { start: 9, wall: 8, moves: ['left', 'up'] },
  { start: 6, wall: 12, moves: ['up', 'left'] },
  { start: 12, wall: 6, moves: ['right', 'up', 'right'] },
  { start: 3, wall: 5, moves: ['down', 'left', 'up'] },
  { start: 8, wall: 3, moves: ['up', 'right', 'right'] },
  { start: 15, wall: 9, moves: ['left', 'up', 'left'] },
] as const satisfies readonly MouseCourse[]

export function mouseCourses(random = Math.random) {
  const remaining = [...courses]
  return Array.from({ length: courses.length }, () => remaining.splice(Math.floor(random() * remaining.length), 1)[0]!)
}

export function mouseRoute({ start, wall, moves }: MouseCourse) {
  const path = [start]
  let cell = start
  for (const direction of moves) {
    const next = cell + offsets[direction]
    const wraps = direction === 'left' && cell % mouseBoardWidth === 0
      || direction === 'right' && cell % mouseBoardWidth === mouseBoardWidth - 1
    if (!wraps && next >= 0 && next < mouseBoardWidth ** 2 && next !== wall) cell = next
    path.push(cell)
  }
  return path
}
