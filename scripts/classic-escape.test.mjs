import assert from 'node:assert/strict'
import test from 'node:test'
import { createCareSave, readCareSave, writeCareSave } from '../src/classic-care.ts'
import { beijingDayStart } from '../src/classic-day.ts'
import { goodsById } from '../src/classic-catalog.ts'
import { escapeAdmission, escapeContinueCost, escapeDirections, escapeEventOpen, escapeFunds, escapeHealth, escapeGiftItems, escapeLighting,
  escapeMysteryBlocksTitle, escapeMysteryCoins, escapePointGifts, escapeProgress, escapeRayActive, escapeRooms, escapeStageGift, escapeToolTarget,
  moveEscape, startEscapeBoard, tickEscape, updateEscape, useEscapeTool,
  validEscape } from '../src/classic-escape.ts'

const now = Date.parse('2026-12-15T10:00:00+08:00')
const base = () => createCareSave('密室测试', 'blue', now)
const run = (save, action, at = now) => updateEscape(save, { revision: escapeProgress(save).revision, ...action }, at)
const enter = (save, level = 1, at = now) => {
  const { day, cost } = escapeAdmission(save, at, level)
  return run(save, { action: 'begin', level, day, offer: cost }, at)
}
const result = (outcome, seconds = 40, relics = 1) => ({ action: 'result', outcome, seconds, relics })

test('all ten Web rooms can be completed with ordinary timing and movement', () => {
  assert.equal(escapeRooms.length, 10)
  assert.deepEqual(escapeRooms.map(room => room.seconds), [60, 60, 60, 120, 120, 120, 180, 180, 180, 180])
  for (const room of escapeRooms) {
    assert.equal(room.cells.length, 77, room.name)
    assert.equal(new Set(room.relics).size, 2, room.name)
    for (const { tile } of room.items) assert.equal(room.cells[tile], '.', room.name)
    for (const tile of room.lasers) assert.equal(room.cells[tile], '.', room.name)
    if (room.stopControl !== undefined) assert.equal(room.cells[room.stopControl], '.', room.name)
    let frontier = [startEscapeBoard(room)]
    let cleared = false
    for (let beat = 0; beat <= 100 && !cleared; beat++) {
      const next = new Map()
      for (const board of frontier) {
        const current = tickEscape(room, board, beat * 150)
        if (current.outcome) continue
        for (const after of [current, ...escapeDirections.map(direction => moveEscape(room, current, direction))]) {
          if (after.outcome === 'clear') cleared = true
          if (!after.outcome) next.set(after.position, after)
        }
      }
      frontier = [...next.values()]
    }
    assert.equal(cleared, true, room.name)
  }
})

test('cloaks are picked up from room two and evade white light while amber patrols still detect them', () => {
  const second = escapeRooms[1]
  const opening = startEscapeBoard(second)
  assert.equal(useEscapeTool(second, opening, 'cloak'), opening)
  const pickup = moveEscape(second, opening, 'down')
  assert.deepEqual(pickup.owned, ['cloak'])
  const hidden = useEscapeTool(second, pickup, 'cloak')
  assert.equal(hidden.cloaked, true)
  assert.equal(moveEscape(second, hidden, 'down'), hidden)
  assert.equal(useEscapeTool(second, hidden, 'cloak').cloaked, false)

  const room = escapeRooms[2]
  let board = startEscapeBoard(room)
  let lighting
  for (let time = 0; time < 7200; time += 150) {
    board = { ...board, elapsed: time }
    lighting = escapeLighting(room, board)
    if ([...lighting.lamps.values()].includes('white') && [...lighting.lamps.values()].includes('amber')) break
  }
  const pick = color => [...lighting.lamps].find(([tile, value]) => value === color && !lighting.guards.has(tile))[0]
  const white = pick('white')
  const amber = pick('amber')
  assert.equal(tickEscape(room, { ...board, position: white }, board.elapsed).outcome, 'white')
  const cloaked = useEscapeTool(room, { ...board, position: white }, 'cloak')
  assert.equal(cloaked.outcome, undefined)
  assert.equal(tickEscape(room, { ...cloaked, position: amber }, board.elapsed).outcome, 'amber')
  assert.equal(useEscapeTool(room, cloaked, 'cloak').outcome, 'white')
})

