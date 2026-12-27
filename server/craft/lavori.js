// I lavori fatti con le app Craft: per quali app sono passati, i file, le anteprime. È ciò che si vede in chat e nella scheda, e l'unica strada per aprire un file nel programma vero.
import { Tr } from '../lingua.js';
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { AsyncLocalStorage } from 'node:async_hooks';
import { db } from '../db.js'; import { CASA } from '../config.js'; import { emetti } from '../bus.js'; import { sensibile } from '../regole.js'; import * as craft from '../craft.js'; import * as F from './formati.js';
db.exec(`CREATE TABLE IF NOT EXISTS craft_lavori(id INTEGER PRIMARY KEY, titolo TEXT NOT NULL, conv TEXT, agente TEXT, richiesta TEXT, cartella TEXT, partenza TEXT, tappe TEXT NOT NULL, stato TEXT, file TEXT, modello TEXT, creato INTEGER, toccato INTEGER, nascosto INTEGER DEFAULT 0, prova INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS craft_modelli(id INTEGER PRIMARY KEY, nome TEXT NOT NULL, che TEXT, dati TEXT NOT NULL, quando INTEGER, usi INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS craft_note(id INTEGER PRIMARY KEY, app TEXT NOT NULL, cosa TEXT NOT NULL, perche TEXT, buona INTEGER DEFAULT 0, skill TEXT, quando INTEGER, volte INTEGER DEFAULT 1);`);
// Un programma chiuso a metà lavoro lascia il lavoro fermo: si riprende da lì.
db.prepare("UPDATE craft_lavori SET stato='fermo' WHERE stato='corre'").run();
const q = {}, p = s => q[s] ||= db.prepare(s), D = path.join(CASA, 'craft'), riga = r => r && { ...r, partenza: JSON.parse(r.partenza || '[]'), tappe: JSON.parse(r.tappe || '[]'), nascosto: !!r.nascosto, prova: !!r.prova };
/** Dentro una tappa ogni chiamata alle app sa per quale lavoro, quale app e quale documento sta lavorando, chiunque la faccia. */
export const qui = new AsyncLocalStorage();

export const leggi = id => riga(p('SELECT * FROM craft_lavori WHERE id=?').get(+id || 0));
export function crea({ titolo, conv, agente, richiesta, cartella, partenza = [], tappe = [], modello, prova, stato = 'corre' }) {
  const t = Date.now(), id = Number(p('INSERT INTO craft_lavori(titolo,conv,agente,richiesta,cartella,partenza,tappe,stato,modello,creato,toccato,prova) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').run(String(titolo).slice(0, 90), conv || null, agente || null, String(richiesta || '').slice(0, 2000), cartella || null, JSON.stringify(partenza), JSON.stringify(tappe), stato, modello || null, t, t, prova ? 1 : 0).lastInsertRowid);
  return leggi(id);
}
export function salva(l) { l.toccato = Date.now(); p('UPDATE craft_lavori SET titolo=?, conv=?, cartella=?, partenza=?, tappe=?, stato=?, file=?, toccato=? WHERE id=?').run(l.titolo, l.conv || null, l.cartella || null, JSON.stringify(l.partenza), JSON.stringify(l.tappe), l.stato, l.file || null, l.toccato, l.id); return l; }
const ci = f => { try { return !!f && fs.statSync(f).isFile(); } catch { return false; } }, nome = a => craft.APP[a]?.[0] || a;
/** Il file da aprire nel programma: quello con tutto ancora modificabile, se c'è, altrimenti ciò che la tappa ha prodotto. */
const daAprire = t => [t.nativo, t.file].find(ci);
/** Ciò che serve a disegnare un lavoro. I percorsi restano nel programma: chi guarda da fuori vede solo i nomi. */
export function pubblico(l) {
  if (!l) return null; const ult = l.tappe.findLastIndex(t => t.foto);
  return { id: l.id, titolo: l.titolo, conv: l.conv, stato: l.stato, quando: l.toccato, creato: l.creato, modello: l.modello || null, file: l.file ? path.basename(l.file) : null, percorso: ci(l.file) ? l.file : null, foto: ult < 0 ? null : { tappa: ult, v: l.tappe[ult].foto }, app: [...new Set(l.tappe.map(t => t.app))].map(a => ({ id: a, nome: nome(a) })),
    tappe: l.tappe.map((t, i) => ({ n: i + 1, app: t.app, nome: nome(t.app), compito: t.compito || '', stato: t.stato || 'attesa', errore: t.errore || null, file: t.file ? path.basename(t.file) : null, foto: t.foto || null, apre: !!daAprire(t) && !!craft.finestra(t.app), convertito: t.convertito || null })) };
}
export const elenco = (n = 40) => p('SELECT * FROM craft_lavori WHERE nascosto=0 AND prova=0 ORDER BY toccato DESC LIMIT ?').all(Math.min(200, +n || 40)).map(r => pubblico(riga(r)));
export const nascondi = id => { const l = leggi(id); if (!l) throw new Error(Tr('Questo lavoro non c\'è più')); p('UPDATE craft_lavori SET nascosto=1 WHERE id=?').run(l.id); emetti('craft', { fase: 'tolto', lavoro: l.id }); return true; };
/** Un lavoro di prova si butta via tutto intero: riga, anteprime e file, che sono suoi. */
export const butta = id => { const l = leggi(id); if (!l) return false; p('DELETE FROM craft_lavori WHERE id=?').run(l.id); fs.rmSync(path.join(D, String(l.id)), { recursive: true, force: true }); return true; };
export const annuncia = (l, fase, x = {}) => l.prova ? null : emetti('craft', { fase, lavoro: l.id, conv: l.conv, app: x.app, passo: x.passo, anteprima: x.anteprima, testo: x.testo, scheda: pubblico(l) });

