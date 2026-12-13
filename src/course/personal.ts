// Personal course: a questionnaire + adaptive placement test turn the full course into a shorter,
// re-ordered-for-you plan. Everything is computed in the browser from this file and curriculum.ts.
// The full course always stays available; real lesson completions count in both, while
// "known" (skipped after a test or by hand) counts only in the personal plan.
import { flatLessons, type FlatLesson } from './course'

// ── What kind of knowledge each lesson teaches ─────────────────────────────
// concept — the same idea exists in most languages (a programmer will recognise it)
// python  — Python-specific syntax/idiom: worth learning even for an experienced developer
// project — a practice project
export type Kind = 'concept' | 'python' | 'project'
export type Area = 'oop' | 'web' | 'sql' | 'git' | 'docker' | 'ci' | 'algo' | 'testing' | 'async' | 'data' | 'ml'

const K: Record<string, Kind | [Kind, ...Area[]]> = {
  // basics
  'basics/intro': 'python', 'basics/print': 'concept', 'basics/comments': 'concept', 'basics/variables': 'concept',
  'basics/numbers': 'python', 'basics/strings': 'concept', 'basics/string-methods': 'python', 'basics/fstrings': 'python',
  'basics/type-conversion': 'concept', 'basics/input': 'concept', 'basics/booleans': 'python', 'basics/if-else': 'concept',
  'basics/match': 'python', 'basics/while': 'concept', 'basics/for-range': 'python', 'basics/break-continue': 'concept',
  'basics/nested-loops': 'concept', 'basics/lists': 'concept', 'basics/list-methods': 'python', 'basics/slicing': 'python',
  'basics/tuples': 'python', 'basics/dicts': 'concept', 'basics/sets': 'concept', 'basics/functions': 'concept',
  'basics/args': 'python', 'basics/return': 'concept', 'basics/scope': 'python', 'basics/lambda': 'concept',
  'basics/recursion': ['concept', 'algo'], 'basics/exceptions': 'concept', 'basics/try-except': 'concept',
  'basics/raise': 'concept', 'basics/imports': 'python', 'basics/stdlib-tour': 'python', 'basics/files': 'concept',
  'basics/project-guess': 'project', 'basics/project-todo': 'project',
  // advanced
  'advanced/comprehensions': 'python', 'advanced/unpacking': 'python', 'advanced/iterators': 'python',
  'advanced/generators': 'python', 'advanced/itertools': 'python', 'advanced/first-class': 'concept',
  'advanced/closures': 'concept', 'advanced/decorators': 'python', 'advanced/functools': 'python',
  'advanced/classes': ['concept', 'oop'], 'advanced/inheritance': ['concept', 'oop'], 'advanced/dunder': 'python',
  'advanced/properties': 'python', 'advanced/dataclasses': 'python', 'advanced/protocols': 'python',
  'advanced/mutability': 'python', 'advanced/context-managers': 'python', 'advanced/typing': 'python',
  'advanced/collections-module': 'python', 'advanced/regex': 'concept', 'advanced/datetime': 'concept',
  'advanced/json-csv': 'concept', 'advanced/threads-processes': ['python', 'async'], 'advanced/asyncio': ['python', 'async'],
  'advanced/testing': ['concept', 'testing'], 'advanced/logging': 'concept', 'advanced/debugging': 'concept',
  'advanced/packaging': 'python',
  // algorithms — classic CS, the same in every language
  'algorithms/big-o': ['concept', 'algo'], 'algorithms/searching': ['concept', 'algo'], 'algorithms/sorting': ['concept', 'algo'],
  'algorithms/stacks-queues': ['concept', 'algo'], 'algorithms/hash-tables': ['concept', 'algo'],
  'algorithms/linked-lists': ['concept', 'algo'], 'algorithms/trees': ['concept', 'algo'], 'algorithms/heaps': ['concept', 'algo'],
  'algorithms/graphs': ['concept', 'algo'], 'algorithms/two-pointers': ['concept', 'algo'],
  'algorithms/dynamic-programming': ['concept', 'algo'], 'algorithms/interview': ['concept', 'algo'],
  // web
  'web/http': ['concept', 'web'], 'web/rest': ['concept', 'web'], 'web/requests': ['python', 'web'],
  'web/sql-basics': ['concept', 'sql'], 'web/sql-joins': ['concept', 'sql'], 'web/sqlite3': ['python', 'sql'], 'web/orm': ['concept', 'sql'],
  // django — a new framework even for web developers, except the parts every web dev knows
  'django/intro': ['concept', 'web'], 'django/project': 'python', 'django/models': 'python', 'django/orm-queries': 'python',
  'django/views-urls': 'python', 'django/templates': 'python', 'django/forms': 'python', 'django/admin': 'python',
  'django/auth': 'python', 'django/drf': 'python', 'django/testing': ['python', 'testing'], 'django/deploy': ['concept', 'docker'],
  // fastapi
  'fastapi/intro': 'python', 'fastapi/pydantic': 'python', 'fastapi/params': 'python', 'fastapi/body': 'python',
  'fastapi/dependencies': 'python', 'fastapi/database': ['python', 'sql'], 'fastapi/auth': ['concept', 'web'],
  'fastapi/testing': ['python', 'testing'], 'fastapi/deploy': ['concept', 'docker'],
  // data / ml / ai
  'data/statistics': ['concept', 'data'], 'data/eda-project': ['project', 'data'],
  'ml/intro': ['concept', 'ml'], 'ml/train-test': ['concept', 'ml'], 'ml/metrics': ['concept', 'ml'], 'ml/project': ['project', 'ml'],
  'ai/neuron': ['concept', 'ml'], 'ai/gradient-descent': ['concept', 'ml'], 'ai/nn-from-scratch': ['python', 'ml'],
  'ai/pytorch': ['python', 'ml'], 'ai/nlp-basics': ['concept', 'ml'], 'ai/embeddings': ['concept', 'ml'],
  'ai/transformers': ['concept', 'ml'], 'ai/llm-api': 'python', 'ai/rag': 'concept', 'ai/agents': 'concept',
  // tools
  'tools/install': 'concept', 'tools/venv-uv': 'python', 'tools/git': ['concept', 'git'], 'tools/linters': 'python',
  'tools/jupyter': ['python', 'data'], 'tools/docker': ['concept', 'docker'], 'tools/ci': ['concept', 'ci'],
}

