import type { CareSave } from './classic-care.ts'
import { goodsById } from './classic-catalog.ts'
import { beijingDate, beijingDayStart } from './classic-day.ts'
import { pinkStatus } from './classic-pink-diamond.ts'

export const escapeEntryCost = 30
export const escapeContinueCost = 30
export const escapeHealth = 3
export const escapeSeconds = 60
export const escapeTitle = '巡灯探险家'
export const escapeTitleGoal = 10
export const escapeEventTitle = '密室探险英雄'
export const escapeEventStones = 10
export const escapeMysteryStones = 5
export const escapeMysteryCoins = 90

type RewardItem = readonly [id: string, quantity: number]
const bathReward = ['100020074', 1] as const
export const escapePointGifts = [
  { points: 300, items: [['102010054', 1], ['102010049', 1], ['102020038', 1]] },
  { points: 800, items: [['102010064', 1], ['102010087', 1], ['102020038', 1], ['10021026', 1]] },
  { points: 5000, items: [['102010060', 1], ['100020041', 1]] },
  { points: 6500, items: [['1021100001', 2], ['102010058', 1], ['102020041', 2], ['100020039', 3]] },
  { points: 12000, items: [['102010054', 2], ['102010060', 2], ['100020041', 2], ['100020074', 2]] },
  { points: 15000, items: [['102010060', 1], ['102010059', 2], ['100010057', 2], ['100020046', 2], ['1021200002', 2]] },
] as const satisfies readonly { points: number; items: readonly RewardItem[] }[]
const mysteryGifts: readonly (readonly RewardItem[])[] = [[bathReward], [['102010054', 1]], [['102020038', 1], ['102010049', 1]]]

export function escapeStageGift(level: number): readonly RewardItem[] {
  if (level === 10) return [['102010054', 1], ['102010060', 1], ['100020074', 2]]
  if (level >= 7) return [['102010049', 1], ['102020038', 1]]
  if (level >= 4) return [bathReward]
  return [['102010049', 1]]
}

export function escapeEventOpen(now: number) {
  const date = beijingDate(now)
  return date.getUTCMonth() === 7 && date.getUTCDate() === 27
}

// Each room is an original layout. G and Y mark white and amber patrols.
const layouts = [
  ['前厅', ['###########', '#S..#.R...#', '#.#.#.##..#', '#.#...G...#', '#.####.#..#', '#...R.....#', '#########E#']],
  ['西侧走廊', ['###########', '#S#...R...#', '#.#.#.###.#', '#...#...G.#', '###.##.#..#', '#R........#', '#E#########']],
  ['封存室', ['###########', '#S....#R..#', '##.##.#.#.#', '#..G....#.#', '#.#.###.#.#', '#R#.....YE#', '###########']],
  ['玻璃廊', ['###########', '#S#...#..E#', '#...#...#.#', '#.#.#G..#.#', '#.#.#.##..#', '#R...Y...R#', '###########']],
  ['钟摆间', ['###########', '#S......#R#', '###.#....Y#', '#...#..#..#', '#G##R..#..#', '#E........#', '###########']],
  ['空井平台', ['###########', '#S#......E#', '#.#.###.#.#', '#..R#.G.#.#', '#.#...#.#.#', '#..Y..#R..#', '###########']],
  ['回音廊', ['###########', '#S..#.....#', '#.#.#R#.#.#', '#.#.G...#E#', '#.#.###.#.#', '#R......Y.#', '###########']],
  ['交错暗道', ['###########', '#S#..R#...#', '#...#...#.#', '###.#G#Y#.#', '#R....#...#', '#E##......#', '###########']],
  ['守灯室', ['###########', '#S...#...E#', '#.##.#.##.#', '#..R...G..#', '#.#.#.##Y.#', '#...#...R.#', '###########']],
  ['尽头的门', ['###########', '#S.#....RE#', '#..#.#.####', '##...#..Y.#', '#..G..#.#.#', '#R#.......#', '###########']],
] as const