test('room nine keeps both overlapping patrols and the gauntlet targets one consistently', () => {
  const room = escapeRooms[8]
  const start = startEscapeBoard(room)
  assert.equal(start.timeLimit, 180_000)
  assert.equal(tickEscape(room, start, 179_999).outcome, undefined)
  assert.equal(tickEscape(room, start, 180_000).outcome, 'time')
  const owned = { ...start, owned: ['cloak', 'gauntlet'] }
  assert.equal(useEscapeTool(room, owned, 'gauntlet'), owned)
  const near = { ...owned, position: 40, direction: 'right', elapsed: 3600 }
  const overlap = escapeLighting(room, near).guards.get(41)
  assert.deepEqual(overlap.map(guard => guard.type), ['white', 'amber'])
  const passing = escapeLighting(room, { ...near, elapsed: 4500 })
  assert.deepEqual(passing.lights.get(42).map(beam => [beam.type, beam.direction]), [['white', 'right'], ['amber', 'right']])
  assert.equal(passing.lamps.get(42), 'amber')
  const target = escapeToolTarget(room, near)
  assert.equal(escapeToolTarget(room, { ...near }), target)
  const hit = useEscapeTool(room, near, 'gauntlet')
  assert.equal(hit.disabledGuard, target)
  assert.deepEqual(escapeLighting(room, hit).guards.get(41), overlap.filter(guard => guard.id !== target))
  assert.equal(useEscapeTool(room, hit, 'gauntlet'), hit)
})

test('the S control freezes the group and its beams for twenty seconds in rooms with a stopper', () => {
  for (const room of escapeRooms.filter(entry => entry.stopControl !== undefined)) {
    const board = { ...startEscapeBoard(room), owned: ['stopper'], elapsed: 1800 }
    assert.equal(useEscapeTool(room, board, 'stopper'), board)
    const stopped = useEscapeTool(room, { ...board, position: room.stopControl }, 'stopper')
    const frozen = escapeLighting(room, stopped)
    assert.equal([...frozen.guards.values()].flat().filter(guard => guard.stopped).length, room.guards.length)
    assert.deepEqual(escapeLighting(room, { ...stopped, elapsed: 21_799 }), frozen)
    assert.equal([...escapeLighting(room, { ...stopped, elapsed: 21_800 }).guards.values()].flat().some(guard => guard.stopped), false)
  }
})

test('the lens reveals the ray cycle and the cloak protects during its active phase', () => {
  const room = { ...escapeRooms[8], guards: [] }
  const start = startEscapeBoard(room)
  const revealed = useEscapeTool(room, { ...start, owned: ['cloak', 'lens'] }, 'lens')
  assert.ok(revealed.used.includes('lens'))
  assert.equal(revealed.timeLimit, start.timeLimit)
  const [ray] = room.lasers
  const adjacent = { ...revealed, position: ray - 1 }
  const entered = moveEscape(room, adjacent, 'right')
  assert.equal(entered.position, ray)
  assert.equal(entered.outcome, undefined)
  assert.equal(escapeRayActive(room, ray, 899), false)
  assert.equal(escapeRayActive(room, ray, 900), true)
  assert.equal(tickEscape(room, entered, 900).outcome, 'laser')
  const hidden = useEscapeTool(room, entered, 'cloak')
  assert.equal(tickEscape(room, hidden, 900).outcome, undefined)
  assert.equal(useEscapeTool(room, { ...hidden, elapsed: 900 }, 'cloak').outcome, 'laser')
  assert.equal(useEscapeTool(room, { ...hidden, elapsed: 1800 }, 'cloak').outcome, undefined)
})

