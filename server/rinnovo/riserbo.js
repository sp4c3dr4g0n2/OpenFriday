// Il codice di OpenFryday non passa dai modelli delle chat, che possono essere di NVIDIA. Lo legge solo chi lo rinnova: Gemini o un modello su questo PC.
import { WIN } from '../casa.js';
import { Tr } from '../lingua.js';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { espandi, reale, dentro } from '../regole.js';
const RADICE = path.resolve(fileURLToPath(new URL('../../', import.meta.url))), IN_USO = [RADICE, RADICE.replace(/\.asar$/, '.asar.unpacked')], CODICE = /\.(m?js|cjs|jsx|ts|css|html|asar)$/i;
const progetti = new Map(); /** La cartella di un progetto OpenFryday, anche se è una copia dei sorgenti. */
function progetto(f) { for (let d = f; d !== path.dirname(d); d = path.dirname(d)) { if (!progetti.has(d)) { let si = false; try { si = JSON.parse(fs.readFileSync(path.join(d, 'package.json'), 'utf8')).name === 'openfryday'; } catch {} progetti.set(d, si); } if (progetti.get(d)) return d; } return null; }
export const mio = f => { const r = reale(f); return IN_USO.some(d => dentro(r, d)) || !!progetto(r); };
const NO = Tr('Questo è il mio codice: lo leggo e lo cambio solo con rinnova_codice, che lo scrive, lo prova e chiede il permesso. Se serve una modifica usa quello strumento.');
export function riservato(t, a) {
  if (['leggi_file', 'modifica_file', 'scrivi_file'].includes(t.name) && a.percorso && CODICE.test(espandi(a.percorso)) && mio(a.percorso)) throw new Error(NO);
  if (t.name === 'crea_documento' && a.da_file && mio(espandi(a.da_file)) && !/\.(md|txt|csv)$/i.test(a.da_file)) throw new Error(NO);
  if (t.name !== 'esegui_comando' || !a.comando) return; const dir = espandi(a.cartella || '.'), pezzi = String(a.comando).match(/'[^']*'|"[^"]*"|(?:\\.|[^\s;|&<>()])+/g) || [], legge = WIN || /\b(cat|head|tail|less|more|sed|awk|grep|rg|ugrep|nl|bat|strings|xxd|od|base64|cp|tar|zip|diff|git|python3?|node|perl|find|xargs|asar|npx)\b/.test(a.comando);
  if (!legge) return; if (mio(dir)) throw new Error(NO);
  for (const x of pezzi) { const p = x.replace(/^['"]|['"]$/g, '').replace(WIN ? /`(.)/g : /\\(.)/g, '$1').replace(WIN ? /^\$HOME|^\$\{HOME\}|^\$env:USERPROFILE|^\$\{env:USERPROFILE\}|^%USERPROFILE%/i : /^\$HOME|^\$\{HOME\}/, () => os.homedir()).replace(/[*?[].*$/, ''); if (/[/~]/.test(WIN ? p.replaceAll('\\', '/') : p) && mio(path.isAbsolute(p) || p.startsWith('~') ? p : path.join(dir, p))) throw new Error(NO); }
}