export type EscapeDirection = 'up' | 'right' | 'down' | 'left'
export const escapeDirections: EscapeDirection[] = ['up', 'right', 'down', 'left']
const dx = [0, 1, 0, -1]
const dy = [-1, 0, 1, 0]
const width = layouts[0][1][0].length
const height = layouts[0][1].length
const nextCell = (index: number, direction: number) => {
  const x = index % width + dx[direction]!
  const y = Math.floor(index / width) + dy[direction]!
  return x >= 0 && x < width && y >= 0 && y < height ? y * width + x : -1
}

export const escapeTools = [
  { id: 'cloak', key: 'Space', label: '空格', name: '隐身披风', icon: '◒', detail: '原地隐身，避开白光和机关射线。再次按空格解除隐身。' },
  { id: 'gauntlet', key: 'A', label: 'A', name: '击退手套', icon: '✊', detail: '靠近巡灯后使它退出巡逻，本关可用一次。' },
  { id: 'stopper', key: 'S', label: 'S', name: '定身按钮', icon: '●', detail: '走到标有 S 的机关控制点，让同组巡灯和光束停住 20 秒。' },
  { id: 'lens', key: 'D', label: 'D', name: '探光镜', icon: '◉', detail: '显出机关射线。趁暗下来通过，或原地隐身躲过亮起的射线。' },
] as const
export type EscapeTool = typeof escapeTools[number]['id']

const equipment: ReadonlyArray<ReadonlyArray<readonly [EscapeTool, number, number]>> = [
  [], [['cloak', 1, 2]], [], [['gauntlet', 3, 2]], [['stopper', 2, 1]],
  [['gauntlet', 1, 2], ['lens', 3, 1]], [['stopper', 2, 1], ['lens', 3, 2]],
  [['stopper', 1, 2], ['lens', 2, 2]], [['gauntlet', 2, 1], ['stopper', 3, 1], ['lens', 4, 1]],
  [['gauntlet', 1, 2], ['stopper', 2, 2], ['lens', 2, 3]],
]
const beams: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [[], [], [], [], [], [[5, 4]], [[7, 2]], [[6, 2]], [[8, 3]], [[4, 5], [7, 5]]]
const stopControls: Partial<Record<number, readonly [number, number]>> = { 5: [4, 1], 7: [3, 1], 8: [3, 1], 9: [2, 3], 10: [4, 3] }

export const escapeRooms = layouts.map(([name, map], i) => {
  const cells = [...map.join('')]
  const stop = stopControls[i + 1]
  return { level: i + 1, seconds: i < 3 ? 60 : i < 6 ? 120 : 180, name, cells, width, start: cells.indexOf('S'), exit: cells.indexOf('E'),
    items: (equipment[i] ?? []).map(([id, column, row]) => ({ id, tile: row * width + column })),
    lasers: (beams[i] ?? []).map(([column, row]) => row * width + column),
    stopControl: stop ? stop[1] * width + stop[0] : undefined,
    relics: cells.flatMap((item, tile) => item === 'R' ? [tile] : []),
    guards: cells.flatMap((item, tile) => {
      if (item !== 'G' && item !== 'Y') return []
      const route = [tile]
      const adjacent = escapeDirections.map((_, direction) => nextCell(tile, direction)).find(index => cells[index] === '.')
      if (adjacent !== undefined) route.push(adjacent)
      return [{ type: item === 'G' ? 'white' as const : 'amber' as const, route, offset: tile % 4 }]
    }),
  }
})

type EscapeRoom = typeof escapeRooms[number]
export type EscapeReason = 'white' | 'amber' | 'caught' | 'time' | 'laser'
const escapeReasons: EscapeReason[] = ['white', 'amber', 'caught', 'time', 'laser']
export type EscapeBoard = {
  position: number; elapsed: number; timeLimit: number; direction: EscapeDirection; cloaked: boolean;
  owned: EscapeTool[]; used: EscapeTool[]; picked: number[]; outcome?: 'clear' | EscapeReason;
  disabledGuard?: number; stopped?: { guards: number[]; from: number; until: number }
}
type GuardView = { id: number; type: 'white' | 'amber'; direction: EscapeDirection; stopped: boolean }
type LightView = GuardView & { distance: number }