test('rank unlocks, daily free entries and replay quotes use the same saved day', () => {
  const initial = base()
  assert.match(enter(initial, 2).error, /前一关/)
  const played = enter(initial).save
  assert.equal(played.coins, initial.coins)
  assert.equal(played.escape.firstUsed, 1)
  assert.match(enter(played).error, /已有/)
  const left = run(played, { action: 'abandon' }).save
  assert.equal(escapeAdmission(left, now, 1).cost, 30)
  assert.equal(enter(left).save.coins, initial.coins - 30)
  const day = beijingDayStart(now)
  const member = { ...left, pinkDiamond: { from: day, until: day + 30 * 86_400_000, points: 0 } }
  const twice = enter(member).save
  assert.equal(twice.escape.firstUsed, 2)
  assert.equal(twice.coins, initial.coins)
  assert.equal(escapeAdmission(twice, day + 86_400_000, 1).free, 2)
  assert.match(run(left, { action: 'begin', level: 1, day, offer: 0 }).error, /条件已变化/)
})

test('retry, paid continue, stale results and next-stage checkpoints are atomic', () => {
  const initial = enter(base()).save
  const firstHit = run(initial, result('white')).save
  assert.equal(firstHit.escape.attempt.health, 2)
  assert.equal(firstHit.escape.attempt.lastSeconds, 40)
  assert.match(updateEscape(firstHit, { ...result('clear'), revision: initial.escape.revision }, now).error, /进度已更新/)
  const retry = run(firstHit, { action: 'retry' }).save
  assert.equal(retry.escape.attempt.level, 1)
  assert.equal(retry.coins, initial.coins)
  const secondHit = run(retry, result('time', 0, 0)).save
  assert.equal(secondHit.escape.attempt.lastSeconds, 0)
  const thirdHit = run(run(secondHit, { action: 'retry' }).save, result('amber')).save
  assert.equal(thirdHit.escape.attempt.health, 0)
  assert.match(run(thirdHit, { action: 'retry' }).error, /条件已变化/)
  assert.match(run({ ...thirdHit, coins: 1 }, { action: 'continue' }).error, /续关需要/)
  const continued = run(thirdHit, { action: 'continue' }).save
  assert.equal(continued.escape.attempt.health, escapeHealth)
  assert.equal(continued.coins, initial.coins - escapeContinueCost)
  const hitAfterContinue = run(continued, result('white')).save
  assert.equal(hitAfterContinue.escape.attempt.health, escapeHealth - 1)
  assert.equal(run(hitAfterContinue, { action: 'retry' }).save.coins, continued.coins)
  const win = run(continued, result('clear')).save
  assert.equal(win.escape.cleared, 1)
  assert.equal(win.escape.best[0], 205)
  assert.equal(run(win, { action: 'advance' }).save.escape.attempt.level, 2)
})

test('an interrupted adventure resumes without a new admission, while voluntary exit discards that run', () => {
  const begun = enter(base()).save
  const resumed = run(begun, { action: 'resume' }).save
  assert.equal(resumed.escape.firstUsed, 1)
  assert.equal(resumed.coins, begun.coins)
  assert.deepEqual(resumed.escape.attempt, { ...begun.escape.attempt, resumed: true })
  const reloaded = JSON.parse(JSON.stringify(resumed))
  assert.ok(validEscape(reloaded.escape))
  assert.match(run(reloaded, { action: 'resume' }).error, /机会已用完/)
  const retried = run(run(reloaded, result('white')).save, { action: 'retry' }).save
  assert.match(run(retried, { action: 'resume' }).error, /机会已用完/)
  assert.match(updateEscape(resumed, { ...result('clear'), revision: begun.escape.revision }, now).error, /进度已更新/)
  const onceCleared = run(resumed, result('clear')).save
  const next = run(onceCleared, { action: 'advance' }).save
  assert.equal(run(next, { action: 'resume' }).save.escape.attempt.level, 2)
  const left = run(next, { action: 'abandon' }).save
  assert.deepEqual(left.escape.best, onceCleared.escape.best)
  assert.equal(left.escape.attempt, undefined)
  assert.match(run(left, { action: 'resume' }).error, /请先开始/)
})

