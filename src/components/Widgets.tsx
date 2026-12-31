import { useState } from 'react'
import { native, type WidgetKind } from '../native'
import { Icon } from '../icons'

const APK = 'https://github.com/mattiamangia2/habit_tracker/releases/latest/download/dayloop.apk'

const KINDS: { id: WidgetKind; name: string; text: string }[] = [
  { id: 'today', name: "Today's habits", text: 'Tap a habit to mark it done' },
  { id: 'ring', name: 'Loop', text: 'Your progress and the next habit' },
  { id: 'next', name: 'Next habit', text: 'One tap to finish it' },
  { id: 'streak', name: 'Streak', text: 'Perfect days in a row' },
  { id: 'year', name: 'Year loop', text: 'One line for each day' },
  { id: 'week', name: 'This week', text: 'Seven days, one ring each' },
]

/** In the Android app: add widgets. In an Android browser: where to get the app. */
export function Widgets() {
  const [asked, setAsked] = useState<'yes' | 'unsupported' | null>(null)
  if (!native && !/Android/i.test(navigator.userAgent)) return null

  return (
    <section>
      <div className="kicker" style={{ marginTop: 18 }}>Home screen widgets</div>
      {native ? (
        <>
          <p className="dim small">Pick one and confirm on the next screen.</p>
          <div className="widget-list">
            {KINDS.map((k) => (
              <button key={k.id} className="widget-row" onClick={() => setAsked(native!.addWidget(k.id) ? 'yes' : 'unsupported')}>
                <span className="widget-pic">
                  <img src={`./widgets/${k.id}.png`} alt="" />
                </span>
                <span className="grow">
                  <b>{k.name}</b>
                  <span className="dim small">{k.text}</span>
                </span>
                <span className="widget-add">
                  <Icon name="plus" size={16} /> Add
                </span>
              </button>
            ))}
          </div>
          {asked && (
            <p className="dim small" role="status">
              {asked === 'yes' ? 'Nothing happened? ' : 'Your home screen needs you to add it by hand. '}
              Pinch your home screen with two fingers, tap Widgets, then look for Dayloop. On Honor phones it can be under Cards, then Classic widgets.
            </p>
          )}
        </>
      ) : (
        <>
          <p className="dim small">
            Widgets come with the Dayloop app for Android 12 or newer. To keep your habits, export a backup below, install the app, then import the backup there.
          </p>
          <div className="btn-row">
            <a className="btn primary" href={APK}>
              <Icon name="download" size={16} /> Get the Android app
            </a>
          </div>
        </>
      )}
    </section>
  )
}
