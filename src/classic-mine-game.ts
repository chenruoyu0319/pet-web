const minePattern = [
  'srsqs',
  'qsrds',
  'sdrqr',
  'rdsgq',
] as const

export const mineWidth = minePattern[0].length
export const minePower = 12
export const mineScans = 2
export const mineTarget = 18
export const mineMaterials = {
  s: { name: '碎石', cost: 1, points: 0, symbol: '·' },
  r: { name: '硬岩', cost: 2, points: 0, symbol: '▧' },
  q: { name: '石英', cost: 1, points: 2, symbol: '◇' },
  d: { name: '蓝晶', cost: 2, points: 5, symbol: '◆' },
  g: { name: '琥珀', cost: 2, points: 8, symbol: '⬢' },
} as const

type Material = keyof typeof mineMaterials
type MineCell = { material: Material; dug: boolean; scanned: boolean }
export type MineRun = { cells: MineCell[]; power: number; scans: number; score: number; excavated: number }

export function newMine(seed: number): MineRun {
  const offset = seed % mineWidth
  const mirrored = Math.floor(seed / mineWidth) % 2 === 1
  const cells = minePattern.flatMap((line, row) => Array.from({ length: mineWidth }, (_, col) => {
    const index = ((mirrored ? mineWidth - 1 - col : col) + offset + row) % mineWidth
    return { material: line[index] as Material, dug: false, scanned: false }
  }))
  return { cells, power: minePower, scans: mineScans, score: 0, excavated: 0 }
}

export function mineReachable(run: MineRun, index: number) {
  if (!run.cells[index] || run.cells[index].dug) return false
  const column = index % mineWidth
  return index < mineWidth || run.cells[index - mineWidth]?.dug === true || run.cells[index + mineWidth]?.dug === true
    || (column > 0 && run.cells[index - 1]?.dug === true) || (column < mineWidth - 1 && run.cells[index + 1]?.dug === true)
}

export function scanMine(run: MineRun, index: number): MineRun {
  const cell = run.cells[index]
  if (!cell || !run.scans || cell.scanned || !mineReachable(run, index)) return run
  const cells = run.cells.slice()
  cells[index] = { ...cell, scanned: true }
  return { ...run, cells, scans: run.scans - 1 }
}

export function digMine(run: MineRun, index: number): MineRun {
  const cell = run.cells[index]
  if (!cell || !mineReachable(run, index)) return run
  const material = mineMaterials[cell.material]
  if (run.power < material.cost) return run
  const cells = run.cells.slice()
  cells[index] = { ...cell, dug: true }
  return { cells, power: run.power - material.cost, scans: run.scans, score: run.score + material.points, excavated: run.excavated + 1 }
}

export function mineHasMove(run: MineRun) {
  return run.cells.some((cell, index) => mineReachable(run, index) && run.power >= mineMaterials[cell.material].cost)
}
