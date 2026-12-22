import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { translateLiterals } from './edition-content.ts'
import { catalog } from '../src/classic-catalog.ts'
import { travelMap, travelPhotos } from '../src/classic-travel.ts'
import exams from '../src/data/exam.json' with { type: 'json' }
import routes from '../src/data/travel.json' with { type: 'json' }
import approved from './public-content.json' with { type: 'json' }

test('the reviewed standard content is present without personal artwork', () => {
  for (const [path, sha] of Object.entries(approved)) {
    const text = readFileSync(path, 'utf8').replaceAll('\r\n', '\n')
    assert.equal(createHash('sha256').update(text).digest('hex'), sha, path)
  }
  assert.equal(catalog.length, 920)
  assert.ok(catalog.every(good => good.name && !good.path && !good.imageExtension))
  assert.equal(new Set(catalog.map(good => good.name)).size, catalog.length)
})

test('all standard papers contain unique questions and exactly one correct option', () => {
  assert.equal(Object.keys(exams).length, 36)
  const titles = new Set()
  for (const questions of Object.values(exams)) {
    assert.equal(questions.length, 10)
    for (const q of questions) {
      assert.ok(q.title && q.answer)
      titles.add(q.title)
      assert.equal(q.options.length, 4)
      assert.equal(new Set(q.options).size, 4)
      assert.ok(q.options.includes(q.answer))
    }
  }
  assert.equal(titles.size, 360)
})

test('travel selector covers each route, without a geographic outline', () => {
  assert.equal(travelMap.provinces.length, 35)
  assert.deepEqual(travelMap.provinces.map(p => p.name), routes.map(r => r.name))
  assert.ok(travelMap.provinces.every(p => p.d.length < 80 && p.x > 0 && p.y > 0))
  assert.equal(new Set(travelPhotos.map(p => p.id)).size, 231)
})

test('personal text is escaped, matched only inside literals and checked for drift', () => {
  const original = "const word = 'Hello'"
  assert.equal(translateLiterals(original, { Hello: 'New' }, 'dialogue'), "const word = 'New'")
  const safe = translateLiterals(original, { Hello: "a'b</script>" }, 'dialogue')
  assert.ok(!safe.includes('<') && safe.includes("\\'"))
  assert.throws(() => translateLiterals(original, { Missing: 'x' }, 'dialogue'), /未匹配/)
})
