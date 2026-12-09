// Pure helpers for the predict / order blocks (kept out of component files for fast refresh).

/** Output comparison that forgives trailing spaces and blank lines at the edges. */
export const normalizeOutput = (s: string) =>
  s
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.trimEnd())
    .join('\n')
    .replace(/^\n+|\n+$/g, '')

/** Deterministic shuffle (same lesson → same puzzle) that never returns the solved order. */
export function shuffledOrder(lines: string[]): number[] {
  let seed = 0
  for (const ch of lines.join('\n')) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) | 0
  const rand = () => {
    seed = (Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x9e3779b9) | 0
    return ((seed >>> 0) % 100000) / 100000
  }
  const idx = lines.map((_, i) => i)
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[idx[i], idx[j]] = [idx[j], idx[i]]
  }
  const same = (o: number[]) => o.every((v, i) => lines[v] === lines[i])
  if (same(idx)) idx.push(idx.shift()!)
  return idx
}
