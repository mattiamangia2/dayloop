import { Icon } from '../icons'

const SIZE = 340
const MID = SIZE / 2

export function point(r: number, deg: number): [number, number] {
  const a = ((deg - 90) * Math.PI) / 180
  return [MID + r * Math.cos(a), MID + r * Math.sin(a)]
}

export interface LoopItem {
  id: string
  icon: string
  color: string
  /** 0..1 */
  value: number
}

/** The day as a ring: one thick segment per habit, filled as the habit gets done. */
export function Loop({ items, label, onTap }: { items: LoopItem[]; label: string; onTap?: (id: string) => void }) {
  const n = items.length
  const slot = 360 / Math.max(n, 1)
  // Thinner segments when there are many habits, so the round ends never touch.
  const width = Math.min(48, (2 * Math.PI * 138 * 0.7) / Math.max(n, 1))
  const r = MID - 8 - width / 2
  const cap = (width / 2 / r) * (180 / Math.PI)
  const icon = Math.min(22, width * 0.5)

  return (
    <svg className="loop" viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={label}>
      {n === 0 && <circle cx={MID} cy={MID} r={r} fill="none" stroke="var(--panel-2)" strokeWidth={width} />}
      {items.map((it, i) => {
        const a = i * slot + cap + 1.5
        const b = (i + 1) * slot - cap - 1.5
        const [x1, y1] = point(r, a)
        const [x2, y2] = point(r, b)
        const d = `M${x1} ${y1}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${x2} ${y2}`
        const [ix, iy] = point(r, (a + b) / 2)
        const v = Math.max(0, Math.min(1, it.value))
        return (
          <g key={it.id} className={onTap ? 'loop-seg tap' : 'loop-seg'} style={{ ['--c' as string]: it.color }} onClick={onTap && (() => onTap(it.id))}>
            <path d={d} className="loop-track" strokeWidth={width} />
            <path d={d} className="loop-fill" strokeWidth={width} pathLength={100} strokeDasharray={`${v * 100} 200`} style={{ opacity: v > 0 ? 1 : 0 }} />
            <g transform={`translate(${ix - icon / 2} ${iy - icon / 2})`} className={v >= 0.5 ? 'loop-icon lit' : 'loop-icon'}>
              <Icon name={it.icon} size={icon} stroke={2.2} />
            </g>
          </g>
        )
      })}
    </svg>
  )
}
