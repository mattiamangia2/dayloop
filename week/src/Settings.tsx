import { useRef, useState } from 'react'
import { isValidState, useStore } from './store'
import { Modal } from './ui'
import { emptyState, sampleState, blankDays } from './sample'
import { iso, mondayOf } from './dates'
import { native, saveFile } from '../../src/native'
import type { State } from './types'
import { tr } from '../../src/prefs'
import { Look } from '../../src/components/Look'

/** Untick everything for a new week; optionally clear the day plans and day labels too. */
export function resetWeek(d: State, clearPlans: boolean) {
  d.weekOf = iso(mondayOf())
  if (clearPlans) d.days = blankDays()
  for (const c of d.cards) {
    if (c.type === 'focus') c.done = false
    if (c.type === 'list') c.items = c.items.filter((i) => !i.done)
    if (c.type === 'moves') {
      c.marks = c.marks.map(() => 0)
      c.items = c.items.map((i) => ({ ...i, done: false }))
    }
    if (c.type === 'plan' && clearPlans) c.rows = []
  }
}

export function Settings({ onClose }: { onClose: () => void }) {
  const { state, update, replace } = useStore()
  const [clearPlans, setClearPlans] = useState(true)
  const [msg, setMsg] = useState('')
  const file = useRef<HTMLInputElement>(null)

  const exportData = () => {
    saveFile(`week-at-a-glance-${iso(new Date())}.json`, JSON.stringify(state))
  }

  const importData = async (f: File) => {
    try {
      const data = JSON.parse(await f.text())
      if (!isValidState(data)) throw new Error('bad')
      replace(data)
      setMsg(tr('Imported.', 'Importato.'))
    } catch {
      setMsg(tr('That file is not a backup from this app.', 'Questo file non è un backup di questa pagina.'))
    }
  }

  return (
    <Modal title={tr('Settings', 'Impostazioni')} onClose={onClose}>
      <div className="settings">
        <section>
          <Look />
        </section>
        <section>
          <h4>{tr('New week', 'Nuova settimana')}</h4>
          <p className="dim">
            {tr(
              "Removes finished to-dos, unticks movement and tonight's one thing. Open to-dos carry over.",
              'Toglie le cose finite e azzera il movimento e la cosa di stasera. Le cose da fare aperte restano.',
            )}
          </p>
          <label className="check">
            <input type="checkbox" checked={clearPlans} onChange={(e) => setClearPlans(e.target.checked)} /> {tr('Also clear day plans (dinners, content) and day labels', 'Svuota anche i piani dei giorni (cene, contenuti) e le etichette')}
          </label>
          <button
            className="pill dark"
            onClick={() => {
              update((d) => resetWeek(d, clearPlans))
              onClose()
            }}
          >
            {tr('Start a new week', 'Inizia una nuova settimana')}
          </button>
        </section>
        <section>
          <h4>Backup</h4>
          <p className="dim">
            {native
              ? tr('Everything lives on this phone only. Use a backup to move it to another device.', 'Tutto resta solo su questo telefono. Usa un backup per spostarlo su un altro dispositivo.')
              : tr(
                  'Everything lives in this browser only. Your phone and computer each keep their own copy, so use a backup to move it across.',
                  'Tutto resta solo in questo browser. Telefono e computer hanno ognuno la propria copia, quindi usa un backup per spostarla.',
                )}
          </p>
          <div className="row-btns">
            <button className="pill" onClick={exportData}>
              {tr('Export backup', 'Esporta backup')}
            </button>
            <button className="pill" onClick={() => file.current?.click()}>
              {tr('Import backup', 'Importa backup')}
            </button>
            <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && importData(e.target.files[0])} />
          </div>
          {msg && <p className="msg">{msg}</p>}
        </section>
        <section>
          <h4>{tr('Start over', 'Ricomincia')}</h4>
          <div className="row-btns">
            <button
              className="pill"
              onClick={() => {
                if (confirm(tr('Clear everything and start with an empty board?', 'Cancellare tutto e iniziare con una bacheca vuota?'))) {
                  replace(emptyState())
                  onClose()
                }
              }}
            >
              {tr('Clear sample, start fresh', "Cancella l'esempio e inizia")}
            </button>
            <button
              className="link"
              onClick={() => {
                if (confirm(tr('Replace your board with the sample week?', 'Sostituire la tua bacheca con la settimana di esempio?'))) {
                  replace(sampleState())
                  onClose()
                }
              }}
            >
              {tr('Load the sample week', 'Carica la settimana di esempio')}
            </button>
          </div>
        </section>
      </div>
    </Modal>
  )
}
