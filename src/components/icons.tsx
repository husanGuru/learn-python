const s = { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }

export const IconPlay = () => (
  <svg {...s} fill="currentColor" stroke="none"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5Z" /></svg>
)
export const IconStop = () => (
  <svg {...s} fill="currentColor" stroke="none"><rect x="6" y="6" width="12" height="12" rx="2" /></svg>
)
export const IconReset = () => (
  <svg {...s}><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>
)
export const IconCheck = () => (
  <svg {...s}><path d="M20 6 9 17l-5-5" /></svg>
)
export const IconX = () => (
  <svg {...s}><path d="M18 6 6 18M6 6l12 12" /></svg>
)
export const IconBulb = () => (
  <svg {...s}><path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.2 1 2V17h6v-.3c0-.8.4-1.5 1-2A7 7 0 0 0 12 2Z" /></svg>
)
export const IconEye = () => (
  <svg {...s}><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></svg>
)
export const IconArrowRight = () => (
  <svg {...s}><path d="M5 12h14M13 6l6 6-6 6" /></svg>
)
export const IconArrowLeft = () => (
  <svg {...s}><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
)
export const IconSun = () => (
  <svg {...s}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
)
export const IconMoon = () => (
  <svg {...s}><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" /></svg>
)
export const IconMonitor = () => (
  <svg {...s}><rect x="2" y="4" width="20" height="13" rx="2" /><path d="M8 21h8M12 17v4" /></svg>
)
export const IconLock = () => (
  <svg {...s}><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
)
export const IconFlame = () => (
  <svg {...s} fill="currentColor" stroke="none"><path d="M12 2c1 3.5-1.5 5.5-1.5 8 0 1.4 1 2.5 2.3 2.5 1.6 0 2.4-1.3 2.2-3.3C17.8 11 19 13.6 19 15.5 19 19.1 15.9 22 12 22s-7-2.9-7-6.5C5 10 10.5 7.5 12 2Z" /></svg>
)
export const IconMenu = () => (
  <svg {...s}><path d="M4 6h16M4 12h16M4 18h16" /></svg>
)
