export interface PetState {
  satiety: number
  mood: 'normal' | 'happy'
  dirty: boolean
  growth: number
  lastSettledAt: number
  hungryTicks: number
  dirtyTicks: number
}

export interface GrowthProgress {
  level: number
  stage: 'young' | 'growing' | 'mature'
  pointsIntoLevel: number
  pointsPerLevel: number
}

const pointsPerLevel = 12

export function localGrowthProgress(points: number): GrowthProgress {
  const level = Math.floor(points / pointsPerLevel) + 1
  const stage = level >= 4 ? 'mature' : level >= 2 ? 'growing' : 'young'
  return { level, stage, pointsIntoLevel: points % pointsPerLevel, pointsPerLevel }
}

const halfHourMs = 30 * 60 * 1000
const maxCatchupTicks = 16
export const hungryThreshold = 35
export const hungerCareTicks = 4
export const dirtCareTicks = 8

export function createPet(now: number): PetState {
  return { satiety: 60, mood: 'normal', dirty: false, growth: 0, lastSettledAt: now, hungryTicks: 0, dirtyTicks: 0 }
}

export function settlePet(state: PetState, now: number): PetState {
  const elapsed = now - state.lastSettledAt
  const elapsedTicks = Math.floor(elapsed / halfHourMs)
  if (elapsedTicks < 1) return state

  const ticks = Math.min(elapsedTicks, maxCatchupTicks)
  let { satiety, growth, hungryTicks, dirtyTicks } = state
  for (let tick = 0; tick < ticks; tick += 1) {
    satiety = Math.max(0, satiety - 2)
    hungryTicks = satiety <= hungryThreshold ? Math.min(hungerCareTicks, hungryTicks + 1) : 0
    dirtyTicks = state.dirty ? Math.min(dirtCareTicks, dirtyTicks + 1) : 0
    if (!state.dirty && satiety > hungryThreshold) {
      growth = Math.min(Number.MAX_SAFE_INTEGER, growth + 1)
    }
  }

  return { ...state, satiety, growth, hungryTicks, dirtyTicks, lastSettledAt: now - elapsed % halfHourMs }
}

export function feedPet(state: PetState): PetState {
  const satiety = Math.min(100, state.satiety + 20)
  return { ...state, satiety, hungryTicks: satiety <= hungryThreshold ? state.hungryTicks : 0 }
}

export function cleanPet(state: PetState): PetState {
  return { ...state, dirty: false, dirtyTicks: 0 }
}

export function playWithPet(state: PetState): PetState {
  return { ...state, mood: 'happy', dirty: true }
}
