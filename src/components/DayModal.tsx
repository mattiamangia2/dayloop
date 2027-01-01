import { useEffect } from 'react'
import { useStore } from '../store'
import { isDue, valueOf, dayStats } from '../stats'
import { longDate } from '../dates'
import { Icon } from '../icons'
import { tr } from '../prefs'

export function DayModal({ date, onClose }: { date: string; onClose: () => void }) {
  const { state, setValue, toggle } = useStore()
  const habits = state.habits.filter((h) => h.createdAt <= date)
  const due = habits.filter((h) => isDue(h, date))
  const extra = habits.filter((h) => !isDue(h, date))
  const { done, due: dueN } = dayStats(state, date)

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])

  const row = (h: (typeof habits)[number], muted: boolean) => {
    const v = valueOf(state, date, h.id)
    const ok = v >= h.target
    return (
      <div key={h.id} className={`day-row ${muted ? 'muted' : ''}`} style={{ ['--c' as string]: h.color }}>
        <span className="tile" style={{ color: h.color }}>
          <Icon name={h.icon} size={16} />
        </span>
        <span className="grow">
          <b>{h.name}</b>
          {muted && <small> · {tr('not scheduled', 'non prevista')}</small>}
        </span>
        {h.kind !== 'check' && (
          <span className="stepper sm">
            <button onClick={() => setValue(date, h.id, Math.max(0, v - (h.kind === 'minutes' ? 5 : 1)))} aria-label={tr('Less', 'Meno')}>
              <Icon name="minus" size={14} />
            </button>
            <span className="mono">
              {v}/{h.target}
            </span>
            <button onClick={() => setValue(date, h.id, v + (h.kind === 'minutes' ? 5 : 1))} aria-label={tr('More', 'Più')}>
              <Icon name="plus" size={14} />
            </button>
          </span>
        )}
        <button className={`check ${ok ? 'on' : ''}`} onClick={() => toggle(date, h)} aria-label={ok ? tr('Mark not done', 'Segna come non fatta') : tr('Mark done', 'Segna come fatta')}>
          <Icon name="check" size={16} stroke={2.6} />
        </button>
      </div>
    )
  }

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={longDate(date)}>
        <div className="modal-head">
          <div>
            <div className="kicker">
              {tr(`${done} of ${dueN} done`, `${done} di ${dueN} fatte`)}
            </div>
            <h3>{longDate(date)}</h3>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label={tr('Close', 'Chiudi')}>
            <Icon name="x" />
          </button>
        </div>
        {habits.length === 0 && <p className="dim">{tr('No habits were being tracked on this day.', 'Quel giorno non seguivi ancora nessuna abitudine.')}</p>}
        {due.map((h) => row(h, false))}
        {extra.length > 0 && due.length > 0 && <div className="kicker" style={{ margin: '14px 0 6px' }}>{tr('Also', 'Anche')}</div>}
        {extra.map((h) => row(h, true))}
      </div>
    </div>
  )
}