export function startEscapeBoard(room: EscapeRoom): EscapeBoard {
  return { position: room.start, elapsed: 0, timeLimit: room.seconds * 1000, direction: 'down', cloaked: false,
    owned: room.level > 2 ? ['cloak'] : [], used: [], picked: [] }
}

export function escapeRayActive(room: EscapeRoom, tile: number, elapsed: number) {
  const ray = room.lasers.indexOf(tile)
  return ray !== -1 && (elapsed + ray * 900) % 1800 >= 900
}

export function escapeLighting(room: EscapeRoom, board: EscapeBoard) {
  const lamps = new Map<number, 'white' | 'amber'>()
  const guards = new Map<number, GuardView[]>()
  const lights = new Map<number, LightView[]>()
  const stopped = board.stopped
  for (const [id, guard] of room.guards.entries()) {
    if (board.disabledGuard === id) continue
    const paused = stopped?.guards.includes(id) ? stopped : undefined
    const frozen = !!paused && board.elapsed < paused.until
    const clock = paused ? frozen ? paused.from : board.elapsed - paused.until : board.elapsed
    const beat = Math.floor(clock / 900) + guard.offset
    const position = guard.route[Math.floor(beat / 4) % guard.route.length]!
    const direction = beat % 4
    const visible = { id, type: guard.type, direction: escapeDirections[direction]!, stopped: frozen }
    const group = guards.get(position)
    if (group) group.push(visible)
    else guards.set(position, [visible])
    let tile = position
    for (let distance = 0; distance < 4; distance++) {
      tile = nextCell(tile, direction)
      if (!room.cells[tile] || room.cells[tile] === '#') break
      if (tile === room.start || tile === room.exit) continue
      if (guard.type === 'amber' || !lamps.has(tile)) lamps.set(tile, guard.type)
      const beams = lights.get(tile)
      const cast = { ...visible, distance }
      if (beams) beams.push(cast)
      else lights.set(tile, [cast])
    }
  }
  return { lamps, guards, lights }
}

function checkBoard(room: EscapeRoom, board: EscapeBoard): EscapeBoard {
  if (board.elapsed >= board.timeLimit) return { ...board, outcome: 'time' }
  if (board.position === room.exit) return { ...board, outcome: 'clear' }
  if (!board.cloaked && escapeRayActive(room, board.position, board.elapsed)) return { ...board, outcome: 'laser' }
  const { lamps, guards } = escapeLighting(room, board)
  if (guards.has(board.position)) return { ...board, outcome: 'caught' }
  const light = lamps.get(board.position)
  if (light === 'amber' || (light === 'white' && !board.cloaked)) return { ...board, outcome: light }
  return board
}

export function tickEscape(room: EscapeRoom, board: EscapeBoard, elapsed: number) {
  return board.outcome ? board : checkBoard(room, { ...board, elapsed: Math.max(board.elapsed, elapsed) })
}

export function moveEscape(room: EscapeRoom, board: EscapeBoard, direction: EscapeDirection) {
  const position = nextCell(board.position, escapeDirections.indexOf(direction))
  if (board.outcome || board.cloaked || !room.cells[position] || room.cells[position] === '#') return board
  const picksRelic = room.relics.includes(position) && !board.picked.includes(position)
  const entered = checkBoard(room, { ...board, position, direction, picked: picksRelic ? [...board.picked, position] : board.picked })
  const item = room.items.find(candidate => candidate.tile === position && !board.owned.includes(candidate.id))
  return item && !entered.outcome ? { ...entered, owned: [...entered.owned, item.id] } : entered
}

