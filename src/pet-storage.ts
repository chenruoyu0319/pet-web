import { createPet, dirtCareTicks, hungerCareTicks, hungryThreshold, type PetState } from './pet-state'

export const petStorageKey = 'pet-reborn:room:v1'

function readTicks(value: number | undefined, maximum: number): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= maximum ? value : 0
}

export function loadPet(now: number): PetState {
  try {
    const saved = localStorage.getItem(petStorageKey)
    if (saved) {
      const state = JSON.parse(saved) as Partial<PetState> | null
      if (
        state &&
        typeof state.satiety === 'number' &&
        Number.isInteger(state.satiety) &&
        state.satiety >= 0 &&
        state.satiety <= 100 &&
        (state.mood === 'normal' || state.mood === 'happy') &&
        typeof state.dirty === 'boolean'
      ) {
        const { satiety, mood, dirty, growth, lastSettledAt, hungryTicks, dirtyTicks } = state
        return {
          satiety,
          mood,
          dirty,
          hungryTicks: satiety <= hungryThreshold ? readTicks(hungryTicks, hungerCareTicks) : 0,
          dirtyTicks: dirty ? readTicks(dirtyTicks, dirtCareTicks) : 0,
          growth: typeof growth === 'number' && Number.isSafeInteger(growth) && growth >= 0 ? growth : 0,
          lastSettledAt: typeof lastSettledAt === 'number' && Number.isSafeInteger(lastSettledAt) && lastSettledAt >= 0
            ? lastSettledAt : now,
        }
      }
    }
  } catch {
    // Storage can be unavailable or corrupted. Start from the default state.
  }
  return createPet(now)
}

export function savePet(state: PetState): boolean {
  try {
    localStorage.setItem(petStorageKey, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}
