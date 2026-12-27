// L'interfaccia riscritta. Finché nessuno la tocca si usa quella già pronta (ui/dist); se una modifica cambia un suo pezzo, le pagine si servono
// file per file, con i pezzi nuovi al posto dei vecchi. Se la pagina nuova resta bianca lo dice il paracadute, e torna quella di prima.
import fs from 'node:fs'; import path from 'node:path';
import { percorso } from './sopra.js'; import { stato, corrente } from './registro.js'; import { vendor } from './nomi-pacchetti.js';
const TIPI = { '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2' };
/** Ciò che l'interfaccia ha in comune con il motore. Nient'altro di server/ esce da qui. */
const COMUNI = new Set(['server/nomi.js']);
export const attivo = () => Object.keys(stato.attivi).some(m => m.startsWith('ui/'));
const PAGINE = { '/': ['index.html', 'main.js', 'style.css', 'app'], '/mini.html': ['mini.html', 'mini.js', 'mini.css', 'mini'], '/plancia.html': ['plancia.html', 'plancia.js', 'plancia.css', 'plancia'], '/globo.html': ['globo.html', 'globo.js', null, 'globo'] };
/** Il browser non sa dov'è "three": i nomi dei pacchetti diventano indirizzi. */
export const indirizza = t => t.replace(/(\bfrom\s*|\bimport\s*\(?\s*)(['"])(?![./])([\w@][\w@./-]*)\2/g, (x, prima, q, n) => `${prima}${q}/vendor/${vendor(n)}${q}`);
/** @returns {{tipo:string, corpo:string|Buffer}|null} */
export function servi(p, UI) {
  if (!attivo()) return null; const q = PAGINE[p === '/index.html' ? '/' : p];
  if (q) { let t = fs.readFileSync(path.join(UI, q[0]), 'utf8'); t = t.replace(`/${q[3]}.js`, '/vivo/ui/src/' + q[1]); if (q[2]) t = t.replace(`/${q[3]}.css`, '/vivo/ui/' + q[2]); if (p === '/' || p === '/index.html') t = t.replace('<script type="module"', '<script src="/paracadute.js"></script><script type="module"'); return { tipo: 'text/html; charset=utf-8', corpo: t }; }
  if (!p.startsWith('/vivo/')) return null; let m = path.posix.normalize(decodeURIComponent(p.slice(6))); if (/(^|\/)lingua\.js$/.test(m)) m = 'ui/src/lingua.js'; const e = path.extname(m);
  if (/^node_modules\/@fontsource[\w./-]+\.woff2$/.test(m)) { const f = path.join(UI, 'f', path.basename(m)); return fs.existsSync(f) ? { tipo: TIPI[e], corpo: fs.readFileSync(f) } : null; }
  if (!(m.startsWith('ui/') && !m.startsWith('ui/dist') && (e === '.js' || e === '.css')) && !COMUNI.has(m)) return null;
  const nome = m.replace(/^server\//, ''); let t; try { t = m.startsWith('ui/') || stato.attivi[nome] ? corrente(nome) : fs.readFileSync(percorso(nome), 'utf8'); } catch { return null; } return { tipo: TIPI[e], corpo: e === '.js' ? indirizza(t) : t };
}
