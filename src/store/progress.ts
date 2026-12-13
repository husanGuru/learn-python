import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { achievements } from './achievements'
import { toast } from './toasts'
import type { Plan, Status } from '../course/personal'

export const XP = { quiz: 5, quizRetry: 2, exercise: 15, order: 10, orderRetry: 5, run: 0 }

export const today = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

const dayDiff = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000)

export function levelOf(xp: number) {
  // Level n starts at 50·(n−1)² XP: 0, 50, 200, 450, 800, …
  const level = Math.floor(Math.sqrt(xp / 50)) + 1
  const from = 50 * (level - 1) ** 2
  const to = 50 * level ** 2
  return { level, from, to, pct: (xp - from) / (to - from) }
}

export type Theme = 'light' | 'dark' | 'system'

/** Saved position of the placement test, so leaving the page (or reloading) doesn't restart it. */
export interface PlacementState {
  planCreated: number
  mods: { key: string; title: string; track: string; lessons: string[]; q: string[] }[]
  i: number
  stage: number
  asked: number
  verdicts: Record<string, 'known' | 'skim' | 'learn'>
  fails: Record<string, number>
  /** lessons where the person answered «Не знаю» — they go to «Изучить» */
  learnLessons?: string[]
}

export interface ProgressState {
  xp: number
  completed: Record<string, number> // lessonId -> timestamp
  solved: Record<string, number> // "<lessonId>#e0" | "<lessonId>#q1" -> timestamp
  firstTry: Record<string, boolean> // quiz answered right on first attempt
  activity: Record<string, number> // "YYYY-MM-DD" -> xp earned that day
  streak: number
  bestStreak: number
  lastActive?: string
  runs: number
  lastLesson?: string
  unlocked: Record<string, number> // achievement id -> timestamp
  theme: Theme
  code: Record<string, string> // saved editor contents per exercise
  review: Record<string, { box: number; due: string }> // spaced repetition of quiz questions
  reviewed: number // answers given in review sessions
  exams: Record<string, number> // trackId -> best exam score, %
  plan: Plan | null // personal course; null = only the full course
  homeView: 'plan' | 'full'
  placement: PlacementState | null

  addXp: (amount: number) => void
  markSolved: (key: string, xp: number, firstTry?: boolean) => void
  completeLesson: (lessonId: string, xp: number) => void
  countRun: () => void
  setLastLesson: (id: string) => void
  setTheme: (t: Theme) => void
  saveCode: (key: string, code: string) => void
  reset: () => void
  reviewResult: (key: string, ok: boolean) => void
  examResult: (trackId: string, pct: number) => void
  setPlan: (plan: Plan | null) => void
  setPlanStatus: (ids: string[], s: Status, by: 'test' | 'hand') => void
  setHomeView: (v: 'plan' | 'full') => void
  setPlacement: (p: PlacementState | null) => void
}

/** Days until the next review for each Leitner box. */
export const REVIEW_DAYS = [1, 3, 7, 14, 30]
export const EXAM_PASS = 80
export const addDays = (d: string, n: number) => {
  const dt = new Date(d + 'T12:00:00')
  dt.setDate(dt.getDate() + n)
  return today(dt)
}

const initial = {
  xp: 0,
  completed: {},
  solved: {},
  firstTry: {},
  activity: {},
  streak: 0,
  bestStreak: 0,
  runs: 0,
  unlocked: {},
  theme: 'system' as Theme,
  code: {},
  review: {} as Record<string, { box: number; due: string }>,
  reviewed: 0,
  exams: {} as Record<string, number>,
  plan: null as Plan | null,
  homeView: 'plan' as 'plan' | 'full',
  placement: null as PlacementState | null,
}