export function escapeToolTarget(room: EscapeRoom, board: EscapeBoard) {
  const { guards } = escapeLighting(room, board)
  const facing = escapeDirections.indexOf(board.direction)
  for (const offset of [0, 1, 3, 2]) {
    const direction = (facing + offset) % escapeDirections.length
    const cell = nextCell(board.position, direction)
    const group = guards.get(cell)
    if (group?.length) return (group.find(guard => guard.direction === escapeDirections[(direction + 2) % 4]) ?? group[0])!.id
  }
}

export function useEscapeTool(room: EscapeRoom, board: EscapeBoard, tool: EscapeTool) {
  if (board.outcome || !board.owned.includes(tool) || board.used.includes(tool)) return board
  if (tool === 'cloak') return checkBoard(room, { ...board, cloaked: !board.cloaked })
  if (board.cloaked) return board
  const next = { ...board, used: [...board.used, tool] }
  if (tool === 'gauntlet') {
    const guard = escapeToolTarget(room, board)
    if (guard === undefined) return board
    next.disabledGuard = guard
  } else if (tool === 'stopper') {
    if (board.position !== room.stopControl) return board
    next.stopped = { guards: room.guards.map((_, id) => id), from: board.elapsed, until: board.elapsed + 20_000 }
  }
  return checkBoard(room, next)
}

export const escapeStageScore = (level: number, remaining: number, relics: number) => level * 100 + remaining * 2 + relics * 25

type Attempt = { level: number; health: number; score: number; phase: 'playing' | 'hit' | 'clear'; resumed?: true;
  reason?: EscapeReason; lastScore?: number; lastSeconds?: number }
type SealedGift = { currency: 'relics' | 'points' } | { kind: 'points'; points: number } | { kind: 'mystery'; pick: number }
export type EscapeProgress = { revision: number; cleared: number; best: number[]; relics?: number[];
  day?: number; firstUsed: number; attempt?: Attempt; title?: true; eventTitle?: true; spentRelics?: number; spentPoints?: number;
  earnedPoints?: number; stageGifts?: number[]; sealedGift?: SealedGift }
export type EscapeAction = { action: 'begin'; level: number; offer: number; day: number }
  | { action: 'result'; outcome: 'clear' | EscapeReason; seconds: number; relics: number }
  | { action: 'exchangePoints'; points: number }
  | { action: 'exchangeMystery'; payment: 'relics' | 'coins' }
  | { action: 'openStageGift'; level: number }
  | { action: 'retry' | 'continue' | 'advance' | 'abandon' | 'resume' | 'title' | 'eventTitle' | 'openGift' }
export type EscapeRequest = EscapeAction & { revision: number }
export type EscapeResult = { save: CareSave; message?: string } | { error: string }

const empty: EscapeProgress = { revision: 0, cleared: 0, best: [], firstUsed: 0 }
export const escapeProgress = (save: CareSave) => save.escape ?? empty
export const escapeRelics = (progress: EscapeProgress) => progress.relics?.reduce((sum, count) => sum + count, 0) ?? 0
const escapeBestTotal = (progress: EscapeProgress) => progress.best.reduce((sum, score) => sum + score, 0)
export const escapePoints = (progress: EscapeProgress) => progress.earnedPoints ?? escapeBestTotal(progress)
export function escapeFunds(progress: EscapeProgress, currency: 'relics' | 'points') {
  return currency === 'relics' ? escapeRelics(progress) - (progress.spentRelics ?? 0) : escapePoints(progress) - (progress.spentPoints ?? 0)
}

export function escapeMysteryBlocksTitle(progress: EscapeProgress) {
  if (progress.eventTitle || escapeFunds(progress, 'relics') < escapeMysteryStones) return false
  const collectible = escapeRooms.reduce((total, room) => total + room.relics.length, 0)
  const possibleBalance = collectible - (progress.spentRelics ?? 0)
  return possibleBalance >= escapeEventStones && possibleBalance - escapeMysteryStones < escapeEventStones
}

