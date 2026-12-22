import assert from 'node:assert/strict'
import test from 'node:test'
import { createCareSave, settleCare, useGood } from '../src/classic-care.ts'
import { beijingDayStart } from '../src/classic-day.ts'
import { goodsById } from '../src/classic-catalog.ts'
import { snowAttempt, snowPlayRanges } from '../src/classic-snow-game.ts'
import { bubbleCourse, maxBubblePressure, releaseBubble } from '../src/classic-bubble-game.ts'
import { ropeAirEnd, ropeAirStart, ropeCleared, ropeJumpHeight, ropeJumpMs, ropeTurns } from '../src/classic-rope-game.ts'
import { mouseBoardWidth, mouseCourses, mouseRoute } from '../src/classic-mouse-game.ts'
import { nextToss, tossPosition, tossResult } from '../src/classic-toss-game.ts'
import { descentBrakeMs, descentFloors, descentLaneCount, descentTravel } from '../src/classic-descent-game.ts'
import { parcelLanded, parcelMaxPower, parcelMinDrag, parcelPosition, parcelPower, parcelStops } from '../src/classic-parcel-game.ts'
import { actInVault, startVault, vaultIntent, vaultMaxHealth, vaultRoomCount } from '../src/classic-vault-game.ts'
import { windJumps, windLanding, windLanes, windSafeLanding } from '../src/classic-wind-game.ts'
import { chalkQuestions } from '../src/classic-chalk-game.ts'
import { crateIssues, inspectionCount, inspectionCrates } from '../src/classic-inspection-game.ts'
import { digMine, mineHasMove, mineMaterials, minePower, mineReachable, mineTarget, mineWidth, newMine, scanMine } from '../src/classic-mine-game.ts'
import { inTideNet, tideCatch, tideCount, tideMs, tidePosition, tideWave } from '../src/classic-tide-game.ts'
import { lightStages, traceStarlight, turnLightMirror } from '../src/classic-starlight-game.ts'
import { bubbleMachineStart, bubbleNozzles, bubblePulse } from '../src/classic-snow-bubble-game.ts'
import { courseFor } from '../src/classic-study.ts'
import { claimTravelTask, prepareTravelDay, travelTasksFor } from '../src/classic-travel.ts'
import * as tasks from '../src/classic-work-tasks.ts'

const now = Date.parse('2026-12-08T08:00:00+08:00')
const pet = () => createCareSave('任务验证', 'blue', now)
const board = (s, tab, at = now) => tasks.taskBoardFor(s, tab, at)
const withBoard = (s, at = now) => ({ ...s, workTasks: tasks.workTasksFor(s, at) })

test('parcel targets are reachable, weak drags stay in place and overshoot reflects off the side', () => {
  assert.equal(parcelStops.length, tasks.companionRoundBeats)
  assert.equal(parcelPower(parcelMinDrag - 1), 0)
  assert.equal(parcelPower(-parcelMinDrag), -1)
  assert.equal(parcelPower(1000), parcelMaxPower)
  assert.deepEqual(parcelPosition(2, .5), { x: 68, height: 1 })
  assert.ok(parcelPosition(3, 1).x < 94)
  assert.equal(parcelPosition(7, 1).x + parcelPosition(-7, 1).x, 100)
  const usable = Array.from({ length: parcelMaxPower * 2 + 1 }, (_, i) => i - parcelMaxPower).filter(Boolean)
  assert.ok(parcelStops.every(stop => usable.some(power => parcelLanded(power, stop))))
  assert.equal(parcelLanded(-2, parcelStops[0]), false)
})

