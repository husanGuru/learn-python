import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Question } from '../course/questions'
import { shuffle } from '../course/questions'
import { Md } from './Md'
import { IconCheck, IconX } from './icons'

export interface Answer { q: Question; ok: boolean }

/** One question, a single attempt; `onNext` appears after answering. */
export function SingleQuestion({ q, label, onAnswer, onNext, nextLabel }: {
  q: Question
  label: React.ReactNode
  onAnswer: (ok: boolean) => void
  onNext: () => void
  nextLabel: string
}) {
  const [picked, setPicked] = useState<number | null>(null)
  const options = useMemo(() => shuffle(q.block.options), [q])
  const pick = (i: number) => {
    if (picked !== null) return
    setPicked(i)
    onAnswer(options[i].correct)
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
export function QuestionSession({ questions, onAnswer, onFinish, label }: {
  questions: Question[]
  onAnswer?: (q: Question, ok: boolean) => void
  onFinish: (answers: Answer[]) => void
  label: string
}) {
  const [idx, setIdx] = useState(0)
  const [answers, setAnswers] = useState<Answer[]>([])
  const q = questions[idx]
  const last = idx + 1 >= questions.length
  return (
    <SingleQuestion
      key={idx}
      q={q}
      label={`${label} · ${idx + 1} из ${questions.length}`}
      nextLabel={last ? 'Завершить' : 'Дальше →'}
      onAnswer={(ok) => {
        setAnswers((a) => [...a, { q, ok }])
        onAnswer?.(q, ok)
      }}
      onNext={() => (last ? onFinish(answers) : setIdx(idx + 1))}
    />
  )
}
