/// <reference lib="webworker" />
import harness from './harness.py?raw'
import type { WorkerIn, WorkerOut, RunResult, TraceResult } from './types'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let py: any = null
let ready: Promise<void> | null = null

const post = (m: WorkerOut) => (self as unknown as Worker).postMessage(m)

async function init(indexURL: string, packageBaseUrl: string) {
  const mod = await import(/* @vite-ignore */ indexURL + 'pyodide.mjs')
  py = await mod.loadPyodide({ indexURL, packageBaseUrl })
  py.runPython(harness)
}

let currentId = 0

self.onmessage = async (e: MessageEvent<WorkerIn>) => {
  const msg = e.data
  if (msg.type === 'init') {
    ready = init(msg.indexURL, msg.packageBaseUrl)
    try {
      await ready
      post({ type: 'ready' })
    } catch (err) {
      post({ type: 'init-error', error: String(err) })
    }
    return
  }
  if (msg.type === 'trace') {
    await ready
    const empty = (error: string): TraceResult => ({ steps: [], error, truncated: false })
    try {
      await py.loadPackagesFromImports(msg.code)
      const trace = py.globals.get('__lp_trace')
      const inputs = py.toPy(msg.inputs ?? [])
      const raw: string = trace(msg.code, inputs)
      inputs.destroy()
      trace.destroy()
      post({ type: 'trace-result', id: msg.id, result: JSON.parse(raw) as TraceResult })
    } catch (err) {
      post({ type: 'trace-result', id: msg.id, result: empty(String(err)) })
    }
    return
  }
  if (msg.type === 'run') {
    await ready
    currentId = msg.id
    const id = msg.id
    py.setStdout({ batched: (text: string) => id === currentId && post({ type: 'stdout', id, text: text + '\n' }) })
    py.setStderr({ batched: (text: string) => id === currentId && post({ type: 'stdout', id, text: text + '\n' }) })
    try {
      const source = msg.code + '\n' + (msg.tests ?? '')
      await py.loadPackagesFromImports(source, {
        messageCallback: (m: string) => post({ type: 'status', id, text: m }),
        errorCallback: (m: string) => post({ type: 'status', id, text: m }),
      })
      const run = py.globals.get('__lp_run')
      const inputs = py.toPy(msg.inputs ?? [])
      const raw: string = run(msg.code, msg.tests ?? '', inputs)
      inputs.destroy()
      run.destroy()
      const result = JSON.parse(raw) as RunResult
      post({ type: 'result', id, result })
    } catch (err) {
      post({
        type: 'result',
        id,
        result: { ok: false, error: String(err), errorLine: null, tests: [], output: '' },
      })
    }
  }
}