/* ---------- le anteprime ---------- */
export function fotografa(l, n, img) {
  const t = l.tappe[n]; if (!t || !img?.data) return false; const d = path.join(D, String(l.id)), e = /png/.test(img.mime) ? 'png' : /webp/.test(img.mime) ? 'webp' : 'jpg'; fs.mkdirSync(d, { recursive: true, mode: 0o700 }); for (const x of ['png', 'webp', 'jpg']) if (x !== e) fs.rmSync(path.join(d, `${n}.${x}`), { force: true });
  fs.writeFileSync(path.join(d, `${n}.${e}`), Buffer.from(img.data, 'base64')); t.foto = Math.max(Date.now(), (t.foto || 0) + 1); salva(l); annuncia(l, 'anteprima', { app: t.app, passo: n + 1, anteprima: { tappa: n, v: t.foto } }); return true;
}
export function fotoDi(id, n) {
  const l = leggi(id); if (!l) throw new Error(Tr('Questo lavoro non c\'è più')); const k = n ?? l.tappe.findLastIndex(t => t.foto), d = path.join(D, String(l.id)); for (const [e, m] of [['png', 'png'], ['jpg', 'jpeg'], ['webp', 'webp']]) { const f = path.join(d, `${Math.max(0, Math.round(+k) || 0)}.${e}`); if (ci(f)) return `data:image/${m};base64,${fs.readFileSync(f).toString('base64')}`; } return null;
}
/** Chiede all'app com'è adesso il documento. Chi non sa disegnarsi (un foglio, un suono) si guarda dal file che ha scritto. */
export async function ritrai(app, chiave, file, lato = 900) {
  const b = F.BASE[app]; if (!b) return null;
  if (b.vista && craft.viva(app, chiave)) try { const r = await craft.usa(app, b.vista(lato), { conv: chiave, quieto: true }), i = r.images.at(-1); if (i?.data) return i; } catch {}
  return file && ci(file) ? F.immagine(file, lato) : null;
}

/* ---------- aprire nel programma vero, solo quando lo chiede l'utente ---------- */
export function apri(id, n) {
  const l = leggi(id); if (!l) throw new Error(Tr('Questo lavoro non c\'è più')); const i = n ? Math.round(+n) - 1 : l.tappe.findLastIndex(t => daAprire(t) && craft.finestra(t.app)), t = l.tappe[i]; if (!t) throw new Error(Tr('In questo lavoro non c\'è ancora un file da aprire'));
  const f = daAprire(t); if (!f || sensibile(f)) throw new Error(Tr('Il file di questo passo non c\'è più')); const g = craft.finestra(t.app); if (!g) throw new Error(Tr`${nome(t.app)} non è installata su questo PC: si aggiunge da ArtCraft Launcher`);
  const finta = g.endsWith('.mjs'); if (process.env.OPENFRIDAY_FERMO && !finta) throw new Error(Tr('In questa copia di prova il desktop non si tocca'));
  const c = spawn(finta ? process.execPath : g, finta ? [g, f] : [f], { detached: true, stdio: 'ignore', cwd: path.dirname(f), env: { ...process.env, ...(finta ? { ELECTRON_RUN_AS_NODE: '1' } : {}) } }); c.on('error', () => {}); c.unref(); return { app: nome(t.app), file: path.basename(f) };
}

