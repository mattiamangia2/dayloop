import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from './store'
import { UICtx, type UI } from './ui'
import type { View } from './types'
import { todayKey } from './dates'
import { dayStats, groupStreak } from './stats'
import { native } from './native'
import { Icon } from './icons'
import { Ring } from './components/Ring'
import { DayModal } from './components/DayModal'
import { Settings } from './components/Settings'
import { Today } from './views/Today'
import { Habits } from './views/Habits'
import { Year } from './views/Year'
import { Insights } from './views/Insights'
import { tr } from './prefs'

const TABS: { id: View; label: [string, string]; icon: string }[] = [
  { id: 'today', label: ['Today', 'Oggi'], icon: 'loop' },
  { id: 'habits', label: ['Habits', 'Abitudini'], icon: 'sliders' },
  { id: 'year', label: ['Year', 'Anno'], icon: 'yearLoop' },
  { id: 'insights', label: ['Insights', 'Analisi'], icon: 'bars' },
]

function readView(): View {
  const h = location.hash.slice(1)
  return (TABS.find((t) => t.id === h)?.id ?? 'today') as View
}

export default function App() {
  const { state } = useStore()
  const [view, setView] = useState<View>(readView)
  const [today, setToday] = useState(todayKey)
  const [toastMsg, setToastMsg] = useState<{ title: string; detail?: string; n: number } | null>(null)
  const [dayOpen, setDayOpen] = useState<string | null>(null)
  const [settings, setSettings] = useState(false)
  const [newSignal, setNewSignal] = useState(0)
  const toastTimer = useRef<number>()

  // Roll over at midnight.
  useEffect(() => {
    const t = window.setInterval(() => setToday(todayKey()), 30_000)
    return () => window.clearInterval(t)
  }, [])

  useEffect(() => {
    const onHash = () => setView(readView())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  // Opened from a widget: show the page itself, without a window left open from before.
  useEffect(() => {
    const onOpen = () => {
      setSettings(false)
      setDayOpen(null)
    }
    window.addEventListener('dayloop:open', onOpen)
    return () => window.removeEventListener('dayloop:open', onOpen)
  }, [])

  const go = useCallback((v: View) => {
    setView(v)
    history.replaceState(null, '', `#${v}`)
    window.scrollTo({ top: 0 })
  }, [])

  const toast = useCallback((title: string, detail?: string) => {
    setToastMsg({ title, detail, n: Date.now() })
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToastMsg(null), 2600)
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.closest('input, textarea, select, [contenteditable]') || e.metaKey || e.ctrlKey || e.altKey) return
      if (dayOpen || settings) return
      const i = ['1', '2', '3', '4'].indexOf(e.key)
      if (i >= 0) go(TABS[i].id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, dayOpen, settings])

  const ui: UI = useMemo(
    () => ({
      today,
      view,
      go,
      toast,
      newHabit: () => {
        go('habits')
        setNewSignal((n) => n + 1)
      },
      openDay: setDayOpen,
    }),
    [today, view, go, toast],
  )

  const t = dayStats(state, today)
  const perfect = useMemo(() => groupStreak(state, state.habits, today), [state, today])

  return (
    <UICtx.Provider value={ui}>
      <div className="app">
        <header className="topbar">
          <div className="brand">
            <span className="brand-mark">
              <Icon name="loop" size={20} />
            </span>
            <span>Dayloop</span>
          </div>
          <nav className="tabs" role="tablist">
            {TABS.map((tab, i) => (
              <button
                key={tab.id}
                role="tab"
                aria-selected={view === tab.id}
                className={`tab ${view === tab.id ? 'on' : ''}`}
                onClick={() => go(tab.id)}
                aria-label={tr(...tab.label)}
                title={`${tr(...tab.label)} (${i + 1})`}
              >
                <Icon name={tab.icon} size={19} />
                <span>{tr(...tab.label)}</span>
              </button>
            ))}
          </nav>
          <div className="top-right">
            <a className="pill app-switch" href="./week/" title={tr('Switch to Week at a Glance', 'Vai alla tua settimana')}>
              <Icon name="grid" size={15} />
              <span className="hide-sm">{tr('My week', 'Settimana')}</span>
            </a>
            <button className="pill hide-sm" onClick={() => go('today')} title={tr('Done today', 'Fatte oggi')}>
              <Ring value={t.due ? t.done / t.due : 0} size={18} stroke={3} color={t.due && t.done === t.due ? 'var(--good)' : 'var(--text)'} />
              <b>
                {t.done}/{t.due}
              </b>
              <span className="dim hide-sm">{tr('today', 'oggi')}</span>
            </button>
            <div className="pill" title={tr('Perfect days in a row', 'Giorni perfetti di fila')}>
              <Icon name="flame" size={15} className="flame" />
              <b>{perfect}</b>
              <span className="dim hide-sm">{perfect === 1 ? tr('perfect day', 'giorno perfetto') : tr('perfect days', 'giorni perfetti')}</span>
            </div>
            <button className="icon-btn round" onClick={() => setSettings(true)} aria-label={tr('Settings', 'Impostazioni')}>
              <Icon name="settings" size={17} />
            </button>
          </div>
        </header>

        <main className="main" key={view}>
          {view === 'today' && <Today />}
          {view === 'habits' && <Habits newSignal={newSignal} />}
          {view === 'year' && <Year />}
          {view === 'insights' && <Insights />}
        </main>

        <footer className="footbar">
          <div className="keys hide-sm">
            <kbd>←</kbd>
            <kbd>→</kbd> {tr('move', 'sposta')} <kbd>↵</kbd> {tr('check', 'segna')} <kbd>1</kbd>–<kbd>4</kbd> {tr('views', 'pagine')}
          </div>
          <div className="dim">
            {state.isSample ? (
              <>
                {tr('Sample year of a made-up person.', 'Anno di esempio di una persona inventata.')}{' '}
                <button className="link" onClick={() => setSettings(true)}>
                  {tr('Start your own', 'Inizia il tuo')}
                </button>
              </>
            ) : (
              native ? tr('Saved on this phone', 'Salvato su questo telefono') : tr('Saved in this browser', 'Salvato in questo browser')
            )}
          </div>
        </footer>

        {toastMsg && (
          <div className="toast" key={toastMsg.n}>
            <span className="toast-check">
              <Icon name="check" size={14} stroke={3} />
            </span>
            <b>{toastMsg.title}</b>
            {toastMsg.detail && <span className="dim">{toastMsg.detail}</span>}
          </div>
        )}
        {dayOpen && <DayModal date={dayOpen} onClose={() => setDayOpen(null)} />}
        {settings && <Settings onClose={() => setSettings(false)} />}
      </div>
    </UICtx.Provider>
  )
}
