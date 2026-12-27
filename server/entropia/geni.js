// L'entropia dentro l'entropia: le regole con cui si prova cambiano anche loro, e restano solo se fanno rendere di più.
// Tu (o Friday) scegli i limiti nelle impostazioni; questi numeri si muovono dentro quei limiti, e non li superano mai.
import { Tr } from '../lingua.js';
import { db } from '../db.js'; import { cfg, salva } from '../config.js'; import { emetti } from '../bus.js';
db.exec(`CREATE TABLE IF NOT EXISTS entropia_geni(id INTEGER PRIMARY KEY, quando INTEGER NOT NULL, da INTEGER, geni TEXT NOT NULL, perche TEXT, chi TEXT, stato TEXT NOT NULL, resa REAL, prove INTEGER DEFAULT 0)`);
const p = s => db.prepare(s), stringi = (x, a, b) => Math.min(b, Math.max(a, x)), tondo = x => Math.round(x * 1000) / 1000;
/** Nome, spiegazione, valore di partenza e limiti di ogni regola. `mutazione` è quanto le altre regole possono spostarsi: cambia anche lei. */
export const REGOLE = {
  ritmo: [Tr('Ritmo'), Tr('Quanto accorcia o allunga le pause fra una prova e l\'altra'), 1, 0.5, 3], salto: [Tr('Audacia'), Tr('Quanto si allontana dalla libertà che hai scelto'), 0, -0.3, 0.3], respiro: [Tr('Respiro'), Tr('Quanto si distanziano le spinte leggere, una dopo l\'altra'), 2, 1.3, 4],
  mutazione: [Tr('Ampiezza'), Tr('Quanto cambia le proprie regole ogni volta'), 0.25, 0.05, 0.8], esame: [Tr('Pazienza'), Tr('Dopo quante prove giudica se una regola nuova conviene'), 8, 5, 25],
};
/** Quanto vale una prova. Anche scoprire che una cosa non serve insegna qualcosa; un errore, o un tuo "annulla", no. */
export const VALE = { tenuto: 1, scartato: 0.25, niente: 0, errore: -0.4, annullato: -1 };
const PESO = [0.15, 4];
export const pulisci = g => ({ pesi: Object.fromEntries(Object.entries(g?.pesi || {}).filter(([, x]) => Number.isFinite(+x)).map(([k, x]) => [k, tondo(stringi(+x, ...PESO))])), ...Object.fromEntries(Object.entries(REGOLE).map(([k, [, , v, a, b]]) => { const x = Number.isFinite(+g?.[k]) && g?.[k] !== null && g?.[k] !== '' ? +g[k] : v; return [k, k === 'esame' ? Math.round(stringi(x, a, b)) : tondo(stringi(x, a, b))]; })) });
const riga = r => r && { ...r, geni: pulisci(JSON.parse(r.geni)) };
export const attuale = () => { let r = p("SELECT * FROM entropia_geni WHERE stato='in uso' ORDER BY id DESC LIMIT 1").get(); if (!r) { p("INSERT INTO entropia_geni(quando,geni,perche,chi,stato) VALUES(?,?,?,?,'in uso')").run(Date.now(), JSON.stringify(pulisci({})), Tr('Le regole di partenza'), 'utente'); r = p("SELECT * FROM entropia_geni WHERE stato='in uso' ORDER BY id DESC LIMIT 1").get(); } return riga(r); };
export const geni = () => attuale().geni, storia = (n = 12) => p('SELECT * FROM entropia_geni ORDER BY id DESC LIMIT ?').all(n).map(riga);
/** Quanto hanno reso le prove fatte con certe regole. Un "annulla" arrivato dopo conta, perché si rilegge ogni volta. */
export function resa(id) { const l = p("SELECT esito FROM entropia_giri WHERE geni=? AND esito<>'corre' AND via<>'chiesta'").all(id); return { prove: l.length, resa: l.length ? tondo(l.reduce((s, x) => s + (VALE[x.esito] || 0), 0) / l.length) : null }; }
function metti(g, { chi, perche, da }) { p("UPDATE entropia_geni SET stato='superata' WHERE stato='in uso'").run(); const id = Number(p("INSERT INTO entropia_geni(quando,da,geni,perche,chi,stato) VALUES(?,?,?,?,?,'in uso')").run(Date.now(), da || null, JSON.stringify(pulisci(g)), perche, chi).lastInsertRowid); emetti('entropia', { fase: 'geni', id }); return id; }
/** Una regola cambiata da te o da Friday. Quelle che tocchi tu restano ferme finché non le lasci andare di nuovo. */
export function cambia(d, chi = 'utente', perche) { const a = attuale(), n = { ...a.geni, ...d, pesi: { ...a.geni.pesi, ...d.pesi } }, toccate = [...Object.keys(d).filter(k => REGOLE[k] && +d[k] !== a.geni[k]), ...Object.keys(d.pesi || {}).map(k => 'peso:' + k)]; if (!toccate.length) return a.id; if (chi === 'utente') { cfg.entropia.ferme = [...new Set([...cfg.entropia.ferme, ...toccate])]; salva(); } return metti(n, { chi, perche: perche || Tr`Cambiate a mano: ${toccate.map(nomeDi).join(', ')}`, da: a.id }); }
export const libera = k => { cfg.entropia.ferme = k ? cfg.entropia.ferme.filter(x => x !== k) : []; salva(); emetti('entropia', { fase: 'geni' }); };
export const riparti = () => { libera(); return metti({}, { chi: 'utente', perche: Tr('Tornate alle regole di partenza') }); };
/** Tornando alla base le regole che ha cambiato da sola ripartono; quelle che hai fissato tu restano dove le hai messe. */
export const daCapo = () => { const a = attuale(), f = cfg.entropia.ferme; return metti({ ...Object.fromEntries(Object.keys(REGOLE).filter(k => f.includes(k)).map(k => [k, a.geni[k]])), pesi: Object.fromEntries(Object.entries(a.geni.pesi).filter(([k]) => f.includes('peso:' + k))) }, { chi: 'utente', perche: Tr('Tornate alla base') }); };
let nomi = {}; export const conosci = l => { nomi = l; }; const nomeDi = k => k.startsWith('peso:') ? Tr`quanto prova "${nomi[k.slice(5)] || k.slice(5)}"` : REGOLE[k]?.[0].toLowerCase() || k;

