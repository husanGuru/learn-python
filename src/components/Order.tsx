import { useMemo, useRef, useState } from 'react'
import type { OrderBlock } from '../course/parse'
import { py } from '../py/runner'
import { Md } from './Md'
import { normalizeOutput, shuffledOrder } from '../course/interactive'
import { useProgress, XP } from '../store/progress'
import { IconCheck, IconReset } from './icons'

export function Order({ block, solvedKey }: { block: OrderBlock; solvedKey: string }) {
  const solved = useProgress((s) => !!s.solved[solvedKey])
  const markSolved = useProgress((s) => s.markSolved)
  const initial = useMemo(() => shuffledOrder(block.lines), [block.lines])
  const [order, setOrder] = useState(initial)
  const [attempts, setAttempts] = useState(0)
  const [verdict, setVerdict] = useState<{ ok: boolean; inPlace: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const expected = useRef<string | null>(null)
  const drag = useRef<number | null>(null)
  const [picked, setPicked] = useState<number | null>(null)
  const done = solved || verdict?.ok

  const shown = done && !verdict?.ok ? block.lines.map((_, i) => i) : order

  const move = (from: number, to: number) => {
    if (done || to < 0 || to >= order.length || from === to) return
    const next = [...order]
    const [v] = next.splice(from, 1)
    next.splice(to, 0, v)
    setOrder(next)
    setVerdict(null)
  }

  const check = async () => {
    const arranged = order.map((i) => block.lines[i])
    const inPlace = arranged.filter((l, i) => l === block.lines[i]).length
    let ok = inPlace === block.lines.length
    if (!ok) {
      // Another order may be just as correct (e.g. two independent assignments):
      // accept it if it prints exactly the same thing.
      setBusy(true)
      try {
        if (expected.current === null) {
          const r = await py.run(block.lines.join('\n'))
          expected.current = r.ok ? normalizeOutput(r.output) : ''
        }
        if (expected.current) {
          const mine = await py.run(arranged.join('\n'))
          ok = mine.ok && normalizeOutput(mine.output) === expected.current
        }
      } finally {
        setBusy(false)
      }
    }
    const n = attempts + 1
    setAttempts(n)
    setVerdict({ ok, inPlace })
    if (ok) markSolved(solvedKey, n === 1 ? XP.order : XP.orderRetry, n === 1)
  }

  return (
    <section className={`exercise order ${done ? 'is-done' : ''}`} data-testid="order">
      <header className="ex-head">
        <div className="block-label">
          Собери программу {done && <span className="badge-done"><IconCheck /> решено</span>}
        </div>
        <h3>{block.title}</h3>
      </header>
      {block.prompt && <Md>{block.prompt}</Md>}
      <ol className="order-list" aria-label="Строки программы — расставь по порядку">
        {shown.map((li, pos) => (
          <li
            key={li}
            className={`order-line ${done ? 'ok' : ''} ${picked === pos ? 'picked' : ''}`}
            onClick={(e) => {
              if (done || (e.target as HTMLElement).closest('button')) return
              if (picked === null) setPicked(pos)
              else {
                move(picked, pos)
                setPicked(null)
              }
            }}
            draggable={!done}
            onDragStart={() => (drag.current = pos)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (drag.current !== null) move(drag.current, pos)
              drag.current = null
            }}
          >
            <span className="order-num">{pos + 1}</span>
            <code>{block.lines[li]}</code>
            {!done && (
              <span className="order-btns">
                <button className="btn btn-icon" aria-label="Выше" disabled={pos === 0} onClick={() => move(pos, pos - 1)}>
                  ↑
                </button>
                <button className="btn btn-icon" aria-label="Ниже" disabled={pos === order.length - 1} onClick={() => move(pos, pos + 1)}>
                  ↓
                </button>
              </span>
            )}
          </li>
        ))}
      </ol>
      {!done && (
        <div className="predict-bar">
          <button className="btn btn-run" onClick={check} disabled={busy} data-testid="order-check">
            <IconCheck /> {busy ? 'Проверяю…' : 'Проверить'}
          </button>
          <span className="kbd-hint">Перетаскивай строки или жми ↑ ↓</span>
          <span className="touch-hint muted small">{picked === null ? 'Тапни строку, потом место, куда её поставить' : 'Теперь тапни, куда поставить строку'}</span>
          <span className="spacer" />
          {order !== initial && (
            <button className="btn btn-icon" title="Перемешать заново" onClick={() => (setOrder(initial), setVerdict(null))}>
              <IconReset />
            </button>
          )}
        </div>
      )}
      {verdict && !verdict.ok && (
        <div className="quiz-retry">
          Пока не так: на своём месте {verdict.inPlace} из {block.lines.length} строк. Подумай, что должно случиться раньше.
        </div>
      )}
      {verdict?.ok && <div className="ex-success">Собрано! Программа работает 🧩</div>}
      {!done && attempts >= 3 && (
        <button className="link-btn" onClick={() => (setOrder(block.lines.map((_, i) => i)), markSolved(solvedKey, 0, false))}>
          Показать правильный порядок
        </button>
      )}
      {done && block.explain && <Md className="prose quiz-explain">{block.explain}</Md>}
    </section>
  )
}