test('the snow bubble machine carries successful or weak pressure, resets on a burst, and allows a perfect run', () => {
  assert.deepEqual(bubblePulse(5, bubbleNozzles[0], 'hold'), { measured: 4, carried: 4, outcome: 'weak' })
  assert.deepEqual(bubblePulse(7, bubbleNozzles[2], 'boost'), { measured: 10, carried: 5, outcome: 'burst' })
  assert.deepEqual(bubblePulse(0, bubbleNozzles[0], 'vent'), { measured: 0, carried: 0, outcome: 'weak' })
  const sequence = ['boost','hold','hold','vent','vent','boost','hold','hold','boost']
  let pressure = bubbleMachineStart
  for (const [index, nozzle] of bubbleNozzles.entries()) {
    const next = bubblePulse(pressure, nozzle, sequence[index])
    assert.equal(next.outcome, 'clear')
    assert.equal(next.carried, next.measured)
    pressure = next.carried
  }
})

test('starlight follows mirror turns, stops at walls and requires every star before the lamp counts', () => {
  const [first, second, third] = lightStages
  assert.equal(traceStarlight(first, first.mirrors).reason, 'wall')
  const incomplete = traceStarlight(third, third.mirrors)
  assert.equal(incomplete.reason, 'lamp')
  assert.equal(incomplete.stars, 0)
  assert.equal(incomplete.complete, false)
  const solutions = [[first, [12]], [second, [17, 7]], [third, [6, 16, 18, 8]]]
  for (const [stage, rotations] of solutions) {
    const mirrors = rotations.reduce(turnLightMirror, stage.mirrors)
    const solved = traceStarlight(stage, mirrors)
    assert.equal(solved.complete, true)
    assert.equal(solved.stars, stage.stars.length)
    assert.equal(solved.path.has(stage.lamp), true)
  }
  assert.equal(traceStarlight({ entry: 4, lamp: 5, mirrors: {}, stars: [], walls: [] }, {}).reason, 'edge')
})

test('tide net includes its edges and each wave has a reachable adult fish', () => {
  assert.equal(inTideNet(44.99), false)
  assert.equal(inTideNet(45), true)
  assert.equal(inTideNet(62), true)
  assert.equal(inTideNet(62.01), false)
  const [silver, young] = tideWave(0, 0)
  assert.equal(tideCatch(silver, 0), 'miss')
  assert.equal(tideCatch(silver, 1400), 'silver')
  assert.equal(tideCatch(young, 1300), 'young')
  const reverse = tideWave(1, 0)[0]
  assert.ok(tidePosition(reverse, 800) > tidePosition(reverse, 1500))
  for (let index = 0; index < tideCount; index++) {
    const fish = tideWave(index, 0).find(entry => entry.kind !== 'young')
    assert.ok(fish)
    const target = Math.round(tideMs * (.5 - fish.offset))
    assert.equal(tideCatch(fish, target), fish.kind)
  }
})

test('mine requires an open path, charges scans once, and accepts exactly enough drill power', () => {
  const start = newMine(0)
  assert.equal(digMine(start, mineWidth), start)
  const scanned = scanMine(start, mineWidth - 1)
  assert.equal(scanned.scans, start.scans - 1)
  assert.equal(scanMine(scanned, mineWidth - 1), scanned)
  const open = digMine(scanned, mineWidth - 1)
  assert.equal(open.power, minePower - 1)
  assert.equal(mineReachable(open, mineWidth), false)
  assert.equal(mineReachable(open, 2 * mineWidth - 1), true)
  assert.equal(digMine(open, mineWidth - 1), open)
  const weak = { ...start, power: 1 }
  assert.equal(digMine(weak, 1), weak)
  const depleted = digMine(weak, 0)
  assert.equal(depleted.power, 0)
  assert.equal(mineHasMove(depleted), false)
})

test('every mine layout has a connected route that can reach the shift target', () => {
  for (let seed = 0; seed < 10; seed++) {
    const visited = new Set()
    function solve(run, mask) {
      if (run.score >= mineTarget) return true
      if (visited.has(mask)) return false
      visited.add(mask)
      const candidates = run.cells.map((cell, index) => ({ cell, index }))
        .filter(({ cell, index }) => mineReachable(run, index) && mineMaterials[cell.material].cost <= run.power)
        .sort((a, b) => mineMaterials[b.cell.material].points - mineMaterials[a.cell.material].points)
      return candidates.some(({ index }) => solve(digMine(run, index), mask | (1 << index)))
    }
    assert.ok(solve(newMine(seed), 0), `unreachable score in layout ${seed}`)
  }
})

