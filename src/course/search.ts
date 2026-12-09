import { flatLessons, getTrack } from './course'

// Built lazily on the first search: every lesson's text, lower-cased, with markdown noise removed.
const raw = import.meta.glob('../content/**/*.md', { query: '?raw', import: 'default' }) as Record<string, () => Promise<string>>

interface Doc { id: string; title: string; where: string; titleL: string; heads: string; text: string; textL: string }
export interface Hit { id: string; title: string; where: string; snippet: string; score: number }

let index: Promise<Doc[]> | null = null

const clean = (s: string) =>
  s
    .replace(/^---[\s\S]*?---/, '')
    .replace(/^```.*$/gm, '')
    .replace(/^--- \w+$/gm, '')
    .replace(/^[?+\->#]\s?/gm, '')
    .replace(/[*_`|]/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[ \t]+/g, ' ')

function build(): Promise<Doc[]> {
  index ??= Promise.all(
    flatLessons
      .filter((l) => l.available)
      .map(async (l) => {
        const src = await raw[`../content/${l.track.id}/${l.slug}.md`]()
        const heads = [...src.matchAll(/^##+ (.+)$/gm)].map((m) => m[1]).join(' \n ')
        const text = clean(src)
        return {
          id: l.id,
          title: l.title,
          where: `${getTrack(l.track.id)?.short ?? l.track.id} · ${l.module.title}`,
          titleL: l.title.toLowerCase(),
          heads: heads.toLowerCase(),
          text,
          textL: text.toLowerCase(),
        }
      }),
  )
  return index
}

export async function search(query: string): Promise<Hit[]> {
  const terms = query.toLowerCase().split(/\s+/).filter((t) => t.length > 1)
  if (!terms.length) return []
  const docs = await build()
  const hits: Hit[] = []
  for (const d of docs) {
    let score = 0
    let first = -1
    for (const t of terms) {
      const inTitle = d.titleL.includes(t)
      const inHeads = d.heads.includes(t)
      const at = d.textL.indexOf(t)
      if (!inTitle && !inHeads && at < 0) {
        score = 0
        break // every term must occur somewhere
      }
      let count = 0
      for (let i = at; i >= 0 && count < 10; i = d.textL.indexOf(t, i + t.length)) count++
      score += (inTitle ? 20 : 0) + (inHeads ? 6 : 0) + count
      if (first < 0 || (at >= 0 && at < first)) first = at
    }
    if (!score) continue
    const from = Math.max(0, first - 60)
    const snippet = (from ? '…' : '') + d.text.slice(from, from + 180).replace(/\s+/g, ' ').trim() + '…'
    hits.push({ id: d.id, title: d.title, where: d.where, snippet, score })
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, 30)
}
