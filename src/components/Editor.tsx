import CodeMirror, { keymap, EditorView } from '@uiw/react-codemirror'
import { python } from '@codemirror/lang-python'
import { githubLight, githubDark } from '@uiw/codemirror-theme-github'
import { Prec } from '@codemirror/state'
import { useMemo } from 'react'
import { useResolvedTheme } from '../hooks'

interface Props {
  value: string
  onChange?: (v: string) => void
  onRun?: () => void
  readOnly?: boolean
  minHeight?: string
  errorLine?: number | null
}

const base = EditorView.theme({
  '&': { fontSize: '14px', backgroundColor: 'transparent' },
  '.cm-content': { fontFamily: 'var(--font-mono)', padding: '12px 0' },
  '.cm-gutters': { backgroundColor: 'transparent', border: 'none', color: 'var(--ink-3)' },
  '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: 'transparent' },
  '&.cm-focused .cm-activeLine': { backgroundColor: 'var(--hover)' },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': { lineHeight: '1.6' },
})

export function Editor({ value, onChange, onRun, readOnly, minHeight, errorLine }: Props) {
  const theme = useResolvedTheme()
  const extensions = useMemo(() => {
    const ext = [python(), base, EditorView.lineWrapping]
    if (onRun)
      ext.push(
        Prec.highest(
          keymap.of([
            { key: 'Mod-Enter', run: () => (onRun(), true) },
            { key: 'Shift-Enter', run: () => (onRun(), true) },
          ]),
        ),
      )
    if (errorLine)
      ext.push(
        EditorView.theme({
          [`.cm-line:nth-child(${errorLine})`]: { backgroundColor: 'var(--err-bg)' },
        }),
      )
    return ext
  }, [onRun, errorLine])

  return (
    <CodeMirror
      value={value}
      onChange={onChange}
      readOnly={readOnly}
      editable={!readOnly}
      theme={theme === 'dark' ? githubDark : githubLight}
      extensions={extensions}
      minHeight={minHeight}
      basicSetup={{
        lineNumbers: !readOnly,
        foldGutter: false,
        highlightActiveLine: !readOnly,
        highlightActiveLineGutter: false,
        autocompletion: !readOnly,
        indentOnInput: true,
        tabSize: 4,
      }}
      indentWithTab
    />
  )
}