test('harbor inspections accept exact weight limits and report all failures in a single crate', () => {
  for (let seed = 0; seed < 24; seed++) {
    const crates = inspectionCrates(seed)
    assert.equal(crates.length, inspectionCount)
    assert.equal(crates.filter(crate => crateIssues(crate).length === 0).length, 3)
    const atLimit = crates.find(crate => crate.weight === crate.route.limit)
    assert.deepEqual(crateIssues(atLimit), [])
    const overloaded = crates.find(crate => crate.weight > crate.route.limit && crate.brokenSeal)
    assert.deepEqual(crateIssues(overloaded), ['封签破损', '运单与航线不符', '超重 1 公斤'])
    assert.notDeepEqual(crates, inspectionCrates(seed + 1))
  }
})

test('chalk questions have a unique correct option and use the stated progression across every seed', () => {
  for (let seed = 0; seed < 84; seed++) {
    const questions = chalkQuestions(seed)
    assert.equal(questions.length, 8)
    for (const { choices, answer } of questions) {
      assert.equal(new Set(choices).size, 3)
      assert.equal(choices.filter(value => value === answer).length, 1)
    }
    const [up, down, double, alternating, square, difference, interleaved, sum] = questions
    const tail = question => question.sequence.at(-1)
    assert.equal(up.answer, 2 * tail(up) - up.sequence.at(-2))
    assert.equal(down.answer, 2 * tail(down) - down.sequence.at(-2))
    assert.equal(double.answer, 2 * tail(double))
    assert.equal(alternating.answer, tail(alternating) + alternating.sequence[2] - alternating.sequence[1])
    assert.equal(square.answer, (Math.sqrt(tail(square)) + 1) ** 2)
    assert.equal(difference.answer, tail(difference) + 4)
    assert.equal(interleaved.answer, interleaved.sequence.at(-2) + 2)
    assert.equal(sum.answer, tail(sum) + sum.sequence.at(-2))
    assert.notDeepEqual(questions, chalkQuestions(seed + 1))
  }
})

test('wind shifts landings one column, keeps off-bridge misses, and leaves a reachable post in every segment', () => {
  assert.equal(windLanding(2, 1), 3)
  assert.equal(windLanding(5, 1), 6)
  assert.equal(windLanding(1, -1), 0)
  assert.ok(windJumps.every(row => windLanes.some(lane => windSafeLanding(row, windLanding(lane, row.gust)))))
  assert.equal(windSafeLanding(windJumps[0], 3), false)
})

test('vault mistakes keep the current telegraph, all gates are reachable, and finished runs reject further input', () => {
  const opening = startVault()
  const missed = actInVault(opening, 'strike')
  assert.equal(vaultIntent(missed), 'sweep')
  assert.equal(missed.health, vaultMaxHealth - 1)
  const loss = ['strike', 'strike', 'strike'].reduce(actInVault, opening)
  assert.equal(loss.outcome, 'lost')
  assert.equal(loss.health, 0)
  assert.equal(actInVault(loss, 'guard'), loss)
  const counters = ['guard', 'strike', 'evade', 'evade', 'guard', 'strike', 'evade', 'strike', 'evade', 'guard', 'strike', 'guard']
  const win = counters.reduce(actInVault, missed)
  assert.equal(win.outcome, 'won')
  assert.equal(win.room, vaultRoomCount)
  assert.equal(win.health, vaultMaxHealth - 1)
  assert.equal(actInVault(win, 'guard'), win)
})