export function skillOf(id: string): { kind: Kind; areas: Area[] } {
  const v = K[id]
  if (!v) return { kind: id.startsWith('data/') || id.startsWith('ml/') ? 'python' : 'concept', areas: id.startsWith('data/') ? ['data'] : id.startsWith('ml/') ? ['ml'] : [] }
  return typeof v === 'string' ? { kind: v, areas: [] } : { kind: v[0], areas: v.slice(1) as Area[] }
}

// ── Questionnaire ──────────────────────────────────────────────────────────
export const LANGS = [
  ['js', 'JavaScript / TypeScript'],
  ['java', 'Java / Kotlin'],
  ['csharp', 'C#'],
  ['go', 'Go'],
  ['php', 'PHP'],
  ['cpp', 'C / C++'],
  ['other', 'Другой язык'],
] as const
export type Lang = (typeof LANGS)[number][0]

export const EXPERIENCE = [
  [0, 'Не программировал', 'Это мой первый язык'],
  [1, 'Учусь', 'Прошёл курс или пишу учебные задачи'],
  [2, 'Пишу свои проекты', 'Пет-проекты, фриланс, хакатоны'],
  [3, 'Работаю разработчиком', 'Пишу код за деньги'],
] as const

export const PY_LEVEL = [
  [0, 'Ни разу не писал', ''],
  [1, 'Немного знаю', 'Синтаксис, циклы, списки'],
  [2, 'Пишу уверенно', 'Нужно повторить и углубиться'],
] as const

export const AREAS: [Area, string][] = [
  ['oop', 'ООП: классы, наследование'],
  ['web', 'Веб: HTTP, REST, JWT'],
  ['sql', 'SQL и базы данных'],
  ['git', 'Git'],
  ['docker', 'Docker и деплой'],
  ['ci', 'CI/CD'],
  ['testing', 'Автотесты'],
  ['async', 'Асинхронность, потоки'],
  ['algo', 'Алгоритмы и структуры данных'],
  ['data', 'Анализ данных'],
  ['ml', 'Машинное обучение'],
]

