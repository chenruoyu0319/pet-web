import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { extname, join } from 'node:path'
import { goodsFile } from '../src/classic-catalog.ts'
import { personalCatalog } from './edition-content.ts'
import { classicFiles, levelBadgeFiles, portraitFiles } from '../src/classic-looks.ts'
import { roomMenu } from '../src/classic-menu.ts'
import { assetRoot, classicAssetFiles, hasPersonalAssets } from '../vite.config.ts'

// Check the emitted files, including assets loaded lazily by windows that start closed.
assert.ok(existsSync('dist/index.html'), 'Missing build: dist')
assert.ok(!existsSync('dist/__classic-pet'), 'Personal assets leaked into the standard build')
assert.ok(!readFileSync('dist/index.html', 'utf8').includes('ruffle.js'), 'Standard edition must not preload Ruffle')
if (process.argv.includes('--standard')) {
  console.log('Standard build isolated.')
  process.exit(0)
}
if (process.argv.includes('--build-if-available')) {
  if (!hasPersonalAssets()) {
    console.log('未配置个人素材。已完成标准版验证，跳过个人版。')
    process.exit(0)
  }
  // Use the release CLI in a fresh process so the Vue compiler starts in production mode.
  execFileSync(process.execPath, [process.env.npm_execpath, 'run', 'build:personal'], { stdio: 'inherit' })
}
assert.ok(existsSync('dist-personal/index.html'), 'Missing build: dist-personal')
const root = 'dist-personal/__classic-pet'
assert.match(readFileSync('dist-personal/index.html', 'utf8'), /__classic-pet\/ruffle\.js\?v=2/)
const runtime = readFileSync(join(root, 'ruffle.js'), 'utf8')
assert.match(runtime, /preparePetWasm/)
new Function(runtime) // Parse only, without executing the vendor script.
const hd = existsSync(join(assetRoot, 'extras/portraits'))
if (hd) {
  for (const [file] of portraitFiles) {
    const png = readFileSync(join(root, file))
    assert.ok(png.readUInt32BE(16) >= 800 && png.readUInt32BE(20) === png.readUInt32BE(16), file)
    assert.equal(png[25], 6, 'Expected an RGBA portrait: ' + file)
  }
}
const files = new Set(readdirSync(root))
assert.deepEqual(files, new Set(classicAssetFiles().keys()), 'Personal build does not match the asset manifest')
const archive = personalCatalog(assetRoot)
const mailGift = archive.find(row => row.id === '100010346')
assert.equal(mailGift?.path, 'img_res/food/100010346.gif')
assert.equal(goodsFile(mailGift), 'good-100010346.png')
const icons = archive.map(goodsFile).filter(Boolean)
const navigation = roomMenu.flatMap(group => [group, ...group.entries])
for (const entry of navigation) assert.ok(entry.icon, 'Missing menu icon: ' + entry.id)
const required = [
  ...classicFiles.map(([file]) => file),
  ...portraitFiles.map(([file]) => file),
  ...levelBadgeFiles.map(file => 'profile-' + file),
  ...navigation.map(entry => entry.id === 'tasks' ? 'daily-task-icon.png' : 'menu-' + entry.icon),
  ...icons,
  'adopt-snow.png', 'hatch-shell-blue.png', 'hatch-shell-violet.png', 'ruffle.js',
]
for (const state of ['n', 'u']) {
  for (let level = 1; level <= 7; level++) required.push(`profile-pink-${state}${level}.svg`)
}
assert.deepEqual(required.filter(file => !files.has(file)), [], 'Missing personal assets')

// A Git LFS pointer has a valid filename but cannot be played or decoded.
const signatures = new Map([
  ['.gif', /^GIF8[79]a/], ['.png', /^\x89PNG\r\n\x1a\n/], ['.jpg', /^\xff\xd8\xff/],
  ['.ico', /^\x00\x00\x01\x00/], ['.webp', /^RIFF[\s\S]{4}WEBP/], ['.svg', /<svg\b/],
  ['.swf', /^[CFZ]WS/], ['.wasm', /^\x00asm/],
])
for (const file of files) {
  const data = readFileSync(join(root, file))
  const head = data.toString('latin1', 0, 1024)
  assert.ok(data.length && !head.startsWith('version https://git-lfs.github.com/'), file)
  const signature = signatures.get(extname(file))
  if (signature) assert.match(head, signature, file)
}
console.log(`Checked ${files.size} personal files, including ${icons.length} item icons. Standard build isolated.`)
