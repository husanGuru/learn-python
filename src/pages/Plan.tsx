import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { flatLessons, getTrack, tracks } from '../course/course'
import {
  AREAS, EXPERIENCE, GOALS, LANGS, PY_LEVEL, MINUTES, buildPlan, planLessons, planStats, statusLabel, bridgeFamilies,
  type Answers, type Plan, type Status,
} from '../course/personal'
import { questionsOf, shuffle, type Question } from '../course/questions'
import { QuestionSession, SingleQuestion, type Answer } from '../components/QuestionSession'
import { loadBridge, familyLabel, type Family, type Bridge } from '../course/bridges'
import { useProgress } from '../store/progress'
import { Md } from '../components/Md'
import { IconCheck } from '../components/icons'
import { NotFound } from './NotFound'

const hours = (min: number) => (min < 90 ? `${Math.round(min)} мин` : `${Math.round(min / 6) / 10} ч`.replace('.', ','))
const fullMinutes = flatLessons.filter((l) => l.available).length * MINUTES.learn

// ── 1. Questionnaire ──────────────────────────────────────────────────────
const EMPTY: Answers = { langs: [], experience: 0, python: 0, areas: [], goals: [] }

function Chips<T extends string>({ options, value, onChange, testid }: { options: readonly (readonly [T, string, ...unknown[]])[]; value: T[]; onChange: (v: T[]) => void; testid?: string }) {
  return (
    <div className="chips" data-testid={testid}>
      {options.map(([v, label]) => {
        const on = value.includes(v)
        return (
          <button key={v} type="button" className={`chip ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== v) : [...value, v])}>
            {on && <IconCheck />} {label}
          </button>
        )
      })}
    </div>
  )
}

function Choice({ options, value, onChange }: { options: readonly (readonly [number, string, string])[]; value: number; onChange: (v: number) => void }) {
  return (
    <div className="choices">
      {options.map(([v, title, hint]) => (
        <button key={v} type="button" className={`choice ${value === v ? 'on' : ''}`} aria-pressed={value === v} onClick={() => onChange(v)}>
          <strong>{title}</strong>
          {hint && <span className="muted small">{hint}</span>}
        </button>
      ))}
    </div>
  )
}

export function PlanSetup() {
  const plan = useProgress((s) => s.plan)
  const setPlan = useProgress((s) => s.setPlan)
  const navigate = useNavigate()
  const [a, setA] = useState<Answers>(plan?.answers ?? EMPTY)
  const [step, setStep] = useState(0)
  const set = <K extends keyof Answers>(k: K, v: Answers[K]) => setA((x) => ({ ...x, [k]: v }))
  const draft = useMemo(() => buildPlan(a), [a])
  const stats = planStats(draft, {})

  const steps = [
    {
      title: 'На каких языках ты уже пишешь?',
      hint: 'Можно выбрать несколько или пропустить, если Python — первый язык.',
      body: <Chips options={LANGS} value={a.langs} onChange={(v) => set('langs', v)} testid="langs" />,
    },
    {
      title: 'Какой у тебя опыт программирования?',
      body: <Choice options={EXPERIENCE} value={a.experience} onChange={(v) => set('experience', v)} />,
    },
    {
      title: 'А с Python ты уже знаком?',
      body: <Choice options={PY_LEVEL} value={a.python} onChange={(v) => set('python', v)} />,
    },
    {
      title: 'Что из этого ты уже знаешь?',
      hint: 'Отметь то, с чем работал на практике — эти темы в курсе пройдут бегло.',
      body: <Chips options={AREAS} value={a.areas} onChange={(v) => set('areas', v)} testid="areas" />,
    },
    {
      title: 'Чему хочешь научиться?',
      hint: 'Основы и продвинутый Python входят всегда. Не выбрал ничего — в курс войдут все треки.',
      body: <Chips options={GOALS} value={a.goals} onChange={(v) => set('goals', v)} testid="goals" />,
    },
  ]
  const last = step === steps.length
  const save = (test: boolean) => {
    const keep = plan?.answers && JSON.stringify(plan.answers) === JSON.stringify(a)
    setPlan(keep ? plan : draft)
    navigate(test ? '/plan/test' : '/plan')
  }

  return (
    <div className="page narrow plan-setup">
      <Link to={plan ? '/plan' : '/'} className="back">← {plan ? 'Мой курс' : 'На главную'}</Link>
      <h1>Подобрать курс под себя</h1>
      <div className="steps-bar" aria-label={`Шаг ${Math.min(step + 1, steps.length)} из ${steps.length}`}>
        {steps.map((_, i) => <i key={i} className={i <= step ? 'on' : ''} />)}
      </div>
      {!last ? (
        <section className="setup-step">
          <h2>{steps[step].title}</h2>
          {steps[step].hint && <p className="muted">{steps[step].hint}</p>}
          {steps[step].body}
        </section>
      ) : (
        <section className="setup-step" data-testid="plan-preview">
          <h2>Твой курс готов</h2>
          <div className="plan-compare">
            <div><strong>{stats.total}</strong><span className="muted small">уроков в твоём курсе</span></div>
            <div><strong>≈ {hours(stats.minutes)}</strong><span className="muted small">вместо ≈ {hours(fullMinutes)} на весь курс</span></div>
          </div>
          <ul className="plan-legend">
            <li><span className="st learn">Изучить</span> {stats.learn} — новое для тебя{a.experience >= 2 ? ', в первую очередь особенности Python' : ''}</li>
            <li><span className="st skim">Бегло</span> {stats.skim} — знакомые идеи: пробеги глазами, сделай задачи или проверь себя тестом</li>
          </ul>
          <p className="muted">
            Короткий тест (5–10 минут) уточнит курс: темы, которые ты уже знаешь, отметятся как «знаю» и не будут занимать время.
            Полный курс остаётся доступен — его прогресс считается отдельно.
          </p>
          <div className="hero-actions">
            <button className="btn btn-primary" onClick={() => save(true)} data-testid="plan-save-test">Сохранить и пройти тест</button>
            <button className="btn btn-ghost" onClick={() => save(false)} data-testid="plan-save">Сохранить без теста</button>
          </div>
        </section>
      )}
      <div className="setup-nav">
        {step > 0 && <button className="btn btn-ghost" onClick={() => setStep(step - 1)}>← Назад</button>}
        <span className="spacer" />
        {!last && (
          <button className="btn btn-primary" onClick={() => setStep(step + 1)} data-testid="setup-next">
            {step === steps.length - 1 ? 'Показать мой курс' : 'Дальше →'}
          </button>
        )}
      </div>
    </div>
  )
}

// ── 2. Adaptive placement test ────────────────────────────────────────────
// Like Duolingo's placement: one question per module; a right answer earns a second, harder-to-luck-into
// question. Two right → the module is "known"; one wrong first → "learn". Two failed modules in a row stop
// testing the rest of that track (it's clearly new), so the test stays short.
interface Mod { key: string; title: string; track: string; lessons: string[]; qs: Question[] }
const MAX_QUESTIONS = 24

function modulesForTest(plan: Plan): { trackId: string; moduleId: string; title: string; lessons: string[] }[] {
  const out: { trackId: string; moduleId: string; title: string; lessons: string[] }[] = []
  for (const t of tracks) {
    if (!['basics', 'advanced', 'algorithms', 'web'].includes(t.id)) continue
    for (const m of t.modules) {
      const ids = m.lessons.map((l) => `${t.id}/${l.slug}`).filter((id) => plan.items[id])
      if (ids.some((id) => plan.items[id].s === 'skim')) out.push({ trackId: t.id, moduleId: m.id, title: `${t.short} · ${m.title}`, lessons: ids })
    }
  }
  return out
}

type Verdict = 'known' | 'skim' | 'learn'

export function PlacementTest() {
  const plan = useProgress((s) => s.plan)
  const setPlan = useProgress((s) => s.setPlan)
  const [mods, setMods] = useState<Mod[] | null>(null)
  const [i, setI] = useState(0) // module index
  const [stage, setStage] = useState(0) // 0 = first question, 1 = confirming question
  const [lastOk, setLastOk] = useState<boolean | null>(null)
  const [asked, setAsked] = useState(0)
  const [verdicts, setVerdicts] = useState<Record<string, Verdict>>({})
  const [fails, setFails] = useState<Record<string, number>>({}) // consecutive failed modules per track
  const [done, setDone] = useState(false)

  useEffect(() => {
    if (!plan) return
    let alive = true
    const list = modulesForTest(plan)
    questionsOf(list.flatMap((m) => m.lessons)).then((qs) => {
      if (!alive) return
      setMods(
        list
          .map((m) => ({ key: `${m.trackId}/${m.moduleId}`, title: m.title, track: m.trackId, lessons: m.lessons, qs: shuffle(qs.filter((q) => m.lessons.includes(q.lessonId))) }))
          .filter((m) => m.qs.length >= 2),
      )
    })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!plan) return <NotFound />

  const finish = (v: Record<string, Verdict>) => {
    const items = { ...plan.items }
    for (const m of mods ?? []) {
      const r = v[m.key]
      if (!r) continue
      for (const id of m.lessons) {
        if (!items[id]) continue
        if (r === 'known') items[id] = { ...items[id], s: 'known', by: 'test', focus: undefined }
        if (r === 'learn' && items[id].s === 'skim') items[id] = { ...items[id], s: 'learn', by: 'test' }
      }
    }
    setPlan({ ...plan, items, tested: Date.now() })
    setVerdicts(v)
    setDone(true)
  }

  // Move to the next module that is still worth asking about.
  const advance = (v: Record<string, Verdict>, f: Record<string, number>, n: number) => {
    let j = i + 1
    while (mods && j < mods.length && (f[mods[j].track] ?? 0) >= 2) j++
    if (!mods || j >= mods.length || n >= MAX_QUESTIONS) return finish(v)
    setI(j)
    setStage(0)
    setLastOk(null)
  }

  const onNext = () => {
    if (!mods) return
    const m = mods[i]
    const n = asked
    if (stage === 0 && lastOk) {
      setStage(1)
      setLastOk(null)
      return
    }
    const verdict: Verdict = stage === 0 ? 'learn' : lastOk ? 'known' : 'skim'
    const v = { ...verdicts, [m.key]: verdict }
    const f = { ...fails, [m.track]: verdict === 'learn' ? (fails[m.track] ?? 0) + 1 : 0 }
    setVerdicts(v)
    setFails(f)
    advance(v, f, n)
  }

  if (done) {
    const known = Object.entries(verdicts).filter(([, r]) => r === 'known')
    const learn = Object.entries(verdicts).filter(([, r]) => r === 'learn')
    const s = planStats(useProgress.getState().plan!, useProgress.getState().completed)
    return (
      <div className="page narrow" data-testid="placement-done">
        <h1>Тест пройден</h1>
        <div className="plan-compare">
          <div><strong>{known.length}</strong><span className="muted small">модулей ты уже знаешь — они отмечены «знаю»</span></div>
          <div><strong>≈ {hours(s.minutes)}</strong><span className="muted small">осталось в твоём курсе</span></div>
        </div>
        {learn.length > 0 && (
          <p className="muted">Стоит изучить внимательно: {learn.map(([k]) => mods?.find((m) => m.key === k)?.title).join(', ')}.</p>
        )}
        <Link className="btn btn-primary" to="/plan">Открыть мой курс</Link>
      </div>
    )
  }

  return (
    <div className="page narrow">
      <Link to="/plan" className="back">← Мой курс</Link>
      <h1>Тест на знание тем</h1>
      <p className="muted">Отвечай честно, без подсказок: тест подстраивается под ответы и пропускает то, что явно новое. Можно прервать в любой момент — результат сохранится.</p>
      {mods === null ? (
        <div className="skeleton"><div /> <div /></div>
      ) : mods.length === 0 ? (
        <p>В твоём курсе нет тем, которые можно пропустить по тесту. <Link to="/plan">Открыть мой курс</Link></p>
      ) : (
        <>
          <div className="steps-bar thin"><i className="on" style={{ width: `${(i / mods.length) * 100}%` }} /></div>
          <SingleQuestion
            key={`${i}-${stage}`}
            q={mods[i].qs[stage]}
            label={`${mods[i].title} · вопрос ${asked + (lastOk === null ? 1 : 0)}`}
            nextLabel="Дальше →"
            onAnswer={(ok) => {
              setLastOk(ok)
              setAsked((n) => n + 1)
            }}
            onNext={onNext}
          />
          <button className="link-btn" onClick={() => finish(verdicts)} data-testid="placement-stop">Закончить тест и сохранить результат</button>
        </>
      )}
    </div>
  )
}

// ── 3. "Проверь себя и пропусти" for one module (Duolingo «Jump here», Khan unit test) ──
export function ModuleCheck() {
  const { trackId = '', moduleId = '' } = useParams()
  const plan = useProgress((s) => s.plan)
  const setPlanStatus = useProgress((s) => s.setPlanStatus)
  const track = getTrack(trackId)
  const module = track?.modules.find((m) => m.id === moduleId)
  const ids = useMemo(() => module?.lessons.map((l) => `${trackId}/${l.slug}`).filter((id) => plan?.items[id]) ?? [], [module, trackId, plan])
  const [qs, setQs] = useState<Question[] | null>(null)
  const [result, setResult] = useState<Answer[] | null>(null)

  useEffect(() => {
    let alive = true
    questionsOf(ids).then((all) => alive && setQs(shuffle(all).slice(0, 5)))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackId, moduleId])

  if (!track || !module || !plan) return <NotFound />
  const pct = result ? result.filter((a) => a.ok).length / result.length : 0

  return (
    <div className="page narrow" style={{ '--h': track.hue } as React.CSSProperties}>
      <Link to="/plan" className="back">← Мой курс</Link>
      <h1>Проверь себя: {module.title}</h1>
      {qs === null ? (
        <div className="skeleton"><div /> <div /></div>
      ) : !result ? (
        <>
          <p className="muted">{qs.length} вопросов по всем урокам модуля, без подсказок. 80% и больше — модуль отметится как «знаю» в твоём курсе.</p>
          <QuestionSession
            questions={qs}
            label="Проверка"
            onFinish={(a) => {
              setResult(a)
              const ok = a.filter((x) => x.ok).length / a.length >= 0.8
              if (ok) setPlanStatus(ids, 'known', 'test')
              else setPlanStatus([...new Set(a.filter((x) => !x.ok).map((x) => x.q.lessonId))], 'learn', 'test')
            }}
          />
        </>
      ) : (
        <div data-testid="check-result">
          <h2>{Math.round(pct * 100)}% — {pct >= 0.8 ? 'модуль отмечен «знаю» ✓' : 'стоит пройти модуль'}</h2>
          {pct < 0.8 && <p className="muted">Уроки с ошибками отмечены «Изучить». Остальные остались как были.</p>}
          <Link className="btn btn-primary" to="/plan">Вернуться к моему курсу</Link>
        </div>
      )}
    </div>
  )
}

// ── 4. The plan itself ────────────────────────────────────────────────────
function StatusPicker({ id, s }: { id: string; s: Status }) {
  const setPlanStatus = useProgress((st) => st.setPlanStatus)
  return (
    <select className={`st-select st ${s}`} value={s} aria-label="Статус в моём курсе" onChange={(e) => setPlanStatus([id], e.target.value as Status, 'hand')} onClick={(e) => e.stopPropagation()}>
      {(['learn', 'skim', 'known'] as Status[]).map((x) => <option key={x} value={x}>{statusLabel[x]}</option>)}
    </select>
  )
}

export function PlanPage() {
  const plan = useProgress((s) => s.plan)
  const completed = useProgress((s) => s.completed)
  const setPlan = useProgress((s) => s.setPlan)
  const navigate = useNavigate()
  if (!plan) return <PlanIntro />
  const st = planStats(plan, completed)
  const lessons = planLessons(plan)
  const families = bridgeFamilies(plan.answers) as Family[]

  return (
    <div className="page plan">
      <header className="track-hero">
        <span className="pill">Мой курс</span>
        <h1>Курс под тебя</h1>
        <div className="track-progress">
          <span className="bar big"><span style={{ width: `${st.pct * 100}%` }} /></span>
          <span className="muted" data-testid="plan-progress">{st.done} из {st.total} · осталось ≈ {hours(st.minutes)}</span>
        </div>
        <div className="plan-legend inline">
          <span className="st learn">Изучить {st.learn}</span>
          <span className="st skim">Бегло {st.skim}</span>
          <span className="st known">Знаю {st.known}</span>
        </div>
        <div className="hero-actions">
          {st.next && <Link className="btn btn-primary" to={`/t/${st.next.id}`} data-testid="plan-continue">{st.done ? 'Продолжить' : 'Начать'}: {st.next.title}</Link>}
          <Link className="btn btn-ghost" to="/plan/test" data-testid="plan-test-link">{plan.tested ? 'Пройти тест заново' : 'Пройти тест (5–10 мин)'}</Link>
          <Link className="btn btn-ghost" to="/plan/setup">Изменить ответы</Link>
        </div>
        <p className="muted small plan-note">
          «Знаю» засчитывается только здесь, в твоём курсе. Пройденные уроки идут и в полный курс — он всегда доступен на главной.
          {families.length > 0 && <> Отличия от {familyLabel[families[0]]}: <Link to={`/bridge/${families[0]}`}>шпаргалка «что иначе в Python»</Link>.</>}
        </p>
      </header>

      {tracks.map((t) => {
        const tl = lessons.filter((l) => l.track.id === t.id)
        if (!tl.length) return null
        return (
          <section key={t.id} className="plan-track" style={{ '--h': t.hue } as React.CSSProperties}>
            <h2>{t.title}</h2>
            {t.modules.map((m) => {
              const ml = tl.filter((l) => l.module.id === m.id)
              if (!ml.length) return null
              const open = ml.filter((l) => !completed[l.id] && plan.items[l.id].s !== 'known')
              return (
                <div key={m.id} className="plan-module">
                  <div className="plan-module-head">
                    <h3>{m.title}</h3>
                    {open.length > 0 && open.length >= ml.length / 2 && (
                      <Link to={`/plan/check/${t.id}/${m.id}`} className="btn btn-ghost small-btn" data-testid="module-check">Проверь себя и пропусти</Link>
                    )}
                  </div>
                  <ul className="plan-lessons">
                    {ml.map((l) => {
                      const it = plan.items[l.id]
                      const isDone = !!completed[l.id]
                      return (
                        <li key={l.id} className={`${isDone ? 'done' : ''} ${it.s === 'known' ? 'known' : ''}`}>
                          <Link to={`/t/${l.id}`} className="plan-lesson">
                            <span className={`lesson-dot ${isDone ? 'done' : ''}`}>{isDone ? <IconCheck /> : l.index + 1}</span>
                            <span className="lesson-title">
                              {l.title}
                              {it.focus && !isDone && <span className="focus" title="Особенность Python — отличается от других языков">★ особенность Python</span>}
                            </span>
                          </Link>
                          {isDone ? <span className="st done">Пройден</span> : <StatusPicker id={l.id} s={it.s} />}
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )
            })}
          </section>
        )
      })}

      <p className="plan-reset">
        <button className="link-btn danger" onClick={() => confirm('Удалить подобранный курс? Прогресс уроков сохранится.') && (setPlan(null), navigate('/'))}>
          Удалить подобранный курс
        </button>
      </p>
    </div>
  )
}

function PlanIntro() {
  return (
    <div className="page narrow">
      <h1>Курс под тебя</h1>
      <p className="lede">Уже программируешь на JavaScript, Java или Go? Ответь на 5 вопросов — и курс станет короче: знакомые темы пройдут бегло или пропустятся после теста, а особенности Python окажутся в центре внимания.</p>
      <Link className="btn btn-primary" to="/plan/setup" data-testid="plan-start">Подобрать курс — 1 минута</Link>
    </div>
  )
}

// ── 5. "What's different in Python" overview for a language family ──────
export function BridgePage() {
  const { family = '' } = useParams()
  const [b, setB] = useState<Bridge | null | undefined>(undefined)
  useEffect(() => {
    loadBridge(family as Family).then(setB)
  }, [family])
  if (b === null) return <NotFound />
  return (
    <div className="page narrow">
      <Link to="/plan" className="back">← Мой курс</Link>
      {b === undefined ? <div className="skeleton"><div /> <div /></div> : (
        <article className="lesson">
          <h1>{b.title}</h1>
          <Md>{b.overview}</Md>
          <p className="muted">Короткие заметки «как это было у тебя → как в Python» показываются в начале каждого урока твоего курса.</p>
        </article>
      )}
    </div>
  )
}
