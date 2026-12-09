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
  /** "Найди баг": the starter is almost-working code with a mistake to fix */
  bug?: boolean
}

/** "Что выведет программа?" — the learner types the expected output, then the code runs. */
export interface PredictBlock {
  kind: 'predict'
  code: string
  explain?: string
}

/** A step-by-step diagram: how a request / data flows through parts of a system. */
export interface FlowBlock {
  kind: 'flow'
  steps: { title: string; text: string }[]
}

/** Parsons problem: put shuffled lines back in order. `lines` is the correct order. */
export interface OrderBlock {
  kind: 'order'
  title: string
  prompt: string
  lines: string[]
  explain?: string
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

export type Block = MarkdownBlock | CodeBlock | QuizBlock | ExerciseBlock | CalloutBlock | PredictBlock | OrderBlock | FlowBlock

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
const SPECIAL = new Set(['python', 'quiz', 'exercise', 'predict', 'order', 'flow', 'tip', 'warn', 'info', 'fact'])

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
    else if (lang === 'exercise') blocks.push({ ...parseExercise(inner), bug: /\bbug\b/.test(metaStr) || undefined })
    else if (lang === 'predict') blocks.push(parsePredict(inner))
    else if (lang === 'order') blocks.push(parseOrder(inner))
    else if (lang === 'flow') blocks.push(parseFlow(inner))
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

/** Splits "head\n--- name\nbody…" into the head and named sections. */
function sections(src: string, names: string[]): { head: string; parts: Record<string, string> } {
  const chunks = src.split(new RegExp(`^--- (${names.join('|')})[ \\t]*$`, 'm'))
  const parts: Record<string, string> = {}
  for (let i = 1; i < chunks.length; i += 2) parts[chunks[i]] = chunks[i + 1].replace(/^\n/, '').replace(/\n+$/, '')
  return { head: chunks[0], parts }
}

/**
 * ```predict
 * code whose output the learner must guess
 * --- explain
 * why it prints that
 * ```
 */
function parsePredict(src: string): PredictBlock {
  const { head, parts } = sections(src, ['explain'])
  return { kind: 'predict', code: head.replace(/\n+$/, ''), explain: parts.explain?.trim() || undefined }
}

/**
 * ```order
 * # Title
 * Prompt in markdown…
 * --- lines
 * lines of code in the CORRECT order (indentation is kept)
 * --- explain
 * text shown after solving
 * ```
 */
function parseOrder(src: string): OrderBlock {
  const { head, parts } = sections(src, ['lines', 'explain'])
  const h = head.trim()
  const titleMatch = /^#\s+(.+)$/m.exec(h)
  return {
    kind: 'order',
    title: titleMatch ? titleMatch[1].trim() : 'Собери программу',
    prompt: titleMatch ? h.replace(titleMatch[0], '').trim() : h,
    lines: (parts.lines ?? '').split('\n').filter((l) => l.trim()),
    explain: parts.explain?.trim() || undefined,
  }
}

/**
 * ```flow
 * Браузер | отправляет GET /posts/5
 * urls.py | находит подходящий путь
 * ```
 */
function parseFlow(src: string): FlowBlock {
  const steps = src
    .split('\n')
    .filter((l) => l.trim())
    .map((l) => {
      const i = l.indexOf('|')
      return i < 0 ? { title: l.trim(), text: '' } : { title: l.slice(0, i).trim(), text: l.slice(i + 1).trim() }
    })
  return { kind: 'flow', steps }
}

/** Stable ids of interactive blocks inside a lesson: q0, q1, e0, … */
export function interactiveIds(blocks: Block[]): { quizzes: string[]; exercises: string[]; predicts: string[]; orders: string[] } {
  const quizzes: string[] = []
  const exercises: string[] = []
  const predicts: string[] = []
  const orders: string[] = []
  for (const b of blocks) {
    if (b.kind === 'quiz') quizzes.push(`q${quizzes.length}`)
    if (b.kind === 'exercise') exercises.push(`e${exercises.length}`)
    if (b.kind === 'predict') predicts.push(`p${predicts.length}`)
    if (b.kind === 'order') orders.push(`o${orders.length}`)
  }
  return { quizzes, exercises, predicts, orders }
}
