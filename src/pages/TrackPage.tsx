import { Link, useParams } from 'react-router-dom'
import { getTrack, lessonsOfTrack } from '../course/course'
import { useProgress } from '../store/progress'
import { IconCheck, IconLock } from '../components/icons'
import { hasCheatsheet } from '../course/extras'
import { statusLabel } from '../course/personal'
import { NotFound } from './NotFound'

export function TrackPage() {
  const { trackId = '' } = useParams()
  const track = getTrack(trackId)
  const completed = useProgress((s) => s.completed)
  const best = useProgress((s) => s.exams[trackId])
  const plan = useProgress((s) => s.plan)
  if (!track) return <NotFound />
  const lessons = lessonsOfTrack(track.id)
  const done = lessons.filter((l) => completed[l.id]).length
  const next = lessons.find((l) => l.available && !completed[l.id])

  return (
    <div className="page track" style={{ '--h': track.hue } as React.CSSProperties}>
      <Link to="/" className="back">← Все треки</Link>
      <header className="track-hero">
        <span className="pill">{track.level}</span>
        <h1>{track.title}</h1>
        <p className="lede">{track.description}</p>
        <div className="track-progress">
          <span className="bar big"><span style={{ width: `${(done / lessons.length) * 100}%` }} /></span>
          <span className="muted">
            {done} из {lessons.length} уроков
          </span>
        </div>
        <div className="hero-actions">
        {next && (
          <Link className="btn btn-primary" to={`/t/${track.id}/${next.slug}`}>
            {done ? 'Продолжить' : 'Начать'}: {next.title}
          </Link>
        )}
        <Link className="btn btn-ghost" to={`/t/${track.id}/exam`} data-testid="exam-link">
          Экзамен{best !== undefined ? ` · ${best}%` : ''}
        </Link>
        {hasCheatsheet(track.id) && (
          <Link className="btn btn-ghost" to={`/t/${track.id}/cheatsheet`} data-testid="cheatsheet-link">
            Шпаргалка по треку
          </Link>
        )}
        </div>
      </header>

      <div className="modules">
        {track.modules.map((m, mi) => (
          <section key={m.id} className="module">
            <h2>
              <span className="module-num">{mi + 1}</span> {m.title}
            </h2>
            <ul className="lesson-list">
              {lessons
                .filter((l) => l.module.id === m.id)
                .map((l) => {
                  const isDone = !!completed[l.id]
                  const inner = (
                    <>
                      <span className={`lesson-dot ${isDone ? 'done' : l.available ? '' : 'soon'}`}>
                        {isDone ? <IconCheck /> : l.available ? l.index + 1 : <IconLock />}
                      </span>
                      <span className="lesson-title">{l.title}</span>
                      {!l.available && <span className="muted small">скоро</span>}
                      {plan && l.available && !isDone && (plan.items[l.id]
                        ? <span className={`st ${plan.items[l.id].s}`}>{statusLabel[plan.items[l.id].s]}</span>
                        : <span className="st out" title="Не входит в твой подобранный курс">вне плана</span>)}
                    </>
                  )
                  return (
                    <li key={l.id}>
                      {l.available ? (
                        <Link to={`/t/${track.id}/${l.slug}`} className={`lesson-row ${next?.id === l.id ? 'is-next' : ''}`}>
                          {inner}
                        </Link>
                      ) : (
                        <div className="lesson-row disabled">{inner}</div>
                      )}
                    </li>
                  )
                })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}
