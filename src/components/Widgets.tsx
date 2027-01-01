import { useState } from 'react'
import { native, type WidgetKind } from '../native'
import { Icon } from '../icons'
import { tr } from '../prefs'

const APK = 'https://github.com/mattiamangia2/dayloop/releases/latest/download/dayloop.apk'

const KINDS: { id: WidgetKind; name: [string, string]; text: [string, string] }[] = [
  { id: 'today', name: ["Today's habits", 'Abitudini di oggi'], text: ['Tap a habit to mark it done', "Tocca un'abitudine per segnarla"] },
  { id: 'ring', name: ['Loop', 'Cerchio'], text: ['Your progress and the next habit', 'I tuoi progressi e la prossima abitudine'] },
  { id: 'next', name: ['Next habit', 'Prossima abitudine'], text: ['One tap to finish it', 'Un tocco per completarla'] },
  { id: 'streak', name: ['Streak', 'Serie'], text: ['Perfect days in a row', 'Giorni perfetti di fila'] },
  { id: 'year', name: ['Year loop', "Cerchio dell'anno"], text: ['One line for each day', 'Una linea per ogni giorno'] },
  { id: 'week', name: ['This week', 'Questa settimana'], text: ['Seven days, one ring each', 'Sette giorni, un anello ciascuno'] },
]

/** In the Android app: add widgets. In an Android browser: where to get the app. */
export function Widgets() {
  const [asked, setAsked] = useState<'yes' | 'unsupported' | null>(null)
  if (!native && !/Android/i.test(navigator.userAgent)) return null

  return (
    <section>
      <div className="kicker" style={{ marginTop: 18 }}>{tr('Home screen widgets', 'Widget per la schermata Home')}</div>
      {native ? (
        <>
          <p className="dim small">{tr('Pick one and confirm on the next screen.', 'Scegline uno e conferma nella schermata dopo.')}</p>
          <div className="widget-list">
            {KINDS.map((k) => (
              <button key={k.id} className="widget-row" onClick={() => setAsked(native!.addWidget(k.id) ? 'yes' : 'unsupported')}>
                <span className="widget-pic">
                  <img src={`./widgets/${k.id}.png`} alt="" />
                </span>
                <span className="grow">
                  <b>{tr(...k.name)}</b>
                  <span className="dim small">{tr(...k.text)}</span>
                </span>
                <span className="widget-add">
                  <Icon name="plus" size={16} /> {tr('Add', 'Aggiungi')}
                </span>
              </button>
            ))}
          </div>
          {asked && (
            <p className="dim small" role="status">
              {asked === 'yes' ? tr('Nothing happened?', 'Non è successo nulla?') : tr('Your home screen needs you to add it by hand.', 'Su questo telefono va aggiunto a mano.')}{' '}
              {tr(
                'Pinch your home screen with two fingers, tap Widgets, then look for Dayloop. On Honor phones it can be under Cards, then Classic widgets.',
                'Pizzica la schermata Home con due dita, tocca Widget e cerca Dayloop. Sui telefoni Honor può essere sotto Schede, poi Widget classici.',
              )}
            </p>
          )}
        </>
      ) : (
        <>
          <p className="dim small">
            {tr(
              'Widgets come with the Dayloop app for Android 12 or newer. To keep your habits, export a backup below, install the app, then import the backup there.',
              "I widget sono nell'app Dayloop per Android 12 o più recente. Per tenere le tue abitudini, esporta un backup qui sotto, installa l'app e importa lì il backup.",
            )}
          </p>
          <div className="btn-row">
            <a className="btn primary" href={APK}>
              <Icon name="download" size={16} /> {tr('Get the Android app', "Scarica l'app Android")}
            </a>
          </div>
        </>
      )}
    </section>
  )
}