export const GOALS = [
  ['django', 'Бэкенд на Django', ['web', 'django']],
  ['fastapi', 'API на FastAPI', ['web', 'fastapi']],
  ['data', 'Анализ данных', ['data']],
  ['ml', 'Машинное обучение', ['data', 'ml']],
  ['ai', 'Нейросети, LLM и AI-агенты', ['data', 'ml', 'ai']],
  ['interview', 'Алгоритмы и собеседования', ['algorithms']],
  ['tools', 'Инструменты: uv, git, Docker, CI', ['tools']],
] as const
export type Goal = (typeof GOALS)[number][0]

export interface Answers {
  langs: Lang[]
  experience: number
  python: number
  areas: Area[]
  goals: Goal[]
}

export type Status = 'learn' | 'skim' | 'known'
export interface PlanItem {
  s: Status
  /** Python-specific topic for someone who already programs: the most valuable part of the plan */
  focus?: boolean
  /** where the status came from */
  by?: 'quiz' | 'test' | 'hand'
}
export interface Plan {
  version: 1
  created: number
  answers: Answers
  items: Record<string, PlanItem>
  tested?: number // when the placement test was taken
}

export const CORE_TRACKS = ['basics', 'advanced']

export function tracksFor(goals: Goal[]): Set<string> {
  const set = new Set(CORE_TRACKS)
  const list = goals.length ? goals : GOALS.map((g) => g[0])
  for (const g of GOALS) if (list.includes(g[0])) for (const t of g[2]) set.add(t)
  return set
}

/** The rule-based draft plan straight from the questionnaire. */
export function buildPlan(a: Answers): Plan {
  const tracks = tracksFor(a.goals)
  const programmer = a.experience >= 2 || (a.experience >= 1 && a.langs.length > 0)
  const items: Record<string, PlanItem> = {}
  for (const l of flatLessons) {
    if (!tracks.has(l.track.id) || !l.available) continue
    const { kind, areas } = skillOf(l.id)
    let s: Status = 'learn'
    if (programmer && (kind === 'concept' || kind === 'project')) s = 'skim'
    if (areas.some((x) => a.areas.includes(x))) s = 'skim'
    if (l.track.id === 'basics' && (a.python >= 2 || (a.python >= 1 && kind === 'concept'))) s = 'skim'
    items[l.id] = { s, focus: programmer && kind === 'python' && s === 'learn' ? true : undefined, by: 'quiz' }
  }
  return { version: 1, created: Date.now(), answers: a, items }
}

/** Lessons of the plan in course order. */
export function planLessons(plan: Plan): FlatLesson[] {
  return flatLessons.filter((l) => plan.items[l.id])
}

export const MINUTES = { learn: 15, skim: 6, known: 0 }

export function planStats(plan: Plan, completed: Record<string, number>) {
  const lessons = planLessons(plan)
  const done = lessons.filter((l) => completed[l.id] || plan.items[l.id].s === 'known').length
  const left = lessons.filter((l) => !completed[l.id] && plan.items[l.id].s !== 'known')
  const minutes = left.reduce((n, l) => n + MINUTES[plan.items[l.id].s], 0)
  const count = (s: Status) => lessons.filter((l) => plan.items[l.id].s === s).length
  return { total: lessons.length, done, pct: lessons.length ? done / lessons.length : 0, minutes, next: left[0], learn: count('learn'), skim: count('skim'), known: count('known') }
}

/** Which bridge notes suit this person: JS/TS first, then the generic "other languages" set. */
export function bridgeFamilies(a: Answers): ('js' | 'other')[] {
  const out: ('js' | 'other')[] = []
  if (a.langs.includes('js')) out.push('js')
  if (a.langs.some((l) => l !== 'js')) out.push('other')
  else if (out.length) out.push('other') // JS notes fall back to the generic ones
  return out
}

export const statusLabel: Record<Status, string> = { learn: 'Изучить', skim: 'Бегло', known: 'Знаю' }

/** Next lesson of the plan after `id` that is neither completed nor marked known. */
export function nextInPlan(plan: Plan, id: string, completed: Record<string, number>) {
  const list = planLessons(plan)
  const i = list.findIndex((l) => l.id === id)
  return list.slice(i + 1).find((l) => !completed[l.id] && plan.items[l.id].s !== 'known') ?? null
}
