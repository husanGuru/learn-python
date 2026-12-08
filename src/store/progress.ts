import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { achievements } from './achievements'
import { toast } from './toasts'

export const XP = { quiz: 5, quizRetry: 2, exercise: 15, run: 0 }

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

  addXp: (amount: number) => void
  markSolved: (key: string, xp: number, firstTry?: boolean) => void
  completeLesson: (lessonId: string, xp: number) => void
  countRun: () => void
  setLastLesson: (id: string) => void
  setTheme: (t: Theme) => void
  saveCode: (key: string, code: string) => void
  reset: () => void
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
      }
    },
    { name: 'learn-python-progress', version: 1 },
  ),
)
