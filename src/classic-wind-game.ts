export const windLanes = [1, 2, 3, 4, 5] as const
export const windJumps = [
  { gust: 0, posts: [2, 4] },
  { gust: 1, posts: [3, 5] },
  { gust: -1, posts: [1, 4] },
  { gust: 1, posts: [2, 5] },
  { gust: -1, posts: [1, 3] },
  { gust: 0, posts: [2, 4] },
  { gust: -1, posts: [1, 3] },
  { gust: 1, posts: [3, 5] },
] as const

export function windLanding(selectedLane: number, gust: number) {
  return selectedLane + gust
}

export function windSafeLanding(row: (typeof windJumps)[number], lane: number) {
  return row.posts.some(post => post === lane)
}
