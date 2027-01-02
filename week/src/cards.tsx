import { useRef, useState, type ReactNode } from 'react'
import type { Card, Color, FocusCard, Item, ListCard, MovesCard, PlanCard, Row, Shot } from './types'
import { COLORS } from './types'
import { useStore } from './store'
import { AddLine, Editable, Modal, Pic } from './ui'
import { Icon } from '../../src/icons'
import { weekdayIndex } from './dates'
import { item, uid } from './sample'
import { shrinkImage } from './images'
import { tr } from '../../src/prefs'
import { weekdayLetters, weekdays } from '../../src/dates'

const pad = (n: number) => String(n).padStart(2, '0')

/* ---------------- card frame + menu ---------------- */

function CardMenu({ card, onClose }: { card: Card; onClose: () => void }) {
  const { update, updateCard } = useStore()
  const move = (dir: 'up' | 'down' | 'left' | 'right') =>
    update((d) => {
      const i = d.cards.findIndex((c) => c.id === card.id)
      const c = d.cards[i]
      if (dir === 'left' || dir === 'right') {
        c.col = Math.max(0, Math.min(3, c.col + (dir === 'left' ? -1 : 1)))
        d.cards.splice(i, 1)
        d.cards.push(c)
        return
      }
      const same = d.cards.map((x, j) => [x, j] as const).filter(([x]) => x.col === c.col)
      const pos = same.findIndex(([x]) => x.id === c.id)
      const other = same[dir === 'up' ? pos - 1 : pos + 1]
      if (!other) return
      ;[d.cards[i], d.cards[other[1]]] = [d.cards[other[1]], d.cards[i]]
    })

  return (
    <div className="menu" onMouseLeave={onClose}>
      <div className="swatches">
        {COLORS.map((col: Color) => (
          <button
            key={col}
            className={`swatch c-${col} ${card.color === col ? 'on' : ''}`}
            aria-label={`${tr('Colour', 'Colore')} ${col}`}
            onClick={() => updateCard(card.id, (c) => void (c.color = col))}
          />
        ))}
      </div>
      <div className="menu-moves">
        <button onClick={() => move('left')} aria-label={tr('Move left', 'Sposta a sinistra')}>←</button>
        <button onClick={() => move('up')} aria-label={tr('Move up', 'Sposta su')}>↑</button>
        <button onClick={() => move('down')} aria-label={tr('Move down', 'Sposta giù')}>↓</button>
        <button onClick={() => move('right')} aria-label={tr('Move right', 'Sposta a destra')}>→</button>
      </div>
      <button
        className="menu-danger"
        onClick={() => {
          if (confirm(tr(`Remove “${card.title}”?`, `Eliminare “${card.title}”?`))) update((d) => void (d.cards = d.cards.filter((c) => c.id !== card.id)))
        }}
      >
        {tr('Remove card', 'Elimina scheda')}
      </button>
    </div>
  )
}

function Shell({ card, right, children }: { card: Card; right?: ReactNode; children: ReactNode }) {
  const { updateCard } = useStore()
  const [menu, setMenu] = useState(false)
  return (
    <section className={`card c-${card.color} t-${card.type}`}>
      <header className="card-head">
        <Editable className="kicker" value={card.title} onChange={(v) => updateCard(card.id, (c) => void (c.title = v || tr('Untitled', 'Senza titolo')))} label={tr('Card title', 'Titolo della scheda')} />
        <span className="head-right">{right}</span>
        <button className="dots" aria-label={tr('Card options', 'Opzioni della scheda')} onClick={() => setMenu((m) => !m)}>
          ⋯
        </button>
        {menu && <CardMenu card={card} onClose={() => setMenu(false)} />}
      </header>
      {children}
    </section>
  )
}

/* ---------------- checklist items (shared) ---------------- */

