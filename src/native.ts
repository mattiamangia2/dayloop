/** Bridge to the Android app (android/). Undefined in a normal browser. */
interface NativeBridge {
  /** The saved habits as JSON, or '' the first time. */
  getState: () => string
  saveState: (json: string) => void
  saveFile: (name: string, text: string) => void
  /** Ask the home screen to add a widget. False if it doesn't support that. */
  addWidget: (kind: WidgetKind) => boolean
  /** Can reminders arrive? off: blocked, late: the phone may delay them. */
  reminderStatus?: () => 'ok' | 'late' | 'off'
  /** Ask for the permission that is missing. */
  allowReminders?: () => void
  /** May Dayloop read the phone's calendars? */
  calendarAllowed?: () => boolean
  allowCalendar?: () => void
  /** JSON lists, see src/agenda.ts. */
  calendars?: () => string
  events?: (day: string) => string
  /** Opens a new event in the calendar app: JSON with name, time (HH:MM), minutes, days. */
  addToCalendar?: (habit: string) => void
  /** Is the phone in dark mode? */
  isNight?: () => boolean
  /** Language for the widgets, and light or dark system bars. */
  setLook?: (lang: string, light: boolean) => void
}

export type WidgetKind = 'today' | 'ring' | 'next' | 'streak' | 'year' | 'week'

export const native = (window as unknown as { DayloopNative?: NativeBridge }).DayloopNative

/** Save a text file: a download in the browser, a "save as" screen in the Android app. */
export function saveFile(name: string, text: string) {
  if (native) return native.saveFile(name, text)
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
}
