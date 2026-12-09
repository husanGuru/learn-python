import { useCallback, useState } from 'react'
import type { ExerciseBlock } from '../course/parse'
import { Editor } from './Editor'
import { Output } from './Output'
import { Md } from './Md'
import type { RunResult } from '../py/types'
import { useRun } from '../py/useRun'
import { useProgress, XP } from '../store/progress'
import { IconBulb, IconCheck, IconEye, IconPlay, IconReset, IconStop, IconX } from './icons'

export function Exercise({ block, solvedKey }: { block: ExerciseBlock; solvedKey: string }) {
  const saved = useProgress((s) => s.code[solvedKey])
  const solved = useProgress((s) => !!s.solved[solvedKey])
  const saveCode = useProgress((s) => s.saveCode)
  const markSolved = useProgress((s) => s.markSolved)
  const [code, setCode] = useState(saved ?? block.starter)
  const [attempts, setAttempts] = useState(0)
  const [hint, setHint] = useState(false)
  const [showSolution, setShowSolution] = useState(false)
  const [tests, setTests] = useState<RunResult['tests']>([])
  const { run, stop, running, live, status, result, slow } = useRun()

  const update = (v: string) => {
    setCode(v)
    saveCode(solvedKey, v)
  }

  const check = useCallback(async () => {
    const r = await run(code, { tests: block.tests })
    if (!r) return
    setTests(r.tests)
    setAttempts((a) => a + 1)
    const pass = r.ok && r.tests.length > 0 && r.tests.every((t) => t.ok)
    if (pass) markSolved(solvedKey, XP.exercise)
  }, [run, code, block.tests, markSolved, solvedKey])

  const justRun = useCallback(() => {
    setTests([])
    run(code)
  }, [run, code])

  const passed = tests.length > 0 && tests.every((t) => t.ok)

  return (
    <section className={`exercise ${solved ? 'is-done' : ''}`} data-testid="exercise">
      <header className="ex-head">
        <div className="block-label">{block.bug ? 'Найди баг' : 'Задача'} {solved && <span className="badge-done"><IconCheck /> решено</span>}</div>
        <h3>{block.title}</h3>
      </header>
      <Md>{block.prompt}</Md>
      <div className="code runnable">
        <Editor value={code} onChange={update} onRun={check} errorLine={result?.errorLine} minHeight="96px" />
        <div className="code-bar">
          {running ? (
            <button className="btn btn-ghost" onClick={stop}>
              <IconStop /> {slow ? 'Остановить (долго выполняется)' : 'Стоп'}
            </button>
          ) : (
            <>
              <button className="btn btn-run" onClick={check} data-testid="check">
                <IconCheck /> Проверить
              </button>
              <button className="btn btn-ghost" onClick={justRun}>
                <IconPlay /> Запустить
              </button>
            </>
          )}
          <span className="kbd-hint">Ctrl + Enter — проверить</span>
          <span className="spacer" />
          {code !== block.starter && (
            <button className="btn btn-icon" title="Начать заново" onClick={() => update(block.starter)}>
              <IconReset />
            </button>
          )}
        </div>
        <Output live={live} result={result} status={running ? status : undefined} />
      </div>

      {tests.length > 0 && (
        <ul className={`tests ${passed ? 'pass' : 'fail'}`} data-testid="tests">
          {tests.map((t, i) => (
            <li key={i} className={t.ok ? 'ok' : 'bad'}>
              <span className="t-icon">{t.ok ? <IconCheck /> : <IconX />}</span>
              <span>
                {t.label}
                {t.detail && <small>{t.detail}</small>}
              </span>
            </li>
          ))}
        </ul>
      )}
      {passed && <div className="ex-success">Отлично, все проверки пройдены 🎉</div>}

      <div className="ex-help">
        {block.hint && (
          <button className="link-btn" onClick={() => setHint((h) => !h)}>
            <IconBulb /> {hint ? 'Скрыть подсказку' : 'Подсказка'}
          </button>
        )}
        {block.solution && (attempts >= 2 || solved) && (
          <button className="link-btn" onClick={() => setShowSolution((v) => !v)}>
            <IconEye /> {showSolution ? 'Скрыть решение' : 'Показать решение'}
          </button>
        )}
      </div>
      {hint && block.hint && <Md className="prose hint">{block.hint}</Md>}
      {showSolution && (
        <div className="code static solution">
          <Editor value={block.solution} readOnly />
        </div>
      )}
    </section>
  )
}
