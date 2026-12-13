import { loadLesson, getLesson } from './course'
import type { QuizBlock } from './parse'

export interface Question {
  key: string // "<lessonId>#q<n>" — same key as in the lesson
  lessonId: string
  lessonTitle: string
  block: QuizBlock
}

export async function questionsOf(lessonIds: string[]): Promise<Question[]> {
  const lessons = await Promise.all(lessonIds.map(async (id) => [id, await loadLesson(id)] as const))
  const out: Question[] = []
  for (const [id, l] of lessons) {
    if (!l) continue
    let q = 0
    for (const b of l.blocks) {
      if (b.kind !== 'quiz') continue
      out.push({ key: `${id}#q${q++}`, lessonId: id, lessonTitle: getLesson(id)?.title ?? id, block: b })
    }
  }
  return out
}

export function shuffle<T>(a: T[]): T[] {
  const r = [...a]
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[r[i], r[j]] = [r[j], r[i]]
  }
  return r
}

// ── Resumable sessions (exam, review, module check) ─────────────────────────
// Kept in sessionStorage: opening the lesson behind a question and coming back continues where you were.
export interface SavedSession { keys: string[]; idx: number; oks: boolean[] }
const sk = (key: string) => `lp-session:${key}`

export function readSession(key: string): SavedSession | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(sk(key)) ?? 'null') as SavedSession | null
    return v && Array.isArray(v.keys) && v.idx < v.keys.length ? v : null
  } catch {
    return null
  }
}
export function writeSession(key: string, s: SavedSession | null) {
  try {
    if (s) sessionStorage.setItem(sk(key), JSON.stringify(s))
    else sessionStorage.removeItem(sk(key))
  } catch {
    /* private mode — the session just won't survive navigation */
  }
}
/** The questions of an unfinished saved session, if all of them still exist in `pool`. */
export function resumeFrom(key: string, pool: Question[]): Question[] | null {
  const s = readSession(key)
  if (!s) return null
  const byKey = new Map(pool.map((q) => [q.key, q]))
  const qs = s.keys.map((k) => byKey.get(k))
  return qs.every(Boolean) ? (qs as Question[]) : null
}
