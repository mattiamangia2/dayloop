import { setPrefs, tr, usePrefs, type Lang, type Theme } from '../prefs'

/** Language and theme switches, in the Settings of both pages. */
export function Look() {
  const { lang, theme } = usePrefs()
  const langs: [Lang, string][] = [['en', 'English'], ['it', 'Italiano']]
  const themes: [Theme, string][] = [['auto', 'Auto'], ['light', tr('Light', 'Chiaro')], ['dark', tr('Dark', 'Scuro')]]
  return (
    <>
      <Choice label={tr('Language', 'Lingua')} options={langs} value={lang} onPick={(l) => setPrefs({ lang: l })} />
      <Choice label={tr('Theme', 'Tema')} options={themes} value={theme} onPick={(t) => setPrefs({ theme: t })} />
    </>
  )
}

function Choice<T extends string>({ label, options, value, onPick }: { label: string; options: [T, string][]; value: T; onPick: (v: T) => void }) {
  return (
    <div className="field" role="group" aria-label={label}>
      <span className="kicker">{label}</span>
      <div className="seg">
        {options.map(([id, name]) => (
          <button key={id} type="button" lang={id === 'en' || id === 'it' ? id : undefined} className={value === id ? 'on' : ''} aria-pressed={value === id} onClick={() => onPick(id)}>
            {name}
          </button>
        ))}
      </div>
    </div>
  )
}