test('all six point tiers charge once and open the complete parcel after reload', () => {
  assert.deepEqual(escapePointGifts.map(tier => tier.points), [300, 800, 5000, 6500, 12000, 15000])
  for (const { points, items } of escapePointGifts) {
    assert.ok(items.every(([id]) => goodsById.has(id)))
    const initial = { ...base(), escape: { ...escapeProgress(base()), earnedPoints: points } }
    assert.match(run({ ...initial, escape: { ...initial.escape, earnedPoints: points - 1 } }, { action: 'exchangePoints', points }).error, /积分不足/)
    const offer = { action: 'exchangePoints', points, revision: 0 }
    const exchanged = updateEscape(initial, offer, now).save
    assert.deepEqual(exchanged.escape.sealedGift, { kind: 'points', points })
    assert.equal(escapeFunds(exchanged.escape, 'points'), 0)
    assert.deepEqual(exchanged.inventory, initial.inventory)
    assert.equal(exchanged.coins, initial.coins)
    assert.match(updateEscape(exchanged, offer, now).error, /进度已更新/)
    const reloaded = JSON.parse(JSON.stringify(exchanged))
    assert.ok(validEscape(reloaded.escape))
    assert.match(run(reloaded, { action: 'exchangePoints', points }).error, /还有一个礼盒/)
    const open = { action: 'openGift', revision: reloaded.escape.revision }
    const received = updateEscape(reloaded, open, now).save
    for (const [id, count] of items) assert.equal(received.inventory[id], (initial.inventory[id] ?? 0) + count)
    assert.equal(received.escape.sealedGift, undefined)
    assert.match(updateEscape(received, open, now).error, /进度已更新/)
    assert.match(run(received, { action: 'openGift' }).error, /没有待开的礼盒/)
  }
})

test('replays fund the highest tier and preserve the old best-score balance', () => {
  let current = { ...base(), escape: { ...escapeProgress(base()), cleared: 10, best: Array(10).fill(500), spentPoints: 500 } }
  assert.equal(escapeFunds(current.escape, 'points'), 4500)
  for (let runNumber = 0; runNumber < 10; runNumber++) {
    current = run(enter(current, 10).save, result('clear')).save
    current = run(current, { action: 'abandon' }).save
  }
  assert.equal(escapeFunds(current.escape, 'points'), 15_550)
  assert.deepEqual(current.escape.best, [...Array(9).fill(500), 1105])
  assert.ok(validEscape(current.escape))
  const exchanged = run(current, { action: 'exchangePoints', points: 15_000 }).save
  assert.equal(escapeFunds(exchanged.escape, 'points'), 550)
})

test('mystery parcels and the annual title use available stones with a confirmed coin alternative', () => {
  let current = enter(base()).save
  for (let level = 1; level <= 5; level++) {
    current = run(current, result('clear', 25, 2)).save
    if (level < 5) current = run(current, { action: 'advance' }).save
  }
  assert.match(run(current, { action: 'exchangeMystery', payment: 'coins' }).error, /余额已变化/)
  const exchanged = updateEscape(current, { action: 'exchangeMystery', payment: 'relics', revision: current.escape.revision }, now, () => .99).save
  assert.deepEqual(exchanged.escape.sealedGift, { kind: 'mystery', pick: 2 })
  assert.equal(escapeFunds(exchanged.escape, 'relics'), 5)
  assert.equal(exchanged.coins, current.coins)
  const received = run(JSON.parse(JSON.stringify(exchanged)), { action: 'openGift' }).save
  for (const [id, count] of escapeGiftItems(exchanged.escape.sealedGift)) assert.equal(received.inventory[id], (current.inventory[id] ?? 0) + count)
  const eventDay = Date.parse('2026-08-27T00:00:00+08:00')
  assert.equal(escapeEventOpen(eventDay - 1), false)
  assert.equal(escapeEventOpen(eventDay), true)
  assert.equal(escapeEventOpen(eventDay + 86_400_000), false)
  assert.match(run(current, { action: 'eventTitle' }).error, /8 月 27 日/)
  assert.match(run(received, { action: 'eventTitle' }, eventDay).error, /10 颗爱情石/)
  const titled = run(current, { action: 'eventTitle' }, eventDay).save
  assert.ok(titled.escape.eventTitle)
  assert.equal(escapeFunds(titled.escape, 'relics'), 0)
  assert.match(run(titled, { action: 'eventTitle' }, eventDay).error, /已经领取/)
  assert.match(run({ ...titled, coins: 1 }, { action: 'exchangeMystery', payment: 'coins' }).error, /元宝/)
  const substitute = run(titled, { action: 'exchangeMystery', payment: 'coins' }).save
  assert.equal(substitute.coins, titled.coins - escapeMysteryCoins)
  assert.equal(substitute.escape.spentRelics, 10)
  assert.ok(validEscape(substitute.escape))
})

