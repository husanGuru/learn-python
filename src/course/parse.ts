// Lesson format parser. Pure TS with no imports so Node can run it
// directly (scripts/check-content.ts) and Vite can bundle it.
// The authoring format is documented in AUTHORING.md.

export interface LessonMeta {
  title: string
  xp: number
  minutes?: number
  [key: string]: string | number | undefined
}

export interface QuizBlock {
  kind: 'quiz'
  question: string
  options: { text: string; correct: boolean }[]
  explain?: string
}

export interface ExerciseBlock {
  kind: 'exercise'
  title: string
  prompt: string
  starter: string
  tests: string
  solution: string
  hint?: string
}

export interface CodeBlock {
  kind: 'code'
  code: string
  /** runnable = learner can edit & run; static = highlighted only */
  mode: 'run' | 'static'
  /** expects an exception (demo of an error) */
  expectError?: boolean
  inputs?: string[]
}

export interface MarkdownBlock {
  kind: 'md'
  text: string
}

export interface CalloutBlock {
  kind: 'callout'
  tone: 'tip' | 'warn' | 'info' | 'fact'
  text: string
}

export type Block = MarkdownBlock | CodeBlock | QuizBlock | ExerciseBlock | CalloutBlock

export interface ParsedLesson {
  meta: LessonMeta
  blocks: Block[]
}

export function parseFrontmatter(src: string): { meta: LessonMeta; body: string } {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(src)
  const meta: LessonMeta = { title: 'Без названия', xp: 20 }
  if (!m) return { meta, body: src }
  for (const line of m[1].split(/\r?\n/)) {
    const i = line.indexOf(':')
    if (i < 0) continue
    const key = line.slice(0, i).trim()
    const raw = line.slice(i + 1).trim().replace(/^["']|["']$/g, '')
    meta[key] = /^\d+$/.test(raw) ? Number(raw) : raw
  }
  return { meta, body: src.slice(m[0].length) }
}

const FENCE = /^```([a-z]+)([^\n]*)\n([\s\S]*?)^```[ \t]*$/gm
const SPECIAL = new Set(['python', 'quiz', 'exercise', 'tip', 'warn', 'info', 'fact'])

export function parseLesson(src: string): ParsedLesson {
  const { meta, body } = parseFrontmatter(src)
  const blocks: Block[] = []
  let last = 0
  for (const m of body.matchAll(FENCE)) {
    const [whole, lang, metaStr, content] = m
    if (!SPECIAL.has(lang)) continue
    const before = body.slice(last, m.index)
    if (before.trim()) blocks.push({ kind: 'md', text: before })
    last = m.index! + whole.length
    const inner = content.replace(/\n$/, '')
    if (lang === 'python') blocks.push(parseCode(inner, metaStr))
    else if (lang === 'quiz') blocks.push(parseQuiz(inner))
    else if (lang === 'exercise') blocks.push(parseExercise(inner))
    else blocks.push({ kind: 'callout', tone: lang as CalloutBlock['tone'], text: inner })
  }
  const rest = body.slice(last)
  if (rest.trim()) blocks.push({ kind: 'md', text: rest })
  return { meta, blocks }
}

function parseCode(code: string, metaStr: string): CodeBlock {
  const flags = metaStr.trim()
  const inputMatch = /input=("([^"]*)"|(\S+))/.exec(flags)
  const inputsRaw = inputMatch ? (inputMatch[2] ?? inputMatch[3]) : undefined
  return {
    kind: 'code',
    code,
    mode: /\bstatic\b/.test(flags) ? 'static' : 'run',
    expectError: /\berror\b/.test(flags),
    inputs: inputsRaw ? inputsRaw.split('|') : undefined,
  }
}

/**
 * ```quiz
 * ? Question (markdown, may span lines starting with "?")
 * - wrong option
 * + correct option
 * > explanation shown after answering
 * ```
 */
function parseQuiz(src: string): QuizBlock {
  const q: string[] = []
  const options: QuizBlock['options'] = []
  const explain: string[] = []
  for (const line of src.split('\n')) {
    if (line.startsWith('?')) q.push(line.slice(1).trim())
    else if (line.startsWith('+ ')) options.push({ text: line.slice(2).trim(), correct: true })
    else if (line.startsWith('- ')) options.push({ text: line.slice(2).trim(), correct: false })
    else if (line.startsWith('>')) explain.push(line.slice(1).trim())
  }
  return { kind: 'quiz', question: q.join('\n'), options, explain: explain.join('\n') || undefined }
}

/**
 * ```exercise
 * # Title
 * Prompt in markdown…
 * --- starter
 * code
 * --- tests
 * assert …, "what is checked"
 * --- solution
 * code
 * --- hint
 * text
 * ```
 */
function parseExercise(src: string): ExerciseBlock {
  const parts = src.split(/^--- (starter|tests|solution|hint)[ \t]*$/m)
  const head = parts[0].trim()
  const sections: Record<string, string> = {}
  for (let i = 1; i < parts.length; i += 2) sections[parts[i]] = parts[i + 1].replace(/^\n/, '').replace(/\n+$/, '')
  const titleMatch = /^#\s+(.+)$/m.exec(head)
  return {
    kind: 'exercise',
    title: titleMatch ? titleMatch[1].trim() : 'Задача',
    prompt: titleMatch ? head.replace(titleMatch[0], '').trim() : head,
    starter: sections.starter ?? '',
    tests: sections.tests ?? '',
    solution: sections.solution ?? '',
    hint: sections.hint?.trim() || undefined,
  }
}

/** Stable ids of interactive blocks inside a lesson: q0, q1, e0, … */
export function interactiveIds(blocks: Block[]): { quizzes: string[]; exercises: string[] } {
  const quizzes: string[] = []
  const exercises: string[] = []
  for (const b of blocks) {
    if (b.kind === 'quiz') quizzes.push(`q${quizzes.length}`)
    if (b.kind === 'exercise') exercises.push(`e${exercises.length}`)
  }
  return { quizzes, exercises }
}
