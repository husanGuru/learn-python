import type { ProgressState } from './progress'
import { flatLessons } from '../course/course'
import { tracks } from '../course/curriculum'

export interface Achievement {
  id: string
  icon: string
  title: string
  description: string
  test: (s: ProgressState) => boolean
}

const count = (o: Record<string, unknown>) => Object.keys(o).length
const exercises = (s: ProgressState) => Object.keys(s.solved).filter((k) => /#e\d+$/.test(k)).length
const firstTries = (s: ProgressState) => Object.values(s.firstTry).filter(Boolean).length

const moduleDone = (s: ProgressState) => {
  const mods = new Map<string, string[]>()
  for (const l of flatLessons) {
    const key = `${l.track.id}/${l.module.id}`
    mods.set(key, [...(mods.get(key) ?? []), l.id])
  }
  return [...mods.values()].some((ids) => ids.every((id) => s.completed[id]))
}
const trackDone = (trackId: string) => (s: ProgressState) =>
  flatLessons.filter((l) => l.track.id === trackId).every((l) => s.completed[l.id])

const TRACK_BADGES: Record<string, [string, string]> = {
  basics: ['🐍', 'Питонист'],
  advanced: ['🧠', 'Питонист+'],
  algorithms: ['🧮', 'Алгоритмист'],
  web: ['🌐', 'Веб-разработчик'],
  data: ['📊', 'Аналитик данных'],
  ml: ['🤖', 'ML-инженер'],
  ai: ['✨', 'AI-инженер'],
  django: ['🎸', 'Джангист'],
  fastapi: ['⚡', 'Скоростной API'],
  tools: ['🧰', 'Мастер инструментов'],
}

function trackAchievements(): Achievement[] {
  return tracks.map((t) => {
    const [icon, title] = TRACK_BADGES[t.id] ?? ['🏁', `Трек «${t.title}»`]
    return { id: t.id, icon, title, description: `Пройди трек «${t.title}»`, test: trackDone(t.id) }
  })
}

export const achievements: Achievement[] = [
  { id: 'hello', icon: '👋', title: 'Hello, World!', description: 'Запусти свой первый код', test: (s) => s.runs >= 1 },
  { id: 'first-lesson', icon: '🌱', title: 'Первый урок', description: 'Пройди первый урок', test: (s) => count(s.completed) >= 1 },
  { id: 'lessons-5', icon: '📗', title: 'Разогрев', description: 'Пройди 5 уроков', test: (s) => count(s.completed) >= 5 },
  { id: 'lessons-25', icon: '📚', title: 'Книжный червь', description: 'Пройди 25 уроков', test: (s) => count(s.completed) >= 25 },
  { id: 'lessons-60', icon: '🏛️', title: 'Энциклопедист', description: 'Пройди 60 уроков', test: (s) => count(s.completed) >= 60 },
  { id: 'solver-1', icon: '🧩', title: 'Решатель', description: 'Реши первую задачу', test: (s) => exercises(s) >= 1 },
  { id: 'solver-20', icon: '🛠️', title: 'Мастеровой', description: 'Реши 20 задач', test: (s) => exercises(s) >= 20 },
  { id: 'solver-75', icon: '⚙️', title: 'Машина', description: 'Реши 75 задач', test: (s) => exercises(s) >= 75 },
  { id: 'sniper', icon: '🎯', title: 'Снайпер', description: '10 ответов в квизах с первой попытки', test: (s) => firstTries(s) >= 10 },
  { id: 'runs-100', icon: '🏃', title: 'Экспериментатор', description: 'Запусти код 100 раз', test: (s) => s.runs >= 100 },
  { id: 'streak-3', icon: '🔥', title: 'В ритме', description: 'Занимайся 3 дня подряд', test: (s) => s.bestStreak >= 3 },
  { id: 'streak-7', icon: '☄️', title: 'Неделя огня', description: 'Занимайся 7 дней подряд', test: (s) => s.bestStreak >= 7 },
  { id: 'streak-30', icon: '🌋', title: 'Железная воля', description: 'Занимайся 30 дней подряд', test: (s) => s.bestStreak >= 30 },
  { id: 'module', icon: '🧱', title: 'Модуль закрыт', description: 'Пройди все уроки одного модуля', test: moduleDone },
  ...trackAchievements(),
  {
    id: 'plan-done',
    icon: '🧭',
    title: 'Свой путь',
    description: 'Пройди свой подобранный курс целиком',
    test: (s) => !!s.plan && Object.entries(s.plan.items).every(([id, it]) => it.s === 'known' || s.completed[id]),
  },
  { id: 'review-50', icon: '🐘', title: 'Память как у слона', description: 'Ответь на 50 вопросов в повторении', test: (s) => s.reviewed >= 50 },
  { id: 'exam-1', icon: '🏅', title: 'Экзаменатор', description: 'Сдай экзамен по любому треку', test: (s) => Object.values(s.exams).some((v) => v >= 80) },
  { id: 'exam-5', icon: '🏆', title: 'Отличник', description: 'Сдай экзамены по 5 трекам', test: (s) => Object.values(s.exams).filter((v) => v >= 80).length >= 5 },
  { id: 'all', icon: '🎓', title: 'Выпускник', description: 'Пройди весь курс целиком', test: (s) => flatLessons.every((l) => s.completed[l.id]) },
  { id: 'predict-10', icon: '🔮', title: 'Ясновидец', description: 'Угадай вывод 10 программ с первой попытки', test: (s) => Object.entries(s.firstTry).filter(([k, v]) => v && /#p\d+$/.test(k)).length >= 10 },
  { id: 'order-10', icon: '🏗️', title: 'Конструктор', description: 'Собери 10 программ из перемешанных строк', test: (s) => Object.keys(s.solved).filter((k) => /#o\d+$/.test(k)).length >= 10 },
  { id: 'xp-1000', icon: '💎', title: 'Тысячник', description: 'Набери 1000 XP', test: (s) => s.xp >= 1000 },
  {
    id: 'night-owl',
    icon: '🦉',
    title: 'Сова',
    description: 'Реши задачу после полуночи',
    test: (s) => Object.values(s.solved).some((t) => new Date(t).getHours() < 5),
  },
]