test('mystery exchange warns when spending stones would make the annual title unreachable', () => {
  const progress = { ...escapeProgress(base()), cleared: 8, best: Array(8).fill(800), relics: Array(8).fill(2) }
  assert.equal(escapeMysteryBlocksTitle({ ...progress, spentRelics: 5 }), false)
  assert.equal(escapeMysteryBlocksTitle({ ...progress, spentRelics: 10 }), true)
  assert.equal(escapeMysteryBlocksTitle({ ...progress, spentRelics: 10, eventTitle: true }), false)
  assert.equal(escapeMysteryBlocksTitle({ ...progress, spentRelics: 15 }), false)
})

test('first clears and legacy parcels stay claimable exactly once after leaving the result screen', () => {
  const played = enter(base()).save
  assert.match(run(played, { action: 'openStageGift', level: 1 }).error, /尚未解锁/)
  const cleared = run(played, result('clear')).save
  const left = JSON.parse(JSON.stringify(run(cleared, { action: 'abandon' }).save))
  const [id, count] = escapeStageGift(1)[0]
  const full = { ...left, inventory: { ...left.inventory, [id]: Number.MAX_SAFE_INTEGER } }
  assert.match(run(full, { action: 'openStageGift', level: 1 }).error, /库存已达到上限/)
  const opened = run(left, { action: 'openStageGift', level: 1 }).save
  assert.equal(opened.inventory[id], (left.inventory[id] ?? 0) + count)
  assert.deepEqual(opened.escape.stageGifts, [1])
  assert.match(run(opened, { action: 'openStageGift', level: 1 }).error, /已经打开/)
  const old = { ...opened, escape: { ...opened.escape, earnedPoints: undefined, best: [500], spentPoints: 500, sealedGift: { currency: 'points' } } }
  assert.ok(validEscape(old.escape))
  assert.equal(run(old, { action: 'openGift' }).save.inventory['100020074'], 1)
})

test('progress round trips with old saves and all cleared rooms unlock the title once', t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const storage = new Map()
  Object.defineProperty(globalThis, 'localStorage', { configurable: true,
    value: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) } })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else delete globalThis.localStorage
  })
  writeCareSave(base())
  assert.equal(readCareSave().escape, undefined)
  let current = enter(readCareSave()).save
  for (let level = 1; level <= escapeRooms.length; level++) {
    current = run(current, result('clear')).save
    writeCareSave(current)
    current = readCareSave()
    assert.equal(current.escape.cleared, level)
    assert.ok(validEscape(current.escape))
    if (level < escapeRooms.length) current = run(current, { action: 'advance' }).save
  }
  const award = run(current, { action: 'title' }).save
  assert.equal(award.escape.title, true)
  assert.match(run(award, { action: 'title' }).error, /已领取/)
  assert.deepEqual(run(award, { action: 'abandon' }).save.escape.best, award.escape.best)
})
