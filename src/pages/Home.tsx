import { Link } from 'react-router-dom'
import { tracks, flatLessons, getLesson, lessonsOfTrack } from '../course/course'
import { useProgress } from '../store/progress'
import { IconArrowRight } from '../components/icons'
import { planStats } from '../course/personal'

export function Home() {
  const completed = useProgress((s) => s.completed)
  const lastLesson = useProgress((s) => s.lastLesson)
  const doneCount = Object.keys(completed).length
  const available = flatLessons.filter((l) => l.available)
  const nextUp = available.find((l) => !completed[l.id])
  const plan = useProgress((s) => s.plan)
  const homeView = useProgress((s) => s.homeView)
  const setHomeView = useProgress((s) => s.setHomeView)
  const view = plan ? homeView : 'full'
  const ps = plan ? planStats(plan, completed) : null
  const fullResume = lastLesson && getLesson(lastLesson) && !completed[lastLesson] ? getLesson(lastLesson)! : nextUp
  const inPlan = (id: string) => !!plan?.items[id]
  const resume = view === 'plan' && ps
    ? (lastLesson && inPlan(lastLesson) && !completed[lastLesson] && plan!.items[lastLesson].s !== 'known' ? getLesson(lastLesson)! : ps.next)
    : fullResume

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
            <span className="resume-label">{view === 'plan' ? 'Мой курс · продолжить' : doneCount ? 'Продолжить' : 'Начать обучение'}</span>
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

      {!plan && (
        <Link to="/plan/setup" className="plan-cta" data-testid="plan-cta">
          <span className="plan-cta-icon">🧭</span>
          <span>
            <strong>Уже программируешь? Подбери курс под себя</strong>
            <span className="muted small">5 вопросов и короткий тест — знакомое пройдёшь бегло или пропустишь, особенности Python в фокусе. Полный курс никуда не денется.</span>
          </span>
          <IconArrowRight />
        </Link>
      )}

      <section>
        <div className="section-head">
          <h2>Маршрут</h2>
          {plan ? (
            <div className="seg" role="tablist" aria-label="Какой курс показать">
              <button role="tab" aria-selected={view === 'plan'} className={view === 'plan' ? 'on' : ''} onClick={() => setHomeView('plan')} data-testid="view-plan">Мой курс</button>
              <button role="tab" aria-selected={view === 'full'} className={view === 'full' ? 'on' : ''} onClick={() => setHomeView('full')} data-testid="view-full">Полный курс</button>
            </div>
          ) : (
            <span className="muted">Иди по порядку или выбирай что интересно</span>
          )}
        </div>
        {view === 'plan' && ps && (
          <Link to="/plan" className="plan-summary" data-testid="plan-summary">
            <span className="bar big"><span style={{ width: `${ps.pct * 100}%` }} /></span>
            <span className="muted small">Мой курс: {ps.done} из {ps.total} · Изучить {ps.learn} · Бегло {ps.skim} · Знаю {ps.known} — открыть план →</span>
          </Link>
        )}
        <ol className="tracks">
          {tracks.filter((t) => view === 'full' || lessonsOfTrack(t.id).some((l) => inPlan(l.id))).map((t, i) => {
            const all = lessonsOfTrack(t.id)
            const lessons = view === 'plan' ? all.filter((l) => inPlan(l.id)) : all
            const ready = lessons.filter((l) => l.available).length
            const done = lessons.filter((l) => completed[l.id] || (view === 'plan' && plan!.items[l.id].s === 'known')).length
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