export const useProgress = create<ProgressState>()(
  persist(
    (set, get) => {
      const touchDay = () => {
        const s = get()
        const d = today()
        if (s.lastActive === d) return
        const streak = s.lastActive && dayDiff(s.lastActive, d) === 1 ? s.streak + 1 : 1
        set({ lastActive: d, streak, bestStreak: Math.max(s.bestStreak, streak) })
        if (streak > 1) toast({ icon: '🔥', title: `Серия: ${streak} дн. подряд`, text: 'Так держать!' })
      }
      const checkAchievements = () => {
        const s = get()
        const fresh = achievements.filter((a) => !s.unlocked[a.id] && a.test(s))
        if (!fresh.length) return
        const unlocked = { ...s.unlocked }
        for (const a of fresh) {
          unlocked[a.id] = Date.now()
          toast({ icon: a.icon, title: `Достижение: ${a.title}`, text: a.description, kind: 'achievement' })
        }
        set({ unlocked })
      }
      return {
        ...initial,
        addXp: (amount) => {
          if (amount <= 0) return
          touchDay()
          const d = today()
          set((s) => ({ xp: s.xp + amount, activity: { ...s.activity, [d]: (s.activity[d] ?? 0) + amount } }))
          const before = levelOf(get().xp - amount).level
          const after = levelOf(get().xp).level
          if (after > before) toast({ icon: '⬆️', title: `Уровень ${after}!`, text: 'Новый уровень открыт', kind: 'level' })
          checkAchievements()
        },
        markSolved: (key, xp, firstTry) => {
          if (get().solved[key]) return
          set((s) => ({
            solved: { ...s.solved, [key]: Date.now() },
            firstTry: firstTry === undefined ? s.firstTry : { ...s.firstTry, [key]: firstTry },
          }))
          get().addXp(xp)
          checkAchievements()
        },
        completeLesson: (lessonId, xp) => {
          if (get().completed[lessonId]) return
          set((s) => ({ completed: { ...s.completed, [lessonId]: Date.now() } }))
          toast({ icon: '✅', title: 'Урок пройден', text: `+${xp} XP` })
          get().addXp(xp)
          checkAchievements()
        },
        countRun: () => {
          set((s) => ({ runs: s.runs + 1 }))
          touchDay()
          checkAchievements()
        },
        setLastLesson: (id) => set({ lastLesson: id }),
        setTheme: (theme) => set({ theme }),
        saveCode: (key, code) => set((s) => ({ code: { ...s.code, [key]: code } })),
        reset: () => set({ ...initial, theme: get().theme }),
        reviewResult: (key, ok) => {
          const cur = get().review[key]
          const box = ok ? Math.min((cur?.box ?? -1) + 1, REVIEW_DAYS.length - 1) : 0
          set((s) => ({ review: { ...s.review, [key]: { box, due: addDays(today(), REVIEW_DAYS[box]) } }, reviewed: s.reviewed + 1 }))
          if (ok) get().addXp(2)
          else touchDay()
          checkAchievements()
        },
        setPlan: (plan) => {
          set({ plan, homeView: plan ? 'plan' : 'full', placement: plan && get().placement?.planCreated === plan.created ? get().placement : null })
          checkAchievements()
        },
        setPlanStatus: (ids, s, by) => {
          const plan = get().plan
          if (!plan) return
          const items = { ...plan.items }
          for (const id of ids) if (items[id]) items[id] = { ...items[id], s, by, focus: s === 'known' ? undefined : items[id].focus }
          set({ plan: { ...plan, items } })
          checkAchievements()
        },
        setHomeView: (homeView) => set({ homeView }),
        setPlacement: (placement) => set({ placement }),
        examResult: (trackId, pct) => {
          const best = get().exams[trackId] ?? 0
          const firstPass = pct >= EXAM_PASS && best < EXAM_PASS
          set((s) => ({ exams: { ...s.exams, [trackId]: Math.max(best, pct) } }))
          if (firstPass) {
            toast({ icon: '🏅', title: 'Экзамен сдан!', text: `${pct}% · +50 XP`, kind: 'achievement' })
            get().addXp(50)
          } else touchDay()
          checkAchievements()
        },
      }
    },
    { name: 'learn-python-progress', version: 1 },
  ),
)

// ── Backup: progress lives only in this browser, so let people carry it as a file ──
const DATA_KEYS = ['xp', 'completed', 'solved', 'firstTry', 'activity', 'streak', 'bestStreak', 'lastActive', 'runs', 'lastLesson', 'unlocked', 'theme', 'code', 'review', 'reviewed', 'exams', 'plan', 'homeView'] as const

export function exportProgress(): string {
  const s = useProgress.getState()
  const data: Record<string, unknown> = {}
  for (const k of DATA_KEYS) data[k] = s[k]
  return JSON.stringify({ app: 'learn-python', version: 1, exportedAt: new Date().toISOString(), data }, null, 1)
}

/** Returns an error message, or null on success. */
export function importProgress(json: string): string | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    return 'Это не JSON-файл прогресса.'
  }
  const d = (parsed as { app?: string; data?: Record<string, unknown> })?.data
  if ((parsed as { app?: string })?.app !== 'learn-python' || !d || typeof d !== 'object') return 'Файл не похож на прогресс этого курса.'
  const isObj = (v: unknown) => v !== null && typeof v === 'object' && !Array.isArray(v)
  if (typeof d.xp !== 'number' || !isObj(d.completed) || !isObj(d.solved)) return 'Файл повреждён: нет XP или списка пройденных уроков.'
  const next: Record<string, unknown> = {}
  for (const k of DATA_KEYS) {
    const v = d[k]
    if (v === undefined) continue
    const want = typeof (initial as Record<string, unknown>)[k]
    if (k === 'plan') {
      if (v === null || isObj(v)) next[k] = v
      continue
    }
    if (want !== 'undefined' && (want === 'object' ? !isObj(v) : typeof v !== want)) continue
    next[k] = v
  }
  useProgress.setState({ ...initial, ...next } as Partial<ProgressState>)
  return null
}

// ── Transfer by link: progress (without saved editor code) gzipped into the URL ──
const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const fromB64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  return new Uint8Array(await new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream)).arrayBuffer())
}

export async function progressLink(): Promise<string> {
  const full = JSON.parse(exportProgress())
  delete full.data.code
  const packed = await pipe(new TextEncoder().encode(JSON.stringify(full)), new CompressionStream('gzip'))
  return `${location.origin}${location.pathname}#/import/${b64url(packed)}`
}

export async function importFromLink(data: string): Promise<string | null> {
  try {
    const json = new TextDecoder().decode(await pipe(fromB64url(data), new DecompressionStream('gzip')))
    const code = useProgress.getState().code // keep this device's saved code
    const err = importProgress(json)
    if (!err) useProgress.setState({ code })
    return err
  } catch {
    return 'Ссылка повреждена или обрезана — скопируй её целиком.'
  }
}
