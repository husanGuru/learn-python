import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getLesson, loadLesson, neighbours, lessonsOfTrack } from '../course/course'
import type { ParsedLesson } from '../course/parse'
import { interactiveIds } from '../course/parse'
import { useProgress } from '../store/progress'
import { Md } from '../components/Md'
import { CodeRunner } from '../components/CodeRunner'
import { Quiz } from '../components/Quiz'
import { Exercise } from '../components/Exercise'
import { Predict } from '../components/Predict'
import { Order } from '../components/Order'
import { Flow } from '../components/Flow'
import { PlanBanner, PlanNext } from '../components/PlanBits'
import { IconArrowLeft, IconArrowRight, IconCheck, IconLock, IconMenu } from '../components/icons'
import { py } from '../py/runner'
import { NotFound } from './NotFound'

const REPO = 'https://github.com/husanGuru/learn-python'

function reportUrl(id: string, title: string) {
  const body = `Урок: ${title}\nАдрес: ${location.href}\nФайл: src/content/${id}.md\n\nЧто не так (опечатка, ошибка в коде, непонятное объяснение, задача не принимает верное решение):\n\n`
  return `${REPO}/issues/new?${new URLSearchParams({ title: `Ошибка в уроке «${title}»`, body, labels: 'content' })}`
}

const calloutTitle = { tip: 'Совет', warn: 'Осторожно', info: 'Заметка', fact: 'Интересный факт' }

export function LessonPage() {
  const { trackId = '', slug = '' } = useParams()
  const id = `${trackId}/${slug}`
  const ref = getLesson(id)
  const [lesson, setLesson] = useState<ParsedLesson | null | undefined>(undefined)
  const setLastLesson = useProgress((s) => s.setLastLesson)

  useEffect(() => {
    let alive = true
    setLesson(undefined)
    loadLesson(id).then((l) => alive && setLesson(l))
    if (ref?.available) setLastLesson(id)
    return () => {
      alive = false
    }
  }, [id, ref?.available, setLastLesson])

  useEffect(() => {
    // Boot Python in the background so the first "Run" feels instant.
    const t = setTimeout(() => py.warmup(), 600)
    return () => clearTimeout(t)
  }, [])

  if (!ref) return <NotFound />
  if (!ref.available) return <NotFound />

  return (
    <div className="lesson-layout" style={{ '--h': ref.track.hue } as React.CSSProperties}>
      <Sidebar trackId={trackId} currentId={id} />
      <article className="lesson">
        <nav className="crumbs">
          <Link to={`/t/${ref.track.id}`}>{ref.track.title}</Link>
          <span>/</span>
          <span>{ref.module.title}</span>
        </nav>
        {lesson === undefined ? (
          <div className="skeleton">
            <div /> <div /> <div />
          </div>
        ) : lesson === null ? (
          <p>Не удалось загрузить урок.</p>
        ) : (
          <LessonBody id={id} lesson={lesson} />
        )}
      </article>
    </div>
  )
}

