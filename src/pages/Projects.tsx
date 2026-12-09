import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { projects, downloadProject } from '../course/extras'
import { getTrack } from '../course/course'
import { Md } from '../components/Md'
import { NotFound } from './NotFound'

function DownloadButton({ slug }: { slug: string }) {
  const [busy, setBusy] = useState(false)
  return (
    <button
      className="btn btn-primary"
      disabled={busy}
      data-testid="download-project"
      onClick={async () => {
        setBusy(true)
        try {
          await downloadProject(slug)
        } finally {
          setBusy(false)
        }
      }}
    >
      {busy ? 'Собираю архив…' : 'Скачать заготовку (.zip)'}
    </button>
  )
}

export function Projects() {
  return (
    <div className="page projects">
      <header className="pg-head">
        <h1>Проекты</h1>
        <p className="muted">
          Настоящая практика на своём компьютере: скачиваешь заготовку, пишешь код по шагам, запускаешь тесты — и, если хочешь,
          заливаешь на GitHub, где CI проверит работу. Всё остаётся у тебя, ничего не отправляется на сервер.
        </p>
      </header>
      <div className="project-grid">
        {projects.map((p) => (
          <Link key={p.slug} to={`/projects/${p.slug}`} className="project-card" style={{ '--h': getTrack(p.track)?.hue ?? 152 } as React.CSSProperties}>
            <span className="pill">{p.level}</span>
            <h3>{p.title}</h3>
            <p className="muted small">{p.description}</p>
            <span className="muted small">≈ {p.hours} ч · трек «{getTrack(p.track)?.short ?? p.track}»</span>
          </Link>
        ))}
      </div>
    </div>
  )
}

export function ProjectPage() {
  const { slug = '' } = useParams()
  const p = projects.find((x) => x.slug === slug)
  if (!p) return <NotFound />
  return (
    <div className="page project" style={{ '--h': getTrack(p.track)?.hue ?? 152 } as React.CSSProperties}>
      <Link to="/projects" className="back">← Все проекты</Link>
      <header className="track-hero">
        <span className="pill">{p.level} · ≈ {p.hours} ч</span>
        <h1>{p.title}</h1>
        <p className="lede">{p.description}</p>
        <DownloadButton slug={p.slug} />
      </header>
      <article className="lesson">
        <Md>{p.body}</Md>
      </article>
    </div>
  )
}
