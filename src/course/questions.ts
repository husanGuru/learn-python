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
