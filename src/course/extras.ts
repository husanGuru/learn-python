import dotfiles from 'virtual:project-dotfiles'
import { parseFrontmatter, parseLesson, type ParsedLesson } from './parse'

// ── Cheat sheets: src/cheatsheets/<trackId>.md ──
const sheets = import.meta.glob('../cheatsheets/*.md', { query: '?raw', import: 'default' }) as Record<string, () => Promise<string>>
export const hasCheatsheet = (trackId: string) => `../cheatsheets/${trackId}.md` in sheets
export async function loadCheatsheet(trackId: string): Promise<ParsedLesson | null> {
  const f = sheets[`../cheatsheets/${trackId}.md`]
  return f ? parseLesson(await f()) : null
}

// ── Projects: projects/<slug>/… (zipped in the browser, no backend) ──
const readmes = import.meta.glob('../../projects/*/README.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const allFiles = import.meta.glob('../../projects/**/*', { query: '?raw', import: 'default' }) as Record<string, () => Promise<string>>

export interface Project {
  slug: string
  title: string
  track: string
  level: string
  hours: string
  description: string
  body: string
}

export const projects: Project[] = Object.entries(readmes)
  .map(([path, src]) => {
    const slug = path.split('/').slice(-2)[0]
    const { meta, body } = parseFrontmatter(src)
    return {
      slug,
      title: String(meta.title ?? slug),
      track: String(meta.track ?? ''),
      level: String(meta.level ?? ''),
      hours: String(meta.hours ?? ''),
      description: String(meta.description ?? ''),
      body: body.replace(/^\s*# .+\n/, ''),
    }
  })
  .sort((a, b) => a.slug.localeCompare(b.slug))

// Minimal "store" zip writer (no compression) — enough for text projects.
const crcTable = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()
const crc32 = (b: Uint8Array) => {
  let c = 0xffffffff
  for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

export function makeZip(files: { name: string; data: Uint8Array }[]): Blob {
  const enc = new TextEncoder()
  const parts: Uint8Array[] = []
  const central: Uint8Array[] = []
  let offset = 0
  for (const f of files) {
    const name = enc.encode(f.name)
    const crc = crc32(f.data)
    const h = new DataView(new ArrayBuffer(30))
    h.setUint32(0, 0x04034b50, true)
    h.setUint16(4, 20, true)
    h.setUint16(6, 0x0800, true) // UTF-8 names
    h.setUint32(14, crc, true)
    h.setUint32(18, f.data.length, true)
    h.setUint32(22, f.data.length, true)
    h.setUint16(26, name.length, true)
    parts.push(new Uint8Array(h.buffer), name, f.data)
    const c = new DataView(new ArrayBuffer(46))
    c.setUint32(0, 0x02014b50, true)
    c.setUint16(4, 20, true)
    c.setUint16(6, 20, true)
    c.setUint16(8, 0x0800, true)
    c.setUint32(16, crc, true)
    c.setUint32(20, f.data.length, true)
    c.setUint32(24, f.data.length, true)
    c.setUint16(28, name.length, true)
    c.setUint32(42, offset, true)
    central.push(new Uint8Array(c.buffer), name)
    offset += 30 + name.length + f.data.length
  }
  const size = central.reduce((n, p) => n + p.length, 0)
  const end = new DataView(new ArrayBuffer(22))
  end.setUint32(0, 0x06054b50, true)
  end.setUint16(8, files.length, true)
  end.setUint16(10, files.length, true)
  end.setUint32(12, size, true)
  end.setUint32(16, offset, true)
  return new Blob([...parts, ...central, new Uint8Array(end.buffer)] as BlobPart[], { type: 'application/zip' })
}

export async function downloadProject(slug: string) {
  const enc = new TextEncoder()
  const prefix = `../../projects/${slug}/`
  const files = await Promise.all(
    Object.entries(allFiles)
      .filter(([p]) => p.startsWith(prefix))
      .map(async ([p, load]) => ({ name: `${slug}/${p.slice(prefix.length)}`, data: enc.encode(await load()) })),
  )
  for (const [p, text] of Object.entries(dotfiles)) {
    if (p.startsWith(`projects/${slug}/`)) files.push({ name: `${slug}/${p.slice(`projects/${slug}/`.length)}`, data: enc.encode(text) })
  }
  const url = URL.createObjectURL(makeZip(files))
  const a = document.createElement('a')
  a.href = url
  a.download = `${slug}.zip`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return files.length
}
