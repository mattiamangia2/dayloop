import { useMemo, useState } from 'react'
import { addDays } from '../dates'
import { Icon } from '../icons'
import { habitLinks, type HabitLink } from '../links'
import { useStore } from '../store'
import { useUI } from '../ui'
import { tr } from '../prefs'

const pct = (v: number) => `${Math.round(v * 100)}%`

/** Habits in a circle, joined when they tend to get done on the same days. */
export function HelpsPanel() {
  const { state } = useStore()
  const { today } = useUI()
  const [picked, setPicked] = useState<string | null>(null)
  // Today is left out because it is not finished yet.
  const links = useMemo(() => habitLinks(state, addDays(today, -365), addDays(today, -1)), [state, today])

  const habits = state.habits
  const n = habits.length
  if (n < 2) return null
  const sel = habits.find((h) => h.id === picked)
  const touches = (l: HabitLink) => !sel || l.a.id === sel.id || l.b.id === sel.id
  const cards = links.filter(touches).slice(0, 3)
  const near = new Set(links.filter(touches).flatMap((l) => [l.a.id, l.b.id]))

  // Percent of the box, so the buttons and the lines share one scale.
  const size = Math.min(18, 190 / n)
  const r = 48 - size / 2
  const at = (id: string) => {
    const a = (((habits.findIndex((h) => h.id === id) + 0.5) * 360) / n - 90) * (Math.PI / 180)
    return [50 + r * Math.cos(a), 50 + r * Math.sin(a)]
  }

  return (
    <section className="panel" aria-label={tr('What helps what', 'Cosa aiuta cosa')}>
      <div className="row-between">
        <span className="kicker">{tr('What helps what', 'Cosa aiuta cosa')}</span>
        <span className="kicker">{tr('Up to a year', 'Fino a un anno')}</span>
      </div>
      <div className="helps">
        <div className="helps-map">
          <svg className="lines" viewBox="0 0 100 100" aria-hidden="true">
            {[...links].reverse().map((l) => {
              const [x1, y1] = at(l.a.id)
              const [x2, y2] = at(l.b.id)
              // Bend towards the middle, so lines between neighbours stay visible.
              const q = (m: number) => 50 + (m - 50) * 0.45
              return (
                <path
                  key={l.a.id + l.b.id}
                  className={touches(l) ? '' : 'faded'}
                  d={`M${x1} ${y1}Q${q((x1 + x2) / 2)} ${q((y1 + y2) / 2)} ${x2} ${y2}`}
                  stroke={l.a.color}
                  strokeWidth={1 + 2.4 * Math.min(1, (l.withA - l.withoutA) / 0.5)}
                />
              )
            })}
          </svg>
          {habits.map((h) => {
            const [x, y] = at(h.id)
            const linked = links.some((l) => l.a.id === h.id || l.b.id === h.id)
            return (
              <button
                key={h.id}
                className={`helps-node ${linked ? 'linked' : ''} ${picked === h.id ? 'on' : ''} ${sel && sel.id !== h.id && !near.has(h.id) ? 'faded' : ''}`}
                style={{ ['--c' as string]: h.color, left: `${x}%`, top: `${y}%`, width: `${size}%`, height: `${size}%` }}
                aria-pressed={picked === h.id}
                aria-label={tr(`Links of ${h.name}`, `Legami di ${h.name}`)}
                title={h.name}
                onClick={() => setPicked(picked === h.id ? null : h.id)}
              >
                <Icon name={h.icon} size={n > 12 ? 18 : 26} />
              </button>
            )
          })}
        </div>

        <div className="helps-list" aria-live="polite">
          {cards.map((l) => (
            <div className="helps-card" key={l.a.id + l.b.id} style={{ ['--c' as string]: l.a.color }}>
              <b>
                {tr(`${l.b.name} goes better with ${l.a.name}`, `${l.b.name} va meglio con ${l.a.name}`)}
              </b>
              <Bar label={tr('Days with it', 'Giorni con')} value={l.withA} />
              <Bar label={tr('Days without', 'Giorni senza')} value={l.withoutA} muted />
            </div>
          ))}
          {cards.length === 0 && (
            <p className="dim">
              {sel
                ? tr(`No clear link for ${sel.name} yet.`, `Ancora nessun legame chiaro per ${sel.name}.`)
                : tr(
                    'No clear links yet. Dayloop compares the days you did a habit with the days you skipped it, so it needs a few weeks with some of both.',
                    "Ancora nessun legame chiaro. Dayloop confronta i giorni in cui fai un'abitudine con quelli in cui la salti, quindi servono alcune settimane con un po' di entrambi.",
                  )}
            </p>
          )}
          {!sel && links[0] && (
            <div className="helps-tip">
              <Icon name="sparkle" size={20} />
              <span>{tr(`On a hard day, try starting with ${links[0].a.name}. It has the clearest link.`, `In una giornata difficile, prova a iniziare da ${links[0].a.name}. Ha il legame più chiaro.`)}</span>
            </div>
          )}
          {cards.length > 0 && <p className="dim xsmall">{tr('These habits tend to happen on the same days. That does not prove one causes the other.', "Queste abitudini tendono a capitare negli stessi giorni. Questo non prova che una sia la causa dell'altra.")}</p>}
        </div>
      </div>
    </section>
  )
}

function Bar({ label, value, muted }: { label: string; value: number; muted?: boolean }) {
  return (
    <div className="helps-bar">
      <span className="dim">{label}</span>
      <span className="track">
        <i style={{ width: pct(value), background: muted ? '#7a6c63' : undefined }} />
      </span>
      <span className="num r">{pct(value)}</span>
    </div>
  )
}