test('the descent course has ten reachable floors and braking holds position for its full interval', () => {
  assert.equal(descentFloors.length, tasks.companionRoundBeats)
  for (const floor of descentFloors) {
    assert.ok(floor.lanes.every(lane => lane >= 0 && lane < descentLaneCount))
    assert.equal(descentTravel(floor.duration + descentBrakeMs, 300), floor.duration)
  }
  assert.equal(descentTravel(200, 300), 200)
  assert.equal(descentTravel(350, 300), 300)
  assert.equal(descentTravel(800, 300), 300)
  assert.equal(descentTravel(801, 300), 301)
})

test('ball arcs land in a different lane, consecutive catches speed up and a miss resets the streak', () => {
  const toss = nextToss(0, 0, 300, () => .8)
  assert.deepEqual(tossPosition(toss, 250), { lane: 0, height: 0 })
  assert.deepEqual(tossPosition(toss, (toss.start + toss.end) / 2), { lane: 1, height: 1 })
  assert.deepEqual(tossPosition(toss, toss.end + 500), { lane: 2, height: 0 })
  const hit = tossResult(toss, 2, 0)
  assert.deepEqual(hit, { caught: true, streak: 1 })
  const faster = nextToss(toss.to, hit.streak, toss.end, () => 0)
  assert.ok(faster.end - faster.start < toss.end - toss.start)
  assert.deepEqual(tossResult(faster, 2, hit.streak), { caught: false, streak: 0 })
  assert.equal(nextToss(0, 5, 0).end, nextToss(0, 9, 0).end)
})

test('mouse routes keep the current square at walls or edges and resume on the next arrow', () => {
  assert.deepEqual(mouseRoute({ start: 9, wall: 8, moves: ['left', 'up'] }), [9, 9, 5])
  assert.deepEqual(mouseRoute({ start: 4, wall: 7, moves: ['left', 'up', 'up'] }), [4, 4, 0, 0])
  assert.deepEqual(mouseRoute({ start: 3, wall: 1, moves: ['right', 'down', 'left'] }), [3, 3, 7, 6])
  const courses = mouseCourses(() => .32)
  assert.equal(courses.length, tasks.companionRoundBeats)
  assert.equal(new Set(courses).size, courses.length)
  for (const course of courses) {
    const cells = mouseRoute(course)
    assert.equal(cells.length, 1 + course.moves.length)
    assert.ok(cells.every(cell => cell >= 0 && cell < mouseBoardWidth ** 2 && cell !== course.wall))
  }
})

test('rope crossings accept an airborne jump, recover between turns and reject early, late and missing inputs', () => {
  assert.equal(ropeTurns.length, tasks.companionRoundBeats)
  for (const [index, crossing] of ropeTurns.entries()) {
    assert.ok(crossing - (ropeTurns[index - 1] ?? 0) > ropeJumpMs)
    assert.ok(ropeCleared(crossing, crossing - ropeAirStart))
    assert.ok(ropeCleared(crossing, crossing - ropeAirEnd))
    assert.equal(ropeCleared(crossing, crossing - ropeAirStart + 1), false)
    assert.equal(ropeCleared(crossing, crossing - ropeAirEnd - 1), false)
    assert.equal(ropeCleared(crossing, -Infinity), false)
  }
  assert.equal(ropeJumpHeight(1000, 1000), 0)
  assert.equal(ropeJumpHeight(1000 + ropeJumpMs / 2, 1000), 1)
  assert.equal(ropeJumpHeight(1000 + ropeJumpMs, 1000), 0)
})

