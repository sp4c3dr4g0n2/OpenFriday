// Libreria personale: le cartelle scelte dall'utente diventano ricercabili. L'indice resta in questo PC.
import { VUOTE_EN } from './inglese.js';
import { Tr } from './lingua.js';
import fs from 'node:fs/promises'; import path from 'node:path'; import os from 'node:os';
import { db } from './db.js'; import { cfg, salva } from './config.js'; import { emetti } from './bus.js'; import { reale, sensibile, dentro } from './regole.js'; import { testoDi } from './documenti.js'; import { piatto } from './util.js';
db.exec(`CREATE TABLE IF NOT EXISTS lib_doc(id INTEGER PRIMARY KEY, percorso TEXT UNIQUE NOT NULL, modificato INTEGER, dimensione INTEGER, pezzi INTEGER DEFAULT 0, errore TEXT);
CREATE TABLE IF NOT EXISTS lib_pezzi(id INTEGER PRIMARY KEY, doc INTEGER NOT NULL REFERENCES lib_doc(id) ON DELETE CASCADE, luogo TEXT, testo TEXT);
CREATE INDEX IF NOT EXISTS lib_pd ON lib_pezzi(doc);
CREATE VIRTUAL TABLE IF NOT EXISTS lib_f USING fts5(testo, nome, content='', contentless_delete=1, tokenize='unicode61 remove_diacritics 2');
CREATE TRIGGER IF NOT EXISTS lib_d AFTER DELETE ON lib_pezzi BEGIN DELETE FROM lib_f WHERE rowid=old.id; END;`);
const EST = new Set('pdf docx odt pptx xlsx ods md txt csv tsv tex rst org html htm json yaml yml toml ini log js mjs cjs ts tsx jsx py sh bash c h cpp hpp rs go java kt cs php rb sql css xml srt vtt'.split(' ').map(e => '.' + e)), SALTA = new Set(['node_modules', 'venv', '__pycache__', 'dist', 'build', 'target', 'vendor']);
const MAX = 20000, H = os.homedir();
/** Le cartelle dei progetti entrano da sole; le altre le sceglie l'utente. */
export const radici = () => [...new Set([...cfg.libreria.cartelle, path.join(cfg.cartella, 'Progetti')])];
async function* file(d, livello = 0) {
  if (livello > 12) return; let l; try { l = await fs.readdir(d, { withFileTypes: true }); } catch { return; }
  for (const x of l) { if (x.name.startsWith('.')) continue; const f = path.join(d, x.name); if (x.isDirectory()) { if (!SALTA.has(x.name)) yield* file(f, livello + 1); } else if (x.isFile() && EST.has(path.extname(x.name).toLowerCase()) && !sensibile(f)) yield f; }
}
/** Divide il testo in pezzi di circa 900 caratteri, ognuno con la pagina o la riga da cui comincia. */
export function spezza(testo, est) {
  const r = [], blocchi = []; if (est === '.pdf' && testo.includes('\f')) testo.split('\f').forEach((p, i) => blocchi.push([`p. ${i + 1}`, p])); else if (est === '.pptx') testo.split('\f').forEach((p, i) => blocchi.push([Tr`diapositiva ${i + 1}`, p])); else if (est === '.xlsx' || est === '.ods') testo.split('\f').forEach((p, i) => blocchi.push([p.match(/^(?:Foglio|Sheet) "(.{1,40}?)"\n/)?.[1].replace(/^/, Tr('foglio ')) || Tr`foglio ${i + 1}`, p])); else blocchi.push([null, testo]);
  for (const [luogo, t] of blocchi) { let c = '', riga = 1, da = 1; const fine = () => { if (c.trim().length > 1) r.push({ luogo: luogo || Tr`riga ${da}`, testo: c.trim() }); };
    for (const x of t.split('\n')) { for (let k = 0; k === 0 || k < x.length; k += 900) { const pz = x.slice(k, k + 900); if (c.length + pz.length > 900 && c.trim()) { fine(); const coda = c.slice(-140); c = coda.slice(coda.search(/\s/) + 1) + '\n'; da = riga; } if (!c.trim()) da = riga; c += pz + '\n'; } riga++; } fine(); }
  return r;
}
let corso = null, stato = { inCorso: false, fatti: 0, totale: 0 }, assenti = [];
const dici = () => emetti('libreria', { stato: riassunto() });
export const riassunto = () => ({ ...stato, cartelle: cfg.libreria.cartelle, assenti: assenti.filter(r => cfg.libreria.cartelle.includes(r)), documenti: db.prepare('SELECT count(*) n FROM lib_doc WHERE errore IS NULL').get().n, pezzi: db.prepare('SELECT count(*) n FROM lib_pezzi').get().n, errori: db.prepare('SELECT percorso, errore FROM lib_doc WHERE errore IS NOT NULL ORDER BY percorso LIMIT 40').all() });
export function aggiorna() {
  return corso ||= (async () => {
    stato = { inCorso: true, fatti: 0, totale: 0 }; dici(); const noti = new Map(db.prepare('SELECT * FROM lib_doc').all().map(d => [d.percorso, d])), visti = new Set(), da = []; let t = 0; assenti = [];
    try {
      for (const r of radici()) if (!await fs.stat(r).catch(() => null)) assenti.push(r); else for await (const f of file(r)) { if (visti.size >= MAX) break; if (visti.has(f)) continue; const s = await fs.stat(f).catch(() => null); if (!s) continue; visti.add(f); const n = noti.get(f); if (!n || n.modificato !== Math.round(s.mtimeMs) || n.dimensione !== s.size) da.push([f, s]); }
      // Un disco scollegato non è una cartella svuotata: ciò che era già letto resta cercabile.
      for (const [f, d] of noti) if (!visti.has(f) && !assenti.some(r => dentro(f, r))) db.prepare('DELETE FROM lib_doc WHERE id=?').run(d.id);
      stato.totale = da.length; dici();
      for (const [f, s] of da) {
        const est = path.extname(f).toLowerCase(), nome = path.basename(f); let l = [], errore = null; try { if (s.size > 40e6) throw new Error('Oltre 40 MB'); l = spezza((await testoDi(f, true)).slice(0, 3e6), est); } catch (e) { errore = String(e.message).slice(0, 160); }
        db.exec('BEGIN'); try { db.prepare('DELETE FROM lib_doc WHERE percorso=?').run(f); const id = Number(db.prepare('INSERT INTO lib_doc(percorso,modificato,dimensione,pezzi,errore) VALUES(?,?,?,?,?)').run(f, Math.round(s.mtimeMs), s.size, l.length, errore).lastInsertRowid), a = db.prepare('INSERT INTO lib_pezzi(doc,luogo,testo) VALUES(?,?,?)'), b = db.prepare('INSERT INTO lib_f(rowid,testo,nome) VALUES(?,?,?)'); for (const p of l) b.run(a.run(id, p.luogo, p.testo).lastInsertRowid, p.testo, nome.replace(/[_.-]/g, ' ')); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
        stato.fatti++; if (Date.now() - t > 700) { t = Date.now(); dici(); } await new Promise(r => setImmediate(r));
      }
    } finally { stato.inCorso = false; corso = null; dici(); } return riassunto();
  })();
}
const VUOTE = new Set((VUOTE_EN + ' ' + 'il lo la i gli le un uno una di a da in con su per tra fra e o ma se che chi cui non piu come quando dove quale quali quanto quanta quanti cosa del dello della dei degli delle al allo alla ai agli alle dal dallo dalla nel nello nella nei sul sulla sono sei è ha ho hai era the of and to in is for what mio mia miei mie dice detto documento documenti file').split(' '));
const radice = w => w.length >= 5 ? w.replace(/[aeiou]{1,2}$/, '') : w;
const parole = t => new Set((piatto(t).match(/[\p{L}\p{N}]{4,}/gu) || []).filter(x => !VUOTE.has(x)).map(radice));
/** Quante parole importanti hanno in comune una frase e un brano. */
export const comuni = (a, b) => { const x = parole(b); let n = 0; for (const p of parole(a)) if (x.has(p)) n++; return n; };
/** Un modello piccolo può sbagliare il codice di una fonte: si riporta al brano che contiene davvero quelle parole, altrimenti si toglie. */
export function correggiCitazioni(testo, trovati) {
  if (!/\[L\d/.test(testo)) return testo; const noti = new Set(trovati.map(x => String(x.id)));
  return testo.split(/(```[\s\S]*?```)/).map((pezzo, i) => i % 2 ? pezzo : pezzo.replace(/(\[L\d+(?:\s*[,;]\s*L\d+)*\])\([^)\n]*\)/g, '$1').split('\n').map(riga => riga.replace(/( ?)\[(L\d+(?:\s*[,;]\s*L\d+)*)\]/g, (m, sp, codici) => {
    const l = codici.match(/\d+/g), buoni = l.filter(x => noti.has(x)), voti = trovati.map(x => { const b = x.nome + ' ' + x.testo; return [comuni(riga, b) + comuni(testo, b) / 4, String(x.id)]; }).sort((a, b) => b[0] - a[0]), [v] = voti;
    // Anche un codice esistente può indicare il pezzo accanto: si cambia solo se un altro brano dice chiaramente di più.
    if (buoni.length === 1 && l.length === 1) { const suo = voti.find(x => x[1] === buoni[0]); return v[0] >= suo[0] * 2 + 2 ? `${sp}[L${v[1]}]` : m; } if (buoni.length === l.length) return m;
    if (!buoni.length && v?.[0] >= 2) buoni.push(v[1]);
    return buoni.length ? `${sp}[${buoni.map(x => 'L' + x).join(', ')}]` : '\0';
  }).replace(/ ?\([\s,;]*\0[\s\0,;]*\)/g, '').replace(/\0/g, '')).join('\n')).join('');
}
/** I modelli a volte inventano la cartella. Vale solo se contiene davvero documenti della libreria, per percorso o per nome. */
function ambito(c) {
  const t = String(c || '').trim(); if (!t) return null; const p = reale(t), n = piatto(path.basename(t)), l = db.prepare('SELECT percorso FROM lib_doc').all().map(x => x.percorso);
  return [x => dentro(x, p), x => !!n && path.dirname(x).split(path.sep).some(s => piatto(s) === n)].find(f => l.some(f)) || null;
}
/** Se nella cartella indicata non c'è nulla si cerca ovunque, e il risultato lo dice con "fuori". */
export function cerca(domanda, { n = 8, cartella } = {}) {
  const w = [...new Set((piatto(domanda).match(/[\p{L}\p{N}]{2,}/gu) || []).filter(x => !VUOTE.has(x)).map(radice))].slice(0, 20); if (!w.length) return [];
  const l = db.prepare('SELECT p.id, p.doc, p.luogo, p.testo, d.percorso, bm25(lib_f, 1.0, 2.5) v FROM lib_f f JOIN lib_pezzi p ON p.id=f.rowid JOIN lib_doc d ON d.id=p.doc WHERE lib_f MATCH ? ORDER BY v LIMIT ?').all(w.map(x => `"${x}"*`).join(' OR '), cartella ? 3000 : 120);
  // A parità di rilevanza vale di più il pezzo che contiene più parole diverse della domanda; al massimo tre per documento.
  const per = new Map(), dove = ambito(cartella), li = dove ? l.filter(x => dove(x.percorso)) : [], r = (li.length ? li : l).map(x => { const t = piatto(x.testo + ' ' + path.basename(x.percorso)); return { ...x, v: -x.v * (1 + 1.5 * w.filter(k => t.includes(k)).length / w.length) }; }).sort((a, b) => b.v - a.v).filter(x => { const k = per.get(x.doc) || 0; per.set(x.doc, k + 1); return k < 3; }).slice(0, n).map(({ v, ...x }) => ({ ...x, nome: path.basename(x.percorso) })); if (cartella && !li.length && r.length) r.fuori = true; return r;
}
export const pezzo = id => { const x = db.prepare('SELECT p.*, d.percorso FROM lib_pezzi p JOIN lib_doc d ON d.id=p.doc WHERE p.id=?').get(id); return x && { ...x, nome: path.basename(x.percorso), intorno: db.prepare('SELECT id, luogo, testo FROM lib_pezzi WHERE doc=? AND id BETWEEN ? AND ? ORDER BY id').all(x.doc, id - 2, id + 2) }; };
export async function aggiungi(c) { const f = reale(c), s = await fs.stat(f).catch(() => null); if (!s?.isDirectory()) throw new Error(Tr('Cartella inesistente')); if (f === '/' || f === H || dentro(H, f)) throw new Error(Tr('Scegli una cartella più precisa, per esempio Documenti')); if (sensibile(f)) throw new Error(Tr('Questa cartella contiene dati riservati')); if (!cfg.libreria.cartelle.includes(f)) { cfg.libreria.cartelle.push(f); salva(); } aggiorna().catch(() => {}); return riassunto(); }
export function togli(c) { cfg.libreria.cartelle = cfg.libreria.cartelle.filter(x => x !== c); salva(); const r = radici(); for (const d of db.prepare('SELECT id, percorso FROM lib_doc').all()) if (!r.some(x => dentro(d.percorso, x))) db.prepare('DELETE FROM lib_doc WHERE id=?').run(d.id); dici(); return riassunto(); }
/** Un punto per documento: è ciò che la scena disegna in fondo al ponte. */
export const mappa = () => db.prepare('SELECT id, percorso, pezzi FROM lib_doc WHERE errore IS NULL ORDER BY id LIMIT 1500').all();
let t; export const avvia = () => { setTimeout(() => aggiorna().catch(() => {}), 8000).unref(); t = setInterval(() => aggiorna().catch(() => {}), 10 * 60e3); t.unref(); }; export const ferma = () => clearInterval(t);
export async function sfoglia(c) { const f = reale(c || H), l = await fs.readdir(f, { withFileTypes: true }); return { qui: f, sopra: f === '/' ? null : path.dirname(f), cartelle: l.filter(x => x.isDirectory() && !x.name.startsWith('.')).map(x => x.name).sort((a, b) => a.localeCompare(b)) }; }
