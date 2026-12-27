// Il paracadute. Mette le versioni riscritte al posto di quelle del pacchetto prima che parta qualunque altra cosa, e se con loro il programma
// non si accende le toglie. Usa solo ciò che c'è in Node: tutto il resto, da qui in poi, si può riscrivere, e questo file deve restare in piedi da solo.
import { registerHooks } from 'node:module'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
export const RADICE = fileURLToPath(new URL('../../', import.meta.url)), impronta = t => crypto.createHash('sha256').update(t).digest('hex').slice(0, 24);
/** I moduli del motore si chiamano da server/ in giù; interfaccia e finestra con la loro cartella davanti. */
export const percorso = m => path.join(RADICE, /^(ui|desktop)\//.test(m) ? m : 'server/' + m), genere = m => m.startsWith('ui/') ? 'aspetto' : m.startsWith('desktop/') ? 'guscio' : 'motore';
const DATI = () => { const E = process.env, H = os.homedir(); return E.OPENFRIDAY_HOME || (process.platform === 'win32' ? path.join(E.APPDATA || path.join(H, 'AppData', 'Roaming'), 'OpenFriday', 'dati') : path.join(E.XDG_DATA_HOME || path.join(H, '.local/share'), 'openfriday')); };
const DIR = () => path.join(DATI(), 'rinnovo'), leggi = f => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } }, json = f => { try { return JSON.parse(leggi(f)); } catch { return null; } };
const scrivi = (n, x) => { const f = path.join(DIR(), n); fs.mkdirSync(DIR(), { recursive: true, mode: 0o700 }); fs.writeFileSync(f + '.tmp', JSON.stringify(x), { mode: 0o600 }); fs.renameSync(f + '.tmp', f); };
/** Serve i testi nuovi a chi importa quei file, con `import` e con `require`. */
export function sovrapponi(testi) {
  const m = new Map([...testi].map(([k, t]) => [percorso(k), t])); if (!m.size) return;
  registerHooks({ load(url, ctx, next) { if (!url.startsWith('file:') || url.includes('?')) return next(url, ctx); const t = m.get(fileURLToPath(url)); return t === undefined ? next(url, ctx) : { format: url.endsWith('.cjs') ? 'commonjs' : 'module', shortCircuit: true, source: t }; } });
}
/** Le versioni da provare stanno in una cartella, con gli stessi percorsi di server/. */
export function daCartella(d) { const r = new Map(), gira = (q, su) => { for (const x of fs.readdirSync(q, { withFileTypes: true })) { const n = su + x.name; if (x.isDirectory()) gira(path.join(q, x.name), n + '/'); else if (/\.c?js$/.test(x.name) && fs.existsSync(percorso(n))) r.set(n, leggi(path.join(q, x.name))); } }; if (d && fs.existsSync(d)) gira(d, ''); return r; }
/** Le modifiche accettate per questo pezzo del programma ("motore" o "guscio"). Se l'ultima volta non si era acceso, l'ultima arrivata resta fuori. */
export function accettate(chi) {
  const st = json(path.join(DIR(), 'stato.json')); if (!st?.attivi) return new Map(); const caldi = new Set(st.caldi || []), segno = `parte-${chi}.json`, caduta = json(path.join(DIR(), segno)), l = [];
  for (const [m, id] of Object.entries(st.attivi)) { if (genere(m) !== chi || caldi.has(m)) continue; const c = st.cambi?.find(x => x.id === id), t = leggi(path.join(DIR(), id, 'nuovo.js')); if (c && t && impronta(t) === c.impronta && impronta(leggi(percorso(m))) === c.base) l.push({ m, id, t, prova: c.stato === 'osservazione' }); }
  let via = []; if (caduta && l.length) { via = l.some(x => x.prova) ? l.filter(x => x.prova) : l; lascia(via.map(x => x.id), caduta.perche || ''); }
  const vive = l.filter(x => !via.includes(x)); if (vive.length) scrivi(segno, { quando: Date.now() }); else fs.rmSync(path.join(DIR(), segno), { force: true }); return new Map(vive.map(x => [x.m, x.t]));
}
/** Scrive quali modifiche sono rimaste fuori: il registro lo legge all'avvio e lo racconta. */
export const lascia = (ids, perche) => scrivi('paracadute.json', [...(json(path.join(DIR(), 'paracadute.json')) || []), ...ids.map(id => ({ id, perche: String(perche).slice(0, 200) }))]);
export const raccolti = () => { const l = json(path.join(DIR(), 'paracadute.json')) || []; if (l.length) fs.rmSync(path.join(DIR(), 'paracadute.json'), { force: true }); return l; };
/** Il programma è acceso e lo resta: il segno si toglie. */
export const acceso = chi => fs.rmSync(path.join(DIR(), `parte-${chi}.json`), { force: true });
/** Non è partito: si annota perché, così il prossimo avvio lascia fuori la modifica. Vero se c'era qualcosa da togliere. */
export function caduto(chi, e) { if (!fs.existsSync(path.join(DIR(), `parte-${chi}.json`))) return false; scrivi(`parte-${chi}.json`, { quando: Date.now(), perche: e?.message || String(e || '') }); return true; }
/** I tre file che restano come sono: servono a tornare indietro quando tutto il resto non si accende. */
const FERMI = new Set(['avvio.js', 'rinnovo/sopra.js', 'desktop/avvio.cjs', 'ui/paracadute.js']);
/** Tutti i file che si possono riscrivere, senza doverli tenere in un elenco. */
let lista; export function elenca() {
  if (lista) return lista; const r = [], gira = (d, su, ok) => { let l; try { l = fs.readdirSync(path.join(RADICE, d), { withFileTypes: true }); } catch { return; } for (const x of l) if (x.isDirectory()) { if (!/^(dist|windows|icone)$/.test(x.name)) gira(d + '/' + x.name, su + x.name + '/', ok); } else if (ok.test(x.name) && !FERMI.has(su + x.name)) r.push(su + x.name); };
  gira('server', '', /\.js$/); gira('ui', 'ui/', /\.(js|css)$/); gira('desktop', 'desktop/', /\.cjs$/); return lista = r.sort();
}
