import { NavLink, Link, Outlet, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import { useProgress, levelOf, today } from '../store/progress'
import { usePyStatus } from '../py/runner'
import { Toasts } from './Toasts'
import { IconFlame, IconMonitor, IconMoon, IconSun } from './icons'
import { useApplyTheme } from '../hooks'

const themeOrder = ['system', 'light', 'dark'] as const

export function Layout() {
  useApplyTheme()
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-inner">
          <Link to="/" className="brand" aria-label="На главную">
            <span className="brand-mark">py</span>
            <span className="brand-name">learn</span>
          </Link>
          <nav className="nav">
            <NavLink to="/" end>Курс</NavLink>
            <NavLink to="/review">Повторение</NavLink>
            <NavLink to="/projects" className="nav-wide">Проекты</NavLink>
            <NavLink to="/playground" className="nav-wide">Песочница</NavLink>
            <NavLink to="/me">Профиль</NavLink>
          </nav>
          <span className="spacer" />
          <Link to="/search" className="btn btn-icon" aria-label="Поиск по курсу" title="Поиск по курсу" data-testid="search-link">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          </Link>
          <Stats />
          <ThemeButton />
        </div>
      </header>
      <main className="main">
        <Outlet />
      </main>
      <footer className="footer">
        <span>Python работает прямо в браузере. Прогресс хранится только у тебя на устройстве.</span>
        <PyDot />
      </footer>
      <Toasts />
    </div>
  )
}

function Stats() {
  const xp = useProgress((s) => s.xp)
  const streak = useProgress((s) => s.streak)
  const lastActive = useProgress((s) => s.lastActive)
  const { level, pct } = levelOf(xp)
  // streak is "alive" if you practiced today or yesterday
  const alive = lastActive && (lastActive === today() || Date.parse(today()) - Date.parse(lastActive) <= 86400000)
  return (
    <Link to="/me" className="stats" title="Твой прогресс">
      <span className={`stat-streak ${alive && streak ? 'on' : ''}`} title="Дней подряд">
        <IconFlame /> {alive ? streak : 0}
      </span>
      <span className="stat-level" title={`${xp} XP`}>
        <span className="lvl">Ур. {level}</span>
        <span className="xpbar"><span style={{ width: `${Math.round(pct * 100)}%` }} /></span>
      </span>
    </Link>
  )
}

function ThemeButton() {
  const theme = useProgress((s) => s.theme)
  const setTheme = useProgress((s) => s.setTheme)
  const next = themeOrder[(themeOrder.indexOf(theme) + 1) % themeOrder.length]
  const label = { system: 'Тема: как в системе', light: 'Тема: светлая', dark: 'Тема: тёмная' }[theme]
  return (
    <button className="btn btn-icon" onClick={() => setTheme(next)} title={label} aria-label={label}>
      {theme === 'system' ? <IconMonitor /> : theme === 'light' ? <IconSun /> : <IconMoon />}
    </button>
  )
}

function PyDot() {
  const { status, error } = usePyStatus()
  const text = {
    idle: 'Python загрузится при первом запуске',
    loading: 'Python загружается…',
    ready: 'Python готов',
    running: 'Python выполняет код',
    error: `Ошибка загрузки Python: ${error}`,
  }[status]
  return (
    <span className={`py-dot ${status}`} data-testid="py-status" data-status={status}>
      <i /> {text}
    </span>
  )
}