test('the bubble course always offers ten solvable gates and distinguishes both kinds of miss', () => {
  const gates = bubbleCourse(() => .38)
  assert.equal(gates.length, tasks.companionRoundBeats)
  assert.equal(new Set(gates.map(gate => `${gate.width}/${gate.wind}`)).size, gates.length)
  for (const gate of gates) {
    const pressure = gate.width - gate.wind
    assert.ok(pressure >= 1 && pressure <= maxBubblePressure)
    assert.deepEqual(releaseBubble(pressure, gate), { width: gate.width, outcome: 'pass' })
    if (pressure > 1) assert.equal(releaseBubble(pressure - 1, gate).outcome, 'sink')
    if (pressure < maxBubblePressure) assert.equal(releaseBubble(pressure + 1, gate).outcome, 'burst')
  }
  assert.deepEqual(releaseBubble(1, { width: 2, wind: -2 }), { width: 0, outcome: 'sink' })
})

test('an idle snow round earns no time and a wrong lane records a miss', () => {
  assert.deepEqual(snowPlayRanges(new Set(), 0, 8_000), [])
  const missed = snowAttempt(2, 0, 1)
  assert.deepEqual(missed, { beat: 2, lane: 0, caught: false })
  assert.equal(snowAttempt(3, 1, 1).caught, true)
  assert.deepEqual(snowPlayRanges(new Set([2, 3, 5]), 0, 8_000), [
    { from: 2_500, until: 5_000 }, { from: 6_250, until: 7_500 },
  ])
  assert.deepEqual(snowPlayRanges(new Set([2, 3]), 2_700, 4_400), [{ from: 2_700, until: 4_400 }])
})

test('daily board assigns four distinct playable tasks, saves their rewards, and keeps holidays separate', t => {
  t.mock.method(Math, 'random', () => .99)
  const save = withBoard(pet())
  const daily = board(save, 'daily')
  assert.equal(daily.length, 4)
  assert.equal(new Set(daily.map(task => task.activity)).size, 4)
  assert.ok(daily.every(task => task.activity !== 'work' && task.gifts.length === 2))
  assert.deepEqual(daily.filter(task => task.activity.startsWith('game')).map(task => task.target), [15, 4])
  assert.deepEqual(board(JSON.parse(JSON.stringify(save)), 'daily'), daily)
  const holiday = Date.parse('2026-10-01T08:00:00+08:00')
  assert.equal(board(withBoard(pet(), holiday), 'daily', holiday).find(task => task.id === 'holiday-toy').target, 5)
})

test('successful care and five pokes count once, preserve lifetime pokes and award the saved item only once', () => {
  let save = withBoard(pet())
  save = useGood(save, goodsById.get('102010001'), now)
  assert.equal(save.workTasks.board.counts.food, 1)
  for (let index = 0; index < 5; index++) save = tasks.recordTaskAction(save, 'amuse', now)
  const row = board(save, 'amuse')[0]
  assert.equal(row.done, 5)
  const claimed = tasks.claimBoardTask(save, 'amuse', row.id, row.period, now)
  assert.equal(claimed.inventory['102010001'], save.inventory['102010001'] + 1)
  assert.equal(tasks.claimBoardTask(claimed, 'amuse', row.id, row.period, now), undefined)
  const next = now + 24 * 60 * 60000
  assert.equal(board(withBoard(claimed, next), 'amuse', next)[0].done, 0)
  assert.equal(tasks.claimBoardTask(claimed, 'amuse', row.id, row.period, next), undefined)
})

test('a finished offline lesson credits the day it actually ends, and travel shares claims with the map', t => {
  t.mock.method(Math, 'random', () => .99)
  const dawn = beijingDayStart(now)
  const start = dawn - (courseFor(pet(), 'chinese').minutes - 1) * 60000
  const base = { ...pet(), bornAt: start - 86400000, settledAt: start, lesson: { subject: 'chinese', startedAt: start, minutesDone: 0 } }
  const done = settleCare(base, dawn + 60000)
  assert.equal(board(done, 'growth', dawn + 60000).find(task => task.id === 'study-one').done, 1)
  const travelled = { ...done, travel: { daily: { day: dawn, trips: 1, claimed: [], bonus: ['102010001', '10012002'] } } }
  const row = board(travelled, 'travel', dawn + 60000)[0]
  const rewarded = tasks.claimBoardTask(travelled, 'travel', row.id, row.period, dawn + 60000)
  assert.equal(travelTasksFor(rewarded, dawn + 60000)[0].claimed, true)
  assert.equal(claimTravelTask(rewarded, row.id, dawn + 60000, dawn), undefined)
})

