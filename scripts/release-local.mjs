// Run with npm run release:local after choosing a new version in package.json.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { assetRoot, classicAssetFiles, hasPersonalAssets } from '../vite.config.ts'
import { contentFiles } from './edition-content.ts'

const web = fileURLToPath(new URL('../', import.meta.url))
const project = dirname(web.slice(0, -1))
const { version } = JSON.parse(readFileSync(join(web, 'package.json'), 'utf8'))
assert.match(version, /^\d+\.\d+\.\d+$/)
assert.equal(process.platform + '-' + process.arch, 'win32-x64')
const releases = join(project, 'releases')
const destination = join(releases, 'v' + version)
const prefix = 'QQ-Pet-' + version
const hash = path => createHash('sha256').update(readFileSync(path)).digest('hex')
const checksums = []
const mkdir = path => mkdirSync(path, { recursive: true })
const write = (path, text) => writeFileSync(path, text.replaceAll('\n', '\r\n'), { flag: 'wx' })
const copy = (src, dst) => {
  mkdir(dirname(dst))
  copyFileSync(src, dst)
}
const safeRelative = file => {
  const rel = relative(project, file)
  assert.ok(rel && !rel.startsWith('..') && !isAbsolute(rel))
  return rel
}

function archive(input, label) {
  const zip = join(output, label + '.zip')
  // Explicit UTF-8 entry names allow the source tree to round-trip on Chinese Windows.
  execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', [
    "$ErrorActionPreference='Stop'",
    'Add-Type -AssemblyName System.IO.Compression.FileSystem',
    "[AppContext]::SetSwitch('Switch.System.IO.Compression.ZipFile.UseBackslash',$false)",
    '[IO.Compression.ZipFile]::CreateFromDirectory($env:PET_INPUT,$env:PET_ZIP,[IO.Compression.CompressionLevel]::Fastest,$true,[Text.Encoding]::UTF8)',
  ].join('; ')], { env: { ...process.env, PET_INPUT: input, PET_ZIP: zip }, windowsHide: true })
  checksums.push(hash(zip) + '  ' + label + '.zip')
  console.log('Created ' + label + '.zip')
}

function game(edition, folder, port, caption) {
  const label = prefix + '-' + edition + '-win-x64'
  const target = join(output, label)
  const site = join(target, 'web')
  const files = {}
  mkdir(site)
  const build = join(web, folder)
  for (const name of readdirSync(build, { recursive: true, withFileTypes: true })) {
    if (name.isDirectory()) continue
    assert.ok(name.isFile())
    const file = join(name.parentPath, name.name)
    const key = relative(build, file).split(sep).join('/')
    assert.match(key, /^(?:index\.html|(?:assets|__classic-pet)\/[\w.-]+)$/)
    assert.ok(edition === 'personal' || !key.startsWith('__classic-pet/'))
    copy(file, join(site, key))
    files[key] = hash(file)
  }
  assert.ok(files['index.html'] && (!!files['__classic-pet/ruffle.js'] === (edition === 'personal')))
  copy(process.execPath, join(target, 'runtime', 'node.exe'))
  copy(join(dirname(process.execPath), 'LICENSE'), join(target, 'runtime', 'LICENSE'))
  for (const pkg of ['vue', 'lunar-typescript']) {
    copy(join(web, 'node_modules', pkg, 'LICENSE'), join(target, 'licenses', pkg + '.txt'))
  }
  copy(join(web, 'licenses', 'gameplay.txt'), join(target, 'licenses', '玩法参考.txt'))
  copy(join(web, 'NOTICE.md'), join(target, 'NOTICE.md'))
  if (edition === 'personal') copy(join(assetRoot, 'LICENSE'), join(target, 'licenses', '美术参考.txt'))
  copy(join(web, 'scripts', 'standalone.mjs'), join(target, 'start.mjs'))
  write(join(target, 'release.json'), JSON.stringify({ version, edition, port, node: process.version, files }, null, 2))
  write(join(target, '启动游戏.cmd'), '@echo off\nsetlocal\n"%~dp0runtime\\node.exe" "%~dp0start.mjs" %*\nif errorlevel 1 (\n  echo Please extract the complete ZIP or check the port.\n  pause\n  exit /b 1\n)\n')
  write(join(target, '使用说明.txt'), `\uFEFFQQ 宠物 · 单机版 v${version} · ${caption}

完整解压文件夹，双击「启动游戏.cmd」。只需 Windows x64 和现代浏览器。
若浏览器未打开，请访问 http://127.0.0.1:${port}/ 。保留命令窗口，玩完关闭即可。
本包包含 Node.js ${process.version}，无需安装依赖，无需 Java、数据库或互联网。
${edition === 'personal' ? '个人版含本机提供的原版素材与动画，仅供个人本地使用。' : '标准版保留本地养成规则，不含个人版美术资源。'}

存档保存在浏览器站点数据中。请用原来的浏览器和用户配置打开同一个地址。
localhost、127.0.0.1、不同端口和不同浏览器不共享存档。不要清除站点数据。
发行包不会携带或备份你的宠物。换电脑时，仅复制本包不能带走存档。
本版为单机版，不包含账号与好友联机服务。请勿直接双击 web/index.html。
`)
  archive(target, label)
}

