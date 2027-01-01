import { useSyncExternalStore } from 'react'
import { native } from './native'

/** Language and theme. Shared by Dayloop and the week page, and kept apart from the habits. */
export type Lang = 'en' | 'it'
export type Theme = 'auto' | 'light' | 'dark'

// index.html and week/index.html read this key too, to set the theme before the first paint.
const KEY = 'dayloop:prefs'
const GROUND = { light: '#f5efe9', dark: '#120f0e' }

interface Prefs {
  lang: Lang
  theme: Theme
}

/** What the person picked. Anything missing follows the defaults below. */
function readChosen(): Partial<Prefs> {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || '{}') ?? {}
    return {
      ...((p.lang === 'en' || p.lang === 'it') && { lang: p.lang }),
      ...((p.theme === 'auto' || p.theme === 'light' || p.theme === 'dark') && { theme: p.theme }),
    }
  } catch {
    return {}
  }
}

const withDefaults = (c: Partial<Prefs>): Prefs => ({
  lang: c.lang ?? (navigator.language.toLowerCase().startsWith('it') ? 'it' : 'en'),
  theme: c.theme ?? 'dark',
})

let chosen = readChosen()
let prefs = withDefaults(chosen)
const listeners = new Set<() => void>()
const systemDark = window.matchMedia('(prefers-color-scheme: dark)')

/** Android's web view doesn't know the phone's theme, so the app tells it. */
const phoneIsDark = () => native?.isNight?.() ?? systemDark.matches

function apply() {
  const light = prefs.theme === 'light' || (prefs.theme === 'auto' && !phoneIsDark())
  const root = document.documentElement
  root.lang = prefs.lang
  if (light) root.dataset.theme = 'light'
  else delete root.dataset.theme
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', light ? GROUND.light : GROUND.dark)
  native?.setLook?.(prefs.lang, light)
}

function refresh() {
  prefs = withDefaults(chosen)
  apply()
  listeners.forEach((f) => f())
}

export function setPrefs(p: Partial<Prefs>) {
  chosen = { ...chosen, ...p }
  try {
    localStorage.setItem(KEY, JSON.stringify(chosen))
  } catch {
    /* private mode: the choice lasts until the page closes */
  }
  refresh()
}

// Changed in the other page or tab, or this page came back from the browser's history.
const reread = () => {
  chosen = readChosen()
  refresh()
}
window.addEventListener('storage', (e) => e.key === KEY && reread())
window.addEventListener('pageshow', (e) => e.persisted && reread())
systemDark.addEventListener('change', apply)
window.addEventListener('dayloop:night', apply)
apply()

/** Components under the one that calls this draw again when the language changes. */
export function usePrefs(): Prefs {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f)
      return () => listeners.delete(f)
    },
    () => prefs,
  )
}

export const lang = (): Lang => prefs.lang
/** Picks the text in the current language. Call it while drawing, never in a module constant. */
export const tr = (en: string, it: string) => (prefs.lang === 'it' ? it : en)
export const num = (n: number) => n.toLocaleString(prefs.lang === 'it' ? 'it-IT' : 'en-GB')
