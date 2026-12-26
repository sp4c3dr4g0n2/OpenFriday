// Pulsanti e campi delle finestre su Windows, letti con UI Automation. Stesse funzioni di accessibile.js, che li legge su Linux.
import { Tr } from '../lingua.js'; import { mano } from './mano.js';
const RUOLI = { Button: Tr('pulsante'), Toggle: Tr('interruttore'), CheckBox: Tr('casella'), RadioButton: Tr('opzione'), Edit: Tr('campo'), Document: Tr('campo'), ComboBox: Tr('elenco a scelta'), MenuItem: Tr('voce di menu'), TabItem: Tr('scheda'), Hyperlink: Tr('collegamento'), ListItem: Tr('voce'), TreeItem: Tr('voce'), Slider: Tr('cursore'), Spinner: Tr('numero'), SplitButton: Tr('pulsante con menu') };
const liscio = t => String(t || '').replace(/[\u200b-\u200f]/g, '').replace(/\s+/g, ' ').trim();
export async function leggi(f, { testo = false, menu = [], tetto = 1500, ms = 3000 } = {}) {
  const r = await mano('leggi', { finestra: f.id, testo, menu, tetto, ms }, ms + 6000); if (!r) return null;
  return { elementi: r.elementi.map((e, i) => ({ o: e.k, n: i + 1, ruolo: e.password ? Tr('campo password') : e.area ? Tr('area di testo') : RUOLI[e.tipo] || Tr('campo'), nome: liscio(e.nome).slice(0, 90), x: e.x, y: e.y, w: e.w, h: e.h, campo: e.campo, spento: e.spento, segno: { spuntata: Tr('spuntata'), scelta: Tr('scelta') }[e.segno] || '', menu: e.menu, aperto: e.aperto, ...(e.campo ? { valore: e.password ? '' : e.valore.replace(/\r\n?/g, '\n') } : {}) })), testo: [...new Set(r.testo.map(t => t.replace(/[ \t]+/g, ' ').replace(/\r\n?/g, '\n').trim()))].join('\n').slice(0, 9000), parziale: r.parziale };
}
export const premi = e => mano('premi', { k: e.o }, 5000).catch(() => false), scrivi = (e, testo) => mano('scrivi', { k: e.o, testo }, 5000).catch(() => false);
