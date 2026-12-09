import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const pyodideVersion = JSON.parse(readFileSync('node_modules/pyodide/package.json', 'utf8')).version

// import.meta.glob skips dotfiles (.github, .gitignore…), but project zips need them.
function walk(dir: string, out: string[] = []) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f)
    statSync(p).isDirectory() ? walk(p, out) : out.push(p)
  }
  return out
}
const projectDotfiles = () => ({
  name: 'project-dotfiles',
  resolveId: (id: string) => (id === 'virtual:project-dotfiles' ? '\0' + id : undefined),
  load(id: string) {
    if (id !== '\0virtual:project-dotfiles') return
    const files: Record<string, string> = {}
    for (const p of walk('projects')) {
      if (p.split(/[\\/]/).some((seg) => seg.startsWith('.') && seg !== '.')) files[p.replace(/\\/g, '/')] = readFileSync(p, 'utf8')
    }
    return `export default ${JSON.stringify(files)}`
  },
})

// GitHub Pages serves the site from /<repo-name>/.
// Override with BASE=/ for Cloudflare Pages / Netlify / custom domain.
export default defineConfig({
  base: process.env.BASE ?? '/learn-python/',
  plugins: [react(), projectDotfiles()],
  worker: { format: 'es' },
  define: { __PYODIDE_VERSION__: JSON.stringify(pyodideVersion) },
})
