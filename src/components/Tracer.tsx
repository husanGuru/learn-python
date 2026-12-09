import { useEffect, useRef, useState } from 'react'
import { py } from '../py/runner'
import type { TraceResult, TraceVar } from '../py/types'

function Bars({ values }: { values: number[] }) {
  const max = Math.max(...values.map(Math.abs), 1)
  return (
    <span className="bars" aria-hidden>
      {values.map((v, i) => (
        <i key={i} style={{ height: `${Math.max(8, (Math.abs(v) / max) * 100)}%` }} title={String(v)} />
      ))}
    </span>
  )
}

function Val({ v }: { v: TraceVar }) {
  return (
    <>
      <code>{v.r}</code>
      {v.bars && <Bars values={v.bars} />}
    </>
  )
}

export function Tracer({ code, inputs, onClose }: { code: string; inputs: string[]; onClose: () => void }) {
  const [res, setRes] = useState<TraceResult | null>(null)
  const [i, setI] = useState(0)
  const [playing, setPlaying] = useState(false)
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    py.trace(code, inputs).then(setRes)
  }, [code, inputs])

  const n = res?.steps.length ?? 0
  useEffect(() => {
    if (!playing) return
    const t = setInterval(() => setI((x) => (x + 1 >= n ? (setPlaying(false), x) : x + 1)), 650)
    return () => clearInterval(t)
  }, [playing, n])

  if (!res) return <div className="tracer"><div className="output-status">Выполняю по шагам…</div></div>
  if (!n) return <div className="tracer"><pre className="output-error">{res.error ?? 'Нечего показывать'}</pre></div>

  const step = res.steps[i]
  const prev = res.steps[i - 1]
  const lines = code.split('\n')
  const last = i === n - 1

  return (
    <div className="tracer" data-testid="tracer">
      <div className="tracer-bar">
        <button className="btn btn-ghost" onClick={() => setI(0)} disabled={i === 0} aria-label="В начало">⏮</button>
        <button className="btn btn-ghost" onClick={() => setI(Math.max(0, i - 1))} disabled={i === 0} aria-label="Шаг назад">◀</button>
        <button className="btn btn-run" onClick={() => (last ? (setI(0), setPlaying(true)) : setPlaying(!playing))} data-testid="tracer-play">
          {playing ? '⏸ Пауза' : '▶ Играть'}
        </button>
        <button className="btn btn-ghost" onClick={() => setI(Math.min(n - 1, i + 1))} disabled={last} data-testid="tracer-next" aria-label="Шаг вперёд">▶|</button>
        <input type="range" min={0} max={n - 1} value={i} onChange={(e) => setI(Number(e.target.value))} aria-label="Шаг" />
        <span className="muted small">шаг {i + 1} из {n}</span>
        <span className="spacer" />
        <button className="btn btn-icon tracer-close" onClick={onClose} aria-label="Закрыть">✕</button>
      </div>
      <div className="tracer-grid">
        <ol className="tracer-code">
          {lines.map((l, k) => (
            <li key={k} className={step.line === k + 1 ? 'cur' : ''}>
              <span className="ln">{k + 1}</span>
              <code>{l || ' '}</code>
            </li>
          ))}
        </ol>
        <div className="tracer-state">
          {step.frames.map((f, fi) => {
            const before = prev?.frames.find((x) => x.name === f.name)
            const entries = Object.entries(f.vars)
            return (
              <div key={fi} className="tframe">
                <div className="tframe-name">{f.name}</div>
                {entries.length === 0 ? (
                  <div className="muted small">пока пусто</div>
                ) : (
                  <table>
                    <tbody>
                      {entries.map(([k, v]) => (
                        <tr key={k} className={before?.vars[k]?.r !== v.r ? 'chg' : ''}>
                          <th>{k}</th>
                          <td><Val v={v} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )
          })}
          {step.ret !== undefined && <div className="tret">return → <code>{step.ret}</code></div>}
          {step.out && (
            <div className="tframe">
              <div className="tframe-name">Вывод</div>
              <pre className="tout">{step.out}</pre>
            </div>
          )}
          {last && res.error && <pre className="output-error">{res.error}</pre>}
          {last && res.truncated && <div className="muted small">Показаны первые шаги — программа слишком длинная для пошагового режима.</div>}
        </div>
      </div>
    </div>
  )
}
