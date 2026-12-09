import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { importFromLink } from '../store/progress'
import { toast } from '../store/toasts'

export function ImportLink() {
  const { data = '' } = useParams()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  return (
    <div className="page narrow">
      <h1>Перенос прогресса</h1>
      <p className="muted">
        По этой ссылке передан прогресс с другого устройства: XP, пройденные уроки, достижения, повторение и экзамены. Текущий
        прогресс в этом браузере будет заменён.
      </p>
      {error && <p className="quiz-retry">{error}</p>}
      <div className="settings">
        <button
          className="btn btn-primary"
          disabled={busy}
          data-testid="import-link"
          onClick={async () => {
            setBusy(true)
            const err = await importFromLink(data)
            setBusy(false)
            if (err) return setError(err)
            toast({ icon: '📥', title: 'Прогресс перенесён', text: 'С возвращением!' })
            navigate('/me', { replace: true })
          }}
        >
          Загрузить прогресс
        </button>
        <Link to="/" className="btn btn-ghost">Отмена</Link>
      </div>
    </div>
  )
}
