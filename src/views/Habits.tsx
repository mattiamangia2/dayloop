import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../store'
import { useUI } from '../ui'
import type { Habit, HabitKind, TimeOfDay } from '../types'
import { addDays, monthYear, itDate, shortDate, weekdayLetters, weekdays } from '../dates'
import { amountLabel, habitStreak, isDue, rangeStats, scheduleLabel, timeLabel, valueOf } from '../stats'
import { HABIT_ICONS, Icon } from '../icons'
import { tr } from '../prefs'
import { native } from '../native'
import { Reminder, START } from '../components/Reminder'

/** Sunset habit colours. */
export const COLORS = ['#ff8a5c', '#f2b54a', '#e86a8a', '#9b6bd6', '#8fbf8a', '#5aa9c9', '#e0c9a6', '#d65a3a']

const IDEAS: { name: [string, string]; icon: string; kind?: HabitKind; target?: number; unit?: string }[] = [
  { name: ['Stretch', 'Stretching'], icon: 'stretch', kind: 'minutes', target: 10 },
  { name: ['Walk 8,000 steps', 'Camminare 8.000 passi'], icon: 'walk' },
  { name: ['No phone in bed', 'Niente telefono a letto'], icon: 'noPhone' },
  { name: ['Strength training', 'Allenamento di forza'], icon: 'dumbbell' },
  { name: ['Eat a vegetable', 'Mangiare verdura'], icon: 'leaf' },
  { name: ['Practise guitar', 'Suonare la chitarra'], icon: 'guitar', kind: 'minutes', target: 20 },
]

const TIMES: TimeOfDay[] = ['morning', 'afternoon', 'evening', 'any']

type Draft = Omit<Habit, 'id' | 'createdAt'>

const PRESETS: { label: [string, string]; days: boolean[] }[] = [
  { label: ['Every day', 'Ogni giorno'], days: [true, true, true, true, true, true, true] },
  { label: ['Weekdays', 'Feriali'], days: [true, true, true, true, true, false, false] },
  { label: ['Weekends', 'Weekend'], days: [false, false, false, false, false, true, true] },
]
const sameDays = (a: boolean[], b: boolean[]) => a.every((x, i) => x === b[i])

const blank = (): Draft => ({
  name: '',
  icon: 'sparkle',
  color: '#ff8a5c',
  kind: 'check',
  target: 1,
  unit: '',
  time: 'any',
  // Start with no days picked: tapping a day selects it.
  days: [false, false, false, false, false, false, false],
})

function since(day: string, today: string): string {
  if (day === today) return tr('since today', 'da oggi')
  if (day.slice(0, 4) === today.slice(0, 4)) return tr(`since ${shortDate(day)}`, itDate('dal', day))
  return `${tr('since', 'da')} ${monthYear(day)}`
}

