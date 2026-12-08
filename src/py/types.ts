export interface TestResult {
  ok: boolean
  label: string
  detail?: string
}

export interface RunResult {
  ok: boolean
  error: string | null
  errorLine: number | null
  tests: TestResult[]
  output: string
}

export type WorkerIn =
  | { type: 'init'; indexURL: string; packageBaseUrl: string }
  | { type: 'run'; id: number; code: string; tests?: string; inputs?: string[] }

export type WorkerOut =
  | { type: 'ready' }
  | { type: 'init-error'; error: string }
  | { type: 'stdout'; id: number; text: string }
  | { type: 'status'; id: number; text: string }
  | { type: 'result'; id: number; result: RunResult }
