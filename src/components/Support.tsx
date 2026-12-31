import { Icon } from '../icons'

const COFFEE = 'https://www.buymeacoffee.com/curlybracketslab'

/** A voluntary tip. Google Play doesn't allow this kind of link, so build with VITE_PLAY=1 to leave it out. */
export function Support() {
  if (import.meta.env.VITE_PLAY) return null
  return (
    <section>
      <div className="kicker" style={{ marginTop: 18 }}>Support Dayloop</div>
      <p className="dim small">Dayloop is free, with no ads. If it helps you, you can buy me a coffee.</p>
      <div className="btn-row support">
        <a className="btn" href={COFFEE} target="_blank" rel="noopener noreferrer">
          <Icon name="coffee" size={16} /> Buy me a coffee
        </a>
        <img className="hide-sm" src="./coffee-qr.png" width={104} height={104} alt="QR code for buymeacoffee.com/curlybracketslab" loading="lazy" />
      </div>
    </section>
  )
}
