import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../store'
import { useUI } from '../ui'
import { addDays, dayDate, dayOfYear, monthLetters, months } from '../dates'
import { dayStats, earliest, groupLongest, groupStreak, habitLongest, habitStreak, milestones, totals } from '../stats'
import { Icon } from '../icons'
import { YearLoop } from '../components/YearLoop'
import { PosterModal } from '../components/PosterModal'
import { num, tr, usePrefs } from '../prefs'

const ACCENT = '#ff8a5c'

export function Year() {
  const { state } = useStore()
  const { today, openDay } = useUI()
  const { lang } = usePrefs()
  const thisYear = Number(today.slice(0, 4))
  const first = earliest(state)
  const firstYear = first ? Number(first.slice(0, 4)) : thisYear
  const [year, setYear] = useState(thisYear)
  const [filter, setFilter] = useState<string>('all')
  const [replay, setReplay] = useState<number | null>(null)
  const [picked, setPicked] = useState<string | null>(null)
  const [poster, setPoster] = useState(false)
  const raf = useRef<number>()

  const habits = filter === 'all' ? state.habits : state.habits.filter((h) => h.id === filter)
  const color = filter === 'all' ? ACCENT : habits[0]?.color ?? ACCENT
  const y0 = `${year}-01-01`
  const yEnd = year === thisYear ? today : `${year}-12-31`
  const lastDoy = year === thisYear ? dayOfYear(today) : dayOfYear(`${year}-12-31`)

  const data = useMemo(() => {
    const cells: Record<string, number | null> = {}
    const months = Array.from({ length: 12 }, () => ({ due: 0, done: 0 }))
    let perfectDays = 0
    let trackedDays = 0
    let due = 0
    let done = 0
    for (let d = y0; d <= yEnd; d = addDays(d, 1)) {
      const s = dayStats(state, d, habits)
      if (s.due === 0) {
        cells[d] = s.done > 0 ? 1 : null
        continue
      }
      trackedDays++
      if (s.done === s.due) perfectDays++
      due += s.due
      done += s.done
      const m = Number(d.slice(5, 7)) - 1
      months[m].due += s.due
      months[m].done += s.done
      cells[d] = s.done / s.due
    }
    return { cells, months, perfectDays, trackedDays, due, done }
  }, [state, habits, y0, yEnd])

  const streakNow = useMemo(() => {
    if (year !== thisYear) return null
    return filter === 'all' ? groupStreak(state, habits, today) : habits[0] ? habitStreak(state, habits[0], today) : 0
  }, [state, habits, filter, today, year, thisYear])

  const streakBest = useMemo(() => {
    return groupLongest(state, habits, yEnd, first && first > y0 ? first : y0)
  }, [state, habits, yEnd, y0, first])

  const t = useMemo(() => totals(state, today), [state, today])
  const best = useMemo(
    () => Math.max(groupLongest(state, state.habits, today), ...state.habits.map((h) => habitLongest(state, h, today))),
    [state, today],
  )
  const ms = milestones(t, best)

  const play = () => {
    if (replay != null) {
      cancelAnimationFrame(raf.current!)
      setReplay(null)
      return
    }
    setPicked(null)
    const start = performance.now()
    const dur = 3200
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / dur)
      setReplay(Math.ceil(p * lastDoy))
      if (p < 1) raf.current = requestAnimationFrame(tick)
      else setTimeout(() => setReplay(null), 400)
    }
    raf.current = requestAnimationFrame(tick)
  }
  useEffect(() => () => cancelAnimationFrame(raf.current!), [])

  const rate = data.due ? data.done / data.due : null
  const bestMonth = data.months.reduce<{ i: number; r: number } | null>((b, m, i) => {
    const r = m.due ? m.done / m.due : -1
    return r >= 0 && (!b || r > b.r) ? { i, r } : b
  }, null)
  const pickedValue = picked ? data.cells[picked] : undefined

  const posterData = useMemo(() => {
    const all = filter === 'all'
    const n = data.perfectDays
    const facts = [`${n} ${n === 1 ? tr(all ? 'perfect day' : 'day done', all ? 'giorno perfetto' : 'giorno fatto') : tr(all ? 'perfect days' : 'days done', all ? 'giorni perfetti' : 'giorni fatti')}`]
    if (streakBest > 1) facts.push(`${streakBest} ${tr('in a row', 'di fila')}`)
    return { year, cells: data.cells, rate, label: all ? tr('of habits done', 'di abitudini fatte') : habits[0]?.name ?? '', facts }
  }, [data, filter, habits, rate, streakBest, year, lang])
  const closePoster = useCallback(() => setPoster(false), [])

  const changeYear = (y: number) => {
    setPicked(null)
    setYear(y)
  }

  return (
    <div className="layout">
      {poster && <PosterModal data={posterData} color={color} onClose={closePoster} />}
      <div className="stack">
        <section className="year-main">
          <div className="year-switch">
            <button className="icon-btn round" disabled={year <= firstYear} onClick={() => changeYear(year - 1)} aria-label={tr('Previous year', 'Anno precedente')}>
              <Icon name="chevronLeft" size={18} />
            </button>
            <h1 className="title">{year}</h1>
            <button className="icon-btn round" disabled={year >= thisYear} onClick={() => changeYear(year + 1)} aria-label={tr('Next year', 'Anno successivo')}>
              <Icon name="chevronRight" size={18} />
            </button>
          </div>

          <YearLoop year={year} cells={data.cells} today={today} until={replay} color={color} selected={picked} onSelect={setPicked}>
            {picked ? (
              <>
                <b className="yloop-big">{pickedValue == null ? '–' : `${Math.round(pickedValue * 100)}%`}</b>
                <span className="dim">{dayDate(picked)}</span>
              </>
            ) : (
              <>
                <b className="yloop-big">{rate == null ? '–' : `${Math.round(rate * 100)}%`}</b>
                <span className="dim">{filter === 'all' ? tr('of habits done', 'di abitudini fatte') : habits[0]?.name}</span>
              </>
            )}
          </YearLoop>

          <div className="year-actions">
            {picked ? (
              <>
                <button className="btn primary" onClick={() => openDay(picked)}>
                  {tr('Open this day', 'Apri questo giorno')}
                </button>
                <button className="btn" onClick={() => setPicked(null)}>
                  {tr('Back to the year', "Torna all'anno")}
                </button>
              </>
            ) : (
              <>
                <button className="btn" onClick={play}>
                  <Icon name={replay != null ? 'pause' : 'play'} size={16} /> {replay != null ? 'Stop' : tr('Replay the year', "Rivedi l'anno")}
                </button>
                <button className="btn primary" disabled={rate == null} onClick={() => setPoster(true)}>
                  {tr('Make a poster', 'Crea un poster')}
                </button>
              </>
            )}
          </div>
          <p className="dim year-hint">{tr('One line for each day, longer on full days. Tap the circle to pick a day.', 'Una linea per ogni giorno, più lunga nei giorni pieni. Tocca il cerchio per scegliere un giorno.')}</p>

          <div className="filters">
            <button className={`fchip all ${filter === 'all' ? 'on' : ''}`} onClick={() => setFilter('all')} aria-pressed={filter === 'all'}>
              {tr('All', 'Tutte')}
            </button>
            {state.habits.map((h) => (
              <button
                key={h.id}
                className={`fchip ${filter === h.id ? 'on' : ''}`}
                style={{ ['--c' as string]: h.color }}
                onClick={() => setFilter(h.id)}
                aria-label={h.name}
                aria-pressed={filter === h.id}
                title={h.name}
              >
                <Icon name={h.icon} size={20} />
                {filter === h.id && <span>{h.name}</span>}
              </button>
            ))}
          </div>

          <div className="bubbles">
            <div className="bubble" style={{ ['--c' as string]: 'var(--accent)' }}>
              <b>{data.perfectDays}</b>
              <span>{filter === 'all' ? data.perfectDays === 1 ? tr('perfect day', 'giorno perfetto') : tr('perfect days', 'giorni perfetti') : data.perfectDays === 1 ? tr('day done', 'giorno fatto') : tr('days done', 'giorni fatti')}</span>
            </div>
            <div className="bubble" style={{ ['--c' as string]: 'var(--amber)' }}>
              <b>{streakNow ?? streakBest}</b>
              <span>{streakNow == null ? tr('best in a row', 'serie migliore') : tr('in a row now', 'di fila adesso')}</span>
            </div>
            <div className="bubble" style={{ ['--c' as string]: 'var(--good)' }}>
              <b>{bestMonth ? `${Math.round(bestMonth.r * 100)}%` : '–'}</b>
              <span>{bestMonth ? tr(`${months()[bestMonth.i]}, best month`, `${months()[bestMonth.i]}, mese migliore`) : tr('best month', 'mese migliore')}</span>
            </div>
          </div>
        </section>

        <section className="panel milestones">
          <div className="ms-head">
            <div className="kicker">{tr('Milestones', 'Traguardi')}</div>
            <b className="num xl">
              {ms.filter((m) => m.value >= m.goal).length}
              <small className="dim">/{ms.length}</small>
            </b>
          </div>
          <div className="ms-list">
            {ms.map((m) => {
              const got = m.value >= m.goal
              return (
                <div key={m.id} className={`ms ${got ? 'got' : ''}`} title={got ? tr('Unlocked', 'Raggiunto') : `${num(m.value)} / ${num(m.goal)}`}>
                  <span className="ms-badge" style={{ background: got ? m.color : undefined }}>
                    <Icon name={got ? m.icon : 'lock'} size={16} stroke={2.4} />
                  </span>
                  <span className="ms-label">{m.label}</span>
                  {!got && (
                    <span className="bar thin">
                      <i style={{ width: `${Math.min(100, (m.value / m.goal) * 100)}%`, background: m.color }} />
                    </span>
                  )}
                </div>
              )
            })}
          </div>
        </section>
      </div>

      <aside className="side">
        <div className="panel ystats">
          <div className="kicker">{filter === 'all' ? tr('All habits', 'Tutte le abitudini') : habits[0]?.name}</div>
          <div className="ystat">
            <div>
              <span className="dim small">{tr('Longest streak', 'Serie più lunga')}</span>
              <b className="num xl">
                {streakBest} <small className="dim">{streakBest === 1 ? tr('day', 'giorno') : tr('days', 'giorni')}</small>
              </b>
            </div>
          </div>
          <div className="ystat">
            <div>
              <span className="dim small">{tr('Check-ins', 'Check-in')}</span>
              <b className="num xl">
                {num(data.done)} <small className="dim">{tr(`of ${num(data.due)} due`, `su ${num(data.due)} previsti`)}</small>
              </b>
            </div>
          </div>
          <div className="ystat">
            <div>
              <span className="dim small">{tr('Days tracked', 'Giorni seguiti')}</span>
              <b className="num xl">
                {data.trackedDays} <small className="dim">{year === thisYear && first && first > y0 ? tr('since you started', "dall'inizio") : tr('since Jan 1', 'dal 1 gen')}</small>
              </b>
            </div>
          </div>
        </div>
        <div className="panel">
          <div className="kicker">{tr('Month by month', 'Mese per mese')}</div>
          <div className="mbars" style={{ ['--c' as string]: color }}>
            {data.months.map((m, i) => {
              const r = m.due ? m.done / m.due : 0
              return (
                <div key={i} className="mbar" title={`${months()[i]}: ${m.due ? Math.round(r * 100) + '%' : tr('nothing due', 'niente in programma')}`}>
                  <i style={{ height: `${r * 100}%`, opacity: m.due ? 0.45 + r * 0.55 : 0 }} />
                  <span className="kicker">{monthLetters()[i]}</span>
                </div>
              )
            })}
          </div>
        </div>
      </aside>
    </div>
  )
}
