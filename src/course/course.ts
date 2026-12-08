import { tracks, type Track, type Module, type LessonRef } from './curriculum'
import { parseLesson, type ParsedLesson } from './parse'

// Lesson files are code-split: only the opened lesson is downloaded.
const files = import.meta.glob('../content/**/*.md', { query: '?raw', import: 'default' }) as Record<
  string,
  () => Promise<string>
>

const keyOf = (trackId: string, slug: string) => `../content/${trackId}/${slug}.md`

export interface FlatLesson extends LessonRef {
  id: string // "<track>/<slug>"
  track: Track
  module: Module
  index: number // position inside the track
  available: boolean
}

export const flatLessons: FlatLesson[] = []
const byId = new Map<string, FlatLesson>()
for (const track of tracks) {
  let index = 0
  for (const module of track.modules) {
    for (const l of module.lessons) {
      const fl: FlatLesson = {
        ...l,
        id: `${track.id}/${l.slug}`,
        track,
        module,
        index: index++,
        available: keyOf(track.id, l.slug) in files,
      }
      flatLessons.push(fl)
      byId.set(fl.id, fl)
    }
  }
}

export const getLesson = (id: string) => byId.get(id)
export const getTrack = (id: string) => tracks.find((t) => t.id === id)
export const lessonsOfTrack = (trackId: string) => flatLessons.filter((l) => l.track.id === trackId)

export function neighbours(id: string) {
  const avail = flatLessons.filter((l) => l.available)
  const i = avail.findIndex((l) => l.id === id)
  return { prev: i > 0 ? avail[i - 1] : undefined, next: i >= 0 ? avail[i + 1] : undefined }
}

const cache = new Map<string, ParsedLesson>()
export async function loadLesson(id: string): Promise<ParsedLesson | null> {
  if (cache.has(id)) return cache.get(id)!
  const l = byId.get(id)
  if (!l || !l.available) return null
  const raw = await files[keyOf(l.track.id, l.slug)]()
  const parsed = parseLesson(raw)
  cache.set(id, parsed)
  return parsed
}

export { tracks }
