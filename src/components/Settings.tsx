import { useRef, useState } from 'react'
import { useStore, isValidState } from '../store'
import { Icon } from '../icons'
import { todayKey } from '../dates'
import { native, saveFile } from '../native'
import { Support } from './Support'
import { Widgets } from './Widgets'
import { tr } from '../prefs'
import { Look } from './Look'
import { CalendarSettings } from './Agenda'

export function Settings({ onClose }: { onClose: () => void }) {
  const { state, setName, replace, startFresh, loadSample } = useStore()
  const [name, setLocal] = useState(state.name)
  const [msg, setMsg] = useState('')
  const file = useRef<HTMLInputElement>(null)

  const exportData = () => {
    saveFile(`dayloop-${todayKey()}.json`, JSON.stringify(state, null, 2))
  }

  const importData = async (f: File) => {
    try {
      const data = JSON.parse(await f.text())
      if (!isValidState(data)) throw new Error('bad')
      replace({ ...data, isSample: false })
      setMsg(tr('Imported.', 'Importato.'))
    } catch {
      setMsg(tr('That file is not a Dayloop backup.', 'Questo file non è un backup di Dayloop.'))
    }
  }

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={tr('Settings', 'Impostazioni')}>
        <div className="modal-head">
          <h3>{tr('Settings', 'Impostazioni')}</h3>
          <button className="icon-btn" onClick={onClose} aria-label={tr('Close', 'Chiudi')}>
            <Icon name="x" />
          </button>
        </div>

        <label className="field">
          <span className="kicker">{tr('Your name', 'Il tuo nome')}</span>
          <input
            className="input"
            value={name}
            placeholder={tr('What should we call you?', 'Come ti chiami?')}
            onChange={(e) => setLocal(e.target.value)}
            onBlur={() => setName(name.trim())}
          />
        </label>

        <Look />
        <CalendarSettings />
        <Widgets />

        <div className="kicker" style={{ marginTop: 18 }}>{tr('Your data', 'I tuoi dati')}</div>
        <p className="dim small">{native
            ? tr('Everything is stored on this phone only. Export a backup now and then.', 'Tutto resta solo su questo telefono. Esporta un backup ogni tanto.')
            : tr('Everything is stored in this browser only. Export a backup now and then.', 'Tutto resta solo in questo browser. Esporta un backup ogni tanto.')}</p>
        <div className="btn-row">
          <button className="btn" onClick={exportData}>
            <Icon name="download" size={16} /> {tr('Export backup', 'Esporta backup')}
          </button>
          <button className="btn" onClick={() => file.current?.click()}>
            <Icon name="upload" size={16} /> {tr('Import backup', 'Importa backup')}
          </button>
          <input ref={file} type="file" accept="application/json" hidden onChange={(e) => e.target.files?.[0] && importData(e.target.files[0])} />
        </div>

        <div className="kicker" style={{ marginTop: 18 }}>{tr('Start over', 'Ricomincia')}</div>
        <div className="btn-row">
          <button
            className="btn danger"
            onClick={() => {
              if (confirm(state.isSample
                ? tr('Clear the sample data and start with no habits?', "Cancellare i dati di esempio e iniziare senza abitudini?")
                : tr('Delete all your habits and history? This cannot be undone.', 'Eliminare tutte le abitudini e lo storico? Non si può annullare.'))) {
                startFresh()
                onClose()
              }
            }}
          >
            <Icon name="trash" size={16} /> {state.isSample ? tr('Clear sample, start fresh', "Cancella l'esempio e inizia") : tr('Delete everything', 'Elimina tutto')}
          </button>
          <button
            className="btn"
            onClick={() => {
              if (state.isSample || confirm(tr('Replace your data with the sample year?', "Sostituire i tuoi dati con l'anno di esempio?"))) {
                loadSample()
                onClose()
              }
            }}
          >
            {tr('Load sample year', "Carica l'anno di esempio")}
          </button>
        </div>
        {msg && <p className="small" style={{ marginTop: 12 }}>{msg}</p>}
        <Support />
      </div>
    </div>
  )
}
