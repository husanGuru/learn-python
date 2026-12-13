import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Question } from '../course/questions'
import { shuffle, readSession, writeSession } from '../course/questions'
import { Md } from './Md'
import { IconCheck, IconX } from './icons'

export interface Answer { q: Question; ok: boolean }

/** One question, a single attempt; `onNext` appears after answering. */
export function SingleQuestion({ q, label, onAnswer, onNext, nextLabel }: {
  q: Question
  label: React.ReactNode
  /** dontKnow = the person pressed «Не знаю» instead of guessing (counts as a wrong answer) */
  onAnswer: (ok: boolean, dontKnow: boolean) => void
  onNext: () => void
  nextLabel: string
}) {
  const [picked, setPicked] = useState<number | null>(null)
  const options = useMemo(() => shuffle(q.block.options), [q])
  const pick = (i: number) => {
    if (picked !== null) return
    setPicked(i)
    onAnswer(options[i].correct, false)
  }
  const dontKnow = () => {
    if (picked !== null) return
    setPicked(-1)
    onAnswer(false, true)
  }

  return (
    <section className="quiz session" data-testid="session">
      <div className="block-label">
        {label}
        <span className="spacer" />
        <Link to={`/t/${q.lessonId}`} className="muted small">{q.lessonTitle}</Link>
      </div>
      <Md className="prose quiz-q">{q.block.question}</Md>
      <div className="quiz-options">
        {options.map((o, i) => {
          const state = picked === null ? '' : o.correct ? 'right' : i === picked ? 'wrong' : ''
          return (
            <button key={i} className={`quiz-opt ${state}`} onClick={() => pick(i)} disabled={picked !== null && !state}>
              <span className="quiz-mark">{state === 'right' ? <IconCheck /> : state === 'wrong' ? <IconX /> : String.fromCharCode(65 + i)}</span>
              <Md className="quiz-text">{o.text}</Md>
            </button>
          )
        })}
      </div>
      {picked === null && (
        <button className="btn btn-ghost dont-know" onClick={dontKnow} data-testid="dont-know">
          🤷 Не знаю — покажи ответ
        </button>
      )}
      {picked === -1 && (
        <div className="dont-know-note" data-testid="dont-know-note">
          Честно — это лучше, чем угадывать. Правильный ответ отмечен, а разобраться поможет урок{' '}
          <Link to={`/t/${q.lessonId}`}>«{q.lessonTitle}»</Link>.
        </div>
      )}
      {picked !== null && q.block.explain && <Md className="prose quiz-explain">{q.block.explain}</Md>}
      {picked !== null && (
        <div className="predict-bar">
          <button className="btn btn-primary" onClick={onNext} data-testid="session-next">{nextLabel}</button>
        </div>
      )}
    </section>
  )
}

/** One question at a time, a single attempt each — used by review and exams. */
export function QuestionSession({ questions, onAnswer, onFinish, label, persistKey }: {
  questions: Question[]
  onAnswer?: (q: Question, ok: boolean) => void
  onFinish: (answers: Answer[]) => void
  label: string
  /** Remember the position so leaving the page and coming back continues the same session. */
  persistKey?: string
}) {
  const keys = questions.map((q) => q.key)
  const saved = persistKey ? readSession(persistKey) : null
  const resumed = saved && saved.keys.join() === keys.join() ? saved : null
  const [idx, setIdx] = useState(resumed?.idx ?? 0)
  const [answers, setAnswers] = useState<Answer[]>(resumed ? resumed.oks.map((ok, i) => ({ q: questions[i], ok })) : [])
  const q = questions[idx]
  const last = idx + 1 >= questions.length
  return (
    <SingleQuestion
      key={idx}
      q={q}
      label={`${label} · вопрос ${idx + 1} из ${questions.length} · ответов ${answers.length}`}
      nextLabel={last ? 'Завершить' : 'Дальше →'}
      onAnswer={(ok) => {
        const next = [...answers, { q, ok }]
        setAnswers(next)
        onAnswer?.(q, ok)
        if (persistKey) writeSession(persistKey, last ? null : { keys, idx: idx + 1, oks: next.map((a) => a.ok) })
      }}
      onNext={() => (last ? onFinish(answers) : setIdx(idx + 1))}
    />
  )
}
