import { useMemo, useState } from 'react'
import type { QuizBlock } from '../course/parse'
import { Md } from './Md'
import { useProgress, XP } from '../store/progress'
import { IconCheck, IconX } from './icons'

export function Quiz({ block, solvedKey }: { block: QuizBlock; solvedKey: string }) {
  const solved = useProgress((s) => !!s.solved[solvedKey])
  const markSolved = useProgress((s) => s.markSolved)
  const [picked, setPicked] = useState<number[]>([])
  const correctIdx = useMemo(() => block.options.findIndex((o) => o.correct), [block])
  const done = solved || picked.includes(correctIdx)

  const pick = (i: number) => {
    if (done || picked.includes(i)) return
    const next = [...picked, i]
    setPicked(next)
    if (i === correctIdx) {
      const first = next.length === 1
      markSolved(solvedKey, first ? XP.quiz : XP.quizRetry, first)
    }
  }

  return (
    <section className={`quiz ${done ? 'is-done' : ''}`} data-testid="quiz">
      <div className="block-label">Вопрос</div>
      <Md className="prose quiz-q">{block.question}</Md>
      <div className="quiz-options">
        {block.options.map((o, i) => {
          const state = (done && i === correctIdx) ? 'right' : picked.includes(i) ? 'wrong' : ''
          return (
            <button key={i} className={`quiz-opt ${state}`} onClick={() => pick(i)} disabled={done && i !== correctIdx && !picked.includes(i)}>
              <span className="quiz-mark">
                {state === 'right' ? <IconCheck /> : state === 'wrong' ? <IconX /> : String.fromCharCode(65 + i)}
              </span>
              <Md className="quiz-text">{o.text}</Md>
            </button>
          )
        })}
      </div>
      {done && block.explain && <Md className="prose quiz-explain">{block.explain}</Md>}
      {!done && picked.length > 0 && <div className="quiz-retry">Не совсем. Попробуй ещё раз.</div>}
    </section>
  )
}
