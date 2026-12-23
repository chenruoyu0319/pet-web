import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig, type Plugin } from 'vite'
import { classicFiles, levelBadgeFiles, portraitFiles } from './src/classic-looks.ts'
import { categories } from './src/classic-care.ts'
import { goodsFile } from './src/classic-catalog.ts'
import { contentFiles, personalCatalog, personalContent } from './scripts/edition-content.ts'
import { menuIcons } from './src/classic-menu.ts'
import { prepareHatchMovie } from './hatch-assets.ts'
import { studyFiles } from './src/classic-study.ts'
import { meterTextures } from './src/classic-meter.ts'
import { jobs } from './src/classic-work.ts'
import { travelPhotos } from './src/classic-travel.ts'
import { fryCatalog, pondModelIds } from './src/classic-pond.ts'
import { prepareRuffle } from './scripts/ruffle-runtime.ts'

// All paths are relative to the frontend checkout, even if Vite runs from elsewhere.
const web = dirname(fileURLToPath(import.meta.url))
export const assetRoot = resolve(web, process.env.PET_ASSET_DIR || '../pet-assets')

export function hasPersonalAssets(required = false) {
  if (!required && !process.env.PET_ASSET_DIR && !existsSync(assetRoot)) return false
  for (const name of ['LICENSE', 'assets', 'windows', 'extras', ...contentFiles]) {
    if (!existsSync(join(assetRoot, name))) {
      throw new Error(`个人版素材目录缺少 ${name}。请检查 PET_ASSET_DIR（当前为 ${assetRoot}），或使用标准版。`)
    }
  }
  return true
}

