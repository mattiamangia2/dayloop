import { lang } from './prefs'

const MONTHS = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  it: ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'],
}
const WEEKDAYS = {
  en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  it: ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'],
}
export const months = () => MONTHS[lang()]
export const monthLetters = () => months().map((m) => m[0].toUpperCase())
export const weekdays = () => WEEKDAYS[lang()]
export const weekdayLetters = () => weekdays().map((d) => d[0])

const pad = (n: number) => String(n).padStart(2, '0')

export function toKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function fromKey(k: string): Date {
  const [y, m, d] = k.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(k: string, n: number): string {
  const d = fromKey(k)
  d.setDate(d.getDate() + n)
  return toKey(d)
}

export function todayKey(): string {
  return toKey(new Date())
}

/** Monday = 0 … Sunday = 6 */
export function weekdayIndex(k: string): number {
  return (fromKey(k).getDay() + 6) % 7
}

export function startOfWeek(k: string): string {
  return addDays(k, -weekdayIndex(k))
}

export function daysBetween(a: string, b: string): number {
  return Math.round((fromKey(b).getTime() - fromKey(a).getTime()) / 86400000)
}

export function dayOfYear(k: string): number {
  const d = fromKey(k)
  return daysBetween(`${d.getFullYear()}-01-01`, k) + 1
}

export function isoWeek(k: string): number {
  const d = fromKey(k)
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
  const day = t.getUTCDay() || 7
  t.setUTCDate(t.getUTCDate() + 4 - day)
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1))
  return Math.ceil(((t.getTime() - yearStart.getTime()) / 86400000 + 1) / 7)
}

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate()
}

export function longDate(k: string): string {
  const s = fromKey(k).toLocaleDateString(lang() === 'it' ? 'it-IT' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
  return s[0].toUpperCase() + s.slice(1)
}

export function shortDate(k: string): string {
  const d = fromKey(k)
  return `${d.getDate()} ${months()[d.getMonth()]}`
}

/** "Fri 1 Jan" */
export function dayDate(k: string): string {
  return `${weekdays()[weekdayIndex(k)]} ${shortDate(k)}`
}

/** Italian "dal 3 ott" or "dall'8 ott", and the same for "al". */
export function itDate(word: 'dal' | 'al', k: string): string {
  const day = fromKey(k).getDate()
  return `${word}${day === 8 || day === 11 ? "l'" : ' '}${shortDate(k)}`
}

export function monthYear(k: string): string {
  const d = fromKey(k)
  return `${months()[d.getMonth()]} ${d.getFullYear()}`
}
