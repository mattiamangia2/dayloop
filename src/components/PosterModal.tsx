import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '../icons'
import { SIZES, canDownload, canShareImage, downloadImage, drawPoster, posterThemes, shareImage, type PosterData, type PosterSize } from '../poster'
import { useUI } from '../ui'

export function PosterModal({ data, color, onClose }: { data: PosterData; color: string; onClose: () => void }) {
  const { toast } = useUI()
  const canvas = useRef<HTMLCanvasElement>(null)
  const [size, setSize] = useState<PosterSize>('story')
  const [themeIndex, setThemeIndex] = useState(0)
  // Made ahead of the tap: browsers only open the share screen right after one.
  const [file, setFile] = useState<File | null>(null)
  const themes = useMemo(() => posterThemes(color), [color])

  useEffect(() => {
    let stale = false
    setFile(null)
    const draw = () => {
      if (stale || !canvas.current) return
      drawPoster(canvas.current, size, themes[themeIndex], data)
      canvas.current.toBlob((b) => {
        if (b && !stale) setFile(new File([b], `dayloop-${data.year}-${size}.png`, { type: 'image/png' }))
      }, 'image/png')
    }
    // Offline the font may be missing: draw with the system font then.
    Promise.all(['500 40px Outfit', '600 40px Outfit'].map((f) => document.fonts.load(f))).then(draw, draw)
    return () => {
      stale = true
    }
  }, [size, themeIndex, themes, data])

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])

  const share = async () => {
    try {
      await shareImage(file!)
    } catch {
      toast('Could not open sharing', canDownload() ? 'Save the picture instead' : undefined)
    }
  }
  const save = () => {
    downloadImage(file!)
    toast('Poster saved', 'Look in your downloads')
  }
  const sharing = !!file && canShareImage(file)

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal poster" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={`Your ${data.year} poster`}>
        <div className="modal-head">
          <h3>Your {data.year} poster</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="x" />
          </button>
        </div>
        <div className="poster-view">
          <canvas ref={canvas} width={SIZES[size].w} height={SIZES[size].h} role="img" aria-label={`${data.year}, ${data.label}, ${data.facts.join(', ')}`} />
        </div>
        <div className="seg">
          {(['story', 'post'] as const).map((s) => (
            <button key={s} className={size === s ? 'on' : ''} aria-pressed={size === s} onClick={() => setSize(s)}>
              {s === 'story' ? 'Story' : 'Post'}
            </button>
          ))}
        </div>
        <div className="poster-colors">
          {themes.map((t, i) => (
            <button
              key={t.name}
              className={i === themeIndex ? 'on' : ''}
              style={{ background: t.bg, color: t.line }}
              aria-label={t.name}
              aria-pressed={i === themeIndex}
              onClick={() => setThemeIndex(i)}
            >
              <Icon name="yearLoop" size={24} />
            </button>
          ))}
        </div>
        {(sharing || !file) && (
          <button className="btn primary block" disabled={!file} onClick={share}>
            Share
          </button>
        )}
        {canDownload() && (
          <button className={`btn block ${file && !sharing ? 'primary' : ''}`} disabled={!file} onClick={save}>
            <Icon name="download" size={18} /> Save picture
          </button>
        )}
      </div>
    </div>
  )
}
