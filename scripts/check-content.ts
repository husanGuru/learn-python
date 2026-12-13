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
import { parseLesson, parseFrontmatter } from '../src/course/parse.ts'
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
  for (const b of blocks) if (b.kind === 'md' && /^```(python|quiz|exercise|predict|order|flow)/m.test(b.text)) err('незакрытый или вложенный ``` блок')

  let q = 0
  let e = 0
  let pr = 0
  let or = 0
  for (const b of blocks) {
    if (b.kind === 'predict') {
      pr++
      const name = `«что выведет» ${pr}`
      if (/\binput\s*\(/.test(b.code)) err(`${name}: нельзя использовать input()`)
      if (usesPackages(b.code)) err(`${name}: только чистый Python, без внешних пакетов`)
      const r = exec(b.code)
      if (!r.ok) err(`${name}: код падает: ${r.error}`)
      else if (!r.output.trim()) err(`${name}: программа ничего не печатает — угадывать нечего`)
      else if (r.output.trim().split('\n').length > 8) warn(`${name}: вывод длиннее 8 строк — ученику будет тяжело набрать`)
      if (/\b(random|time|datetime)\.|\bid\(|\bset\(|\bhash\(/.test(b.code)) err(`${name}: вывод не должен зависеть от случайности, времени, id()/hash() или порядка в set`)
      if (!b.explain) warn(`${name}: нет --- explain`)
    }
    if (b.kind === 'flow') {
      if (b.steps.length < 2) err('схема flow: нужно минимум 2 шага')
      if (b.steps.length > 9) warn('схема flow: больше 9 шагов — разбей на две')
    }
    if (b.kind === 'order') {
      or++
      const name = `«собери программу» ${or} «${b.title}»`
      if (b.lines.length < 3) err(`${name}: нужно минимум 3 строки`)
      if (b.lines.length > 12) warn(`${name}: больше 12 строк — слишком длинно для перестановки`)
      if (new Set(b.lines).size !== b.lines.length) warn(`${name}: есть одинаковые строки`)
      if (!usesPackages(b.lines.join('\n'))) {
        const r = exec(b.lines.join('\n'))
        if (!r.ok) err(`${name}: собранная программа падает: ${r.error}`)
      }
    }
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

// Cheat sheets: src/cheatsheets/<trackId>.md — runnable snippets must run.
const csDir = join(root, 'src', 'cheatsheets')
const trackIds = new Set(tracks.map((t) => t.id))
let sheets = 0
if (existsSync(csDir)) {
  for (const f of readdirSync(csDir).filter((f) => f.endsWith('.md')).sort()) {
    const tid = f.replace(/\.md$/, '')
    const id = `cheatsheets/${tid}`
    if (filter && !id.includes(filter)) continue
    sheets++
    if (!trackIds.has(tid)) errors.push(`${id}: нет трека с id «${tid}»`)
    const { meta, blocks } = parseLesson(readFileSync(join(csDir, f), 'utf8'))
    if (!meta.title || meta.title === 'Без названия') errors.push(`${id}: нет title`)
    for (const b of blocks) {
      if (b.kind === 'quiz' || b.kind === 'exercise' || b.kind === 'predict' || b.kind === 'order') errors.push(`${id}: в шпаргалке не должно быть заданий`)
      if (b.kind === 'code' && b.mode === 'run' && !usesPackages(b.code) && !/\binput\s*\(/.test(b.code)) {
        const r = exec(b.code)
        if (b.expectError === r.ok) errors.push(`${id}: пример ${b.expectError ? 'помечен error, но не падает' : 'падает'}:\n${b.code}\n→ ${r.error}`)
      }
    }
  }
}
if (sheets) console.log(`\nШпаргалок проверено: ${sheets}`)

// Bridges: src/bridges/<family>.md — "## <track>/<slug>" sections with notes for people who know another language.
const brDir = join(root, 'src', 'bridges')
if (existsSync(brDir)) {
  for (const f of readdirSync(brDir).filter((f) => f.endsWith('.md')).sort()) {
    const id = `bridges/${f}`
    if (filter && !id.includes(filter)) continue
    const src = readFileSync(join(brDir, f), 'utf8')
    const { meta, body } = parseFrontmatter(src)
    if (!meta.title || meta.title === 'Без названия') errors.push(`${id}: нет title`)
    const parts = body.split(/^## /m).slice(1)
    let notes = 0
    for (const part of parts) {
      const key = part.split('\n')[0].trim()
      const text = part.slice(part.indexOf('\n') + 1)
      if (key === 'overview') continue
      notes++
      if (!planned.has(key)) errors.push(`${id}: раздел «${key}» — нет такого урока в curriculum.ts`)
      if (text.split(/\s+/).length > 220) warnings.push(`${id}: ${key} — заметка длиннее 220 слов`)
      for (const m of text.matchAll(/^```python([^\n]*)\n([\s\S]*?)^```/gm)) {
        if (/static/.test(m[1]) || usesPackages(m[2])) continue
        const r = exec(m[2])
        if (!r.ok) errors.push(`${id}: ${key} — python-пример падает: ${r.error}`)
      }
    }
    console.log(`Мост ${f}: заметок ${notes}`)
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
