import { useLayoutEffect, useRef } from 'react'
import type { RunResult } from '../py/types'
import { explainError } from '../py/explain'
import { Md } from './Md'

export function Output({ live, result, status }: { live: string; result: RunResult | null; status?: string }) {
  const text = result ? result.output : live
  const running = status !== undefined
  const ref = useRef<HTMLDivElement>(null)
  const lastHeight = useRef(0)
  // While a program runs, the block never gets shorter than the previous output.
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.minHeight = running ? `${lastHeight.current}px` : ''
    if (!running) lastHeight.current = el.offsetHeight
  })
  // A silent previous run had no block, so don't add one while re-running.
  if (!text && !result?.error && (!status || result)) return null
  return (
    <div ref={ref} className={running && result ? 'output is-stale' : 'output'} aria-live="polite">
      {status && !result && !text && <div className="output-status">{status}</div>}
      {text && <pre className="output-text">{text}</pre>}
      {result?.error && <pre className="output-error">{result.error}</pre>}
      {result?.error && <ErrorHelp error={result.error} />}
      {result && !text && !result.error && <div className="output-empty">Программа ничего не вывела</div>}
    </div>
  )
}

function ErrorHelp({ error }: { error: string }) {
  const text = explainError(error)
  if (!text) return null
  return (
    <div className="output-help" data-testid="error-help">
      <span className="output-help-title">Что это значит</span>
      <Md className="prose">{text}</Md>
    </div>
  )
}
