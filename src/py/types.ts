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

export interface TraceVar { r: string; t: string; bars?: number[] }
export interface TraceFrame { name: string; vars: Record<string, TraceVar> }
export interface TraceStep { line: number | null; event: string; frames: TraceFrame[]; out: string; ret?: string }
export interface TraceResult { steps: TraceStep[]; error: string | null; truncated: boolean }

export type WorkerIn =
  | { type: 'init'; indexURL: string; packageBaseUrl: string }
  | { type: 'run'; id: number; code: string; tests?: string; inputs?: string[] }
  | { type: 'trace'; id: number; code: string; inputs?: string[] }

export type WorkerOut =
  | { type: 'ready' }
  | { type: 'init-error'; error: string }
  | { type: 'stdout'; id: number; text: string }
  | { type: 'status'; id: number; text: string }
  | { type: 'result'; id: number; result: RunResult }
  | { type: 'trace-result'; id: number; result: TraceResult }