function source() {
  const label = prefix + '-source-local'
  const staging = mkdtempSync(join(output, '.snapshot-'))
  const folder = join(staging, label)
  const src = join(folder, 'pet-web')
  for (const file of ['package.json','package-lock.json','vite.config.ts','tsconfig.json','hatch-assets.ts','index.html','README.md','.gitignore','LICENSE','NOTICE.md','.gitattributes']) {
    copy(join(web, file), join(src, file))
  }
  for (const dir of ['src', 'scripts', 'licenses', '.githooks']) {
    for (const entry of readdirSync(join(web, dir), { recursive: true, withFileTypes: true })) {
      if (entry.isDirectory()) continue
      assert.ok(entry.isFile())
      const file = join(entry.parentPath, entry.name)
      copy(file, join(folder, safeRelative(file)))
    }
  }
  // Only copy declared inputs, including the original unmodified SWFs.
  const root = realpathSync(assetRoot)
  for (const name of new Set(['LICENSE', ...contentFiles, ...classicAssetFiles().values()])) {
    const file = realpathSync(join(root, name))
    assert.equal(relative(root, file), name.split('/').join(sep), 'Invalid asset path: ' + name)
    copy(file, join(folder, 'pet-assets', name))
  }
  write(join(folder, '重建说明.txt'), `\uFEFFQQ 宠物单机版 v${version} · 本机开发快照
本目录只包含 Web 源码、锁文件、测试、构建脚本和个人素材。请勿对外分发。
请保留 pet-web 和 pet-assets 的同级目录结构。若已设置 PET_ASSET_DIR，请先在当前终端清除该变量。
将整个目录解压到新位置，不要覆盖正在开发的项目。使用 Node.js ${process.version} 和 npm。
在 pet-web 中先运行 npm.cmd ci，再运行 npm.cmd run verify。重新安装依赖需要网络或已有缓存。
运行 npm.cmd run preview:personal 可在本机 4173 端口预览。现有个人版占用该端口时先退出。
本地运行请用独立游戏发行包。源码快照不包含玩家数据、Java 工程或数据库配置。
`)
  archive(folder, label)
  assert.ok(dirname(realpathSync(staging)) === realpathSync(output) && staging.startsWith(join(output, '.snapshot-')))
  rmSync(staging, { recursive: true })
}

assert.ok(!existsSync(destination), 'Release already exists. Use a new version, never overwrite the baseline.')
hasPersonalAssets(true)
mkdir(releases)
assert.equal(realpathSync(releases), releases)
const output = mkdtempSync(join(releases, '.build-'))
source()
game('personal', 'dist-personal', 4173, '个人版')
game('standard', 'dist', 4174, '标准版')
write(join(output, 'SHA256SUMS.txt'), checksums.join('\n') + '\n')
assert.ok(dirname(realpathSync(output)) === releases && dirname(destination) === releases && !existsSync(destination))
renameSync(output, destination)
console.log('Local release:', destination)
