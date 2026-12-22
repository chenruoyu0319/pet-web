import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import { createServer } from 'vite'

let ClassicPet
before(async () => {
  const vite = await createServer({
    configFile: false,
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
  try {
    ;({ ClassicPet } = await vite.ssrLoadModule('/src/classic-pet.ts'))
  } finally {
    await vite.close()
  }
})

function preview(t) {
  const started = Promise.withResolvers()
  const movie = Promise.withResolvers()
  const player = Object.assign(new EventTarget(), {
    style: {}, volume: 1, pause() {},
    load() { started.resolve(); return movie.promise },
    remove: t.mock.fn(), play: t.mock.fn(),
  })
  const host = { dataset: {}, append() {} }
  globalThis.document = Object.assign(new EventTarget(), { hidden: false })
  globalThis.window = {
    setTimeout, clearTimeout,
    RufflePlayer: { newest: () => ({ createPlayer: () => player }) },
  }
  t.after(() => { delete globalThis.document; delete globalThis.window })
  t.mock.method(globalThis, 'fetch', async () => new Response(new Uint8Array([1])))
  const pet = new ClassicPet(host, () => true)
  const ready = pet.start('stand', 'blue-egg')
  return { pet, player, host, ready, movie, started: started.promise }
}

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
