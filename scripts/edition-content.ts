import { readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import type { Plugin } from 'vite'
import type { Good } from '../src/classic-catalog.ts'

// These relative names are also the complete list archived by the local snapshot.
const tables = [
  'classic-catalog.json', 'classic-game-catalog.json', 'data/album.json', 'data/china.json',
  'data/exam.json', 'data/fries.json', 'data/pool.json', 'data/travel.json',
]
const scripts = ['classic-speech.ts', 'classic-calendar.ts', 'classic-work.ts', 'ClassicCareApp.vue']
export const contentFiles = [...tables, 'lines.json'].map(file => 'content/' + file)
export function personalCatalog(root: string): Good[] {
  return JSON.parse(readFileSync(join(root, 'content/classic-catalog.json'), 'utf8'))
}

// Substitute only quoted literals. Never import executable code from the dialogue file.
export function translateLiterals(source: string, replacements: Record<string, string>, name: string) {
  const remaining = new Set(Object.keys(replacements))
  const result = source.replace(/(['"])([^'"\r\n]+)\1/g, (literal, quote: string, text: string) => {
    if (!Object.hasOwn(replacements, text)) return literal
    const line = replacements[text]
    if (typeof line !== 'string' || !line) throw Error('个人版缺少台词内容 ' + name)
    remaining.delete(text)
    const escaped = JSON.stringify(line).slice(1, -1).replaceAll("'", "\\'").replaceAll('<', '\\u003c')
    return quote + escaped + quote
  })
  if (remaining.size) throw Error(`请同步 ${name} 的个人版文字表，未匹配 ${remaining.size} 项`)
  return result
}

export function personalContent(web: string, root: string): Plugin {
  const src = join(web, 'src')
  const content = join(root, 'content')
  const lines: Record<string, Record<string, string>> = JSON.parse(readFileSync(join(content, 'lines.json'), 'utf8'))
  for (const name of scripts) {
    if (!Object.hasOwn(lines, name) || !Object.keys(lines[name]).length) throw Error('缺少文字表 ' + name)
  }
  return {
    name: 'personal-content',
    enforce: 'pre',
    load(id) {
      if (id.startsWith('\0') || id.includes('?')) return
      const name = relative(src, id).split(sep).join('/')
      if (tables.includes(name)) {
        const file = join(content, name)
        this.addWatchFile(file)
        return readFileSync(file, 'utf8')
      }
      if (scripts.includes(name)) return translateLiterals(readFileSync(id, 'utf8'), lines[name], name)
    },
    transformIndexHtml(html) {
      return html.replace('<title>企鹅小屋</title>', '<title>QQ 宠物</title>')
    },
  }
}
