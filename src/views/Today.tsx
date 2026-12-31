import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../store'
import { useUI } from '../ui'
import type { Habit } from '../types'
import { addDays, longDate, shortDate, startOfWeek, WEEKDAY_LETTERS, WEEKDAYS, fromKey } from '../dates'
import { dayStats, groupLongest, groupStreak, habitStreak, isDue, milestones, scheduleLabel, totals, valueOf } from '../stats'
import { Icon } from '../icons'
import { Loop } from '../components/Loop'
import { Ring } from '../components/Ring'

const TIME_ORDER = { morning: 0, afternoon: 1, any: 2, evening: 3 }

export function Today() {
  const { state, setValue } = useStore()
  const { today, toast, newHabit } = useUI()
  const [date, setDate] = useState(today)
  const [focus, setFocus] = useState(0)
  const [showDone, setShowDone] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)

  const due = useMemo(
    () => state.habits.filter((h) => isDue(h, date)).sort((a, b) => TIME_ORDER[a.time] - TIME_ORDER[b.time]),
    [state.habits, date],
  )
  const notDue = state.habits.filter((h) => !isDue(h, date))
  const ds = dayStats(state, date)
  const isToday = date === today
  const isDoneNow = (h: Habit) => valueOf(state, date, h.id) >= h.target
  const todo = due.filter((h) => !isDoneNow(h))
  const doneList = due.filter(isDoneNow)
  // What the list shows, in order. The arrow keys follow it too.
  const shown = showDone ? [...todo, ...doneList] : todo

  const setAndCelebrate = (h: Habit, v: number) => {
    const wasDone = valueOf(state, date, h.id) >= h.target
    setValue(date, h.id, v)
    const nowDone = v >= h.target
    if (!wasDone && nowDone) {
      if (ds.done + 1 === ds.due) toast('Perfect day', 'Every habit done. +25 points')
      else toast(`${h.name} done`, '+10 points')
    }
  }

  const toggle = (h: Habit) => {
    const v = valueOf(state, date, h.id)
    setAndCelebrate(h, v >= h.target ? 0 : h.target)
  }

  // Keyboard: arrows move between cards, Enter/Space checks, [ and ] change day.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.closest('input, textarea, .modal') || document.querySelector('.modal')) return
      const n = shown.length
      if (e.key === '[') return setDate((d) => addDays(d, -1))
      if (e.key === ']') return setDate((d) => (d < today ? addDays(d, 1) : d))
      if (!n) return
      let f = Math.min(focus, n - 1)
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') f = Math.min(n - 1, f + 1)
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') f = Math.max(0, f - 1)
      else if (e.key === 'Enter' || e.key === ' ') {
        if (t.closest('button, a')) return
        e.preventDefault()
        toggle(shown[f])
        return
      } else return
      e.preventDefault()
      setFocus(f)
      ;(listRef.current?.querySelectorAll('.hpill')[f] as HTMLElement | undefined)?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const week = startOfWeek(date)
  const t = useMemo(() => totals(state, today), [state, today])
  const perfectNow = useMemo(() => groupStreak(state, state.habits, today), [state, today])
  const perfectBest = useMemo(() => groupLongest(state, state.habits, today), [state, today])
  const bestHabitStreak = useMemo(() => Math.max(0, ...state.habits.map((h) => habitStreak(state, h, today))), [state, today])
  const next = milestones(t, Math.max(perfectBest, bestHabitStreak)).find((m) => m.value < m.goal)

  const remaining = ds.due - ds.done
  const loopText = ds.due === 0 ? 'Nothing scheduled' : remaining === 0 ? 'Loop closed' : `${remaining} left to close the loop`
  const [weekday, dayMonth] = longDate(date).split(/,? (.*)/)

  const pill = (h: Habit, i: number, big: boolean) => (
    <HabitPill
      key={h.id}
      habit={h}
      date={date}
      big={big}
      focused={i === focus}
      onFocus={() => setFocus(i)}
      onToggle={() => toggle(h)}
      onSet={(v) => setAndCelebrate(h, v)}
    />
  )

  return (
    <div className="today">
      <section className="today-loop">
        <div className="today-head">
          <h1 className="title">{weekday}</h1>
          <p className="dim">{dayMonth}</p>
        </div>
        <div className="week-strip">
          <button className="icon-btn round sm" onClick={() => setDate(addDays(date, -7))} aria-label="Previous week">
            <Icon name="chevronLeft" size={16} />
          </button>
          {Array.from({ length: 7 }, (_, i) => {
            const d = addDays(week, i)
            const s = dayStats(state, d)
            const future = d > today
            return (
              <button
                key={d}
                className={`wday ${d === date ? 'on' : ''} ${future ? 'future' : ''}`}
                disabled={future}
                onClick={() => setDate(d)}
                aria-label={longDate(d)}
                aria-pressed={d === date}
              >
                <span className="wl">{WEEKDAY_LETTERS[i]}</span>
                <Ring value={!future && s.due ? s.done / s.due : 0} size={28} stroke={6} track="var(--track)" />
                <span className="wn">{fromKey(d).getDate()}</span>
              </button>
            )
          })}
          <button
            className="icon-btn round sm"
            onClick={() => setDate(addDays(date, 7) > today ? today : addDays(date, 7))}
            disabled={week >= startOfWeek(today)}
            aria-label="Next week"
          >
            <Icon name="chevronRight" size={16} />
          </button>
        </div>

        <div className={`loop-wrap ${ds.due > 0 && remaining === 0 ? 'closed' : ''}`}>
          <Loop
            items={due.map((h) => ({ id: h.id, icon: h.icon, color: h.color, value: valueOf(state, date, h.id) / h.target }))}
            label={`${ds.done} of ${ds.due} habits done`}
            onTap={(id) => toggle(due.find((h) => h.id === id)!)}
          />
          <div className="loop-mid">
            <span className="big">
              {ds.done}
              <small>/{ds.due}</small>
            </span>
            <span className="dim">{loopText}</span>
          </div>
        </div>
      </section>

      <section className="today-list">
        {state.habits.length === 0 ? (
          <div className="empty">
            <h2>Start your first habit</h2>
            <p className="dim">Pick something small you can do every day. You can add more later.</p>
            <button className="btn primary" onClick={newHabit}>
              <Icon name="plus" size={16} /> New habit
            </button>
          </div>
        ) : (
          <>
            <div className="pills" ref={listRef}>
              {todo.map((h, i) => pill(h, i, isToday && i === 0))}
              {doneList.length > 0 && (
                <button className="btn ghost show-done" onClick={() => setShowDone(!showDone)} aria-expanded={showDone}>
                  {showDone ? 'Hide' : 'Show'} {doneList.length} done
                </button>
              )}
              {showDone && doneList.map((h, i) => pill(h, todo.length + i, false))}
            </div>
            <button className="btn add-habit" onClick={newHabit}>
              <Icon name="plus" size={18} /> New habit
            </button>
          </>
        )}

        {notDue.length > 0 && (
          <div className="offday">
            <div className="kicker">Not scheduled {isToday ? 'today' : 'this day'}</div>
            <div className="offday-list">
              {notDue.map((h) => (
                <span key={h.id} className="offday-item" title={h.createdAt > date ? 'Not started yet' : undefined}>
                  <span className="tile" style={{ color: h.color }}>
                    <Icon name={h.icon} size={14} />
                  </span>
                  {h.name}
                  <small>{h.createdAt > date ? `starts ${shortDate(h.createdAt)}` : daysList(h.days)}</small>
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="today-stats">
          <div className="panel stat-row">
            <span className="tile" style={{ color: 'var(--flame)' }}>
              <Icon name="flame" size={22} />
            </span>
            <div>
              <b>
                {perfectNow} perfect day{perfectNow === 1 ? '' : 's'} in a row
              </b>
              <div className="kicker">{perfectNow > 0 && perfectNow >= perfectBest ? 'Your longest run yet' : `Longest run: ${perfectBest}`}</div>
            </div>
          </div>

          <div className="panel stat-row">
            <span className="tile" style={{ color: 'var(--good)' }}>
              <Icon name="star" size={20} />
            </span>
            <div className="grow">
              <div className="row-between">
                <b>Level {t.level}</b>
                <span className="kicker">{t.points.toLocaleString()} points</span>
              </div>
              <div className="bar thin" title={`${t.toNext.toLocaleString()} points to level ${t.level + 1}`}>
                <i style={{ width: `${t.levelProgress * 100}%`, background: 'var(--good)' }} />
              </div>
            </div>
          </div>

          {next && (
            <div className="panel stat-row">
              <span className="tile" style={{ color: 'var(--amber)' }}>
                <Icon name="trophy" size={20} />
              </span>
              <div className="grow">
                <div className="row-between">
                  <b>{next.label}</b>
                  <span className="kicker">{next.goal - next.value} to go</span>
                </div>
                <div className="bar thin">
                  <i style={{ width: `${(next.value / next.goal) * 100}%`, background: 'var(--amber)' }} />
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}

const TIME_LABEL = { morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening', any: 'Any time' }

function HabitPill({ habit: h, date, big, focused, onFocus, onToggle, onSet }: {
  habit: Habit
  date: string
  /** The next habit to do: filled with its colour. */
  big: boolean
  focused: boolean
  onFocus: () => void
  onToggle: () => void
  onSet: (v: number) => void
}) {
  const { state } = useStore()
  const { today } = useUI()
  const v = valueOf(state, date, h.id)
  const done = v >= h.target
  const streak = habitStreak(state, h, date > today ? today : date)
  const step = h.kind === 'minutes' ? 5 : 1
  const amount = h.kind === 'check' ? null : `${v} of ${h.target} ${h.kind === 'minutes' ? 'min' : h.unit || ''}`.trim()

  return (
    <div
      className={`hpill ${big ? 'big' : ''} ${done ? 'done' : ''}`}
      style={{ ['--c' as string]: h.color }}
      tabIndex={focused ? 0 : -1}
      onFocus={onFocus}
      role="group"
      aria-label={`${h.name}, ${done ? 'done' : 'not done'}`}
    >
      <span className="hpill-icon">
        <Icon name={h.icon} size={big ? 26 : 22} />
      </span>
      <span className="grow">
        <b>{h.name}</b>
        <small>
          {big && 'Next up · '}
          {amount ?? TIME_LABEL[h.time]}
          {streak > 0 && (
            <span className="hpill-streak" title={`${streak} in a row`}>
              <Icon name="flame" size={13} stroke={2.2} /> {streak}
            </span>
          )}
        </small>
      </span>
      {h.kind !== 'check' && (
        <>
          <button className="round-btn less" onClick={() => onSet(Math.max(0, v - step))} aria-label={`Less ${h.name}`} disabled={v === 0}>
            <Icon name="minus" size={18} stroke={2.6} />
          </button>
          {!done && (
            <button className="round-btn" onClick={() => onSet(v + step)} aria-label={`More ${h.name}`}>
              <Icon name="plus" size={20} stroke={2.6} />
            </button>
          )}
        </>
      )}
      <button className="round-btn hcheck" onClick={onToggle} aria-label={done ? `Mark ${h.name} not done` : `Mark ${h.name} done`}>
        <Icon name="check" size={big ? 26 : 21} stroke={2.8} />
      </button>
    </div>
  )
}

/** "Sat, Sun" or "every day" / "weekdays" for common schedules. */
function daysList(days: boolean[]): string {
  const label = scheduleLabel(days)
  if (label === 'every day' || label === 'weekdays' || label === 'weekends') return label
  return WEEKDAYS.filter((_, i) => days[i]).join(', ')
}
