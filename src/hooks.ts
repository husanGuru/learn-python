import { useEffect, useState } from 'react'
import { useProgress } from './store/progress'

const mq = () => window.matchMedia('(prefers-color-scheme: dark)')

export function useResolvedTheme(): 'light' | 'dark' {
  const theme = useProgress((s) => s.theme)
  const [sysDark, setSysDark] = useState(() => mq().matches)
  useEffect(() => {
    const m = mq()
    const fn = () => setSysDark(m.matches)
    m.addEventListener('change', fn)
    return () => m.removeEventListener('change', fn)
  }, [])
  return theme === 'system' ? (sysDark ? 'dark' : 'light') : theme
}

export function useApplyTheme() {
  const t = useResolvedTheme()
  useEffect(() => {
    document.documentElement.dataset.theme = t
  }, [t])
}
