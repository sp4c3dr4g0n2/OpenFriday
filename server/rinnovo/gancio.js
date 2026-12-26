// Il gancio che permette di cambiare un modulo a programma acceso.
// Chi importa un modulo rinnovabile riceve una facciata: gli stessi nomi, che puntano alla versione in uso. Cambiandola, le richieste nuove
// vanno alla versione nuova e quelle già cominciate finiscono con la vecchia. Non importa niente dal resto del programma: deve partire per primo.
import { registerHooks } from 'node:module'; import fs from 'node:fs'; import path from 'node:path';
import { MODULI } from './mappa.js';
export const BASE = new URL('../', import.meta.url).href;
const CHIAVE = Symbol.for('openfriday.rinnovo'), facciate = globalThis[CHIAVE] ||= new Map(), testi = new Map(); let numero = 0;
export const originale = m => fs.readFileSync(new URL(m, BASE), 'utf8');
export function esporta(t) {
  const s = new Set(); for (const m of t.matchAll(/(?:^|[;}]\s*|\*\/\s*)export\s+(?:async\s+)?(?:function\*?|class|const|let|var)\s+([\w$]+)/gm)) s.add(m[1]);
  for (const m of t.matchAll(/(?:^|;\s*)export\s*\{([^}]*)\}/gm)) for (const x of m[1].split(',')) { const n = x.trim().split(/\s+as\s+/).at(-1); if (n) s.add(n); } if (/(?:^|;\s*)export\s+default\b/m.test(t)) s.add('default'); return [...s];
}
function facciata(m) {
  const n = esporta(originale(m)), v = n.map(x => x === 'default' ? '__d' : x), qui = './' + path.posix.basename(m);
  return `import * as __m from '${qui}?base';\n${n.map((x, i) => x === 'default' ? 'let __d = __m.default; export { __d as default };' : `export let ${v[i]} = __m.${x};`).join('\n')}\nglobalThis[Symbol.for('openfriday.rinnovo')].set('${m}', { base: __m, cambia(x) { ${n.map((x, i) => `${v[i]} = x.${x};`).join(' ')} } });`;
}
/** `sopra`: Map modulo → testo della versione da usare fin dall'avvio al posto di quella del pacchetto. */
export function prepara(sopra = new Map()) {
  const quale = url => { if (!url.startsWith(BASE)) return null; const [m, v] = url.slice(BASE.length).split('?'); return MODULI.includes(m) ? { m, v } : null; };
  registerHooks({
    resolve(s, ctx, next) { if (s.startsWith('openfriday/')) return next(BASE + s.slice(11), ctx); if (s === 'openfriday-prove') return next(new URL('../test/aiuto.js', BASE).href, ctx); return next(s, ctx); },
    load(url, ctx, next) {
      const q = quale(url); if (!q) return next(url, ctx); const source = !q.v ? facciata(q.m) : q.v === 'base' ? sopra.get(q.m) : testi.get(url);
      return source === undefined ? next(url, ctx) : { format: 'module', shortCircuit: true, source };
    },
  });
}
/** Le versioni da provare stanno in una cartella, con gli stessi percorsi di server/. */
export function daCartella(d) { const r = new Map(); if (d) for (const m of MODULI) { const f = path.join(d, m); if (fs.existsSync(f)) r.set(m, fs.readFileSync(f, 'utf8')); } return r; }
/** Carica una versione senza ancora metterla in uso. */
export async function carica(m, testo) { const url = `${BASE}${m}?v=${++numero}`; testi.set(url, testo); return { url, modulo: await import(url) }; }
export async function metti(m, spazio) { if (!facciate.has(m)) await import(BASE + m); facciate.get(m).cambia(spazio); }
export const diPartenza = async m => { if (!facciate.has(m)) await import(BASE + m); return facciate.get(m).base; };
