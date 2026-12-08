import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'

const pyodideVersion = JSON.parse(readFileSync('node_modules/pyodide/package.json', 'utf8')).version

// GitHub Pages serves the site from /<repo-name>/.
// Override with BASE=/ for Cloudflare Pages / Netlify / custom domain.
export default defineConfig({
  base: process.env.BASE ?? '/learn-python/',
  plugins: [react()],
  worker: { format: 'es' },
  define: { __PYODIDE_VERSION__: JSON.stringify(pyodideVersion) },
})
