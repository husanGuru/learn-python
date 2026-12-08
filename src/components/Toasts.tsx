import { useToasts } from '../store/toasts'

export function Toasts() {
  const items = useToasts((s) => s.items)
  return (
    <div className="toasts" role="status">
      {items.map((t) => (
        <div key={t.id} className={`toast ${t.kind ?? ''}`}>
          <span className="toast-icon">{t.icon}</span>
          <div>
            <strong>{t.title}</strong>
            {t.text && <p>{t.text}</p>}
          </div>
        </div>
      ))}
    </div>
  )
}
