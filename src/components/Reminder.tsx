import { useEffect, useState } from 'react'
import { native } from '../native'
import { tr } from '../prefs'
import type { TimeOfDay } from '../types'

export const START: Record<TimeOfDay, string> = { morning: '08:00', afternoon: '14:00', evening: '20:00', any: '09:00' }

/** The reminder time of a habit. Only the Android app can send reminders. */
export function Reminder({ time, value, onChange }: { time: TimeOfDay; value?: string; onChange: (v?: string) => void }) {
  const [status, setStatus] = useState(() => native?.reminderStatus?.())

  // Back from a permission question or from the phone's settings.
  useEffect(() => {
    const read = () => setStatus(native?.reminderStatus?.())
    window.addEventListener('dayloop:resume', read)
    return () => window.removeEventListener('dayloop:resume', read)
  }, [])

  if (!native?.reminderStatus) return null

  const add = () => {
    onChange(START[time])
    if (status === 'off') native?.allowReminders?.()
  }

  return (
    <div className="reminder">
      <div className="row-between">
        <span className="kicker">{tr('Reminder', 'Promemoria')}</span>
        {value && (
          <span className="presets">
            <button className="link" onClick={() => onChange(undefined)}>{tr('Remove', 'Togli')}</button>
          </span>
        )}
      </div>
      {value ? (
        <input className="input" type="time" required aria-label={tr('Reminder time', 'Ora del promemoria')} value={value} onChange={(e) => e.target.value && onChange(e.target.value)} />
      ) : (
        <button className="btn block" onClick={add}>{tr('Add a reminder', 'Aggiungi un promemoria')}</button>
      )}
      {value && status !== 'ok' && (
        <p className="dim small">
          {status === 'off'
            ? tr('Notifications are off for Dayloop, so this reminder will not arrive.', 'Le notifiche di Dayloop sono disattivate, quindi il promemoria non arriverà.')
            : tr('The phone can send it up to an hour late.', "Il telefono può mandarlo fino a un'ora dopo.")}{' '}
          <button className="link" onClick={() => native?.allowReminders?.()}>
            {status === 'off' ? tr('Turn on notifications', 'Attiva le notifiche') : tr('Allow exact times', "Consenti l'ora esatta")}
          </button>
        </p>
      )}
    </div>
  )
}