test('legacy work claims are shown in the new board and reward just one inventory payout', t => {
  t.mock.method(Math, 'random', () => .99)
  const today = beijingDayStart(now)
  const legacy = { ...pet(), growth: 125, workTasks: { day: today, count: 1, claimed: [], bonus: '102010001' } }
  const save = withBoard(legacy)
  const row = board(save, 'growth').find(task => task.id === 'work-one')
  const reward = tasks.claimBoardTask(save, 'growth', row.id, row.period, now)
  assert.equal(reward.inventory.yb, 50)
  assert.equal(reward.coins, save.coins)
  assert.equal(tasks.claimWorkTask(reward, 'work-one', now), undefined)
  const migrated = withBoard({ ...legacy, workTasks: { ...legacy.workTasks, claimed: ['work-one'] } })
  assert.equal(board(migrated, 'growth').find(task => task.id === 'work-one').claimed, true)
})

test('Beijing dawn migrates old local task/travel days without losing progress or reissuing rewards', t => {
  t.mock.method(Math, 'random', () => .99)
  const dawn = beijingDayStart(now)
  const source = withBoard(pet())
  // These are 06:00 for the same date in Tokyo and Bangkok respectively.
  const legacy = { ...source, workTasks: { ...source.workTasks, day: dawn - 3600000, clock: undefined,
    board: { ...source.workTasks.board, counts: { amuse: 5 }, claimed: ['amuse-5'] } },
  travel: { daily: { day: dawn + 3600000, trips: 5, claimed: ['daily-1'], bonus: ['102010001', '10012002'] } } }
  assert.equal(board(legacy, 'amuse')[0].claimed, true)
  assert.equal(board(legacy, 'travel')[0].claimed, true)
  const prepared = prepareTravelDay(withBoard(legacy), now)
  assert.equal(prepared.workTasks.day, dawn)
  assert.equal(prepared.travel.daily.day, dawn)
  assert.deepEqual(prepared.workTasks.board.daily, source.workTasks.board.daily)
  assert.equal(board(prepared, 'daily').find(task => task.activity === 'travel').done, 5)
  const nextDawn = dawn + 86400000
  assert.equal(board(prepared, 'amuse', nextDawn - 1)[0].done, 5)
  const next = prepareTravelDay(withBoard(prepared, nextDawn), nextDawn)
  assert.equal(board(next, 'amuse', nextDawn)[0].done, 0)
  assert.equal(board(next, 'travel', nextDawn)[0].done, 0)
  assert.equal(tasks.claimBoardTask(next, 'travel', 'daily-1', dawn, nextDawn), undefined)
})

