import { Link } from 'react-router-dom'
import { tracks, flatLessons, getLesson, lessonsOfTrack } from '../course/course'
import { useProgress } from '../store/progress'
import { IconArrowRight } from '../components/icons'

export function Home() {
  const completed = useProgress((s) => s.completed)
  const lastLesson = useProgress((s) => s.lastLesson)
  const doneCount = Object.keys(completed).length
  const available = flatLessons.filter((l) => l.available)
  const nextUp = available.find((l) => !completed[l.id])
  const resume = lastLesson && getLesson(lastLesson) && !completed[lastLesson] ? getLesson(lastLesson)! : nextUp

  return (
    <div className="page home">
      <section className="hero">
        <p className="eyebrow">Интерактивный курс · {flatLessons.length} уроков · 10 треков</p>
        <h1>
          Python — от первой строки <em>до нейросетей</em>
        </h1>
        <p className="lede">
          Пиши и запускай код прямо в браузере. Короткие уроки, мгновенная проверка задач, опыт, уровни и серии дней —
          без установки и регистрации.
        </p>
        {resume && (
          <Link to={`/t/${resume.track.id}/${resume.slug}`} className="resume" data-testid="resume">
            <span className="resume-label">{doneCount ? 'Продолжить' : 'Начать обучение'}</span>
            <span className="resume-title">{resume.title}</span>
            <span className="resume-meta">
              {resume.track.title} · {resume.module.title}
            </span>
            <span className="resume-go">
              <IconArrowRight />
            </span>
          </Link>
        )}
        <nav className="quick-links">
          <Link to="/review" className="ql-dup">🔁 Повторение</Link>
          <Link to="/projects">🧰 Проекты</Link>
          <Link to="/playground" className="ql-dup">🧪 Песочница</Link>
          <Link to="/search" className="ql-dup">🔎 Поиск</Link>
        </nav>
      </section>

      <section>
        <div className="section-head">
          <h2>Маршрут</h2>
          <span className="muted">Иди по порядку или выбирай что интересно</span>
        </div>
        <ol className="tracks">
          {tracks.map((t, i) => {
            const lessons = lessonsOfTrack(t.id)
            const ready = lessons.filter((l) => l.available).length
            const done = lessons.filter((l) => completed[l.id]).length
            const pct = lessons.length ? done / lessons.length : 0
            return (
              <li key={t.id} style={{ '--h': t.hue } as React.CSSProperties}>
                <Link to={`/t/${t.id}`} className="track-card" data-testid={`track-${t.id}`}>
                  <span className="track-num">{String(i + 1).padStart(2, '0')}</span>
                  <div className="track-body">
                    <div className="track-top">
                      <h3>{t.title}</h3>
                      <span className="pill">{t.level}</span>
                    </div>
                    <p>{t.description}</p>
                    <div className="track-foot">
                      <span className="bar"><span style={{ width: `${pct * 100}%` }} /></span>
                      <span className="muted small">
                        {done}/{lessons.length}
                        {ready < lessons.length && ` · готово ${ready}`}
                      </span>
                    </div>
                  </div>
                </Link>
              </li>
            )
          })}
        </ol>
      </section>
    </div>
  )
}
