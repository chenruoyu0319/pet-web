export const tideMs = 2_800
export const tideNetStart = 45
export const tideNetEnd = 62
export const tideCount = 8
export const tideFish = {
  silver: { name: '银梭鱼', points: 2, symbol: '◂' },
  striped: { name: '花鳍鱼', points: 3, symbol: '◀' },
  young: { name: '幼鱼', points: 0, symbol: '·' },
} as const

type FishKind = keyof typeof tideFish
type Swim = { kind: FishKind; offset: number; reverse?: true }
const school: readonly (readonly [Swim, Swim])[] = [
  [{ kind: 'silver', offset: 0 }, { kind: 'young', offset: .08 }],
  [{ kind: 'young', offset: 0, reverse: true }, { kind: 'striped', offset: .12 }],
  [{ kind: 'striped', offset: .18, reverse: true }, { kind: 'silver', offset: -.05 }],
  [{ kind: 'silver', offset: .05 }, { kind: 'young', offset: -.06, reverse: true }],
  [{ kind: 'young', offset: .1 }, { kind: 'striped', offset: .16, reverse: true }],
  [{ kind: 'striped', offset: -.04 }, { kind: 'silver', offset: .18, reverse: true }],
  [{ kind: 'young', offset: .12, reverse: true }, { kind: 'silver', offset: -.03 }],
  [{ kind: 'striped', offset: .1, reverse: true }, { kind: 'young', offset: .05 }],
]

export function tideWave(index: number, seed: number) {
  return school[(index + seed) % school.length]!
}

export function tidePosition(fish: Swim, elapsed: number) {
  const position = Math.min(1, Math.max(0, elapsed / tideMs + fish.offset))
  return (fish.reverse ? 1 - position : position) * 100
}

export function inTideNet(position: number) {
  return position >= tideNetStart && position <= tideNetEnd
}

export function tideCatch(fish: Swim, elapsed: number): 'miss' | FishKind {
  return inTideNet(tidePosition(fish, elapsed)) ? fish.kind : 'miss'
}
