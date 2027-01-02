import type { Card, State } from './types'
import { tr } from '../../src/prefs'

type Pair = [string, string]

/** Texts a new card starts with. Translated on every board, as long as nobody changed them. */
const DEFAULTS: Pair[] = [
  ["Tonight's one thing", 'La cosa di stasera'],
  ['One thing for tonight', 'Una cosa per stasera'],
  ['On this board', 'Su questa bacheca'],
  ['New list', 'Nuova lista'],
  ['Movement this week', 'Movimento della settimana'],
  ['This week', 'Questa settimana'],
  ['Kept from my screenshots', 'Dai miei screenshot'],
]

/** Texts of the sample week. Only translated on the sample, so a board you wrote yourself never changes. */
const SAMPLE: Pair[] = [
  ['Camera roll, sorted.', 'Galleria in ordine.'],
  ['Tap “Sort” on the screenshots card. Ten minutes, tops.', 'Tocca “Ordina” sulla scheda degli screenshot. Dieci minuti al massimo.'],
  ['Row', 'Vogatore'],
  ['Walk with the dogs', 'Passeggiata con i cani'],
  ['Long walk', 'Passeggiata lunga'],
  ['Mon', 'Lun'],
  ['Tue', 'Mar'],
  ['Wed', 'Mer'],
  ['Thu', 'Gio'],
  ['Sat', 'Sab'],
  ['Rest counts too.', 'Anche il riposo conta.'],
  ['The business', 'Lavoro'],
  ['Approve the Q1 plan', 'Approvare il piano del Q1'],
  ['Second interview, ops lead', 'Secondo colloquio, responsabile operativo'],
  ['Numbers review with my CFO', 'Revisione dei numeri con il CFO'],
  ['Needs a reply', 'Da rispondere'],
  ['Sign up for the co-op field trip', 'Iscrizione alla gita'],
  ["Confirm the kids' cleanings", 'Confermare il dentista dei bambini'],
  ['Sign off on the launch email', "Approvare l'email di lancio"],
  ['Everything else in the inbox can wait', 'Il resto della posta può aspettare'],
  ['School on Monday', 'Scuola lunedì'],
  ['Math', 'Matematica'],
  ['Lesson 14', 'Lezione 14'],
  ['Big kid', 'Il grande'],
  ['Read-aloud', 'Lettura ad alta voce'],
  ['Chapter 6', 'Capitolo 6'],
  ['Together', 'Insieme'],
  ['Nature walk + journal', 'Passeggiata nel verde + diario'],
  ['2pm', 'ore 14'],
  ['Little one', 'Il piccolo'],
  ['Content this week', 'Contenuti della settimana'],
  ['From my saves', 'Dai miei salvati'],
  ['Story', 'Storia'],
  ['Carousel', 'Carosello'],
  ['Sorting my screenshots', 'Come ordino gli screenshot'],
  ['The mental load list', 'La lista del carico mentale'],
  ["What's for dinner tonight", 'Cosa si mangia stasera'],
  ['My Sunday Reset', 'Il mio reset della domenica'],
  ['8 more saved for inspiration', 'Altri 8 salvati come ispirazione'],
  ['Dinners this week', 'Cene della settimana'],
  ['Gluten free', 'Senza glutine'],
  ['Sheet-pan chicken and sweet potatoes', 'Pollo al forno con patate dolci'],
  ['Turkey meatballs', 'Polpette di tacchino'],
  ['Wild rice soup', 'Zuppa di riso selvaggio'],
  ['Stir-fry with rice noodles', 'Spaghetti di riso saltati'],
  ['Open night', 'Serata libera'],
  ['CEO day', 'Giorno da CEO'],
  ['Co-op', 'Doposcuola'],
  ['School + swim', 'Scuola + nuoto'],
  ['Field trip', 'Gita'],
  ['Family', 'Famiglia'],
  ['Sheet-pan dinner', 'Cena al forno'],
  ['Sheet-pan chicken', 'Pollo al forno'],
  ['For Mum', 'Per la mamma'],
  ['Gift idea', 'Idea regalo'],
  ['“Done is kind.”', '“Fatto è meglio.”'],
  ['A quote I loved', 'Una frase che mi piace'],
  ['Velvet + gold', 'Velluto + oro'],
  ['Holiday party look', 'Look per le feste'],
  ['Order #4471', 'Ordine n. 4471'],
  ['Receipt', 'Scontrino'],
  ['Pumpkin pie', 'Torta di zucca'],
  ['Pie recipe', 'Ricetta della torta'],
  ['Trail map', 'Mappa del sentiero'],
  ['Hike route', 'Percorso a piedi'],
  ['Reading nook', 'Angolo lettura'],
  ['Living room idea', 'Idea per il salotto'],
]

/** Boards saved before version 1.3 carry no mark, so look for two cards only the sample has. */
const looksLikeSample = (s: State) =>
  ['Approve the Q1 plan', 'Sign off on the launch email'].every((text) => s.cards.some((c) => c.type === 'list' && c.items.some((i) => i.text === text)))

/** The board with its built-in texts in the current language. */
export function translateBoard(s: State): State {
  const sample = s.sample ?? looksLikeSample(s)
  const pairs = sample ? [...DEFAULTS, ...SAMPLE] : DEFAULTS
  const word = (x: string) => {
    const p = pairs.find((p) => p.includes(x))
    return p ? tr(p[0], p[1]) : x
  }
  const title = (c: Card): Card => {
    const d = { ...c, title: word(c.title) }
    if (d.type === 'focus') return { ...d, text: word(d.text), note: word(d.note) }
    if (!sample) return d
    if (d.type === 'list' || d.type === 'moves')
      return { ...d, footer: word(d.footer), items: d.items.map((i) => ({ ...i, text: word(i.text), detail: word(i.detail), tag: word(i.tag) })) }
    if (d.type === 'plan') return { ...d, footer: word(d.footer), tag: word(d.tag), rows: d.rows.map((r) => ({ ...r, kind: word(r.kind), title: word(r.title) })) }
    return d
  }
  const cards = s.cards.map(title)
  if (!sample) return { ...s, cards }
  return {
    ...s,
    sample: true,
    cards,
    days: s.days.map(word),
    shots: s.shots.map((x) => ({ ...x, caption: word(x.caption), img: picture(x.img, word) })),
  }
}

/** The sample screenshots are small drawings with one line of text inside. */
function picture(img: string, word: (x: string) => string): string {
  const start = 'data:image/svg+xml;charset=utf-8,'
  if (!img.startsWith(start)) return img
  const svg = decodeURIComponent(img.slice(start.length))
  return start + encodeURIComponent(svg.replace(/(fill="#3a302b">)([^<]*)/, (_, tag, text) => tag + word(text)))
}
