// Progetti: chat, istruzioni e file di uno stesso lavoro. Più la lettura e la modifica dei documenti dal pannello.
import { Tr } from './lingua.js';
import fs from 'node:fs/promises'; import path from 'node:path'; import crypto from 'node:crypto';
import { db } from './db.js'; import { cfg } from './config.js'; import { reale, sensibile } from './regole.js'; import { testoDi, IMPACCHETTATI } from './documenti.js'; import { slug } from './skill.js'; import { conserva } from './strumenti/file.js'; import { registra } from './cronologia.js'; import { IMPAGINATI } from './anteprima.js';
db.exec('CREATE TABLE IF NOT EXISTS progetti(id INTEGER PRIMARY KEY, nome TEXT NOT NULL, istruzioni TEXT, cartella TEXT NOT NULL, creato INTEGER)');
export const leggi = id => id ? db.prepare('SELECT * FROM progetti WHERE id=?').get(id) : null;
export const lista = () => db.prepare('SELECT p.*, (SELECT count(*) FROM conversazioni c WHERE c.progetto=p.id) chat FROM progetti p ORDER BY nome COLLATE NOCASE').all();
export async function salva({ id, nome, istruzioni = '' }) {
  nome = String(nome || '').trim().slice(0, 60); if (!nome) throw new Error(Tr('Manca il nome')); istruzioni = String(istruzioni).trim().slice(0, 8000);
  if (id) { if (!leggi(id)) throw new Error(Tr('Progetto inesistente')); db.prepare('UPDATE progetti SET nome=?, istruzioni=? WHERE id=?').run(nome, istruzioni, id); return leggi(id); }
  const base = path.join(cfg.cartella, 'Progetti', slug(nome) || 'progetto'); let c = base, n = 1; while (db.prepare('SELECT 1 FROM progetti WHERE cartella=?').get(c)) c = `${base}-${++n}`; await fs.mkdir(c, { recursive: true });
  return leggi(Number(db.prepare('INSERT INTO progetti(nome,istruzioni,cartella,creato) VALUES(?,?,?,?)').run(nome, istruzioni, c, Date.now()).lastInsertRowid));
}
/** Elimina solo il raggruppamento: chat e file restano. */
export function elimina(id) { db.prepare('UPDATE conversazioni SET progetto=NULL WHERE progetto=?').run(id); return !!db.prepare('DELETE FROM progetti WHERE id=?').run(id).changes; }
export async function file(id) {
  const p = leggi(id); if (!p) throw new Error(Tr('Progetto inesistente')); const r = [];
  const giro = async (d, n) => { if (n > 3 || r.length >= 200) return; for (const x of await fs.readdir(d, { withFileTypes: true }).catch(() => [])) { if (x.name.startsWith('.') || x.name === 'node_modules') continue; const f = path.join(d, x.name); if (x.isDirectory()) await giro(f, n + 1); else if (x.isFile() && r.length < 200) { const s = await fs.stat(f).catch(() => null); if (s) r.push({ percorso: f, nome: path.relative(p.cartella, f), dimensione: s.size, quando: s.mtimeMs }); } } };
  await giro(p.cartella, 0); return r.sort((a, b) => b.quando - a.quando);
}
export async function aggiungiFile(id, { nome, data }) { const p = leggi(id); if (!p) throw new Error(Tr('Progetto inesistente')); const n = path.basename(String(nome || '')).replace(/[^\p{L}\p{N}._ -]/gu, '_').replace(/^\.+/, '').slice(-100), b = Buffer.from(String(data || ''), 'base64'); if (!n || !b.length) throw new Error(Tr('File vuoto')); if (b.length > 28e6) throw new Error(Tr('Il file supera 28 MB')); await fs.mkdir(p.cartella, { recursive: true }); const f = path.join(p.cartella, n); await fs.writeFile(f, b, { flag: 'wx' }).catch(e => { throw new Error(e.code === 'EEXIST' ? Tr`Nel progetto c'è già un file chiamato ${n}` : e.message); }); return f; }
export async function istruzioni(id) {
  const p = leggi(id); if (!p) return ''; const l = await file(id).catch(() => []);
  return Tr`\n\nPROGETTO "${p.nome}". Cartella del progetto: ${p.cartella}. Salva qui i file nuovi, con il percorso completo.${p.istruzioni ? Tr`\nIstruzioni dell'utente per questo progetto:\n${p.istruzioni}` : ''}${l.length ? Tr`\nFile presenti (leggili con leggi_file, oppure cerca con cerca_libreria): ${l.slice(0, 40).map(x => x.nome).join(', ')}${l.length > 40 ? Tr` e altri ${l.length - 40}` : ''}` : ''}`;
}
/* ---------- documenti ---------- */
const TESTO = /\.(md|txt|csv|tsv|tex|rst|org|html?|json|ya?ml|toml|ini|conf|log|m?js|cjs|tsx?|jsx|py|sh|c|h|cpp|hpp|rs|go|java|kt|cs|php|rb|sql|css|xml|srt|vtt|svg)$/i;
const lecito = f => { f = reale(f); if (sensibile(f)) throw new Error(Tr('Questo file contiene dati riservati')); return f; };
export async function apri(f) {
  f = lecito(f); const s = await fs.stat(f).catch(() => null); if (!s?.isFile()) throw new Error(Tr('File inesistente')); if (s.size > 40e6) throw new Error(Tr('File troppo grande'));
  const pagine = IMPAGINATI.test(f), testo = (await testoDi(f).catch(e => { if (pagine) return ''; throw e; })).replace(/\f/g, '\n\n'), modificabile = !IMPACCHETTATI.test(f) && testo.length < 1e6; return { percorso: f, nome: path.basename(f), testo: testo.slice(0, 1e6), modificabile, pagine, visto: s.mtimeMs, tipo: /\.md$/i.test(f) ? 'markdown' : /\.html?$/i.test(f) ? 'pagina' : TESTO.test(f) ? 'testo' : 'altro' };
}
/** Un'immagine da mostrare nella chat. */
export async function foto(f) { f = lecito(f); const t = f.match(/\.(png|jpe?g|webp|gif)$/i)?.[1].toLowerCase(), s = await fs.stat(f).catch(() => null); if (!t || !s?.isFile() || s.size > 12e6) throw new Error(Tr('File inesistente')); return `data:image/${t.replace('jpg', 'jpeg')};base64,${(await fs.readFile(f)).toString('base64')}`; }
export async function scrivi({ percorso, testo, visto }) {
  const f = lecito(percorso), s = await fs.stat(f).catch(() => null); if (!s) throw new Error(Tr('Il file non esiste più')); if (visto && Math.abs(s.mtimeMs - visto) > 1) throw new Error(Tr('Il file è cambiato nel frattempo: riaprilo per non perdere le modifiche'));
  const id = (await conserva(f)).id; await fs.writeFile(f, String(testo)); registra({ nome: 'modifica_documento', args: f, esito: Tr('Salvato dal pannello'), annulla: { tipo: 'copia', id } }); return (await fs.stat(f)).mtimeMs;
}
// Le pagine HTML create dai modelli si vedono in una cornice isolata: niente rete, niente accesso a OpenFriday.
const pagine = new Map(); export function anteprima(testo) { const id = crypto.randomBytes(16).toString('hex'); pagine.set(id, String(testo).slice(0, 4e6)); if (pagine.size > 12) pagine.delete(pagine.keys().next().value); return '/anteprima/' + id; }
export const pagina = id => pagine.get(id); export const CSP_PAGINA = "sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; frame-ancestors 'self'; form-action 'none'; base-uri 'none'";
