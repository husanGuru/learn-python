import { create } from 'zustand'

export interface Toast {
  id: number
  icon: string
  title: string
  text?: string
  kind?: 'info' | 'achievement' | 'level'
}

export const useToasts = create<{ items: Toast[] }>(() => ({ items: [] }))

let seq = 0
export function toast(t: Omit<Toast, 'id'>) {
  const id = ++seq
  useToasts.setState((s) => ({ items: [...s.items, { ...t, id }].slice(-4) }))
  setTimeout(() => useToasts.setState((s) => ({ items: s.items.filter((x) => x.id !== id) })), 4200)
}
