import { useRef, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { monthLetters, addDays, dayOfYear, daysInMonth, longDate } from '../dates'
import { point } from './Loop'
import { tr } from '../prefs'

const INNER = 78
const LENGTH = 62

/** The year as a circle, one line per day. A long bright line is a full day. */
export function YearLoop({ year, cells, today, until, color, selected, onSelect, children }: {
  year: number
  /** date -> share done, null when nothing was due, missing when not tracked yet */
  cells: Record<string, number | null>
  today: string
  /** Show days up to this day of the year only (used by the replay). */
  until: number | null
  color: string
  selected: string | null
  onSelect: (d: string) => void
  children: ReactNode
}) {
  const svg = useRef<SVGSVGElement>(null)
  const jan1 = `${year}-01-01`
  const total = dayOfYear(`${year}-12-31`)
  const last = today.startsWith(String(year)) ? dayOfYear(today) : total
  const angle = (doy: number) => ((doy - 0.5) * 360) / total

  const pick = (e: PointerEvent) => {
    const box = svg.current!.getBoundingClientRect()
    const x = e.clientX - box.left - box.width / 2
    const y = e.clientY - box.top - box.height / 2
    const deg = ((Math.atan2(y, x) * 180) / Math.PI + 450) % 360
    onSelect(addDays(jan1, Math.min(last, Math.max(1, Math.ceil((deg / 360) * total))) - 1))
  }

  const onKey = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 7, PageDown: -7 }[e.key]
    if (!step) return
    e.preventDefault()
    const doy = (selected ? dayOfYear(selected) : last) + step
    onSelect(addDays(jan1, Math.min(last, Math.max(1, doy)) - 1))
  }

  const doySel = selected ? dayOfYear(selected) : null
  let monthStart = 0

  return (
    <div className="yloop-wrap" style={{ ['--c' as string]: color }}>
      <svg
        ref={svg}
        className="yloop"
        viewBox="0 0 340 340"
        role="slider"
        tabIndex={0}
        aria-label={tr(`Days of ${year}`, `Giorni del ${year}`)}
        aria-valuemin={1}
        aria-valuemax={last}
        aria-valuenow={doySel ?? last}
        aria-valuetext={selected ? longDate(selected) : tr('No day picked', 'Nessun giorno scelto')}
        onKeyDown={onKey}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          pick(e)
        }}
        onPointerMove={(e) => e.buttons > 0 && pick(e)}
      >
        <circle cx="170" cy="170" r="166" fill="transparent" />
        {Array.from({ length: total }, (_, i) => {
          const doy = i + 1
          const v = cells[addDays(jan1, i)]
          const shown = v != null && (until == null || doy <= until)
          const len = shown ? LENGTH * (0.1 + 0.9 * v) : 2
          const [x1, y1] = point(INNER, angle(doy))
          const [x2, y2] = point(INNER + len, angle(doy))
          const mix = shown ? 35 + Math.round(v * 65) : 0
          return (
            <line
              key={doy}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              strokeWidth={doy === doySel ? 3 : 1.6}
              strokeLinecap="round"
              stroke={doy === doySel ? 'var(--text)' : `color-mix(in srgb, var(--c) ${mix}%, var(--cell))`}
            />
          )
        })}
        {doySel && (() => {
          const [x, y] = point(INNER + LENGTH + 7, angle(doySel))
          return <circle cx={x} cy={y} r="3.5" fill="var(--text)" />
        })()}
        {monthLetters().map((m, i) => {
          const len = daysInMonth(year, i)
          const [x, y] = point(158, ((monthStart + len / 2) * 360) / total)
          monthStart += len
          return (
            <text key={i} x={x} y={y + 4} textAnchor="middle" className="yloop-month">
              {m}
            </text>
          )
        })}
      </svg>
      <div className="yloop-mid">{children}</div>
    </div>
  )
}
