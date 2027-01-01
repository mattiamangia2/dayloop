import { Icon } from '../icons'
import { tr } from '../prefs'

const COFFEE = 'https://www.buymeacoffee.com/curlybracketslab'

/** A voluntary tip. Google Play doesn't allow this kind of link, so build with VITE_PLAY=1 to leave it out. */
export function Support() {
  if (import.meta.env.VITE_PLAY) return null
  return (
    <section>
      <div className="kicker" style={{ marginTop: 18 }}>{tr('Support Dayloop', 'Sostieni Dayloop')}</div>
      <p className="dim small">{tr('Dayloop is free, with no ads. If it helps you, you can buy me a coffee.', 'Dayloop è gratis e senza pubblicità. Se ti è utile, puoi offrirmi un caffè.')}</p>
      <div className="btn-row support">
        <a className="btn" href={COFFEE} target="_blank" rel="noopener noreferrer">
          <Icon name="coffee" size={16} /> {tr('Buy me a coffee', 'Offrimi un caffè')}
        </a>
        <img className="hide-sm" src="./coffee-qr.png" width={104} height={104} alt={tr('QR code for', 'Codice QR per') + ' buymeacoffee.com/curlybracketslab'} loading="lazy" />
      </div>
    </section>
  )
}
