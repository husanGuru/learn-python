import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getTrack } from '../course/course'
import { loadCheatsheet } from '../course/extras'
import type { ParsedLesson } from '../course/parse'
import { Md } from '../components/Md'
import { CodeRunner } from '../components/CodeRunner'
import { Flow } from '../components/Flow'
import { NotFound } from './NotFound'

export function Cheatsheet() {
  const { trackId = '' } = useParams()
  const track = getTrack(trackId)
  const [sheet, setSheet] = useState<ParsedLesson | null | undefined>(undefined)
  useEffect(() => {
    let alive = true
    loadCheatsheet(trackId).then((s) => alive && setSheet(s))
    return () => {
      alive = false
    }
  }, [trackId])
  if (!track || sheet === null) return <NotFound />
  return (
    <div className="page cheatsheet" style={{ '--h': track.hue } as React.CSSProperties}>
      <Link to={`/t/${track.id}`} className="back">← {track.title}</Link>
      {sheet === undefined ? (
        <div className="skeleton"><div /> <div /> <div /></div>
      ) : (
        <article className="lesson">
          <h1>{sheet.meta.title}</h1>
          {sheet.blocks.map((b, i) =>
            b.kind === 'md' ? <Md key={i}>{b.text}</Md>
            : b.kind === 'code' ? <CodeRunner key={i} block={b} />
            : b.kind === 'flow' ? <Flow key={i} block={b} />
            : b.kind === 'callout' ? <aside key={i} className={`callout ${b.tone}`}><Md>{b.text}</Md></aside>
            : null,
          )}
        </article>
      )}
    </div>
  )
}
