import { useEffect, useState } from 'react'
import { dayEvents, phoneCalendars, readChoice, saveChoice, useAgenda } from '../agenda'
import { Icon } from '../icons'
import { native } from '../native'
import { lang, tr } from '../prefs'

const FEW = 3

/** Today's events from the phone's calendar, above the habits. */
export function TodayEvents({ day }: { day: string }) {
  const events = useAgenda(() => dayEvents(day), day)
  const [all, setAll] = useState(false)
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(t)
  }, [])

  if (!events.length) return null
  const clock = (ms: number) => new Date(ms).toLocaleTimeString(lang() === 'it' ? 'it-IT' : 'en-GB', { hour: '2-digit', minute: '2-digit' })
  const over = (e: { allDay: boolean; end: number }) => !e.allDay && e.end <= now
  // What is over only shows with the full list.
  const shown = all ? events : events.filter((e) => !over(e)).slice(0, FEW)
  const more = events.length - shown.length

  return (
    <div className="panel agenda">
      <div className="kicker">{tr('In your calendar', 'Nel tuo calendario')}</div>
      {shown.map((e, i) => (
        <div key={i} className={`agenda-row ${over(e) ? 'over' : ''}`}>
          <i style={{ background: e.color }} />
          <b>{e.title || tr('Busy', 'Occupato')}</b>
          <span className="dim num">{e.allDay ? tr('All day', 'Tutto il giorno') : e.end > e.start ? `${clock(e.start)}–${clock(e.end)}` : clock(e.start)}</span>
        </div>
      ))}
      {(more > 0 || all) && (
        <button className="link" onClick={() => setAll(!all)} aria-expanded={all}>
          {all ? tr('Show less', 'Mostra meno') : shown.length ? tr(`${more} more`, more === 1 ? 'Un altro' : `Altri ${more}`) : tr(`Show ${more} earlier`, more === 1 ? 'Mostra quello passato' : `Mostra i ${more} passati`)}
        </button>
      )}
    </div>
  )
}

/** In Settings: show events or not, and from which calendars. */
export function CalendarSettings() {
  const allowed = useAgenda(() => native?.calendarAllowed?.(), '')
  const calendars = useAgenda(phoneCalendars, '')
  const { on, hidden } = useAgenda(readChoice, '')
  if (!native?.calendarAllowed) return null

  const turnOn = () => {
    saveChoice({ on: true, hidden })
    if (!allowed) native?.allowCalendar?.()
  }
  const flip = (id: string) => saveChoice({ on, hidden: hidden.includes(id) ? hidden.filter((h) => h !== id) : [...hidden, id] })

  return (
    <section className="agenda-settings">
      <div className="row-between" style={{ marginTop: 18 }}>
        <span className="kicker">{tr('Calendar', 'Calendario')}</span>
        {on && allowed && (
          <span className="presets">
            <button className="link" onClick={() => saveChoice({ on: false, hidden })}>{tr('Turn off', 'Disattiva')}</button>
          </span>
        )}
      </div>
      {on && allowed ? (
        <>
          <p className="dim small">{calendars.length
            ? tr('Today shows events from the calendars you pick. They are never saved in Dayloop.', 'La pagina Oggi mostra gli eventi dei calendari che scegli. Dayloop non li salva mai.')
            : tr('No calendars found on this phone.', 'Nessun calendario trovato su questo telefono.')}</p>
          <div className="widget-list">
            {calendars.map((c) => (
              <button key={c.id} className="widget-row agenda-pick" role="switch" aria-checked={!hidden.includes(c.id)} onClick={() => flip(c.id)}>
                <i style={{ background: c.color }} />
                <span className="grow">
                  <b>{c.name}</b>
                  {c.account !== c.name && <span className="dim small">{c.account}</span>}
                </span>
                {!hidden.includes(c.id) && <Icon name="check" size={18} stroke={2.6} />}
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <p className="dim small">{tr("See today's events above your habits. They are only shown, never saved in Dayloop.", 'Vedi gli eventi di oggi sopra le abitudini. Vengono solo mostrati, Dayloop non li salva mai.')}</p>
          <div className="btn-row">
            <button className="btn" onClick={turnOn}>
              <Icon name="calendar" size={16} /> {tr("Show today's events", 'Mostra gli eventi di oggi')}
            </button>
          </div>
        </>
      )}
    </section>
  )
}
