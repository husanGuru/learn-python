import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { search, type Hit } from '../course/search'

function Mark({ text, terms }: { text: string; terms: string[] }) {
  if (!terms.length) return <>{text}</>
  const re = new RegExp(`(${terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi')
  return <>{text.split(re).map((p, i) => (i % 2 ? <mark key={i}>{p}</mark> : p))}</>
}

export function Search() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const [hits, setHits] = useState<Hit[] | null>(null)
  const terms = q.split(/\s+/).filter((t) => t.length > 1)

  useEffect(() => {
    let alive = true
    const t = setTimeout(() => search(q).then((h) => alive && setHits(h)), 150)
    return () => {
      alive = false
      clearTimeout(t)
    }
  }, [q])

  return (
    <div className="page narrow search">
      <h1>Поиск по курсу</h1>
      <input
        className="search-input"
        type="search"
        autoFocus
        placeholder="Например: словарь, декоратор, JOIN, f-строка…"
        value={q}
        onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })}
        data-testid="search-input"
      />
      {terms.length > 0 && hits && (
        <p className="muted small">{hits.length ? `Найдено уроков: ${hits.length}` : 'Ничего не нашлось — попробуй другое слово.'}</p>
      )}
      <ul className="search-results">
        {terms.length > 0 &&
          hits?.map((h) => (
            <li key={h.id}>
              <Link to={`/t/${h.id}`} data-testid="search-hit">
                <strong><Mark text={h.title} terms={terms} /></strong>
                <span className="muted small">{h.where}</span>
                <span className="snippet"><Mark text={h.snippet} terms={terms} /></span>
              </Link>
            </li>
          ))}
      </ul>
    </div>
  )
}