function LessonBody({ id, lesson }: { id: string; lesson: ParsedLesson }) {
  const { meta, blocks } = lesson
  const ids = interactiveIds(blocks)
  const keys = [...ids.quizzes, ...ids.exercises, ...ids.predicts, ...ids.orders].map((k) => `${id}#${k}`)
  const solved = useProgress((s) => s.solved)
  const completed = useProgress((s) => !!s.completed[id])
  const completeLesson = useProgress((s) => s.completeLesson)
  const solvedCount = keys.filter((k) => solved[k]).length
  const allDone = solvedCount === keys.length
  const { prev, next } = neighbours(id)

  let q = 0
  let e = 0
  let p = 0
  let o = 0
  const tasks = ids.exercises.length + ids.orders.length
  const questions = ids.quizzes.length + ids.predicts.length
  return (
    <>
      <header className="lesson-head">
        <h1>{meta.title}</h1>
        <div className="lesson-meta">
          {meta.minutes && <span>{meta.minutes} мин</span>}
          <span>+{meta.xp} XP</span>
          {tasks > 0 && <span>{tasks} задач</span>}
          {questions > 0 && <span>{questions} вопр.</span>}
          {completed && (
            <span className="badge-done">
              <IconCheck /> пройден
            </span>
          )}
        </div>
      </header>

      <PlanBanner id={id} />

      {blocks.map((b, i) => {
        switch (b.kind) {
          case 'md':
            return <Md key={i}>{b.text}</Md>
          case 'code':
            return <CodeRunner key={i} block={b} />
          case 'callout':
            return (
              <aside key={i} className={`callout ${b.tone}`}>
                <div className="callout-title">{calloutTitle[b.tone]}</div>
                <Md>{b.text}</Md>
              </aside>
            )
          case 'quiz':
            return <Quiz key={i} block={b} solvedKey={`${id}#q${q++}`} />
          case 'exercise':
            return <Exercise key={i} block={b} solvedKey={`${id}#e${e++}`} />
          case 'predict':
            return <Predict key={i} block={b} solvedKey={`${id}#p${p++}`} />
          case 'flow':
            return <Flow key={i} block={b} />
          case 'order':
            return <Order key={i} block={b} solvedKey={`${id}#o${o++}`} />
        }
      })}

      <footer className={`lesson-end ${completed ? 'is-done' : allDone ? 'is-ready' : ''}`}>
        {completed ? (
          <div className="end-msg">
            <strong>Урок пройден</strong>
            <span className="muted">Можно возвращаться и экспериментировать сколько угодно.</span>
          </div>
        ) : (
          <div className="end-msg">
            <strong>{allDone ? 'Всё готово!' : 'Почти у цели'}</strong>
            <span className="muted">
              {keys.length ? `Выполнено ${solvedCount} из ${keys.length} заданий` : 'Прочитай урок и отметь его пройденным'}
            </span>
          </div>
        )}
        {!completed && (
          <button
            className="btn btn-primary"
            disabled={!allDone}
            onClick={() => completeLesson(id, Number(meta.xp) || 20)}
            data-testid="complete"
          >
            <IconCheck /> Завершить урок · +{meta.xp} XP
          </button>
        )}
      </footer>

      <PlanNext id={id} />

      <nav className="pager">
        {prev ? (
          <Link to={`/t/${prev.track.id}/${prev.slug}`} className="pager-link">
            <IconArrowLeft />
            <span>
              <small>Назад</small>
              {prev.title}
            </span>
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link to={`/t/${next.track.id}/${next.slug}`} className={`pager-link next ${completed ? 'primary' : ''}`} data-testid="next">
            <span>
              <small>Дальше</small>
              {next.title}
            </span>
            <IconArrowRight />
          </Link>
        )}
      </nav>

      <p className="report">
        Нашёл опечатку или ошибку?{' '}
        <a href={reportUrl(id, meta.title)} target="_blank" rel="noreferrer">
          Сообщи об этом на GitHub
        </a>{' '}
        — так урок станет лучше для всех.
      </p>
    </>
  )
}

function Sidebar({ trackId, currentId }: { trackId: string; currentId: string }) {
  const completed = useProgress((s) => s.completed)
  const [open, setOpen] = useState(false)
  const lessons = lessonsOfTrack(trackId)
  const modules = [...new Map(lessons.map((l) => [l.module.id, l.module])).values()]
  useEffect(() => {
    setOpen(false)
  }, [currentId])

  return (
    <aside className={`sidebar ${open ? 'open' : ''}`}>
      <button className="sidebar-toggle btn btn-ghost" onClick={() => setOpen((o) => !o)}>
        <IconMenu /> Содержание
      </button>
      <div className="sidebar-inner">
        {modules.map((m) => (
          <div key={m.id} className="side-mod">
            <div className="side-mod-title">{m.title}</div>
            {lessons
              .filter((l) => l.module.id === m.id)
              .map((l) =>
                l.available ? (
                  <Link key={l.id} to={`/t/${trackId}/${l.slug}`} className={`side-link ${l.id === currentId ? 'active' : ''}`}>
                    <span className={`side-dot ${completed[l.id] ? 'done' : ''}`}>{completed[l.id] && <IconCheck />}</span>
                    {l.title}
                  </Link>
                ) : (
                  <span key={l.id} className="side-link disabled">
                    <span className="side-dot soon"><IconLock /></span>
                    {l.title}
                  </span>
                ),
              )}
          </div>
        ))}
      </div>
    </aside>
  )
}
