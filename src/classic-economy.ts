export type EconomyDifficulty = 'easy' | 'standard'

export function scaleIncome(coins: number, difficulty?: EconomyDifficulty) {
  return coins > 0 && difficulty === 'standard' ? Math.max(1, Math.round(coins * .4)) : coins
}
