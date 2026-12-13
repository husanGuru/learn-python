import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useProgress } from '../store/progress'
import { bridgeFamilies, statusLabel, nextInPlan } from '../course/personal'
import { noteFor, familyLabel, type Family } from '../course/bridges'
import { Md } from './Md'

/** Top of a lesson for someone with a personal course: status + "how it was in your language". */
export function PlanBanner({ id }: { id: string }) {
  const plan = useProgress((s) => s.plan)
  const done = useProgress((s) => !!s.completed[id])
  const setPlanStatus = useProgress((s) => s.setPlanStatus)
  const [loaded, setLoaded] = useState<{ id: string; note: { family: Family; text: string } | null } | null>(null)
  const note = loaded?.id === id ? loaded.note : null
  const item = plan?.items[id]
  const families = plan ? (bridgeFamilies(plan.answers) as Family[]) : []
  const famKey = families.join()

  useEffect(() => {
    let alive = true
    if (famKey) noteFor(id, famKey.split(',') as Family[]).then((n) => alive && setLoaded({ id, note: n }))
    return () => {
      alive = false
    }
  }, [id, famKey])

  if (!plan) return null
  if (!item)
    return (
      <div className="plan-banner out" data-testid="plan-banner">
        Этого урока нет в <Link to="/plan">твоём курсе</Link> — он из полного курса. Проходи, если интересно: прогресс полного курса засчитается.
      </div>
    )
  const text = {
    learn: item.focus ? 'Особенность Python — здесь он отличается от привычных тебе языков. Пройди внимательно.' : 'Новая для тебя тема — пройди урок целиком.',
    skim: 'Знакомая идея. Пробеги глазами отличия и сделай задачи — или отметь «знаю», если уверен.',
    known: 'Ты отметил эту тему как знакомую. Урок можно пропустить — или повторить.',
  }[item.s]
  return (
    <div className={`plan-banner ${item.s}`} data-testid="plan-banner">
      <div className="plan-banner-head">
        <span className={`st ${item.s}`}>{statusLabel[item.s]}</span>
        <span>{text}</span>
        {!done && item.s === 'skim' && (
          <button className="link-btn" onClick={() => setPlanStatus([id], 'known', 'hand')}>Я это знаю</button>
        )}
      </div>
      {note && (
        <details className="bridge-note" open={item.s !== 'known'} data-testid="bridge-note">
          <summary>Если ты знаешь {familyLabel[note.family]}</summary>
          <Md>{note.text}</Md>
        </details>
      )}
    </div>
  )
}

/** "Next in my course" — skips lessons marked known and the ones outside the plan. */
export function PlanNext({ id }: { id: string }) {
  const plan = useProgress((s) => s.plan)
  const completed = useProgress((s) => s.completed)
  if (!plan || !plan.items[id]) return null
  const next = nextInPlan(plan, id, completed)
  if (!next) return <div className="plan-next done">🧭 Это последний урок твоего курса. <Link to="/plan">Открыть план</Link></div>
  return (
    <Link to={`/t/${next.id}`} className="plan-next" data-testid="plan-next">
      <small>Дальше по моему курсу · {statusLabel[plan.items[next.id].s]}</small>
      <strong>{next.title}</strong>
    </Link>
  )
}
