import { useCallback, useState } from 'react'
import { Editor } from './Editor'
import { Output } from './Output'
import { useRun } from '../py/useRun'
import type { CodeBlock } from '../course/parse'
import { IconPlay, IconReset, IconStop } from './icons'
import { Tracer } from './Tracer'

export function CodeRunner({ block }: { block: CodeBlock }) {
  const [code, setCode] = useState(block.code)
  const needsInput = /\binput\s*\(/.test(code)
  const [inputs, setInputs] = useState((block.inputs ?? []).join('\n'))
  const { run, stop, running, live, status, result, slow } = useRun()
  const [trace, setTrace] = useState<{ code: string; inputs: string[] } | null>(null)

  const onRun = useCallback(
    () => run(code, { inputs: needsInput ? inputs.split('\n') : [] }),
    [run, code, inputs, needsInput],
  )

  if (block.mode === 'static')
    return (
      <div className="code static">
        <Editor value={block.code} readOnly />
      </div>
    )

  const changed = code !== block.code
  return (
    <div className="code runnable">
      <Editor value={code} onChange={setCode} onRun={onRun} errorLine={result?.errorLine} />
      {needsInput && (
        <label className="stdin">
          <span>Ввод</span>
          <textarea
            rows={Math.max(1, inputs.split('\n').length)}
            value={inputs}
            placeholder="значение для каждого input() — по одному на строку"
            onChange={(e) => setInputs(e.target.value)}
          />
        </label>
      )}
      <div className="code-bar">
        {running ? (
          <button className="btn btn-ghost" onClick={stop} data-testid="stop">
            <IconStop /> {slow ? 'Остановить (долго выполняется)' : 'Стоп'}
          </button>
        ) : (
          <button className="btn btn-run" onClick={onRun} data-testid="run">
            <IconPlay /> Запустить
          </button>
        )}
        <span className="kbd-hint">Ctrl + Enter</span>
        {!running && (
          <button className="btn btn-ghost" onClick={() => setTrace({ code, inputs: needsInput ? inputs.split('\n') : [] })} data-testid="trace-open">
            По шагам
          </button>
        )}
        <span className="spacer" />
        {changed && (
          <button className="btn btn-icon" title="Вернуть исходный код" onClick={() => setCode(block.code)}>
            <IconReset />
          </button>
        )}
      </div>
      <Output live={live} result={result} status={running ? status : undefined} />
      {trace && <Tracer key={trace.code} code={trace.code} inputs={trace.inputs} onClose={() => setTrace(null)} />}
    </div>
  )
}
