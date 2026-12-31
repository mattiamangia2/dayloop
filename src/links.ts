import type { AppState, Habit } from './types'
import { addDays, daysBetween } from './dates'
import { earliest, isDone, isDue } from './stats'

export interface HabitLink {
  /** The habit that comes first in the day, or that makes the bigger difference. */
  a: Habit
  b: Habit
  /** Share of days b was done, on days a was done and on days it was not. */
  withA: number
  withoutA: number
  /** How sure the link is, in standard errors. */
  z: number
}

const ORDER = { morning: 0, afternoon: 1, any: 1, evening: 2 }
const MIN_DAYS = 5
const MIN_GAP = 0.1
// High on purpose: with 8 habits there are 28 pairs, and a lower bar would find links that are only luck.
const MIN_Z = 3
const BLOCK = 14

/** Pairs of habits that get done on the same days more than chance explains, strongest first.
 *  Days are compared within the same two weeks and the same part of the week, so a holiday,
 *  a slow improvement or a lazy weekend does not look like a link. */
export function habitLinks(s: AppState, from: string, to: string): HabitLink[] {
  const start = earliest(s)
  if (!start) return []
  const days: { stratum: number; done: (boolean | null)[] }[] = []
  for (let d = start > from ? start : from, i = daysBetween(from, d); d <= to; d = addDays(d, 1), i++) {
    const weekend = [0, 6].includes(new Date(`${d}T12:00`).getDay()) ? 1 : 0
    days.push({ stratum: Math.floor(i / BLOCK) * 2 + weekend, done: s.habits.map((h) => (isDue(h, d) ? isDone(s, h, d) : null)) })
  }

  const out: HabitLink[] = []
  for (let i = 0; i < s.habits.length; i++)
    for (let j = i + 1; j < s.habits.length; j++) {
      const strata = new Map<number, [number, number, number, number]>()
      const all = [0, 0, 0, 0] // both, only i, only j, neither
      for (const { stratum, done } of days) {
        const x = done[i]
        const y = done[j]
        if (x === null || y === null) continue
        const cell = x && y ? 0 : x ? 1 : y ? 2 : 3
        all[cell]++
        const t = strata.get(stratum) ?? [0, 0, 0, 0]
        t[cell]++
        strata.set(stratum, t)
      }
      const [both, onlyI, onlyJ, none] = all
      if (Math.min(both + onlyI, both + onlyJ, onlyJ + none, onlyI + none) < MIN_DAYS) continue

      // Mantel-Haenszel: days with both, against the days expected by chance in each stratum.
      let diff = 0
      let variance = 0
      for (const [p, q, r, u] of strata.values()) {
        const n = p + q + r + u
        if (n < 2) continue
        diff += p - ((p + q) * (p + r)) / n
        variance += ((p + q) * (r + u) * (p + r) * (q + u)) / (n * n * (n - 1))
      }
      if (!variance) continue
      const z = diff / Math.sqrt(variance)
      if (z < MIN_Z) continue

      const hi = s.habits[i]
      const hj = s.habits[j]
      const iFirst = { a: hi, b: hj, withA: both / (both + onlyI), withoutA: onlyJ / (onlyJ + none), z }
      const jFirst = { a: hj, b: hi, withA: both / (both + onlyJ), withoutA: onlyI / (onlyI + none), z }
      const gap = (l: HabitLink) => l.withA - l.withoutA
      const order = ORDER[hi.time] - ORDER[hj.time]
      const link = order < 0 ? iFirst : order > 0 ? jFirst : gap(iFirst) >= gap(jFirst) ? iFirst : jFirst
      if (gap(link) >= MIN_GAP) out.push(link)
    }
  return out.sort((x, y) => y.z - x.z)
}
