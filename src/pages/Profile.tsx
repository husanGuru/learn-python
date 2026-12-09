import { useRef } from 'react'
import { useProgress, levelOf, today, exportProgress, importProgress, progressLink } from '../store/progress'
import { toast } from '../store/toasts'
import { achievements } from '../store/achievements'
import { flatLessons } from '../course/course'
import type { Theme } from '../store/progress'

const WEEKS = 18

export function Profile() {
  const s = useProgress()
  const { level, from, to, pct } = levelOf(s.xp)
  const lessons = Object.keys(s.completed).length
  const tasks = Object.keys(s.solved).filter((k) => /#[eo]\d+$/.test(k)).length
  const fileRef = useRef<HTMLInputElement>(null)

  const download = () => {
    const url = URL.createObjectURL(new Blob([exportProgress()], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `learn-python-progress-${today()}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const upload = async (file: File | undefined) => {
    if (!file) return
    if (!confirm('Загрузить прогресс из файла? Текущий прогресс в этом браузере будет заменён.')) return
    const err = importProgress(await file.text())
    if (err) toast({ icon: '⚠️', title: 'Не получилось загрузить', text: err })
    else toast({ icon: '📥', title: 'Прогресс загружен', text: 'С возвращением!' })
    if (fileRef.current) fileRef.current.value = ''
  }

  return (
    <div className="page profile">
      <header className="profile-head">
        <div className="level-ring" style={{ '--p': pct } as React.CSSProperties}>
          <span>{level}</span>
          <small>уровень</small>
        </div>
        <div>
          <h1>Твой прогресс</h1>
          <p className="muted">
            {s.xp} XP · до уровня {level + 1} осталось {to - s.xp} XP ({from}→{to})
          </p>
        </div>
      </header>

      <div className="stat-grid">
        <Stat value={lessons} label={`из ${flatLessons.length} уроков`} />
        <Stat value={tasks} label="задач решено" />
        <Stat value={s.streak} label="дней подряд" />
        <Stat value={s.bestStreak} label="лучшая серия" />
      </div>

      <section>
        <h2>Активность</h2>
        <Heatmap activity={s.activity} />
      </section>

      <section>
        <h2>
          Достижения <span className="muted small">{Object.keys(s.unlocked).length}/{achievements.length}</span>
        </h2>
        <div className="achievements">
          {achievements.map((a) => {
            const got = s.unlocked[a.id]
            return (
              <div key={a.id} className={`ach ${got ? 'got' : ''}`} title={got ? `Получено ${new Date(got).toLocaleDateString('ru')}` : 'Ещё не получено'}>
                <span className="ach-icon">{a.icon}</span>
                <strong>{a.title}</strong>
                <span className="muted small">{a.description}</span>
              </div>
            )
          })}
        </div>
      </section>

      <section>
        <h2>Настройки</h2>
        <div className="settings">
          <div className="seg" role="radiogroup" aria-label="Тема">
            {(['system', 'light', 'dark'] as Theme[]).map((t) => (
              <button key={t} className={s.theme === t ? 'on' : ''} onClick={() => s.setTheme(t)}>
                {{ system: 'Системная', light: 'Светлая', dark: 'Тёмная' }[t]}
              </button>
            ))}
          </div>
          <button className="btn btn-ghost" onClick={download} data-testid="export">
            Скачать прогресс
          </button>
          <button
            className="btn btn-ghost"
            data-testid="copy-link"
            onClick={async () => {
              const link = await progressLink()
              try {
                await navigator.clipboard.writeText(link)
                toast({ icon: '🔗', title: 'Ссылка скопирована', text: 'Открой её на другом устройстве' })
              } catch {
                prompt('Скопируй ссылку и открой её на другом устройстве:', link)
              }
            }}
          >
            Ссылка для переноса
          </button>
          <button className="btn btn-ghost" onClick={() => fileRef.current?.click()}>
            Загрузить из файла
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => upload(e.target.files?.[0])} data-testid="import" />
          <button className="btn btn-ghost danger" onClick={() => confirm('Сбросить весь прогресс? Это нельзя отменить.') && s.reset()}>
            Сбросить прогресс
          </button>
        </div>
        <p className="muted small settings-note">
          Прогресс хранится только в этом браузере. Скачай файл, чтобы не потерять его при очистке браузера, или открой «ссылку для переноса» на другом
          устройстве (сохранённый код задач по ссылке не переносится — только через файл).
        </p>
      </section>
    </div>
  )
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="stat">
      <strong>{value}</strong>
      <span className="muted small">{label}</span>
    </div>
  )
}

function Heatmap({ activity }: { activity: Record<string, number> }) {
  // Columns are weeks (Mon→Sun); the last column is the current week.
  const end = new Date()
  end.setDate(end.getDate() + (6 - ((end.getDay() + 6) % 7))) // this Sunday
  const start = new Date(end)
  start.setDate(end.getDate() - (WEEKS * 7 - 1))
  const days: { d: string; v: number }[] = []
  for (let i = 0; i < WEEKS * 7; i++) {
    const dt = new Date(start)
    dt.setDate(start.getDate() + i)
    const d = today(dt)
    days.push({ d, v: activity[d] ?? 0 })
  }
  const lvl = (v: number) => (v === 0 ? 0 : v < 20 ? 1 : v < 50 ? 2 : v < 100 ? 3 : 4)
  return (
    <div className="heatmap" aria-label="Активность по дням">
      {days.map(({ d, v }) => (
        <i key={d} className={`l${lvl(v)} ${d > today() ? 'future' : ''}`} title={`${d}: ${v} XP`} />
      ))}
    </div>
  )
}
