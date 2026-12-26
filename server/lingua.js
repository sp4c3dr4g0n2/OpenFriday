// La lingua di ciò che il programma dice e scrive. I testi stanno nel codice in italiano e fanno da chiave: le altre lingue sono i dizionari della cartella "lingue".
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CASA, WIN } from './casa.js';

const DIZIONARI = fileURLToPath(new URL('../lingue/', import.meta.url)), leggi = f => JSON.parse(fs.readFileSync(f, 'utf8'));
export const NOMI = { en: 'English', it: 'Italiano' };
/** Chi installa oggi parte in inglese. Una configurazione nata prima che la lingua si potesse scegliere resta com'era: in italiano. */
export function decidi(casa = CASA, env = process.env.OPENFRIDAY_LINGUA) {
  if (NOMI[env]) return env; const pronto = path.join(casa, 'ripristino', 'pronto'), f = path.join(casa, fs.existsSync(pronto) ? 'ripristino' : '', 'config.json');
  if (!fs.existsSync(f)) return 'en'; try { const l = leggi(f).lingua; return NOMI[l] ? l : 'it'; } catch { return 'en'; }
}
export const LINGUA = decidi(), IT = LINGUA === 'it';
const dizionario = n => { try { return leggi(path.join(DIZIONARI, `${LINGUA}${n}.json`)); } catch { return {}; } };
const D = IT ? null : Object.assign(Object.create(null), dizionario(''));
/** Come si scrivono date, ore e numeri. */
export const LOC = IT ? 'it' : 'en-GB';
/** La lingua che la voce deve parlare. */
export const PARLATA = IT ? 'it-IT' : 'en-US';
const riempi = (t, v) => t.replace(/\{(\d+)\}/g, (x, n) => n in v ? v[n] : x);
/** Tr('testo') oppure Tr`testo con ${valori}`: senza traduzione resta l'italiano. */
export function Tr(t, ...v) {
  if (typeof t === 'string') return D?.[t] ?? t;
  let k = t[0]; if (D) { for (let i = 0; i < v.length; i++) k += `{${i}}` + t[i + 1]; if (D[k] !== undefined) return riempi(D[k], v); k = t[0]; }
  for (let i = 0; i < v.length; i++) k += v[i] + t[i + 1]; return k;
}
/** Un testo di fabbrica già salvato segue la lingua scelta; quello che hai scritto tu non cambia mai. */
let versoIt; const ALTRE = () => versoIt ??= new Map(Object.keys(NOMI).filter(l => l !== 'it').flatMap(l => { try { return Object.entries(leggi(path.join(DIZIONARI, `${l}.json`))).map(([a, b]) => [b, a]); } catch { return []; } }));
export const diFabbrica = t => { if (typeof t !== 'string' || !t) return t; if (D) return D[t] ?? t; return ALTRE().get(t) ?? t; };
/** Ciò che serve all'interfaccia, caricato prima del resto della pagina. */
let pagina; export const perPagina = () => pagina ??= `globalThis.__L=${JSON.stringify({ lingua: LINGUA, loc: LOC, win: WIN, d: IT ? null : dizionario('-ui') }).replace(/</g, '\\u003c')};if(globalThis.document)document.documentElement.lang='${LINGUA}';`;
globalThis.__L ??= { lingua: LINGUA, loc: LOC, win: WIN, d: IT ? null : dizionario('-ui') };
