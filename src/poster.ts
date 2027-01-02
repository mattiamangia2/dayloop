import { monthLetters, addDays, dayOfYear, daysInMonth } from './dates'
import { tr } from './prefs'

export type PosterSize = 'story' | 'post'

export interface PosterTheme {
  name: string
  bg: string
  /** Colour of the lines. */
  line: string
  text: string
}

export interface PosterData {
  year: number
  /** date -> share done, as in YearLoop */
  cells: Record<string, number | null>
  rate: number | null
  /** Small text under the percentage. */
  label: string
  /** Two short facts, shown next to the year. */
  facts: string[]
}

const INK = '#17110f'
const DARK = '#120f0e'
const CREAM = '#f5efe9'

/** Story keeps everything away from the top and bottom, where Instagram puts its own buttons. */
export const SIZES = {
  story: { w: 1080, h: 1920, circle: 770, year: 1440, mark: 1530 },
  post: { w: 1080, h: 1350, circle: 520, year: 1200, mark: 1280 },
}

export function posterThemes(color: string): PosterTheme[] {
  const solid = [
    { name: tr('Orange', 'Arancione'), bg: '#ff8a5c' },
    { name: tr('Purple', 'Viola'), bg: '#9b6bd6' },
    { name: tr('Green', 'Verde'), bg: '#8fbf8a' },
  ].filter((t) => t.bg !== color)
  return [
    { name: tr('Main colour', 'Colore principale'), bg: color, line: INK, text: INK },
    { name: tr('Dark', 'Scuro'), bg: DARK, line: color, text: CREAM },
    { name: tr('Light', 'Chiaro'), bg: CREAM, line: color === '#ff8a5c' ? '#d65a3a' : color, text: INK },
    ...solid.slice(0, 2).map((t) => ({ ...t, line: INK, text: INK })),
  ]
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
function mix(a: string, b: string, share: number) {
  const [x, y] = [rgb(a), rgb(b)]
  return `rgb(${x.map((v, i) => Math.round(v * share + y[i] * (1 - share))).join(',')})`
}

export function drawPoster(canvas: HTMLCanvasElement, size: PosterSize, theme: PosterTheme, data: PosterData) {
  const { w, h, circle: cy, year: yearY, mark: markY } = SIZES[size]
  canvas.width = w
  canvas.height = h
  const c = canvas.getContext('2d')!
  const cx = w / 2
  const font = (px: number, weight = 600) => (c.font = `${weight} ${px}px Outfit, system-ui, sans-serif`)
  const text = (s: string, x: number, y: number, align: CanvasTextAlign = 'left') => {
    c.textAlign = align
    c.fillText(s, x, y)
  }

  c.fillStyle = theme.bg
  c.fillRect(0, 0, w, h)

  // The year, one line per day.
  const inner = 205
  const length = 195
  const total = dayOfYear(`${data.year}-12-31`)
  c.lineCap = 'round'
  c.lineWidth = 4.6
  for (let i = 0; i < total; i++) {
    const v = data.cells[addDays(`${data.year}-01-01`, i)]
    const a = ((i + 0.5) / total) * 2 * Math.PI - Math.PI / 2
    const end = inner + (v == null ? 3 : length * (0.1 + 0.9 * v))
    c.strokeStyle = mix(theme.line, theme.bg, v == null ? 0.25 : 0.4 + 0.6 * v)
    c.beginPath()
    c.moveTo(cx + inner * Math.cos(a), cy + inner * Math.sin(a))
    c.lineTo(cx + end * Math.cos(a), cy + end * Math.sin(a))
    c.stroke()
  }

  c.fillStyle = theme.text
  font(34)
  let before = 0
  monthLetters().forEach((m, i) => {
    const len = daysInMonth(data.year, i)
    const a = ((before + len / 2) / total) * 2 * Math.PI - Math.PI / 2
    before += len
    text(m, cx + 442 * Math.cos(a), cy + 442 * Math.sin(a) + 12, 'center')
  })

  font(130)
  text(data.rate == null ? '–' : `${Math.round(data.rate * 100)}%`, cx, cy + 32, 'center')
  let px = 36
  do font(px, 500)
  while (c.measureText(data.label).width > 340 && --px > 20)
  text(shorten(c, data.label, 340), cx, cy + 88, 'center')

  const side = 84
  font(190)
  text(String(data.year), side - 8, yearY)
  font(42, 500)
  data.facts.forEach((f, i) => text(f, w - side, yearY - (data.facts.length - 1 - i) * 56 - 4, 'right'))

  // Loop mark and name.
  c.strokeStyle = theme.text
  c.lineWidth = 7
  c.beginPath()
  c.arc(side + 14, markY - 12, 14, -Math.PI * 0.35, Math.PI * 1.25)
  c.stroke()
  font(34)
  text('Dayloop', side + 44, markY)
}

function shorten(c: CanvasRenderingContext2D, s: string, max: number) {
  if (c.measureText(s).width <= max) return s
  while (s && c.measureText(s + '…').width > max) s = s.slice(0, -1)
  return s.trimEnd() + '…'
}

/** The Android app can offer its own share screen, because a WebView has none. */
type NativeShare = { shareImage?: (name: string, base64: string) => void }
const nativeApp = () => (window as unknown as { DayloopNative?: NativeShare }).DayloopNative

export function canShareImage(file: File): boolean {
  const app = nativeApp()
  if (app) return !!app.shareImage
  return !!navigator.canShare?.({ files: [file] })
}

/** False when a plain download cannot work, as inside the Android app. */
export const canDownload = () => !nativeApp()

/** Returns false when the person closes the share screen. */
export async function shareImage(file: File): Promise<boolean> {
  const app = nativeApp()
  if (app?.shareImage) {
    const url = await new Promise<string>((ok, no) => {
      const r = new FileReader()
      r.onload = () => ok(r.result as string)
      r.onerror = () => no(r.error)
      r.readAsDataURL(file)
    })
    app.shareImage(file.name, url.slice(url.indexOf(',') + 1))
    return true
  }
  try {
    await navigator.share({ files: [file] })
    return true
  } catch (e) {
    if ((e as Error).name === 'AbortError') return false
    throw e
  }
}

export function downloadImage(file: File) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
