// Copies the Pyodide runtime from node_modules into public/pyodide so the
// site serves Python itself (no CDN needed for the core interpreter).
// Extra packages (numpy, pandas, scikit-learn...) are fetched from the
// official Pyodide CDN on demand — see src/py/worker.ts.
import { cpSync, mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const src = join(root, 'node_modules', 'pyodide')
const dst = join(root, 'public', 'pyodide')
const files = [
  'pyodide.mjs',
  'pyodide.asm.mjs',
  'pyodide.asm.wasm',
  'python_stdlib.zip',
  'pyodide-lock.json',
]

const version = JSON.parse(readFileSync(join(src, 'package.json'), 'utf8')).version
mkdirSync(dst, { recursive: true })
for (const f of files) {
  if (!existsSync(join(src, f))) throw new Error(`pyodide file missing: ${f}`)
  cpSync(join(src, f), join(dst, f))
}
writeFileSync(join(dst, 'version.json'), JSON.stringify({ version }))
console.log(`pyodide ${version} → public/pyodide`)
