export const snowBeatMs = 1250

export function snowAttempt(beat: number, lane: number, target: number) {
  return { beat, lane, caught: lane === target }
}

export function snowPlayRanges(engaged: ReadonlySet<number>, from: number, until: number) {
  const ranges: { from: number; until: number }[] = []
  for (let beat = Math.floor(from / snowBeatMs); beat * snowBeatMs < until; beat++) {
    if (!engaged.has(beat)) continue
    const start = Math.max(from, beat * snowBeatMs)
    const end = Math.min(until, (beat + 1) * snowBeatMs)
    if (end <= start) continue
    const last = ranges.at(-1)
    if (last?.until === start) last.until = end
    else ranges.push({ from: start, until: end })
  }
  return ranges
}
