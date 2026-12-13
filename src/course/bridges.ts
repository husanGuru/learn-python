import { parseFrontmatter } from './parse'

export type Family = 'js' | 'other'
const files = import.meta.glob('../bridges/*.md', { query: '?raw', import: 'default' }) as Record<string, () => Promise<string>>

export interface Bridge { title: string; overview: string; notes: Record<string, string> }
const cache = new Map<Family, Promise<Bridge | null>>()

export function loadBridge(f: Family): Promise<Bridge | null> {
  if (!cache.has(f)) {
    const load = files[`../bridges/${f}.md`]
    cache.set(
      f,
      load
        ? load().then((src) => {
            const { meta, body } = parseFrontmatter(src)
            const notes: Record<string, string> = {}
            let overview = ''
            for (const part of body.split(/^## /m).slice(1)) {
              const key = part.split('\n')[0].trim()
              const text = part.slice(part.indexOf('\n') + 1).trim()
              if (key === 'overview') overview = text
              else notes[key] = text
            }
            return { title: String(meta.title), overview, notes }
          })
        : Promise.resolve(null),
    )
  }
  return cache.get(f)!
}

export const familyLabel: Record<Family, string> = { js: 'JavaScript / TypeScript', other: 'Java, C#, Go, PHP, C++' }

/** The first note for this lesson among the person's families (JS first, generic as a fallback). */
export async function noteFor(lessonId: string, families: Family[]): Promise<{ family: Family; text: string } | null> {
  for (const f of families) {
    const b = await loadBridge(f)
    if (b?.notes[lessonId]) return { family: f, text: b.notes[lessonId] }
  }
  return null
}
