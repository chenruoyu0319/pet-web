// This file runs from an extracted release folder without Vite or npm.
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('.', import.meta.url))
const { version, edition, port, files } = JSON.parse(readFileSync(join(root, 'release.json'), 'utf8'))
const host = '127.0.0.1'
const testing = process.argv.includes('--test')
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.wasm': 'application/wasm', '.png': 'image/png',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg', '.gif': 'image/gif', '.swf': 'application/x-shockwave-flash',
}
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const paths = new Map()
for (const [name, digest] of Object.entries(files)) {
  if (!/^(?:index\.html|(?:assets|__classic-pet)\/[a-zA-Z0-9_.-]+)$/.test(name)) throw Error('Invalid file entry')
  const path = join(root, 'web', name)
  if (sha(readFileSync(path)) !== digest) throw Error('文件损坏，请重新解压完整发行包。' + name)
  paths.set('/' + name, path)
}
if (!paths.has('/index.html')) throw Error('缺少游戏首页。')
paths.set('/', paths.get('/index.html'))

function show(url) {
  console.log(`QQ 宠物 · 单机版 v${version} · ${edition}\n${url}`)
  if (!testing && !process.argv.includes('--no-open')) {
    const child = spawn(join(process.env.WINDIR, 'explorer.exe'), [url], { detached: true, stdio: 'ignore', windowsHide: true })
    child.on('error', () => console.log('请用浏览器打开上方地址。'))
    child.unref()
  }
}

const server = createServer((req, res) => {
  if (req.headers.host !== server.address().address + ':' + server.address().port) return res.writeHead(403).end()
  if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405).end()
  const file = paths.get(req.url.split('?')[0])
  if (!file) return res.writeHead(404).end()
  res.writeHead(200, {
    'Content-Type': mime[extname(file)] ?? 'application/octet-stream',
    'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff',
    'X-QQPet-Version': version, 'X-QQPet-Edition': edition,
  })
  if (req.method === 'HEAD') return res.end()
  createReadStream(file).on('error', () => res.destroy()).pipe(res)
})

server.on('error', async error => {
  if (error.code !== 'EADDRINUSE' || testing) throw error
  const address = `http://${host}:${port}/`
  // Never silently switch ports. The browser save belongs to the exact origin.
  try {
    const response = await fetch(address, { signal: AbortSignal.timeout(2500), redirect: 'error' })
    if (response.ok && sha(Buffer.from(await response.arrayBuffer())) === files['index.html']) {
      console.log('同一版本已在运行。')
      show(address)
      return
    }
  } catch { /* Show a useful port conflict message below. */ }
  console.error(`端口 ${port} 被其他服务占用，请关闭对应服务后重试。没有更换存档地址。`)
  process.exitCode = 1
})
server.listen(testing ? 0 : port, host, () => {
  show(`http://${host}:${server.address().port}/`)
  console.log('请保留此窗口，退出游戏后按 Ctrl+C 停止。')
})
