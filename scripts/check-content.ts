// Validates every lesson in src/content:
//  • frontmatter, quizzes (exactly one correct option), exercise sections
//  • every exercise SOLUTION passes all its tests
//  • every exercise STARTER does NOT pass (otherwise the task is free XP)
//  • runnable snippets run without errors (snippets marked `error` must fail)
//  • every lesson file is listed in curriculum.ts and vice versa
// Usage: npm run check:content [-- filter]
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadPyodide } from 'pyodide'
import { parseLesson } from '../src/course/parse.ts'
import { tracks } from '../src/course/curriculum.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const contentDir = join(root, 'src', 'content')
const filter = process.argv[2]

const red = (s: string) => `\x1b[31m${s}\x1b[0m`
const green = (s: string) => `\x1b[32m${s}\x1b[0m`
const yellow = (s: string) => `\x1b[33m${s}\x1b[0m`

const errors: string[] = []
const warnings: string[] = []

const planned = new Set<string>()
for (const t of tracks) for (const m of t.modules) for (const l of m.lessons) planned.add(`${t.id}/${l.slug}`)

const files: string[] = []
for (const track of readdirSync(contentDir)) {
  for (const f of readdirSync(join(contentDir, track))) if (f.endsWith('.md')) files.push(`${track}/${f.replace(/\.md$/, '')}`)
}
for (const id of files) if (!planned.has(id)) errors.push(`${id}: файл есть, но урока нет в curriculum.ts`)

const py = await loadPyodide({ stdout: () => {}, stderr: () => {} })
py.runPython(readFileSync(join(root, 'src', 'py', 'harness.py'), 'utf8'))
const run = py.globals.get('__lp_run')
const exec = (code: string, tests = '', inputs: string[] = []) => {
  const pyInputs = py.toPy(inputs)
  const r = JSON.parse(run(code, tests, pyInputs))
  pyInputs.destroy()
  return r as { ok: boolean; error: string | null; tests: { ok: boolean; label: string; detail?: string }[]; output: string }
}

const usesPackages = (code: string) => /^\s*(import|from)\s+(numpy|pandas|matplotlib|sklearn|scipy|pydantic|micropip)/m.test(code)

let lessons = 0
let exercisesCount = 0
for (const id of files.sort()) {
  if (filter && !id.includes(filter)) continue
  lessons++
  const src = readFileSync(join(contentDir, `${id}.md`), 'utf8')
  const { meta, blocks } = parseLesson(src)
  const err = (m: string) => errors.push(`${id}: ${m}`)
  const warn = (m: string) => warnings.push(`${id}: ${m}`)
  if (!src.startsWith('---')) err('нет frontmatter')
  if (!meta.title || meta.title === 'Без названия') err('нет title')
  if (!meta.xp) warn('нет xp')

  // Unclosed/nested fences leak into markdown — catch them.
  for (const b of blocks) if (b.kind === 'md' && /^```(python|quiz|exercise)/m.test(b.text)) err('незакрытый или вложенный ``` блок')

  let q = 0
  let e = 0
  for (const b of blocks) {
    if (b.kind === 'quiz') {
      q++
      const correct = b.options.filter((o) => o.correct).length
      if (!b.question) err(`вопрос ${q}: пустой текст`)
      if (b.options.length < 2) err(`вопрос ${q}: меньше 2 вариантов`)
      if (correct !== 1) err(`вопрос ${q}: правильных ответов ${correct}, нужно ровно 1`)
      if (!b.explain) warn(`вопрос ${q}: нет объяснения (> ...)`)
    }
    if (b.kind === 'code' && b.mode === 'run') {
      const needsInput = /\binput\s*\(/.test(b.code)
      if (needsInput && !b.inputs) continue
      if (usesPackages(b.code)) continue // needs CDN packages; checked in the browser e2e
      const r = exec(b.code, '', b.inputs ?? [])
      if (b.expectError && r.ok) err(`пример помечен error, но выполнился без ошибки:\n${b.code}`)
      if (!b.expectError && !r.ok) err(`пример упал с ошибкой:\n${b.code}\n→ ${r.error}`)
    }
    if (b.kind === 'exercise') {
      e++
      exercisesCount++
      const name = `задача ${e} «${b.title}»`
      if (!b.tests.trim()) { err(`${name}: нет --- tests`); continue }
      if (!b.solution.trim()) { err(`${name}: нет --- solution`); continue }
      if (!/^\s*assert /m.test(b.tests)) err(`${name}: в тестах нет ни одного assert`)
      if (usesPackages(b.solution + b.tests)) continue
      const sol = exec(b.solution, b.tests)
      if (!sol.ok) err(`${name}: решение падает: ${sol.error}`)
      const failed = sol.tests.filter((t) => !t.ok)
      if (failed.length) err(`${name}: решение не проходит: ${failed.map((t) => t.label + (t.detail ? ` (${t.detail})` : '')).join('; ')}`)
      const st = exec(b.starter, b.tests)
      if (st.ok && st.tests.length && st.tests.every((t) => t.ok)) err(`${name}: заготовка (starter) уже проходит все тесты`)
    }
  }
}

console.log(`\nПроверено уроков: ${lessons}, задач: ${exercisesCount}`)
console.log(`Запланировано: ${planned.size}, написано: ${files.length} (${Math.round((files.length / planned.size) * 100)}%)`)
const missing = [...planned].filter((p) => !existsSync(join(contentDir, `${p}.md`)))
if (missing.length) console.log(`Следующие по плану: ${missing.slice(0, 5).join(', ')}…`)
for (const w of warnings) console.log(yellow('⚠ ' + w))
for (const e of errors) console.log(red('✗ ' + e))
if (errors.length) {
  console.log(red(`\n${errors.length} ошибок`))
  process.exit(1)
}
console.log(green('\n✓ Контент в порядке'))