export function escapeGiftItems(gift: SealedGift): readonly RewardItem[] {
  if ('currency' in gift) return [bathReward]
  if (gift.kind === 'points') return escapePointGifts.find(tier => tier.points === gift.points)?.items ?? []
  return mysteryGifts[gift.pick] ?? []
}

export function escapeStageGiftReady(progress: EscapeProgress, level: number) {
  return Number.isInteger(level) && level >= 1 && level <= progress.cleared && !progress.stageGifts?.includes(level)
}
export function escapeAdmission(save: CareSave, now: number, level: number) {
  const progress = escapeProgress(save)
  const day = Math.max(progress.day ?? 0, beijingDayStart(now))
  const used = progress.day === day ? progress.firstUsed : 0
  const free = Math.max(0, (pinkStatus(save, now).active ? 2 : 1) - used)
  return { day, used, free, cost: level === 1 && free > 0 ? 0 : escapeEntryCost }
}

export function updateEscape(save: CareSave, request: EscapeRequest, now: number, random = Math.random): EscapeResult {
  const progress = escapeProgress(save)
  if (progress.revision !== request.revision || progress.revision >= Number.MAX_SAFE_INTEGER) return { error: '探险进度已更新，请查看当前关卡。' }
  if (save.hatching || save.buriedAt !== undefined) return { error: '当前存档无法进入密室。' }
  const attempt = progress.attempt
  const commit = (changes: Partial<EscapeProgress>, coins = save.coins, message?: string): EscapeResult =>
    ({ save: { ...save, coins, escape: { ...progress, ...changes, revision: progress.revision + 1 } }, message })
  const canReceive = (items: readonly RewardItem[]) => items.length > 0 && items.every(([id, count]) =>
    goodsById.has(id) && (save.inventory[id] ?? 0) <= Number.MAX_SAFE_INTEGER - count)
  const receive = (items: readonly RewardItem[], changes: Partial<EscapeProgress>): EscapeResult => {
    if (!canReceive(items)) return { error: '有道具的库存已达到上限，礼盒已保留。' }
    const inventory = { ...save.inventory }
    for (const [id, count] of items) inventory[id] = (inventory[id] ?? 0) + count
    return { save: { ...save, inventory, escape: { ...progress, ...changes, revision: progress.revision + 1 } } }
  }

  if (request.action === 'title') {
    if (progress.title || escapeRelics(progress) < escapeTitleGoal) return { error: '称号尚未达到领取条件，或已领取。' }
    return commit({ title: true }, save.coins, `已获得「${escapeTitle}」。`)
  }
  if (request.action === 'eventTitle') {
    if (progress.eventTitle) return { error: '活动称号已经领取。' }
    if (!escapeEventOpen(now) || escapeFunds(progress, 'relics') < escapeEventStones) return { error: '8 月 27 日可用 10 颗爱情石领取活动称号。' }
    return commit({ eventTitle: true, spentRelics: (progress.spentRelics ?? 0) + escapeEventStones }, save.coins, `已获得「${escapeEventTitle}」。`)
  }
  if (request.action === 'exchangePoints') {
    if (progress.sealedGift) return { error: '兑换台还有一个礼盒，打开后即可继续兑换。' }
    const tier = escapePointGifts.find(gift => gift.points === request.points)
    if (!tier || escapeFunds(progress, 'points') < tier.points) return { error: '兑换所需的探险积分不足。' }
    if (!canReceive(tier.items)) return { error: '有道具的库存已达到上限。' }
    return commit({ spentPoints: (progress.spentPoints ?? 0) + tier.points, sealedGift: { kind: 'points', points: tier.points } })
  }
  if (request.action === 'exchangeMystery') {
    if (progress.sealedGift) return { error: '兑换台还有一个礼盒，打开后即可继续兑换。' }
    const stones = escapeFunds(progress, 'relics') >= escapeMysteryStones
    if (request.payment !== (stones ? 'relics' : 'coins')) return { error: '爱情石余额已变化，请重新确认兑换。' }
    if (!stones && save.coins < escapeMysteryCoins) return { error: `神秘礼盒需要 ${escapeMysteryCoins} 元宝。` }
    const pick = Math.min(Math.floor(random() * mysteryGifts.length), mysteryGifts.length - 1)
    if (!canReceive(mysteryGifts[pick] ?? [])) return { error: '有道具的库存已达到上限。' }
    return commit({ sealedGift: { kind: 'mystery', pick }, spentRelics: (progress.spentRelics ?? 0) + (stones ? escapeMysteryStones : 0) },
      save.coins - (stones ? 0 : escapeMysteryCoins))
  }
  if (request.action === 'openGift') {
    if (!progress.sealedGift) return { error: '兑换台没有待开的礼盒。' }
    return receive(escapeGiftItems(progress.sealedGift), { sealedGift: undefined })
  }
  if (request.action === 'openStageGift') {
    if (!escapeStageGiftReady(progress, request.level)) return { error: '这个关卡礼盒尚未解锁或已经打开。' }
    return receive(escapeStageGift(request.level), { stageGifts: [...(progress.stageGifts ?? []), request.level] })
  }
  if (request.action === 'abandon') return commit({ attempt: undefined })
  if (!save.health || save.lesson || save.shift || save.trip) return { error: '企鹅目前无法探险，请回小屋查看。' }

  if (request.action === 'begin') {
    const { level, offer, day } = request
    if (attempt) return { error: '已有探险存档，请先继续或结束它。' }
    if (!Number.isInteger(level) || level < 1 || level > Math.min(progress.cleared + 1, escapeRooms.length)) return { error: '请先通过前一关。' }
    const admission = escapeAdmission(save, now, level)
    if (admission.cost !== offer || admission.day !== day) return { error: '今日入场条件已变化，请重新选择关卡。' }
    if (save.coins < offer) return { error: `元宝不足，还差 ${offer - save.coins} 元宝。` }
    return commit({ day, firstUsed: admission.used + Number(offer === 0), attempt: { level, health: escapeHealth, score: 0, phase: 'playing' } }, save.coins - offer)
  }
  if (!attempt) return { error: '请先开始一次探险。' }
  if (request.action === 'resume') {
    if (attempt.phase !== 'playing') return { error: '当前关卡已经结算。' }
    if (attempt.resumed) return { error: '本关的中断重开机会已用完，可以结束本次探险。' }
    return commit({ attempt: { ...attempt, resumed: true } })
  }
  if (request.action === 'result') {
    const { outcome, seconds, relics } = request
    const room = escapeRooms[attempt.level - 1]!
    if (attempt.phase !== 'playing' || outcome !== 'clear' && !escapeReasons.includes(outcome)
      || !Number.isInteger(seconds) || seconds < 0 || seconds > room.seconds || (outcome === 'time' ? seconds !== 0 : seconds === 0)
      || !Number.isInteger(relics) || relics < 0 || relics > room.relics.length) return { error: '探险结果已变化。' }
    if (outcome !== 'clear') return commit({ attempt: { ...attempt, phase: 'hit', health: attempt.health - 1, reason: outcome, lastSeconds: seconds } })
    const lastScore = escapeStageScore(attempt.level, seconds, relics)
    const best = [...progress.best]
    best[attempt.level - 1] = Math.max(best[attempt.level - 1] ?? 0, lastScore)
    const collected = progress.relics ? [...progress.relics] : progress.best.map(() => 0)
    collected[attempt.level - 1] = Math.max(collected[attempt.level - 1] ?? 0, relics)
    return commit({ cleared: Math.max(progress.cleared, attempt.level), best, relics: collected,
      earnedPoints: Math.min(Number.MAX_SAFE_INTEGER, escapePoints(progress) + lastScore),
      attempt: { ...attempt, phase: 'clear', score: attempt.score + lastScore, lastScore, lastSeconds: seconds } })
  }
  if (request.action === 'advance') {
    if (attempt.phase !== 'clear' || attempt.level >= escapeRooms.length) return { error: '没有可继续的关卡。' }
    return commit({ attempt: { level: attempt.level + 1, health: attempt.health, score: attempt.score, phase: 'playing' } })
  }
  if (attempt.phase !== 'hit') return { error: '当前关卡无需重试。' }
  if (request.action === 'retry' && attempt.health > 0) return commit({ attempt: { level: attempt.level, phase: 'playing', score: attempt.score, health: attempt.health, resumed: attempt.resumed } })
  if (request.action === 'continue' && attempt.health === 0) {
    if (save.coins < escapeContinueCost) return { error: `续关需要 ${escapeContinueCost} 元宝。` }
    return commit({ attempt: { level: attempt.level, phase: 'playing', score: attempt.score, health: escapeHealth, resumed: attempt.resumed } }, save.coins - escapeContinueCost)
  }
  return { error: '当前体力或续关条件已变化。' }
}