export function classicAssetFiles() {
  const catalog = personalCatalog(assetRoot)
  const files = new Map([
    ...classicFiles,
    ...portraitFiles.map(([file, original]) => {
      const hd = 'extras/portraits/' + file.slice('portrait-'.length)
      return [file, existsSync(join(assetRoot, hd)) ? hd : original] as const
    }),
    ...studyFiles.map(icon => ['study-' + icon, 'assets/img_res/study/' + icon] as const),
    ['study-status.gif', 'assets/active/study/xuexi00.gif'],
    ...jobs.map(({ id }) => [`job-${id}.png`, `assets/img_res/work/${id}.png`] as const),
    ['work-status.gif', 'assets/active/work/dagong00.gif'],
    ['work-status.png', 'assets/active/work/dagong00.png'],
    ['work-panel.svg', 'assets/control/icons/active/26.svg'],
    ['daily-task-title.png', 'assets/iconList/DailyTask/title.png'],
    ['daily-task-icon.png', 'assets/iconList/DailyTask/icon.png'],
    ['travel-badge.svg', 'assets/achievement/travel.svg'],
    ['travel-star.png', 'assets/travel/star.png'],
    ...fryCatalog.map(({ avator }) => [`pond-fish-${avator}.png`, `windows/popups/fishing/pet/fishing/res/fish/${avator}.png`] as const),
    ...pondModelIds.map(id => [`pond-pet-${id}.swf`, `windows/popups/fishing/pet/fishing/res/pet/${id}.swf`] as const),
    ['profile-pond-master.svg', 'assets/achievement/yyds.svg'],
    ...travelPhotos.map(({ id }) => [`travel-photo-${id}.webp`, `extras/travel-album/${id}.webp`] as const),
    ...Array.from({ length: 4 }, (_, frame) => [
      [`work-button-${frame}.png`, `assets/active/work/dagong0${frame}.png`],
      [`work-study-button-${frame}.png`, `assets/active/workStudy/dagongxuexi0${frame}.png`],
      [`back-button-${frame}.png`, `assets/active/workStudy/fanhui0${frame}.png`],
    ] as const).flat(),
    ...(['blue', 'violet'] as const).flatMap(egg => ['egg', 'young', 'adult'].map((stage, index) => [
      `work-tab-${egg}-${stage}.ico`, `assets/img_res/Tray/${egg === 'blue' ? 'Boy' : 'Girl'}/work/${index + 1}.ico`,
    ] as const)),
    ...(['blue', 'violet'] as const).flatMap(egg => ['egg', 'young', 'adult'].map((stage, index) => [
      `travel-tab-${egg}-${stage}.ico`, `assets/img_res/Tray/${egg === 'blue' ? 'Boy' : 'Girl'}/travel/${index + 1}.ico`,
    ] as const)),
    ...(['blue', 'violet'] as const).flatMap(egg => ['ill', 'dead'].flatMap(state => [1, 2].map(frame => [
      `health-tab-${egg}-${state}-${frame}.ico`, `assets/img_res/Tray/${egg === 'blue' ? 'Boy' : 'Girl'}/${state}/${frame}.ico`,
    ] as const))),
    ...categories.map(entry => ['care-' + entry.icon, 'assets/' + entry.source] as const),
    ...catalog.flatMap(good => good.path ? [[goodsFile(good)!, 'assets/' + good.path] as const] : []),
    ...menuIcons.map(icon => ['menu-' + icon, 'assets/control/icons/' + icon] as const),
    ['menu-farm.png', 'assets/active/play/nongchang01.png'],
    ['menu-community.png', existsSync(join(assetRoot, 'assets/community/icon.png'))
      ? 'assets/community/icon.png' : 'assets/control/icons/chongwu.png'],
    ['care-terrace.png', 'assets/Background/b0000007.png'],
    ['adopt-snow.png', 'extras/adoption-snow-island.png'],
    ['hatch-shell-blue.png', 'extras/hatch-shell-blue.png'],
    ['hatch-shell-violet.png', 'extras/hatch-shell-violet.png'],
    ['profile-frame.svg', 'assets/info/16.svg'],
    ...['n', 'u'].flatMap(prefix => Array.from({ length: 7 }, (_, i) =>
      [`profile-pink-${prefix}${i + 1}.svg`, `assets/info/${prefix}${i + 1}.svg`] as const)),
    ['profile-heart.png', 'assets/stateInfo/h_down.png'],
    ['profile-amused.svg', 'assets/achievement/ddw.svg'],
    ...levelBadgeFiles.map(icon => ['profile-' + icon, 'assets/stateInfo/' + icon] as const),
    ...Object.values(meterTextures).flatMap(parts => parts.map(([file]) => ['meter-' + file, 'assets/stateInfo/' + file] as const)),
    ['mail-claimed.png', 'assets/email/yj.png'],
    ['mail-pending.png', 'assets/email/uyj.png'],
    ['face-point.svg', 'assets/face/click.svg'],
    ...['laugh', ...Array.from({ length: 10 }, (_, index) => String(index))].map(name =>
      [`mood-${name}.svg`, `assets/float/addMood/${name}.svg`] as const),
    ['ruffle.js', 'windows/js/ruffle/ruffle.js'],
    ['core.ruffle.574040544d43249e8cb7.js', 'windows/js/ruffle/core.ruffle.574040544d43249e8cb7.js'],
    ['core.ruffle.d402308eab31d03d3dae.js', 'windows/js/ruffle/core.ruffle.d402308eab31d03d3dae.js'],
    ['69240b5d5b686aa1e611.wasm', 'windows/js/ruffle/69240b5d5b686aa1e611.wasm'],
    ['ff951d624993ac946031.wasm', 'windows/js/ruffle/ff951d624993ac946031.wasm'],
    ['LICENSE_MIT', 'windows/js/ruffle/LICENSE_MIT'],
    ['LICENSE_APACHE', 'windows/js/ruffle/LICENSE_APACHE'],
  ])
  for (const [name, path] of files) {
    if (!/^[a-zA-Z0-9_.-]+$/.test(name) || !/^(assets|windows|extras)\//.test(path)
      || path.includes('..') || path.includes('\\')) throw Error('个人素材清单路径不合法')
  }
  return files
}