test('game checkpoints preserve sub-minute play time, count completed rounds, and respect dawn', t => {
  t.mock.method(Math, 'random', () => .99)
  const dawn = beijingDayStart(now)
  let save = withBoard(pet(), dawn - 60000)
  save = tasks.recordTaskGame(save, { endedAt: dawn - 5000, elapsedMs: 30000, completed: true })
  assert.equal(board(save, 'daily', dawn - 1).find(task => task.activity === 'gameRound').done, 1)
  save = tasks.recordTaskGame(save, { endedAt: dawn + 25000, elapsedMs: 30000, completed: true })
  assert.equal(save.workTasks.board.counts.gameTime, 25000)
  assert.equal(save.workTasks.board.counts.gameRound, 1)
  save = tasks.recordTaskGame(save, { endedAt: dawn + 55000, elapsedMs: 30000, completed: true })
  save = tasks.recordTaskGame(save, { endedAt: dawn + 61000, elapsedMs: 6000, completed: false })
  assert.equal(board(save, 'daily', dawn + 61000).find(task => task.activity === 'gameTime').done, 1)
  assert.equal(save.workTasks.board.counts.gameRound, 2)
  for (let round = 0; round < 28; round++) {
    save = tasks.recordTaskGame(save, { endedAt: dawn + 91000 + round * 30000, elapsedMs: 30000, completed: true })
  }
  const at = dawn + 901000
  for (const task of board(save, 'daily', at).filter(task => task.activity.startsWith('game'))) {
    assert.ok(task.done >= task.target)
    const updated = tasks.claimBoardTask(save, 'daily', task.id, task.period, at)
    assert.equal(updated.inventory.yb, (save.inventory.yb ?? 0) + 50)
    assert.equal(tasks.claimBoardTask(updated, 'daily', task.id, task.period, at), undefined)
    save = updated
  }
  assert.equal(tasks.validWorkTasks(JSON.parse(JSON.stringify(save.workTasks))), true)
  const dead = { ...save, health: 0 }
  assert.equal(tasks.recordTaskGame(dead, { endedAt: at + 1000, elapsedMs: 1000, completed: false }), dead)
})

test('game rewards pay only newly completed minutes and a saved checkpoint can be retried', () => {
  const initial = withBoard({ ...pet(), mood: 600 })
  const half = { id: 'session-1', elapsedMs: 30_000, endedAt: now + 30_000, completed: true }
  const first = tasks.settleTaskGame(initial, half)
  assert.deepEqual(first.reward, { coins: 0, mood: 0, growth: 0 })
  const minute = { ...half, id: 'session-2', endedAt: now + 60_000 }
  const settle = tasks.settleTaskGame(first.save, minute)
  assert.equal(settle.save.coins, initial.coins + 5)
  assert.equal(settle.save.mood, initial.mood + 2)
  assert.equal(settle.save.growth, 72 / 60)
  assert.equal(settle.save.workTasks.board.counts.gameRound, 2)
  assert.equal(settle.save.workTasks.board.counts.gameTime, 60_000)
  const reloaded = JSON.parse(JSON.stringify(settle.save))
  assert.equal(tasks.validWorkTasks(reloaded.workTasks), true)
  assert.deepEqual(tasks.settleTaskGame(reloaded, minute), { save: reloaded, reward: settle.reward })
  assert.equal(tasks.settleTaskGame(reloaded, minute).save, reloaded)
  const standard = tasks.settleTaskGame({ ...first.save, workDifficulty: 'standard' }, minute)
  assert.equal(standard.reward.coins, 2)
})

test('game income stops at sixty paid minutes but play tasks keep counting and rewards reset at dawn', () => {
  const initial = withBoard({ ...pet(), mood: 999 })
  initial.workTasks.board.counts.gameTime = 59 * 60_000 + 30_000
  const cutoff = tasks.settleTaskGame(initial, { id: 'end-1', elapsedMs: 30_000, endedAt: now + 30_000, completed: true })
  assert.equal(cutoff.reward.coins, 5)
  assert.equal(cutoff.reward.mood, 1)
  const later = tasks.settleTaskGame(cutoff.save, { id: 'end-2', elapsedMs: 30_000, endedAt: now + 60_000, completed: true })
  assert.deepEqual(later.reward, { coins: 0, mood: 0, growth: 0 })
  assert.equal(later.save.workTasks.board.counts.gameRound, 2)
  assert.equal(later.save.workTasks.board.counts.gameTime, 60 * 60_000 + 30_000)

  const dawn = beijingDayStart(now) + 86_400_000
  const crossing = tasks.settleTaskGame(later.save, { id: 'end-3', elapsedMs: 30_000, endedAt: dawn + 5_000, completed: true })
  assert.equal(crossing.save.workTasks.board.counts.gameTime, 5_000)
  assert.equal(crossing.save.workTasks.board.counts.gameRound, 1)
  const half = tasks.settleTaskGame(crossing.save, { id: 'end-4', elapsedMs: 30_000, endedAt: dawn + 35_000, completed: false })
  const minute = tasks.settleTaskGame({ ...half.save, pausedAt: now }, { id: 'end-5', elapsedMs: 25_000, endedAt: dawn + 60_000, completed: false })
  assert.deepEqual(minute.reward, { coins: 5, mood: 0, growth: 0 })
  assert.equal(minute.save.workTasks.board.counts.gameRound, 1)
})

