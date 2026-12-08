import { useCallback, useEffect, useState } from 'react'
import { Editor } from '../components/Editor'
import { Output } from '../components/Output'
import { useRun } from '../py/useRun'
import { useProgress } from '../store/progress'
import { IconPlay, IconStop } from '../components/icons'
import { py } from '../py/runner'

const DEFAULT = `# Песочница: пиши что угодно и жми Ctrl + Enter
import random

names = ["Аня", "Тимур", "Лола", "Саша"]
lucky = random.choice(names)
print(f"Сегодня везёт: {lucky}!")

for i in range(1, 6):
    print("★" * i)
`

export function Playground() {
  const saved = useProgress((s) => s.code['playground'])
  const saveCode = useProgress((s) => s.saveCode)
  const [code, setCode] = useState(saved ?? DEFAULT)
  const [inputs, setInputs] = useState('')
  const { run, stop, running, live, status, result, slow } = useRun()
  const onRun = useCallback(() => run(code, { inputs: inputs.split('\n') }), [run, code, inputs])

  useEffect(() => {
    py.warmup()
  }, [])

  return (
    <div className="page playground">
      <header className="pg-head">
        <h1>Песочница</h1>
        <p className="muted">Полноценный Python 3 в браузере. Библиотеки вроде numpy и pandas подгружаются автоматически при импорте.</p>
      </header>
      <div className="pg-grid">
        <div className="code runnable pg-editor">
          <Editor
            value={code}
            onChange={(v) => {
              setCode(v)
              saveCode('playground', v)
            }}
            onRun={onRun}
            minHeight="360px"
            errorLine={result?.errorLine}
          />
          <div className="code-bar">
            {running ? (
              <button className="btn btn-ghost" onClick={stop}>
                <IconStop /> {slow ? 'Остановить (долго выполняется)' : 'Стоп'}
              </button>
            ) : (
              <button className="btn btn-run" onClick={onRun} data-testid="run">
                <IconPlay /> Запустить
              </button>
            )}
            <span className="kbd-hint">Ctrl + Enter</span>
          </div>
        </div>
        <div className="pg-side">
          <label className="stdin">
            <span>Ввод для input()</span>
            <textarea rows={3} value={inputs} onChange={(e) => setInputs(e.target.value)} placeholder="по одному значению на строку" />
          </label>
          <div className="pg-out">
            <div className="block-label">Вывод</div>
            <Output live={live} result={result} status={running ? status : undefined} />
            {!running && !result && <div className="output-empty">Здесь появится результат</div>}
          </div>
        </div>
      </div>
    </div>
  )
}
