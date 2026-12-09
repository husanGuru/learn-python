/// <reference types="vite/client" />
declare const __PYODIDE_VERSION__: string
declare module '*.py?raw' {
  const src: string
  export default src
}

declare module 'virtual:project-dotfiles' {
  const files: Record<string, string>
  export default files
}