test('a checkpoint straddling dawn can pay the last minute of the previous day after rollover', () => {
  const dawn = beijingDayStart(now)
  const initial = withBoard({ ...pet(), mood: 800 }, dawn - 1)
  initial.workTasks.board.counts.gameTime = 59_000
  const checkpoint = { id: 'cross-dawn', elapsedMs: 5_000, endedAt: dawn + 2_000, completed: true }
  for (const start of [initial, withBoard(initial, dawn)]) {
    const result = tasks.settleTaskGame(start, checkpoint)
    assert.equal(result.save.workTasks.board.counts.gameTime, 2_000)
    assert.equal(result.save.workTasks.board.counts.gameRound, 1)
    assert.equal(result.reward.coins, 5)
    assert.equal(result.save.workTasks.previousGameTime, 62_000)
    const reloaded = JSON.parse(JSON.stringify(result.save))
    assert.equal(tasks.validWorkTasks(reloaded.workTasks), true)
    assert.equal(tasks.settleTaskGame(reloaded, checkpoint).save, reloaded)
  }
})

test('active pink membership adds ten hourly growth to the paid minute', () => {
  const dawn = beijingDayStart(now)
  const initial = withBoard({ ...pet(), mood: 800, pinkDiamond: { from: dawn, until: dawn + 86_400_000, points: 0 } })
  initial.workTasks.board.counts.gameTime = 30_000
  const checkpoint = { id: 'pink-minute', elapsedMs: 30_000, endedAt: now, completed: true }
  assert.equal(tasks.settleTaskGame(initial, checkpoint).reward.growth, 90 / 60)
  assert.equal(tasks.settleTaskGame({ ...initial, pinkDiamond: undefined }, checkpoint).reward.growth, 80 / 60)
})

test('a companion round awards each group of five hits once and does not spend the play-time quota', () => {
  const round = { id: 'rhythm-test-1', endedAt: now, attempts: 7, hits: 5 }
  const egg = withBoard(pet())
  assert.equal(tasks.settleCompanionRound(egg, round).save, egg)
  const initial = { ...egg, growth: 1_500, mood: 940 }
  assert.equal(tasks.settleCompanionRound(initial, { ...round, attempts: 0 }).save, initial)
  const first = tasks.settleCompanionRound(initial, round)
  assert.deepEqual(first.reward, { coins: 1, mood: 55, growth: 0 })
  assert.equal(first.save.workTasks.board.counts.gameRound, 1)
  assert.equal(first.save.workTasks.board.counts.gameTime, 0)
  const reloaded = JSON.parse(JSON.stringify(first.save))
  assert.ok(tasks.validWorkTasks(reloaded.workTasks))
  assert.equal(tasks.settleCompanionRound(reloaded, round).save, reloaded)
  const full = tasks.settleCompanionRound(first.save, { ...round, id: 'rhythm-test-2', attempts: 10, hits: 10 })
  assert.deepEqual(full.reward, { coins: 2, mood: 5, growth: 0 })
  assert.equal(full.save.workTasks.board.counts.gameRound, 2)
  const few = tasks.settleCompanionRound(full.save, { ...round, id: 'rhythm-test-3', hits: 4 })
  assert.deepEqual(few.reward, { coins: 0, mood: 0, growth: 0 })
  assert.equal(few.save.workTasks.board.counts.gameRound, 3)
  assert.equal(few.save.growth, initial.growth)
})