function ItemRow({ it, onChange, onDelete }: { it: Item; onChange: (it: Item) => void; onDelete: () => void }) {
  const [edit, setEdit] = useState(false)
  const [d, setD] = useState(it)
  if (edit)
    return (
      <form
        className="item-edit"
        onSubmit={(e) => {
          e.preventDefault()
          onChange({ ...d, text: d.text.trim() || it.text })
          setEdit(false)
        }}
      >
        <input autoFocus value={d.text} onChange={(e) => setD({ ...d, text: e.target.value })} placeholder={tr('What', 'Cosa')} aria-label={tr('What', 'Cosa')} />
        <div className="item-edit-row">
          <input value={d.detail} onChange={(e) => setD({ ...d, detail: e.target.value })} placeholder={tr('Detail (Lesson 14, 2pm…)', 'Dettaglio (Lezione 14…)')} aria-label={tr('Detail', 'Dettaglio')} />
          <input value={d.tag} onChange={(e) => setD({ ...d, tag: e.target.value })} placeholder={tr('Tag (Mon, Big kid…)', 'Etichetta (Lun…)')} aria-label={tr('Tag', 'Etichetta')} />
        </div>
        <div className="item-edit-row">
          <button type="button" className="link danger" onClick={onDelete}>
            {tr('Delete', 'Elimina')}
          </button>
          <span className="grow" />
          <button type="button" className="link" onClick={() => setEdit(false)}>
            {tr('Cancel', 'Annulla')}
          </button>
          <button type="submit" className="pill dark">
            {tr('Save', 'Salva')}
          </button>
        </div>
      </form>
    )
  return (
    <li className={`item ${it.done ? 'done' : ''}`}>
      <button className="box" aria-label={it.done ? tr(`Uncheck ${it.text}`, `Togli la spunta a ${it.text}`) : tr(`Check ${it.text}`, `Spunta ${it.text}`)} aria-pressed={it.done} onClick={() => onChange({ ...it, done: !it.done })}>
        {it.done && <Icon name="check" size={17} stroke={3.2} />}
      </button>
      <button
        className="item-text"
        onClick={() => {
          setD(it)
          setEdit(true)
        }}
      >
        {it.text}
        {it.detail && <span className="detail"> · {it.detail}</span>}
      </button>
      {it.tag && <span className="tag">{it.tag}</span>}
    </li>
  )
}

function Items({ card }: { card: ListCard | MovesCard }) {
  const { updateCard } = useStore()
  const set = (fn: (items: Item[]) => Item[]) => updateCard<ListCard | MovesCard>(card.id, (c) => void (c.items = fn(c.items)))
  return (
    <>
      <ul className="items">
        {card.items.map((it) => (
          <ItemRow
            key={it.id}
            it={it}
            onChange={(n) => set((xs) => xs.map((x) => (x.id === it.id ? n : x)))}
            onDelete={() => set((xs) => xs.filter((x) => x.id !== it.id))}
          />
        ))}
      </ul>
      <AddLine placeholder={tr('Add a line', 'Aggiungi una riga')} onAdd={(t) => set((xs) => [...xs, item(t)])} />
    </>
  )
}

function Footer({ card }: { card: ListCard | MovesCard | PlanCard }) {
  const { updateCard } = useStore()
  return (
    <div className="footer">
      <Editable
        className={card.footer ? 'note-pill' : 'note-add'}
        value={card.footer}
        placeholder={tr('+ note', '+ nota')}
        label={tr('Card note', 'Nota della scheda')}
        onChange={(v) => updateCard<ListCard>(card.id, (c) => void (c.footer = v))}
      />
    </div>
  )
}

/* ---------------- card bodies ---------------- */

