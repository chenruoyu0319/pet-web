const dayMs = 24 * 60 * 60_000
const beijingOffset = 8 * 60 * 60_000
const resetHourMs = 6 * 60 * 60_000

export const beijingDate = (now: number) => new Date(now + beijingOffset)
export const beijingMidnight = (now: number) => Math.floor((now + beijingOffset) / dayMs) * dayMs - beijingOffset
export const beijingDayStart = (now: number) => beijingMidnight(now - resetHourMs) + resetHourMs

export function savedTaskDay(state: { day: number; clock?: 'beijing' }) {
  // Keep the Beijing calendar date of the old local 06:00 timestamp.
  return state.clock === 'beijing' ? state.day : beijingMidnight(state.day) + resetHourMs
}
