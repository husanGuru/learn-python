import { create } from 'zustand'
import type { RunResult, TraceResult, WorkerOut } from './types'

export type PyStatus = 'idle' | 'loading' | 'ready' | 'running' | 'error'

export const usePyStatus = create<{ status: PyStatus; error?: string }>(() => ({ status: 'idle' }))

const BASE = import.meta.env.BASE_URL
const PYODIDE_VERSION = __PYODIDE_VERSION__

interface Pending {
  resolve: (r: RunResult) => void
  onStdout?: (t: string) => void
  onStatus?: (t: string) => void
}

class PyRunner {
  private worker: Worker | null = null
  private readyPromise: Promise<void> | null = null
  private seq = 0
  private pending = new Map<number, Pending>()
  private traces = new Map<number, (r: TraceResult) => void>()

  /** Start loading Python in the background (idempotent). */
  warmup() {
    if (this.readyPromise) return this.readyPromise
    usePyStatus.setState({ status: 'loading', error: undefined })
    const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    this.worker = worker
    this.readyPromise = new Promise<void>((resolve, reject) => {
      worker.onmessage = (e: MessageEvent<WorkerOut>) => {
        const m = e.data
        if (m.type === 'ready') {
          usePyStatus.setState({ status: 'ready' })
          resolve()
        } else if (m.type === 'init-error') {
          usePyStatus.setState({ status: 'error', error: m.error })
          reject(new Error(m.error))
        } else if (m.type === 'stdout') {
          this.pending.get(m.id)?.onStdout?.(m.text)
        } else if (m.type === 'status') {
          this.pending.get(m.id)?.onStatus?.(m.text)
        } else if (m.type === 'trace-result') {
          this.traces.get(m.id)?.(m.result)
          this.traces.delete(m.id)
        } else if (m.type === 'result') {
          const p = this.pending.get(m.id)
          this.pending.delete(m.id)
          if (this.pending.size === 0) usePyStatus.setState({ status: 'ready' })
          p?.resolve(m.result)
        }
      }
      worker.onerror = (e) => {
        usePyStatus.setState({ status: 'error', error: e.message })
        reject(new Error(e.message))
      }
    })
    const indexURL = new URL(BASE + 'pyodide/', location.href).href
    worker.postMessage({
      type: 'init',
      indexURL,
      packageBaseUrl: `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`,
    })
    return this.readyPromise
  }

  async run(
    code: string,
    opts: { tests?: string; inputs?: string[]; onStdout?: (t: string) => void; onStatus?: (t: string) => void } = {},
  ): Promise<RunResult> {
    const id = ++this.seq
    return new Promise<RunResult>((resolve) => {
      // Registered before warmup so stop() can cancel a run that is still
      // waiting for Python to load.
      this.pending.set(id, { resolve, onStdout: opts.onStdout, onStatus: opts.onStatus })
      this.warmup()
        .then(() => {
          if (!this.pending.has(id) || !this.worker) return
          usePyStatus.setState({ status: 'running' })
          this.worker.postMessage({ type: 'run', id, code, tests: opts.tests, inputs: opts.inputs })
        })
        .catch((err: Error) => {
          this.pending.delete(id)
          resolve({ ok: false, error: `Не удалось загрузить Python: ${err.message}`, errorLine: null, tests: [], output: '' })
        })
    })
  }

  /** Record every executed line with a snapshot of variables (the «По шагам» view). */
  async trace(code: string, inputs: string[] = []): Promise<TraceResult> {
    const id = ++this.seq
    return new Promise<TraceResult>((resolve) => {
      this.traces.set(id, resolve)
      this.warmup()
        .then(() => {
          if (!this.traces.has(id) || !this.worker) return
          this.worker.postMessage({ type: 'trace', id, code, inputs })
        })
        .catch((err: Error) => {
          this.traces.delete(id)
          resolve({ steps: [], error: `Не удалось загрузить Python: ${err.message}`, truncated: false })
        })
    })
  }

  /** Kill a runaway program (infinite loop) and boot a fresh interpreter. */
  stop() {
    this.worker?.terminate()
    for (const p of this.pending.values()) {
      p.resolve({
        ok: false,
        error: 'Выполнение остановлено. Возможно, в коде бесконечный цикл?',
        errorLine: null,
        tests: [],
        output: '',
      })
    }
    this.pending.clear()
    for (const t of this.traces.values()) t({ steps: [], error: 'Выполнение остановлено.', truncated: false })
    this.traces.clear()
    this.worker = null
    this.readyPromise = null
    this.warmup()
  }
}

export const py = new PyRunner()