function Focus({ card }: { card: FocusCard }) {
  const { updateCard } = useStore()
  const set = (fn: (c: FocusCard) => void) => updateCard<FocusCard>(card.id, fn)
  return (
    <Shell card={card}>
      <div className="focus-row">
        <div className="focus-words">
          <Editable className={`focus-text ${card.done ? 'struck' : ''}`} value={card.text} onChange={(v) => set((c) => void (c.text = v))} placeholder={tr('The one thing', "L'unica cosa")} />
          <Editable className="focus-note" value={card.note} onChange={(v) => set((c) => void (c.note = v))} placeholder={tr('+ a small note', '+ una piccola nota')} />
        </div>
        <button className={`big-check ${card.done ? 'on' : ''}`} aria-pressed={card.done} aria-label={card.done ? tr('Mark not done', 'Segna come non fatta') : tr('Mark done', 'Segna come fatta')} onClick={() => set((c) => void (c.done = !c.done))}>
          <Icon name="check" size={30} stroke={2.8} />
        </button>
      </div>
    </Shell>
  )
}

function Tally({ card }: { card: Card }) {
  const { state } = useStore()
  const open = state.cards.reduce((n, c) => n + (c.type === 'list' || c.type === 'moves' ? c.items.filter((i) => !i.done).length : 0), 0)
  const inbox = state.shots.filter((s) => s.bin === 'inbox').length
  return (
    <Shell card={card}>
      <div className="tally">
        <span className="tally-num">{open + inbox}</span>
        <span className="tally-words">
          {tr('held here,', 'segnate qui,')}
          <br />
          {tr('0 in your head.', '0 in testa.')}
        </span>
      </div>
    </Shell>
  )
}

function Moves({ card }: { card: MovesCard }) {
  const { updateCard } = useStore()
  const today = weekdayIndex()
  const done = card.marks.filter((m) => m === 2).length
  return (
    <Shell card={card} right={<span className="accent-tag">{tr(`${done} so far`, `${done} finora`)}</span>}>
      <div className="marks">
        {card.marks.map((m, i) => (
          <button
            key={i}
            className={`mark m${m} ${i === today ? 'today' : ''}`}
            aria-label={`${weekdays()[i]}: ${[tr('nothing', 'niente'), tr('planned', 'previsto'), tr('done', 'fatto')][m]}. ${tr('Click to change.', 'Clicca per cambiare.')}`}
            onClick={() => updateCard<MovesCard>(card.id, (c) => void (c.marks[i] = (c.marks[i] + 1) % 3))}
          >
            <span className="mark-day">{weekdayLetters()[i]}</span>
            <span className="dot">{m === 2 && <Icon name="check" size={18} stroke={3.2} />}</span>
          </button>
        ))}
      </div>
      <Items card={card} />
      <Footer card={card} />
    </Shell>
  )
}

function List({ card }: { card: ListCard }) {
  const open = card.items.filter((i) => !i.done).length
  return (
    <Shell card={card} right={<span className="count">{pad(open)}</span>}>
      <Items card={card} />
      <Footer card={card} />
    </Shell>
  )
}