export function validEscape(state?: EscapeProgress) {
  const integer = (value: number, min: number, max: number) => Number.isSafeInteger(value) && value >= min && value <= max
  const attempt = state?.attempt
  const gift = state?.sealedGift
  return state === undefined || !!state && integer(state.revision, 0, Number.MAX_SAFE_INTEGER)
    && integer(state.cleared, 0, escapeRooms.length) && integer(state.firstUsed, 0, 2)
    && (state.day !== undefined ? integer(state.day, 0, 8.64e15) && state.day === beijingDayStart(state.day) : state.firstUsed === 0)
    && Array.isArray(state.best) && state.best.length === state.cleared && state.best.every(score => integer(score, 100, 1410))
    && (state.relics === undefined || Array.isArray(state.relics) && state.relics.length === state.cleared
      && state.relics.every((count, index) => integer(count, 0, escapeRooms[index]!.relics.length)))
    && (state.title === undefined || state.title === true && escapeRelics(state) >= escapeTitleGoal)
    && (state.eventTitle === undefined || state.eventTitle === true && (state.spentRelics ?? 0) >= escapeEventStones)
    && (state.earnedPoints === undefined || integer(state.earnedPoints, escapeBestTotal(state), Number.MAX_SAFE_INTEGER))
    && (state.stageGifts === undefined || Array.isArray(state.stageGifts) && new Set(state.stageGifts).size === state.stageGifts.length
      && state.stageGifts.every(level => integer(level, 1, state.cleared)))
    && (state.spentRelics === undefined || integer(state.spentRelics, 0, escapeRelics(state)) && state.spentRelics % escapeMysteryStones === 0)
    && (state.spentPoints === undefined || integer(state.spentPoints, 0, escapePoints(state)) && state.spentPoints % 100 === 0)
    && (gift === undefined || !!gift && typeof gift === 'object' && ('currency' in gift
      ? gift.currency === 'relics' && (state.spentRelics ?? 0) >= 5 || gift.currency === 'points' && (state.spentPoints ?? 0) >= 500
      : gift.kind === 'points' && escapePointGifts.some(tier => tier.points === gift.points && (state.spentPoints ?? 0) >= tier.points)
        || gift.kind === 'mystery' && integer(gift.pick, 0, mysteryGifts.length - 1)))
    && (attempt === undefined || !!attempt && integer(attempt.level, 1, Math.min(state.cleared + 1, escapeRooms.length))
      && integer(attempt.health, 0, escapeHealth) && integer(attempt.score, 0, 14_100)
      && (attempt.resumed === undefined || attempt.resumed === true)
      && (attempt.lastSeconds === undefined || integer(attempt.lastSeconds, 0, escapeRooms[attempt.level - 1]!.seconds))
      && (attempt.phase === 'hit' ? attempt.reason !== undefined && escapeReasons.includes(attempt.reason) : attempt.health > 0 && attempt.reason === undefined
        && (attempt.phase === 'playing' || attempt.phase === 'clear' && attempt.level <= state.cleared && integer(attempt.lastScore ?? 0, 100, 1410))))
}