export function Habits({ newSignal }: { newSignal: number }) {
  const { state, addHabit, updateHabit, deleteHabit, moveHabit } = useStore()
  const { today, toast } = useUI()
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft>(blank)
  const [flash, setFlash] = useState<string | null>(null)
  const [dragId, setDragId] = useState<string | null>(null)
  const [overIdx, setOverIdx] = useState<number | null>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  const formRef = useRef<HTMLElement>(null)

  const focusForm = () => {
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    setTimeout(() => nameRef.current?.focus({ preventScroll: true }), 50)
  }

  useEffect(() => {
    if (newSignal) {
      setEditing(null)
      setDraft(blank())
      focusForm()
    }
  }, [newSignal])

  const dueToday = state.habits.filter((h) => isDue(h, today)).length
  const from30 = addDays(today, -29)

  const rows = useMemo(
    () =>
      state.habits.map((h) => {
        const r = rangeStats(state, from30 < h.createdAt ? h.createdAt : from30, today, [h])
        return { h, rate: r.rate, streak: habitStreak(state, h, today) }
      }),
    [state, today, from30],
  )

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }))

  const setKind = (kind: HabitKind) =>
    setDraft((d) => ({ ...d, kind, target: kind === 'check' ? 1 : kind === 'minutes' ? Math.max(5, d.target === 1 ? 10 : d.target) : Math.max(2, d.target === 1 ? 8 : d.target) }))

  const step = draft.kind === 'minutes' ? 5 : 1
  const dayCount = draft.days.filter(Boolean).length
  const problem = !draft.name.trim() ? tr('Give it a name', 'Dalle un nome') : dayCount === 0 ? tr('Pick at least one day', 'Scegli almeno un giorno') : null

  const edit = (h: Habit) => {
    setEditing(h.id)
    setDraft({ name: h.name, icon: h.icon, color: h.color, kind: h.kind, target: h.target, unit: h.unit ?? '', time: h.time, remind: h.remind, days: [...h.days] })
    focusForm()
  }

  const submit = () => {
    const name = draft.name.trim()
    if (!name) {
      nameRef.current?.focus()
      return
    }
    if (problem) return
    const clean = { ...draft, name, target: draft.kind === 'check' ? 1 : Math.max(1, draft.target) }
    if (editing) {
      const old = state.habits.find((h) => h.id === editing)!
      updateHabit({ ...old, ...clean })
      toast(tr('Habit saved', 'Abitudine salvata'))
      setFlash(editing)
    } else {
      const id = `h-${Date.now().toString(36)}`
      addHabit({ ...clean, id, createdAt: today })
      toast(tr('Habit added', 'Abitudine aggiunta'), tr(`${name} starts today`, `${name} inizia oggi`))
      setFlash(id)
    }
    setEditing(null)
    setDraft(blank())
    setTimeout(() => setFlash(null), 1600)
  }

  const remove = () => {
    if (!editing) return
    const h = state.habits.find((x) => x.id === editing)
    if (h && confirm(tr(`Delete “${h.name}” and all of its history?`, `Eliminare “${h.name}” e tutto il suo storico?`))) {
      deleteHabit(h.id)
      setEditing(null)
      setDraft(blank())
      toast(tr('Habit deleted', 'Abitudine eliminata'))
    }
  }

  return (
    <div className="layout">
      <section className="panel habits-panel">
        <div className="row-between head">
          <div>
            <div className="kicker">
              {state.habits.length} {state.habits.length === 1 ? tr('habit', 'abitudine') : tr('habits', 'abitudini')} · {tr(`${dueToday} due today`, `${dueToday} oggi`)}
            </div>
            <h1 className="title">{tr('Habits', 'Abitudini')}</h1>
          </div>
          <button
            className="btn ghost"
            onClick={() => {
              setEditing(null)
              setDraft(blank())
              focusForm()
            }}
          >
            <Icon name="plus" size={15} /> {tr('New habit', 'Nuova abitudine')}
          </button>
        </div>

        <div className="htable">
          <div className="hrow hhead kicker">
            <span />
            <span>{tr('Habit', 'Abitudine')}</span>
            <span className="hide-md">{tr('Days', 'Giorni')}</span>
            <span className="hide-sm">{tr('Last 30 days', 'Ultimi 30 giorni')}</span>
            <span className="r">{tr('Rate', 'Media')}</span>
            <span className="r">{tr('Streak', 'Serie')}</span>
          </div>
          {state.habits.length === 0 && <p className="dim" style={{ padding: '24px 8px' }}>{tr('No habits yet. Add one with the form.', 'Ancora nessuna abitudine. Aggiungine una dal modulo.')}</p>}
          {rows.map(({ h, rate, streak }, idx) => (
            <div
              key={h.id}
              className={`hrow ${editing === h.id ? 'editing' : ''} ${flash === h.id ? 'flash' : ''} ${dragId === h.id ? 'dragging' : ''} ${overIdx === idx && dragId !== h.id ? 'over' : ''}`}
              style={{ ['--c' as string]: h.color }}
              onClick={() => edit(h)}
              onDragOver={(e) => {
                if (!dragId) return
                e.preventDefault()
                setOverIdx(idx)
              }}
              onDrop={(e) => {
                e.preventDefault()
                if (dragId) moveHabit(dragId, idx)
                setDragId(null)
                setOverIdx(null)
              }}
            >
              <span
                className="drag"
                draggable
                onClick={(e) => e.stopPropagation()}
                onDragStart={(e) => {
                  setDragId(h.id)
                  e.dataTransfer.effectAllowed = 'move'
                }}
                onDragEnd={() => {
                  setDragId(null)
                  setOverIdx(null)
                }}
                title={tr('Drag to reorder', 'Trascina per riordinare')}
              >
                <Icon name="drag" size={16} />
              </span>
              <span className="hname">
                <span className="tile" style={{ color: h.color }}>
                  <Icon name={h.icon} size={17} />
                </span>
                <span>
                  <b>{h.name}</b>
                  <small className="dim">
                    {amountLabel(h)} · {timeLabel(h.time).toLowerCase()}{native?.reminderStatus && h.remind && `, ${h.remind}`} · {since(h.createdAt, today)}
                  </small>
                </span>
              </span>
              <span className="days hide-md">
                {weekdayLetters().map((l, i) => (
                  <i key={i} className={h.days[i] ? 'on' : ''} title={weekdays()[i]}>
                    {h.days[i] ? <Icon name="check" size={9} stroke={3.5} /> : l}
                  </i>
                ))}
              </span>
              <span className="spark hide-sm" aria-hidden="true">
                {Array.from({ length: 30 }, (_, i) => {
                  const d = addDays(from30, i)
                  if (!isDue(h, d)) return <i key={i} className="off" />
                  const ok = valueOf(state, d, h.id) >= h.target
                  return <i key={i} className={ok ? 'ok' : d === today ? 'pending' : 'miss'} />
                })}
              </span>
              <span className="r num">
                {rate == null ? '–' : Math.round(rate * 100)}
                <small>%</small>
              </span>
              <span className="r num">
                <Icon name="flame" size={13} className="flame" /> {streak}
              </span>
            </div>
          ))}
        </div>
      </section>

      <aside className="side" ref={formRef}>
        <div className="panel form">
          <div className="row-between">
            <h2 className="h2">{editing ? tr('Edit habit', 'Modifica abitudine') : tr('New habit', 'Nuova abitudine')}</h2>
            {editing && (
              <button
                className="link"
                onClick={() => {
                  setEditing(null)
                  setDraft(blank())
                }}
              >
                {tr('Cancel', 'Annulla')}
              </button>
            )}
          </div>

          <div className="form-top">
            <div className="hpill big" style={{ ['--c' as string]: draft.color }} aria-hidden="true">
              <span className="hpill-icon">
                <Icon name={draft.icon} size={26} />
              </span>
              <span className="grow">
                <b>{draft.name || tr('New habit', 'Nuova abitudine')}</b>
                <small>
                  {timeLabel(draft.time)} · {dayCount ? scheduleLabel(draft.days) : tr('no days yet', 'ancora nessun giorno')}
                </small>
              </span>
              <span className="round-btn hcheck">
                <Icon name="check" size={26} stroke={2.8} />
              </span>
            </div>

            <div className="form-fields">
              <input
                ref={nameRef}
                className="input"
                placeholder={tr('Name it…', 'Dalle un nome…')}
                value={draft.name}
                maxLength={40}
                onChange={(e) => set('name', e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && submit()}
              />
              <div className="seg">
                {(['check', 'count', 'minutes'] as HabitKind[]).map((k) => (
                  <button key={k} className={draft.kind === k ? 'on' : ''} onClick={() => setKind(k)}>
                    {k === 'check' ? tr('Yes/No', 'Sì/No') : k === 'count' ? tr('Count', 'Quantità') : tr('Minutes', 'Minuti')}
                  </button>
                ))}
              </div>
              {draft.kind !== 'check' && (
                <div className="stepper">
                  <button onClick={() => set('target', Math.max(step, draft.target - step))} aria-label={tr('Less', 'Meno')}>
                    <Icon name="minus" size={14} />
                  </button>
                  <span className="num">{draft.target}</span>
                  <button onClick={() => set('target', draft.target + step)} aria-label={tr('More', 'Più')}>
                    <Icon name="plus" size={14} />
                  </button>
                  {draft.kind === 'count' ? (
                    <input className="unit" placeholder={tr('unit', 'unità')} value={draft.unit} maxLength={14} onChange={(e) => set('unit', e.target.value)} />
                  ) : (
                    <span className="dim small">min</span>
                  )}
                </div>
              )}
              <div className="seg wrap">
                {TIMES.map((t) => (
                  <button key={t} className={draft.time === t ? 'on' : ''} onClick={() => set('time', t)}>
                    {timeLabel(t)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {!editing && (
            <>
              <div className="kicker">{tr('Ideas', 'Idee')}</div>
              <div className="ideas">
                {IDEAS.map((i) => (
                  <button
                    key={i.name[0]}
                    className="idea"
                    onClick={() =>
                      setDraft((d) => ({ ...d, name: tr(...i.name), icon: i.icon, kind: i.kind ?? 'check', target: i.target ?? 1, unit: i.unit ?? '' }))
                    }
                  >
                    <Icon name={i.icon} size={13} /> {tr(...i.name)}
                  </button>
                ))}
              </div>
            </>
          )}

          <div className="kicker">{tr('Icon', 'Icona')}</div>
          <div className="icon-grid">
            {HABIT_ICONS.map((ic) => (
              <button key={ic} className={draft.icon === ic ? 'on' : ''} onClick={() => set('icon', ic)} aria-label={ic}>
                <Icon name={ic} size={16} />
              </button>
            ))}
          </div>

          <div className="kicker">{tr('Colour', 'Colore')}</div>
          <div className="swatches">
            {COLORS.map((c) => (
              <button key={c} className={draft.color === c ? 'on' : ''} style={{ background: c }} onClick={() => set('color', c)} aria-label={`${tr('Colour', 'Colore')} ${c}`} />
            ))}
          </div>

          <div className="row-between">
            <span className="kicker">{tr('Days', 'Giorni')} {dayCount === 0 && <span className="hint">· {tr('tap to pick', 'tocca per scegliere')}</span>}</span>
            <span className="presets">
              {PRESETS.map((p) => (
                <button key={p.label[0]} className={`link ${sameDays(draft.days, p.days) ? 'on' : ''}`} onClick={() => set('days', [...p.days])}>
                  {tr(...p.label)}
                </button>
              ))}
            </span>
          </div>
          <div className="day-toggles">
            {weekdays().map((d, i) => (
              <button
                key={d}
                className={draft.days[i] ? 'on' : ''}
                aria-pressed={draft.days[i]}
                onClick={() => set('days', draft.days.map((x, j) => (j === i ? !x : x)))}
              >
                {draft.days[i] && <Icon name="check" size={11} stroke={3.2} />}
                {d}
              </button>
            ))}
          </div>

          <Reminder time={draft.time} value={draft.remind} onChange={(t) => set('remind', t)} />
          {editing && !problem && native?.addToCalendar && (
            <button
              className="btn block"
              onClick={() => native?.addToCalendar?.(JSON.stringify({ name: draft.name.trim(), time: draft.remind ?? START[draft.time], minutes: draft.kind === 'minutes' ? draft.target : 15, days: draft.days }))}
            >
              <Icon name="calendar" size={16} /> {tr('Add to calendar', 'Aggiungi al calendario')}
            </button>
          )}

          <button className="btn primary block" onClick={submit} disabled={!!problem}>
            {problem ?? (editing ? tr('Save changes', 'Salva modifiche') : tr('Add habit', 'Aggiungi abitudine'))}
          </button>
          {editing && (
            <button className="btn danger block" onClick={remove}>
              <Icon name="trash" size={15} /> {tr('Delete habit', 'Elimina abitudine')}
            </button>
          )}
        </div>
      </aside>
    </div>
  )
}
