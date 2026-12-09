import { useState } from 'react'
import type { PredictBlock } from '../course/parse'
import type { RunResult } from '../py/types'
import { py } from '../py/runner'
import { Editor } from './Editor'
import { Md } from './Md'
import { useProgress, XP } from '../store/progress'
import { normalizeOutput } from '../course/interactive'
import { IconCheck, IconEye } from './icons'

export function Predict({ block, solvedKey }: { block: PredictBlock; solvedKey: string }) {
  const solved = useProgress((s) => !!s.solved[solvedKey])
  const markSolved = useProgress((s) => s.markSolved)
  const [answer, setAnswer] = useState('')
  const [attempts, setAttempts] = useState(0)
  const [verdict, setVerdict] = useState<'right' | 'wrong' | null>(null)
  const [actual, setActual] = useState<RunResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [revealed, setRevealed] = useState(false)

  const execute = async () => {
    if (actual) return actual
    setBusy(true)
    try {
      const r = await py.run(block.code)
      setActual(r)
      return r
    } finally {
      setBusy(false)
    }
  }

  const check = async () => {
    if (!answer.trim() || busy) return
    const r = await execute()
    const ok = normalizeOutput(answer) === normalizeOutput(r.output)
    const n = attempts + 1
    setAttempts(n)
    setVerdict(ok ? 'right' : 'wrong')
    if (ok) markSolved(solvedKey, n === 1 ? XP.quiz : XP.quizRetry, n === 1)
  }

  const reveal = async () => {
    await execute()
    setRevealed(true)
    if (verdict === 'wrong') setVerdict(null)
    markSolved(solvedKey, 0, false)
  }

  const done = solved || verdict === 'right'

  return (
    <section className={`quiz predict ${done ? 'is-done' : ''}`} data-testid="predict">
      <div className="block-label">
        Что выведет программа? {done && <span className="badge-done"><IconCheck /> решено</span>}
      </div>
      <div className="code static">
        <Editor value={block.code} readOnly />
      </div>
      <label className="predict-answer">
        <span>Твой ответ — точно как в консоли, каждая строка с новой строки</span>
        <textarea
          rows={Math.max(2, answer.split('\n').length)}
          value={answer}
          spellCheck={false}
          onChange={(e) => {
            setAnswer(e.target.value)
            if (verdict === 'wrong') setVerdict(null)
          }}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') check()
          }}
          data-testid="predict-input"
        />
      </label>
      <div className="predict-bar">
        <button className="btn btn-run" onClick={check} disabled={busy || !answer.trim()} data-testid="predict-check">
          <IconCheck /> {busy ? 'Запускаю…' : 'Проверить'}
        </button>
        <span className="kbd-hint">Ctrl + Enter</span>
        <span className="spacer" />
        {(attempts >= 2 || solved) && verdict !== 'right' && !revealed && (
          <button className="link-btn" onClick={reveal}>
            <IconEye /> Показать вывод
          </button>
        )}
      </div>
      {verdict === 'wrong' && <div className="quiz-retry">Не совсем. Пройди по коду строчка за строчкой и попробуй ещё раз.</div>}
      {verdict === 'right' && <div className="ex-success">Верно! Ты читаешь код как интерпретатор 🎯</div>}
      {actual && (verdict === 'right' || revealed) && (
        <div className="predict-actual">
          <div className="muted small">Настоящий вывод:</div>
          <pre>{actual.output || '(ничего не напечатано)'}</pre>
          {actual.error && <pre className="output-error">{actual.error}</pre>}
        </div>
      )}
      {done && actual && block.explain && <Md className="prose quiz-explain">{block.explain}</Md>}
    </section>
  )
}