function classicPetAssets(): Plugin {
  const files = classicAssetFiles()

  async function readAsset(name: string, source: string) {
    const data = await readFile(join(assetRoot, source))
    if (name === 'ruffle.js') return prepareRuffle(data.toString('utf8'))
    if (!name.startsWith('core.ruffle.')) return prepareHatchMovie(name, data)
    // Closing a clip can reject pending WebAudio calls in this vendored Ruffle release.
    // Treat an already closed context as settled without changing the reference files.
    const ignoreAlreadyClosed = '.catch(error=>{if(error.name!=="InvalidStateError")throw error})'
    return data.toString('utf8')
      .replace(/return e\.(close|resume)\(\)\},arguments\)/g, 'return e.$1()' + ignoreAlreadyClosed + '},arguments)')
      .replace(/return re\(Ie\(e\)\.(close|resume)\(\)\)\},arguments\)/g, 'return re(Ie(e).$1()' + ignoreAlreadyClosed + ')},arguments)')
  }

  return {
    name: 'classic-pet-assets',
    transformIndexHtml(_, context) {
      const base = context.server?.config.base ?? './'
      return [{ tag: 'link', attrs: {
        rel: 'preload', as: 'script', href: base + '__classic-pet/ruffle.js?v=2',
      }, injectTo: 'head-prepend' }]
    },
    async generateBundle() {
      for (const [name, source] of files) {
        this.emitFile({ type: 'asset', fileName: '__classic-pet/' + name, source: await readAsset(name, source) })
      }
    },
    configureServer(server) {
      server.middlewares.use('/__classic-pet', async (req, res) => {
        const remote = req.socket.remoteAddress
        const name = req.url?.split('?')[0].slice(1) ?? ''
        const source = files.get(name)
        if (
          req.method !== 'GET' || !source ||
          (remote !== '127.0.0.1' && remote !== '::1' && remote !== '::ffff:127.0.0.1')
        ) {
          res.writeHead(404).end()
          return
        }

        try {
          const data = await readAsset(name, source)
          const type = name.endsWith('.wasm') ? 'application/wasm'
            : name.endsWith('.swf') ? 'application/x-shockwave-flash'
            : name.endsWith('.gif') ? 'image/gif' : name.endsWith('.png') ? 'image/png'
              : name.endsWith('.jpg') ? 'image/jpeg' : name.endsWith('.ico') ? 'image/x-icon' : name.endsWith('.webp') ? 'image/webp'
                : name.endsWith('.svg') ? 'image/svg+xml' : 'text/javascript'
          res.writeHead(200, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff' }).end(data)
        } catch {
          res.writeHead(404).end()
        }
      })
    },
  }
}

export default defineConfig(({ mode, command, isPreview }) => {
  const art = !isPreview && (mode === 'personal'
    ? hasPersonalAssets(true)
    : command === 'serve' && mode === 'development' && hasPersonalAssets())
  return {
    define: {
      'import.meta.env.VITE_PET_ART': JSON.stringify(art),
      'import.meta.env.VITE_TRAVEL_PHOTOS': JSON.stringify(travelPhotos.map(({ id }) => id).join(',')),
    },
    plugins: [art && personalContent(web, assetRoot), vue(), art && classicPetAssets()],
    build: {
      outDir: mode === 'personal' ? 'dist-personal' : 'dist',
      rolldownOptions: {
        output: { codeSplitting: { groups: [
          { name: 'vue-runtime', test: /node_modules[\\/](?:@vue|vue)[\\/]/ },
          { name: 'pet-catalog', test: /[\\/]classic-catalog\.json$/ },
          { name: 'pet-calendar', test: /node_modules[\\/]lunar-typescript[\\/]/ },
          { name: 'pet-travel-data', test: /[\\/]data[\\/](china|travel|album)\.json$/ },
        ] } },
      },
    },
    server: {
      proxy: {
        '/api/v1': { target: process.env.PET_API_TARGET || 'http://127.0.0.1:8080', ws: true },
      },
    },
  }
})
