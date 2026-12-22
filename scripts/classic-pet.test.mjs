import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import { createServer } from 'vite'

let ClassicPet, preloadPetRuntime
before(async () => {
  const vite = await createServer({
    configFile: false,
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
  try {
    ;({ ClassicPet, preloadPetRuntime } = await vite.ssrLoadModule('/src/classic-pet.ts'))
  } finally {
    await vite.close()
  }
})

function preview(t, preparePetWasm) {
  const started = Promise.withResolvers()
  const movie = Promise.withResolvers()
  const player = Object.assign(new EventTarget(), {
    style: {}, volume: 1, pause() {},
    load() { started.resolve(); return movie.promise },
    remove: t.mock.fn(), play: t.mock.fn(),
  })
  const host = { dataset: {}, append() {} }
  globalThis.document = Object.assign(new EventTarget(), { hidden: false })
  const source = { preparePetWasm, createPlayer: t.mock.fn(() => player) }
  globalThis.window = { setTimeout, clearTimeout, RufflePlayer: { newest: () => source } }
  t.after(() => { delete globalThis.document; delete globalThis.window })
  t.mock.method(globalThis, 'fetch', async () => new Response(new Uint8Array([1])))
  const pet = new ClassicPet(host, () => true)
  const ready = pet.start('stand', 'blue-egg')
  return { pet, player, host, ready, movie, started: started.promise, source }
}

test('two previews share a cold engine, and early adoption does not cancel it', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const pending = Promise.withResolvers()
  const prepare = t.mock.fn(() => pending.promise)
  const { pet, ready, source, movie, started } = preview(t, prepare)
  const other = new ClassicPet({ dataset: {}, append() {} })
  const otherReady = other.start('stand', 'violet-egg')
  const warm = preloadPetRuntime()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(prepare.mock.callCount(), 1)
  t.mock.timers.tick(12_000)
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(prepare.mock.callCount(), 1)
  assert.equal(source.createPlayer.mock.callCount(), 0)
  pet.destroy()
  pending.resolve()
  await Promise.all([ready, warm, started])
  assert.equal(source.createPlayer.mock.callCount(), 1)
  const leaving = other.destroy()
  movie.resolve()
  await Promise.all([otherReady, leaving])
  assert.equal(globalThis.fetch.mock.callCount(), 1)
})

test('a failed engine download retries once and a later manual retry can succeed', async t => {
  const prepare = t.mock.fn(async () => { throw Error('network') })
  const { pet, ready, source } = preview(t, prepare)
  await assert.rejects(ready, /network/)
  assert.equal(prepare.mock.callCount(), 2)
  assert.equal(source.createPlayer.mock.callCount(), 0)
  pet.destroy()
  prepare.mock.mockImplementation(async () => {})
  await preloadPetRuntime()
  assert.equal(prepare.mock.callCount(), 3)
})

test('a transient SWF error is retried without starting two movies', async t => {
  const { pet, player, ready, started, movie } = preview(t)
  globalThis.fetch.mock.mockImplementationOnce(async () => new Response('', { status: 503 }))
  await started
  assert.equal(globalThis.fetch.mock.callCount(), 2)
  const leaving = pet.destroy()
  movie.resolve()
  await Promise.all([ready, leaving])
  assert.equal(player.remove.mock.callCount(), 1)
})

test('exiting during a SWF retry prevents another request', async t => {
  const { pet, ready } = preview(t)
  globalThis.fetch.mock.mockImplementation(async () => { throw Error('network') })
  await new Promise(resolve => setImmediate(resolve))
  pet.destroy()
  await assert.rejects(ready, { name: 'AbortError' })
  assert.equal(globalThis.fetch.mock.callCount(), 1)
})

test('leaving selection waits for Ruffle.load even if loadeddata fired first', async t => {
  const { pet, player, host, ready, movie, started } = preview(t)
  await started
  player.dispatchEvent(new Event('loadeddata'))
  const greeting = pet.play('greet', true)
  const detached = pet.destroy()
  assert.equal(player.volume, 0)
  assert.equal(player.style.display, 'none')
  assert.equal(player.remove.mock.callCount(), 0)
  movie.resolve()
  await Promise.all([detached, ready, greeting])
  pet.destroy()
  assert.equal(player.remove.mock.callCount(), 1)
  assert.equal(player.play.mock.callCount(), 0)
  assert.equal(globalThis.fetch.mock.callCount(), 1)
  assert.deepEqual(host.dataset, {})
})

test('closing a preview releases it even if Ruffle never emits loadeddata', async t => {
  const { pet, player, ready, movie, started } = preview(t)
  await started
  const detached = pet.destroy()
  movie.resolve()
  await Promise.all([detached, ready])
  assert.equal(player.remove.mock.callCount(), 1)
})

test('a failed Ruffle load is reported but cannot strand a retiring preview', async t => {
  const { pet, player, ready, movie, started } = preview(t)
  await started
  const detached = pet.destroy()
  movie.reject(Error('failed movie'))
  await assert.rejects(ready, /failed movie/)
  await detached
  assert.equal(player.remove.mock.callCount(), 1)
})