/** Una mutazione: chi ha reso di più pesa un po' di più, e una o due regole si spostano a caso. */
export function muta(g, conti, tipi, { ferme = [], caso = Math.random } = {}) {
  const n = structuredClone(g), toccate = [], dado = () => (caso() + caso() + caso()) * 2 / 3 - 1, libero = k => !ferme.includes(k);
  if (libero('mutazione')) n.mutazione = g.mutazione * Math.exp(dado() * 0.4); // prima il passo, poi i passi: così sopravvive il passo che produce regole buone
  const m = stringi(n.mutazione, 0.05, 0.8), scelti = tipi.filter(t => libero('peso:' + t)); for (const t of scelti) { const c = conti[t]; if (!c || c.prove < 3) continue; const v = c.valore / c.prove, x = (n.pesi[t] ?? 1) * Math.exp(m * (v - 0.35)); if (Math.abs(x - (n.pesi[t] ?? 1)) > 0.02) { n.pesi[t] = x; toccate.push('peso:' + t); } }
  if (scelti.length) { const t = scelti[Math.floor(caso() * scelti.length) % scelti.length]; n.pesi[t] = (n.pesi[t] ?? 1) * Math.exp(m * 2 * dado()); toccate.push('peso:' + t); }
  const altre = ['ritmo', 'salto', 'respiro', 'esame'].filter(libero); if (altre.length) { const k = altre[Math.floor(caso() * altre.length) % altre.length], [, , , a, b] = REGOLE[k]; n[k] = n[k] + dado() * m * (b - a); toccate.push(k); }
  return { geni: pulisci(n), toccate: [...new Set(toccate)] };
}
/** Dopo abbastanza prove: se le regole nuove hanno reso meno di quelle di prima si torna indietro, altrimenti si parte da lì per provarne altre. */
export function evolvi(tipi, caso = Math.random) {
  if (cfg.entropia.meta === false) return null; const a = attuale(), r = resa(a.id); if (r.prove < a.geni.esame) return null; p('UPDATE entropia_geni SET resa=?, prove=? WHERE id=?').run(r.resa, r.prove, a.id);
  const padre = a.da && riga(p('SELECT * FROM entropia_geni WHERE id=?').get(a.da)), prima = padre && a.chi === 'entropia' ? resa(padre.id) : null;
  if (prima?.prove >= 3 && r.resa < prima.resa - 0.05) { p("UPDATE entropia_geni SET stato='scartata' WHERE id=?").run(a.id); p("UPDATE entropia_geni SET stato='in uso' WHERE id=?").run(padre.id); emetti('entropia', { fase: 'geni', id: padre.id }); return { fa: 'indietro', prima: prima.resa, dopo: r.resa }; }
  const conti = {}; for (const x of p("SELECT tipo, esito FROM entropia_giri WHERE esito<>'corre' ORDER BY id DESC LIMIT 120").all()) { const c = conti[x.tipo] ||= { prove: 0, valore: 0 }; c.prove++; c.valore += VALE[x.esito] || 0; }
  const n = muta(a.geni, conti, tipi, { ferme: cfg.entropia.ferme, caso }); if (!n.toccate.length) return null; metti(n.geni, { chi: 'entropia', perche: Tr`Prova a cambiare: ${n.toccate.map(nomeDi).join(', ')}`, da: a.id }); return { fa: 'muta', toccate: n.toccate, resa: r.resa };
}
