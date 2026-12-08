import type { RunResult } from '../py/types'

export function Output({ live, result, status }: { live: string; result: RunResult | null; status?: string }) {
  const text = result ? result.output : live
  if (!text && !result?.error && !status) return null
  return (
    <div className="output" aria-live="polite">
      {status && !result && <div className="output-status">{status}</div>}
      {text && <pre className="output-text">{text}</pre>}
      {result?.error && <pre className="output-error">{result.error}</pre>}
      {result && !text && !result.error && <div className="output-empty">Программа ничего не вывела</div>}
    </div>
  )
}
