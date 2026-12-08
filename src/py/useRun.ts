import { useCallback, useRef, useState } from 'react'
import { py, usePyStatus } from './runner'
import type { RunResult } from './types'
import { useProgress } from '../store/progress'

/** Shared run state for any code editor: live output, result, stop. */
export function useRun() {
  const [running, setRunning] = useState(false)
  const [live, setLive] = useState('')
  const [status, setStatus] = useState<string>()
  const [result, setResult] = useState<RunResult | null>(null)
  const [slow, setSlow] = useState(false)
  const countRun = useProgress((s) => s.countRun)
  const busy = useRef(false)

  const run = useCallback(
    async (code: string, opts: { tests?: string; inputs?: string[] } = {}) => {
      if (busy.current) return null
      busy.current = true
      setRunning(true)
      // The previous result stays on screen until the new run has something to
      // show, otherwise the page below collapses and jumps back.
      setLive('')
      setSlow(false)
      const pyStatus = usePyStatus.getState().status
      setStatus(pyStatus === 'ready' || pyStatus === 'running' ? 'Выполняю…' : 'Загружаю Python… (первый раз ~5 сек)')
      const slowTimer = setTimeout(() => setSlow(true), 6000)
      try {
        const r = await py.run(code, {
          ...opts,
          onStdout: (t) => {
            setResult(null)
            setLive((s) => s + t)
          },
          onStatus: (t) => setStatus(t.replace(/^Loading /, 'Загружаю ').replace(/^Loaded /, 'Загружено: ')),
        })
        setResult(r)
        countRun()
        return r
      } finally {
        clearTimeout(slowTimer)
        busy.current = false
        setRunning(false)
        setStatus(undefined)
        setSlow(false)
      }
    },
    [countRun],
  )

  const stop = useCallback(() => py.stop(), [])
  const clear = useCallback(() => {
    setResult(null)
    setLive('')
  }, [])

  return { run, stop, clear, running, live, status, result, slow }
}
