export function iso(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

/** 0 = Monday … 6 = Sunday. */
export function weekdayIndex(d = new Date()): number {
  return (d.getDay() + 6) % 7
}

export function mondayOf(d = new Date()): Date {
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  m.setDate(m.getDate() - weekdayIndex(m))
  return m
}

export function weekDates(d = new Date()): Date[] {
  const m = mondayOf(d)
  return Array.from({ length: 7 }, (_, i) => new Date(m.getFullYear(), m.getMonth(), m.getDate() + i))
}
