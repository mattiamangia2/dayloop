import type { AppState, Habit } from './types'
import { addDays, todayKey, weekdayIndex, daysBetween } from './dates'
import { tr } from './prefs'

const EVERY = [true, true, true, true, true, true, true]
const WEEKDAYS = [true, true, true, true, true, false, false]

/** Made-up links in the sample: habit id -> the habit that helps it. */
const HELPED_BY: Record<string, string> = { 'h-jour': 'h-med', 'h-move': 'h-up' }

function rng(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Texts of the sample in both languages. */
const TEXTS = [
  ['Up by 6:30', 'Sveglia alle 6:30'],
  ['Meditate', 'Meditare'],
  ['Long run', 'Corsa lunga'],
  ['Move 30 minutes', 'Muoversi 30 minuti'],
  ['Drink water', 'Bere acqua'],
  ['Spanish lesson', 'Lezione di spagnolo'],
  ['Read 20 pages', 'Leggere 20 pagine'],
  ['Journal', 'Diario'],
  ['glasses', 'bicchieri'],
]

/** The sample in the current language. Names the person changed stay as they are. */
export function translateSample(s: AppState): AppState {
  if (!s.isSample) return s
  const word = (x: string) => {
    const pair = TEXTS.find((p) => p.includes(x))
    return pair ? tr(pair[0], pair[1]) : x
  }
  const same = s.habits.every((h) => word(h.name) === h.name && (!h.unit || word(h.unit) === h.unit))
  return same ? s : { ...s, habits: s.habits.map((h) => ({ ...h, name: word(h.name), ...(h.unit && { unit: word(h.unit) }) })) }
}

/** A made-up person's habits, with about a year of history ending today. */
export function sampleState(): AppState {
  const today = todayKey()
  const start = addDays(today, -380)
  const since = (daysAgo: number) => addDays(today, -daysAgo)

  const habits: (Habit & { p: number })[] = [
    { id: 'h-up', name: 'Up by 6:30', icon: 'sunrise', color: '#f2b54a', kind: 'check', target: 1, time: 'morning', days: WEEKDAYS, createdAt: start, p: 0.9 },
    { id: 'h-med', name: 'Meditate', icon: 'lotus', color: '#9b6bd6', kind: 'minutes', target: 10, time: 'morning', days: EVERY, createdAt: start, p: 0.86 },
    { id: 'h-run', name: 'Long run', icon: 'mountain', color: '#e0c9a6', kind: 'check', target: 1, time: 'morning', days: [false, false, false, false, false, true, false], createdAt: since(84), p: 0.95 },
    { id: 'h-move', name: 'Move 30 minutes', icon: 'pulse', color: '#d65a3a', kind: 'minutes', target: 30, time: 'any', days: [true, true, true, true, true, true, false], createdAt: start, p: 0.82 },
    { id: 'h-water', name: 'Drink water', icon: 'drop', color: '#5aa9c9', kind: 'count', target: 8, unit: 'glasses', time: 'any', days: EVERY, createdAt: start, p: 0.85 },
    { id: 'h-span', name: 'Spanish lesson', icon: 'language', color: '#e86a8a', kind: 'check', target: 1, time: 'afternoon', days: WEEKDAYS, createdAt: since(263), p: 0.9 },
    { id: 'h-read', name: 'Read 20 pages', icon: 'book', color: '#8fbf8a', kind: 'check', target: 1, time: 'evening', days: EVERY, createdAt: start, p: 0.87 },
    { id: 'h-jour', name: 'Journal', icon: 'pen', color: '#ff8a5c', kind: 'check', target: 1, time: 'evening', days: EVERY, createdAt: since(172), p: 0.8 },
  ]

  const r = rng(20261119)
  const logs: AppState['logs'] = {}
  const total = daysBetween(start, today)
  // Weekday modifiers: strong mid-week, weaker on Sunday.
  const wdBoost = [0.0, 0.02, 0.06, 0.02, -0.02, -0.04, -0.1]

  for (let i = 0; i <= total; i++) {
    const d = addDays(start, i)
    const wd = weekdayIndex(d)
    const progress = i / total // people get better over time
    // A couple of rough patches make the wall more interesting.
    const slump = (i > 70 && i < 90) || (i > 215 && i < 228) ? -0.3 : 0
    const isToday = d === today
    const day: Record<string, number> = {}
    for (const h of habits) {
      if (d < h.createdAt || !h.days[wd]) continue
      // Some habits pull others along, so "What helps what" has something to show.
      const helper = habits.find((x) => x.id === HELPED_BY[h.id])
      const pull = helper?.days[wd] ? (day[helper.id] >= helper.target ? 0.08 : -0.35) : 0
      const p = Math.min(0.99, h.p - 0.1 + progress * 0.18 + wdBoost[wd] + slump + pull)
      // Today: morning habits done, the rest left for the user.
      const done = isToday ? h.time === 'morning' : r() < p
      if (done) day[h.id] = h.target
      else if (h.kind !== 'check' && r() < 0.5 && !isToday) day[h.id] = Math.max(1, Math.floor(h.target * r() * 0.8))
    }
    if (Object.keys(day).length) logs[d] = day
  }

  // Keep the last two weeks spotless so the sample shows a nice streak.
  for (let i = 1; i <= 14; i++) {
    const d = addDays(today, -i)
    const wd = weekdayIndex(d)
    const day = (logs[d] ??= {})
    for (const h of habits) if (d >= h.createdAt && h.days[wd]) day[h.id] = h.target
  }

  return translateSample({
    version: 1,
    name: 'Alex',
    habits: habits.map(({ p: _p, ...h }) => h),
    logs,
    isSample: true,
  })
}

export function emptyState(name = ''): AppState {
  return { version: 1, name, habits: [], logs: {}, isSample: false }
}
