import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getTrack, lessonsOfTrack } from '../course/course'
import { questionsOf, shuffle, resumeFrom, type Question } from '../course/questions'
import { QuestionSession, type Answer } from '../components/QuestionSession'
import { useProgress, today, EXAM_PASS } from '../store/progress'
import { NotFound } from './NotFound'

const SESSION = 7
const EXAM_SIZE = 12

function Results({ answers, children }: { answers: Answer[]; children?: React.ReactNode }) {
  const wrong = answers.filter((a) => !a.ok)
  return (
    <div className="session-result">
      {children}
      {wrong.length > 0 && (
        <>
          <h3>Стоит повторить</h3>
          <ul>
            {wrong.map((a) => (
              <li key={a.q.key}>
                <Link to={`/t/${a.q.lessonId}`}>{a.q.lessonTitle}</Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

export function Review() {
  const completed = useProgress((s) => s.completed)
  const review = useProgress((s) => s.review)
  const reviewResult = useProgress((s) => s.reviewResult)
  const [pool, setPool] = useState<Question[] | null>(null)
  const [session, setSession] = useState<Question[] | null>(null)
  const [done, setDone] = useState<Answer[] | null>(null)
  const ids = useMemo(() => Object.keys(completed), [completed])

  useEffect(() => {
    let alive = true
    questionsOf(ids).then((qs) => {
      if (!alive) return
      setPool(qs)
      const back = resumeFrom('review', qs)
      if (back) setSession(back)
    })
    return () => {
      alive = false
    }
    // Load once per visit: answering changes `review`, not the pool.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const due = (pool ?? []).filter((q) => !review[q.key] || review[q.key].due <= today())
  const start = () => {
    // Overdue first, then never-reviewed, a little shuffled so it doesn't feel scripted.
    const sorted = shuffle(due).sort((a, b) => (review[a.key]?.due ?? '9999').localeCompare(review[b.key]?.due ?? '9999'))
    setSession(sorted.slice(0, SESSION))
    setDone(null)
  }

  return (
    <div className="page narrow practice">
      <h1>Повторение</h1>
      <p className="muted">
        Вопросы из пройденных уроков возвращаются через 1, 3, 7, 14 и 30 дней — так знания переходят в долгую память.
        Ошибся — вопрос вернётся завтра.
      </p>
      {pool === null ? (
        <div className="skeleton"><div /> <div /></div>
      ) : !ids.length ? (
        <p>Сначала пройди хотя бы один урок — его вопросы появятся здесь.</p>
      ) : session && !done ? (
        <QuestionSession questions={session} label="Повторение" persistKey="review" onAnswer={(q, ok) => reviewResult(q.key, ok)} onFinish={setDone} />
      ) : (
        <>
          {done && (
            <Results answers={done}>
              <h2>{done.filter((a) => a.ok).length} из {done.length} — {done.every((a) => a.ok) ? 'отлично!' : 'хорошая тренировка'}</h2>
            </Results>
          )}
          <div className="review-start">
            <strong>{due.length}</strong>
            <span className="muted">{due.length ? 'вопросов ждут повторения' : 'на сегодня всё повторено — загляни завтра'}</span>
            {due.length > 0 && (
              <button className="btn btn-primary" onClick={start} data-testid="review-start">
                {done ? 'Ещё порция' : 'Начать'} · {Math.min(SESSION, due.length)} вопросов
              </button>
            )}
          </div>
        </>
      )}
    </div>
  )
}

export function Exam() {
  const { trackId = '' } = useParams()
  const track = getTrack(trackId)
  const best = useProgress((s) => s.exams[trackId])
  const examResult = useProgress((s) => s.examResult)
  const [pool, setPool] = useState<Question[] | null>(null)
  const [session, setSession] = useState<Question[] | null>(null)
  const [done, setDone] = useState<Answer[] | null>(null)

  useEffect(() => {
    let alive = true
    questionsOf(lessonsOfTrack(trackId).filter((l) => l.available).map((l) => l.id)).then((qs) => {
      if (!alive) return
      setPool(qs)
      const back = resumeFrom(`exam:${trackId}`, qs)
      if (back) setSession(back)
    })
    return () => {
      alive = false
    }
  }, [trackId])

  if (!track) return <NotFound />
  const pct = done ? Math.round((done.filter((a) => a.ok).length / done.length) * 100) : 0

  return (
    <div className="page narrow practice" style={{ '--h': track.hue } as React.CSSProperties}>
      <Link to={`/t/${track.id}`} className="back">← {track.title}</Link>
      <h1>Экзамен: {track.short}</h1>
      {pool === null ? (
        <div className="skeleton"><div /> <div /></div>
      ) : session && !done ? (
        <QuestionSession
          questions={session}
          persistKey={`exam:${track.id}`}
          label="Экзамен"
          onFinish={(a) => {
            setDone(a)
            examResult(track.id, Math.round((a.filter((x) => x.ok).length / a.length) * 100))
          }}
        />
      ) : (
        <>
          {done && (
            <Results answers={done}>
              <h2 data-testid="exam-score">
                {pct}% — {pct >= EXAM_PASS ? 'экзамен сдан 🏅' : `для зачёта нужно ${EXAM_PASS}%`}
              </h2>
            </Results>
          )}
          <p className="muted">
            {Math.min(EXAM_SIZE, pool.length)} случайных вопросов со всего трека, одна попытка на каждый, без подсказок. Зачёт — от{' '}
            {EXAM_PASS}%. Можно пересдавать сколько угодно: вопросы каждый раз другие.
          </p>
          {best !== undefined && <p>Лучший результат: <strong>{best}%</strong></p>}
          <button
            className="btn btn-primary"
            data-testid="exam-start"
            onClick={() => {
              setSession(shuffle(pool).slice(0, EXAM_SIZE))
              setDone(null)
            }}
          >
            {done ? 'Пересдать' : 'Начать экзамен'}
          </button>
        </>
      )}
    </div>
  )
}
