import { useEffect, useState } from 'react'
import { native } from './native'

export interface PhoneCalendar {
  id: string
  name: string
  account: string
  color: string
}

export interface PhoneEvent {
  calendar: string
  title: string
  start: number
  end: number
  allDay: boolean
  color: string
}

/** Saved on its own: what you pick here is about this phone, so it stays out of the backup. */
const KEY = 'dayloop:calendar'

interface Choice {
  on: boolean
  /** Calendars switched off in Dayloop. New ones show until they are switched off. */
  hidden: string[]
}

export function readChoice(): Choice {
  try {
    const c = JSON.parse(localStorage.getItem(KEY) || '{}')
    return { on: c.on === true, hidden: Array.isArray(c.hidden) ? c.hidden : [] }
  } catch {
    return { on: false, hidden: [] }
  }
}

export function saveChoice(c: Choice) {
  localStorage.setItem(KEY, JSON.stringify(c))
  window.dispatchEvent(new Event('dayloop:calendar'))
}

const list = <T,>(json?: string): T[] => JSON.parse(json || '[]')

export const phoneCalendars = () => list<PhoneCalendar>(native?.calendars?.())

/** Runs again when the app comes back to the front, and when the choice changes. */
export function useAgenda<T>(read: () => T, key: string): T {
  const [value, setValue] = useState(read)
  useEffect(() => {
    const again = () => setValue(read())
    again()
    window.addEventListener('dayloop:resume', again)
    window.addEventListener('dayloop:calendar', again)
    return () => {
      window.removeEventListener('dayloop:resume', again)
      window.removeEventListener('dayloop:calendar', again)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return value
}

export function dayEvents(day: string): PhoneEvent[] {
  const { on, hidden } = readChoice()
  return on ? list<PhoneEvent>(native?.events?.(day)).filter((e) => !hidden.includes(e.calendar)) : []
}