/* ---------- i lavori fatti a mano in chat, una chiamata per volta ---------- */
const GUARDA = /^(get|list|find|describe|search|inspect|status|info|render|preview|screenshot|look|read|count|measure|doc_list|doc_inspect|session_|agent_|command_list|.*_(list|inspect|info|status|preview|screenshot))/i, NUOVO = /^(new|doc_new|doc_create|new_\w+|project_new|graph_new)$|\.new$/i, aperti = new Map(), INTANTO = 2500;
const cambia_ = x => { const n = String(x.strumento || ''); return !GUARDA.test(n) || craft.scrive(x); }, radice = g => { while (g.padre) g = g.padre; return g; };
/** Alla fine la risposta porta con sé i lavori toccati: in chat compaiono come schede. */
export const segna = (g, id) => { const r = radice(g); (r.craft ||= new Set()).add(id); };
export const diGiro = g => g.craft?.size ? [...g.craft].slice(-4).map(leggi).filter(Boolean).map(l => ({ id: l.id, titolo: l.titolo, file: [...new Set(l.tappe.flatMap(t => [t.file, t.nativo]).concat(l.file).filter(Boolean))] })) : [];
const titoloDa = (file, g, app) => file ? path.basename(file, path.extname(file)).replace(/[-_]+/g, ' ').trim() : String(radice(g).richiesta || '').replace(/\s+/g, ' ').trim().slice(0, 60) || nome(app);
export function segui(g, app, passi, r) {
  if (!g.conv || qui.getStore() || !F.lavora(app)) return null; const fa = passi.some(cambia_); if (!fa && !r.images.length) return null;
  const k = `${g.conv}|${app}`, nuovo = passi.some(x => NUOVO.test(x.strumento) || NUOVO.test(String(x.argomenti?.id || x.argomenti?.command || ''))), file = r.file.filter(ci), usati = passi.flatMap(x => { try { return craft.percorsi(craft.argomenti(x.argomenti)); } catch { return []; } });
  let v = aperti.get(k), l = v && leggi(v.id); if (l && (l.nascosto || nuovo && l.tappe[v.n]?.file)) l = v = null;
  // Un file nato da un altro lavoro di questa conversazione vuol dire che è lo stesso lavoro, passato a un'altra app.
  if (!l) for (const [, x] of aperti) { const y = leggi(x.id); if (y?.conv === g.conv && y.tappe.some(t => t.file && usati.includes(t.file))) { l = y; l.tappe.push({ app, stato: 'corre' }); v = { id: l.id, n: l.tappe.length - 1 }; break; } }
  if (!l) { if (!fa) return null; l = crea({ titolo: titoloDa(file.at(-1), g, app), conv: g.conv, agente: g.agente, richiesta: radice(g).richiesta, tappe: [{ app, stato: 'corre' }] }); v = { id: l.id, n: 0 }; }
  aperti.set(k, v); const t = l.tappe[v.n]; t.passi = [...t.passi || [], ...passi.filter(cambia_).map(x => ({ strumento: x.strumento, argomenti: x.argomenti }))].slice(-40);
  for (const f of file) { if (F.est(f) === F.nativo(app) && F.solita(app) !== F.nativo(app)) t.nativo = f; else t.file = f; } if (file.length) { t.stato = 'fatta'; l.stato = 'fatto'; l.file = t.file || t.nativo; if (l.tappe.length === 1) l.titolo = titoloDa(l.file, g, app); } if (r.rotto) t.errore = r.rotto; else delete t.errore;
  salva(l); segna(g, l.id); annuncia(l, 'passo', { app, passo: v.n + 1 }); if (r.images.length) fotografa(l, v.n, r.images.at(-1)); else if (fa) ritratto(l.id, v.n, app, g.conv); return l;
}
/** L'anteprima si chiede dopo, senza far aspettare chi lavora, e mai due insieme per lo stesso lavoro. */
const inCorso = new Map();
export function ritratto(id, n, app, chiave, subito) {
  const k = `${id}|${n}`, c = inCorso.get(k); if (c) { c.ancora = true; return c.fine; } const o = { ancora: false }; inCorso.set(k, o);
  return o.fine = (async () => { try { do { o.ancora = false; const l0 = leggi(id), img = l0 && await ritrai(app, chiave, l0.tappe[n]?.file || l0.tappe[n]?.nativo); const l = leggi(id); if (img && l) fotografa(l, n, img); if (!subito) await new Promise(r => setTimeout(r, INTANTO).unref()); } while (o.ancora); } catch {} finally { inCorso.delete(k); } })();
}

/* ---------- ciò che si è imparato di ogni app ---------- */
export function annota({ app, cosa, perche, buona, skill }) { cosa = String(cosa).slice(0, 220); const v = p('SELECT id FROM craft_note WHERE app=? AND cosa=?').get(app, cosa); if (v) { p('UPDATE craft_note SET perche=?, buona=?, skill=?, quando=?, volte=volte+1 WHERE id=?').run(perche || null, buona ? 1 : 0, skill || null, Date.now(), v.id); return v.id; } const id = Number(p('INSERT INTO craft_note(app,cosa,perche,buona,skill,quando) VALUES(?,?,?,?,?,?)').run(app, cosa, String(perche || '').slice(0, 400) || null, buona ? 1 : 0, skill || null, Date.now()).lastInsertRowid); p('DELETE FROM craft_note WHERE app=? AND id NOT IN (SELECT id FROM craft_note WHERE app=? ORDER BY quando DESC LIMIT 40)').run(app, app); return id; }
export const note = app => app ? p('SELECT * FROM craft_note WHERE app=? ORDER BY quando DESC').all(app) : p('SELECT * FROM craft_note ORDER BY quando DESC').all(), togliNota = id => p('DELETE FROM craft_note WHERE id=?').run(id).changes > 0;
/** Gli errori già visti si dicono prima, così non si rifanno. */
export const avvertenze = (app, n = 5) => { const l = note(app).filter(x => !x.buona && x.perche).slice(0, n); return l.length ? Tr('\nChe cosa con questa app non ha funzionato (non rifarlo uguale):\n') + l.map(x => `- ${x.cosa}: ${x.perche.replace(/\s+/g, ' ').slice(0, 220)}`).join('\n') : ''; };
