import { useEffect, useRef, useState } from 'react'
import { useStore } from './store'
import { CardView } from './cards'
import { Sorter } from './Sorter'
import { Settings, resetWeek } from './Settings'
import { Editable, Modal } from './ui'
import { Icon } from '../../src/icons'
import { iso, mondayOf, weekDates, weekdayIndex } from './dates'
import { newCard } from './sample'
import type { CardType } from './types'
import { tr } from '../../src/prefs'
import { weekdays } from '../../src/dates'

const ADDABLE: { type: CardType; name: [string, string]; hint: [string, string] }[] = [
  { type: 'list', name: ['Checklist', 'Lista'], hint: ['The business, Needs a reply, School…', 'Lavoro, Da rispondere, Scuola…'] },
  { type: 'plan', name: ['Day plan', 'Piano dei giorni'], hint: ['Dinners, content, workouts by day', 'Cene, contenuti, allenamenti per giorno'] },
  { type: 'moves', name: ['Movement', 'Movimento'], hint: ['Seven circles and a few sessions', 'Sette cerchi e qualche sessione'] },
  { type: 'focus', name: ['One thing', 'Una cosa'], hint: ['The big coloured card', 'La scheda grande e colorata'] },
  { type: 'tally', name: ['Tally', 'Conteggio'], hint: ['“20 held here, 0 in your head.”', '“20 segnate qui, 0 in testa.”'] },
  { type: 'kept', name: ['Screenshots', 'Screenshot'], hint: ['Add, sort, keep', 'Aggiungi, ordina, conserva'] },
]

export default function App() {
  const { state, update, saveError } = useStore()
  const [sorting, setSorting] = useState(false)
  const [settings, setSettings] = useState(false)
  const [adding, setAdding] = useState(false)
  const [col, setCol] = useState(0)

  const dates = weekDates()
  const today = weekdayIndex()
  const thisWeek = iso(mondayOf())

  // On a phone the strip scrolls sideways: start at today.
  const strip = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = strip.current!
    const chip = el.children[today] as HTMLElement
    el.scrollLeft = chip.offsetLeft - el.offsetLeft - 16 - chip.offsetWidth / 2
  }, [today])
  const stale = state.weekOf !== thisWeek

  return (
    <div className="page">
      <header className="top">
        <div className="brand">
          <span className="brand-mark">
            <Icon name="loop" size={20} />
          </span>
          Dayloop
        </div>
        <a className="app-switch" href="../" title={tr('Switch to Dayloop habits', 'Vai alle abitudini')}>
          <Icon name="check" size={17} stroke={2.4} /> {tr('Habits', 'Abitudini')}
        </a>
        <button className="gear" onClick={() => setSettings(true)} aria-label={tr('Settings', 'Impostazioni')}>
          <Icon name="settings" size={20} />
        </button>
      </header>
      <h1 className="title">{tr('Your week at a glance', "La settimana in un'occhiata")}</h1>
      <p className="subtitle">{tr("It's handled.", 'Tutto sotto controllo.')}</p>

      <nav className="strip" aria-label={tr('This week', 'Questa settimana')} ref={strip}>
        {dates.map((d, i) => (
          <div key={i} className={`chip ${i === today ? 'today' : i < today ? 'past' : ''} k${i}`}>
            <span className="chip-date">
              {weekdays()[i]} {d.getDate()}
            </span>
            <Editable
              className="chip-label"
              value={state.days[i]}
              placeholder="+"
              label={`${tr('Label for', 'Etichetta per')} ${weekdays()[i]}`}
              onChange={(v) => update((s) => void (s.days[i] = v))}
            />
          </div>
        ))}
      </nav>

      {stale && (
        <div className="banner">
          <span>{tr("It's a new week. Start fresh? Open to-dos carry over.", 'È una nuova settimana. Ricominci da zero? Le cose da fare aperte restano.')}</span>
          <button className="pill dark" onClick={() => update((d) => resetWeek(d, true))}>
            {tr('Start new week', 'Inizia la settimana')}
          </button>
          <button className="link" onClick={() => update((d) => void (d.weekOf = thisWeek))}>
            {tr('Keep as is', 'Lascia così')}
          </button>
        </div>
      )}
      {saveError && (
        <div className="banner warn">
          {tr(
            'Browser storage is full, so recent changes are not being saved. Remove some screenshots, then export a backup.',
            'Lo spazio del browser è pieno, quindi le ultime modifiche non vengono salvate. Elimina qualche screenshot, poi esporta un backup.',
          )}
        </div>
      )}

      <main className="board">
        {[0, 1, 2, 3].map((c) => (
          <div className="col" key={c}>
            {state.cards
              .filter((card) => card.col === c)
              .map((card) => (
                <CardView key={card.id} card={card} onSort={() => setSorting(true)} />
              ))}
          </div>
        ))}
      </main>

      <footer className="foot">
        <button className="pill" onClick={() => setAdding(true)}>
          <Icon name="plus" size={18} stroke={2.4} /> {tr('Add a card', 'Aggiungi una scheda')}
        </button>
        <span className="dim small">{tr('Click any text to edit it. ⋯ on a card changes its colour or moves it.', 'Clicca un testo per modificarlo. ⋯ su una scheda ne cambia il colore o la sposta.')}</span>
      </footer>

      {sorting && <Sorter onClose={() => setSorting(false)} />}
      {settings && <Settings onClose={() => setSettings(false)} />}
      {adding && (
        <Modal title={tr('Add a card', 'Aggiungi una scheda')} onClose={() => setAdding(false)}>
          <div className="form">
            <label>
              {tr('Column', 'Colonna')}
              <div className="seg">
                {[0, 1, 2, 3].map((i) => (
                  <button key={i} type="button" className={col === i ? 'on' : ''} onClick={() => setCol(i)}>
                    {i + 1}
                  </button>
                ))}
              </div>
            </label>
            <div className="add-grid">
              {ADDABLE.map((a) => (
                <button
                  key={a.type}
                  className="add-opt"
                  onClick={() => {
                    update((d) => void d.cards.push(newCard(a.type, col)))
                    setAdding(false)
                  }}
                >
                  <strong>{tr(...a.name)}</strong>
                  <span className="dim">{tr(...a.hint)}</span>
                </button>
              ))}
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
