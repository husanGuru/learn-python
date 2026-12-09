import type { FlowBlock } from '../course/parse'
import { Md } from './Md'

export function Flow({ block }: { block: FlowBlock }) {
  return (
    <ol className="flow" aria-label="Схема по шагам">
      {block.steps.map((s, i) => (
        <li key={i} className="flow-step">
          <span className="flow-num">{i + 1}</span>
          <div className="flow-body">
            <strong>{s.title}</strong>
            {s.text && <Md className="prose flow-text">{s.text}</Md>}
          </div>
        </li>
      ))}
    </ol>
  )
}