function RowEditor({ row, onSave, onDelete, onClose }: { row: Row; onSave: (r: Row) => void; onDelete?: () => void; onClose: () => void }) {
  const { state } = useStore()
  const [d, setD] = useState(row)
  const saved = state.shots.filter((s) => s.bin !== 'inbox')
  return (
    <Modal title={onDelete ? tr('Edit', 'Modifica') : tr('Add to the plan', 'Aggiungi al piano')} onClose={onClose}>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault()
          onSave(d)
          onClose()
        }}
      >
        <label>
          {tr('Day', 'Giorno')}
          <div className="seg">
            {weekdays().map((n, i) => (
              <button type="button" key={n} className={d.day === i ? 'on' : ''} onClick={() => setD({ ...d, day: i })}>
                {n}
              </button>
            ))}
          </div>
        </label>
        <label>
          {tr('Title', 'Titolo')}
          <input autoFocus value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} placeholder={tr('Turkey meatballs', 'Polpette di tacchino')} />
        </label>
        <label>
          {tr('Kind', 'Tipo')} <span className="dim">{tr('(optional: Reel, Story, Recipe…)', '(facoltativo: Reel, Storia, Ricetta…)')}</span>
          <input value={d.kind} onChange={(e) => setD({ ...d, kind: e.target.value })} />
        </label>
        <label>
          {tr('Picture', 'Immagine')} <span className="dim">{tr('(an emoji, or pick a saved screenshot)', '(una emoji o uno screenshot salvato)')}</span>
          <div className="pic-pick">
            <input className="emoji-in" value={d.pic.startsWith('shot:') ? '' : d.pic} onChange={(e) => setD({ ...d, pic: e.target.value })} placeholder="🍲" aria-label="Emoji" />
            {saved.map((s) => (
              <button type="button" key={s.id} className={`pick ${d.pic === 'shot:' + s.id ? 'on' : ''}`} onClick={() => setD({ ...d, pic: 'shot:' + s.id })} title={s.caption}>
                <img src={s.img} alt={s.caption} />
              </button>
            ))}
          </div>
        </label>
        <div className="form-foot">
          {onDelete && (
            <button type="button" className="link danger" onClick={() => (onDelete(), onClose())}>
              {tr('Delete', 'Elimina')}
            </button>
          )}
          <span className="grow" />
          <button type="submit" className="pill dark">
            {tr('Save', 'Salva')}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function Plan({ card }: { card: PlanCard }) {
  const { updateCard } = useStore()
  const [editing, setEditing] = useState<Row | null>(null)
  const [adding, setAdding] = useState(false)
  const set = (fn: (rows: Row[]) => Row[]) => updateCard<PlanCard>(card.id, (c) => void (c.rows = fn(c.rows).sort((a, b) => a.day - b.day)))
  const today = weekdayIndex()
  const taken = new Set(card.rows.map((r) => r.day))
  const nextFree = [0, 1, 2, 3, 4, 5, 6].find((i) => i >= today && !taken.has(i)) ?? today
  return (
    <Shell
      card={card}
      right={<Editable className="accent-tag" value={card.tag} placeholder={tr('+ tag', '+ etichetta')} label={tr('Card tag', 'Etichetta della scheda')} onChange={(v) => updateCard<PlanCard>(card.id, (c) => void (c.tag = v))} />}
    >
      <ul className="rows">
        {card.rows.map((r) => (
          <li key={r.id}>
            <button className={`row ${r.day === today ? 'today' : ''}`} onClick={() => setEditing(r)}>
              <span className="row-day">{weekdays()[r.day]}</span>
              <Pic pic={r.pic} />
              <span className="row-text">
                {r.kind && <span className="row-kind">{r.kind}</span>}
                <span className="row-title">{r.title || tr('Open', 'Libero')}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <button className="add-row" onClick={() => setAdding(true)}>
        + {tr('Add a day', 'Aggiungi un giorno')}
      </button>
      <Footer card={card} />
      {editing && (
        <RowEditor
          row={editing}
          onClose={() => setEditing(null)}
          onSave={(n) => set((rs) => rs.map((x) => (x.id === n.id ? n : x)))}
          onDelete={() => set((rs) => rs.filter((x) => x.id !== editing.id))}
        />
      )}
      {adding && <RowEditor row={{ id: uid(), day: nextFree, kind: '', title: '', pic: '' }} onClose={() => setAdding(false)} onSave={(n) => set((rs) => [...rs, n])} />}
    </Shell>
  )
}

export function ShotViewer({ shot, onClose }: { shot: Shot; onClose: () => void }) {
  const { update } = useStore()
  const set = (fn: (s: Shot) => void) =>
    update((d) => {
      const s = d.shots.find((x) => x.id === shot.id)
      if (s) fn(s)
    })
  return (
    <Modal title={shot.caption || 'Screenshot'} onClose={onClose}>
      <img className="viewer-img" src={shot.img} alt={shot.caption} />
      <label className="form">
        {tr('Caption', 'Didascalia')}
        <Editable value={shot.caption} onChange={(v) => set((s) => void (s.caption = v))} placeholder={tr('Add a caption', 'Aggiungi una didascalia')} />
      </label>
      <div className="form-foot">
        <button
          className="link danger"
          onClick={() => {
            update((d) => {
              d.shots = d.shots.filter((x) => x.id !== shot.id)
              for (const c of d.cards) if (c.type === 'plan') for (const r of c.rows) if (r.pic === 'shot:' + shot.id) r.pic = ''
            })
            onClose()
          }}
        >
          {tr('Let it go', 'Elimina')}
        </button>
        <span className="grow" />
        <button className="pill" onClick={() => (set((s) => void (s.bin = s.bin === 'recipe' ? 'keep' : 'recipe')), onClose())}>
          {shot.bin === 'recipe' ? tr('Move to Kept', 'Sposta in Conservati') : tr('Move to Recipes', 'Sposta in Ricette')}
        </button>
      </div>
    </Modal>
  )
}

function Kept({ card, onSort }: { card: Card; onSort: () => void }) {
  const { state, update } = useStore()
  const [tab, setTab] = useState<'keep' | 'recipe'>('keep')
  const [open, setOpen] = useState<Shot | null>(null)
  const [busy, setBusy] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const inbox = state.shots.filter((s) => s.bin === 'inbox').length
  const shown = state.shots.filter((s) => s.bin === tab)
  const recipes = state.shots.filter((s) => s.bin === 'recipe').length

  const addFiles = async (files: FileList) => {
    setBusy(true)
    const added: Shot[] = []
    for (const f of Array.from(files)) {
      if (!f.type.startsWith('image/')) continue
      try {
        added.push({ id: uid(), img: await shrinkImage(f), caption: '', bin: 'inbox', added: Date.now() })
      } catch {
        /* skip unreadable file */
      }
    }
    update((d) => void d.shots.push(...added))
    setBusy(false)
  }

  return (
    <Shell card={card} right={<span className="count">{pad(state.shots.length - inbox)}</span>}>
      <div className="tabs">
        <button className={tab === 'keep' ? 'on' : ''} onClick={() => setTab('keep')}>
          {tr('Kept', 'Conservati')}
        </button>
        <button className={tab === 'recipe' ? 'on' : ''} onClick={() => setTab('recipe')}>
          {tr('Recipes', 'Ricette')} · {recipes}
        </button>
      </div>
      {shown.length ? (
        <div className="tiles">
          {shown.map((s) => (
            <button key={s.id} className="tile" onClick={() => setOpen(s)}>
              <img src={s.img} alt="" />
              <span>{s.caption || tr('Untitled', 'Senza titolo')}</span>
            </button>
          ))}
        </div>
      ) : (
        <p className="empty">{tr('Nothing here yet. Add screenshots, then sort them.', 'Ancora niente. Aggiungi degli screenshot, poi ordinali.')}</p>
      )}
      <div className="kept-actions">
        <button className="pill" onClick={() => file.current?.click()} disabled={busy}>
          {busy ? tr('Adding…', 'Un attimo…') : tr('+ Add screenshots', '+ Aggiungi screenshot')}
        </button>
        {inbox > 0 && (
          <button className="pill dark" onClick={onSort}>
            {tr('Sort', 'Ordina')} {inbox}
          </button>
        )}
        <input
          ref={file}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            if (e.target.files?.length) addFiles(e.target.files)
            e.target.value = ''
          }}
        />
      </div>
      {open && <ShotViewer shot={state.shots.find((s) => s.id === open.id) ?? open} onClose={() => setOpen(null)} />}
    </Shell>
  )
}

export function CardView({ card, onSort }: { card: Card; onSort: () => void }) {
  switch (card.type) {
    case 'focus':
      return <Focus card={card} />
    case 'tally':
      return <Tally card={card} />
    case 'list':
      return <List card={card} />
    case 'moves':
      return <Moves card={card} />
    case 'plan':
      return <Plan card={card} />
    case 'kept':
      return <Kept card={card} onSort={onSort} />
  }
}
