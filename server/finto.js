// Dati inventati spacciati per veri: numeri tirati a caso, segnaposti, collegamenti d'esempio. Il codice li trova da solo, senza chiedere a un modello.
import { Tr } from './lingua.js';
import fs from 'node:fs'; import path from 'node:path';

const L = '(?<!\\p{L})', R = '(?!\\p{L})';
const SEGNI = [
  new RegExp(`${L}(?:simul(?:a|at[oaie]|azione|are|iamo|ando)|dati (?:finti|fittizi|inventati|di esempio|d'esempio|di prova|demo)|valori (?:finti|fittizi|casuali)|segnaposto|simulat(?:e|ed|ion|ing)|(?:mock|fake|dummy|sample|placeholder)(?:ed)?[ _-]?(?:data|values?|links?|api|responses?|earnings|sales))${R}`, 'iu'),
  /\b(?:YOUR|INSERT|IL_TUO|LA_TUA|TUO|MY)[_-][A-Z][A-Z_-]{1,30}\b|\b(?:tuo|your)[_-]?(?:id|tag|token|api|key|link|affiliate)\b/i, /https?:\/\/(?:www\.)?(?:example\.(?:com|org|net)|esempio\.(?:it|com)|tuosito\.\w+|yoursite\.\w+)\b/i, /\blorem ipsum\b/i,
  /\brandom\.(?:randint|uniform|random|choice|gauss)\s*\(|\bMath\.random\s*\(|\bnp\.random\./];
const VOLUTI = /(?<!\p{L})(?:simul|esempi|finti|fittizi|inventa|gioco|giochi|dadi|casual|random|demo|prova(?!\p{L})|mock|example|sample|game|dice|placeholder|segnapost|modello vuoto|template)/iu;
/** Il primo segno di dati inventati in un testo, con la riga in cui sta. */
export function segno(testo) { const r = String(testo || '').split('\n'); for (let i = 0; i < r.length && i < 5000; i++) if (r[i].length < 2000) for (const s of SEGNI) { const m = r[i].match(s); if (m) return { riga: i + 1, che: m[0], testo: r[i].trim().slice(0, 140) }; } return null; }
export const voluto = richiesta => VOLUTI.test(String(richiesta || ''));
const LEGGIBILI = /\.(py|m?js|ts|sh|md|txt|csv|tsv|json|html?|css|ya?ml|toml|ini|sql|log|php|rb)$/i;
/** I file di un lavoro in cui restano dati inventati, se nessuno li aveva chiesti. */
export function neiFile(file, richiesta) {
  if (voluto(richiesta)) return []; const l = [];
  for (const f of new Set(file)) { if (!LEGGIBILI.test(f) || /node_modules|\/\.|(?:^|\/)test/i.test(f)) continue; try { if (fs.statSync(f).size > 2e6) continue; const s = segno(fs.readFileSync(f, 'utf8')); if (s) l.push({ file: f, ...s }); } catch {} if (l.length >= 5) break; }
  return l;
}
export const elenca = l => l.map(x => Tr`${path.basename(x.file)}, riga ${x.riga}: "${x.testo}"`).join('; ');
/** Chi lo dice da sé non inganna nessuno. */
export const dichiarato = t => /(?<!\p{L})(?:simulat|segnapost|di esempio|d'esempio|fittizi|finti|non (?:sono|è) (?:veri|vero|reali|reale|vera)|da sostituire|placeholder|sample data|not real|mock|simulated)/iu.test(String(t || ''));
