// Il gancio che permette di cambiare un modulo a programma acceso.
// Chi importa un modulo rinnovabile riceve una facciata: gli stessi nomi, che puntano alla versione in uso. Cambiandola, le richieste nuove
// vanno alla versione nuova e quelle già cominciate finiscono con la vecchia. Non importa niente dal resto del programma: deve partire per primo.
import { registerHooks } from 'node:module'; import fs from 'node:fs'; import path from 'node:path';
import { MODULI, RIAGGANCIA } from './mappa.js'; import { percorso } from './sopra.js';
export const BASE = new URL('../', import.meta.url).href;
const CHIAVE = Symbol.for('openfriday.rinnovo'), facciate = globalThis[CHIAVE] ||= new Map(), testi = new Map(); let numero = 0;
// Un modulo che ascolta gli eventi ha un canale suo: quando esce smette di ascoltare, quando entra comincia. Senza questo, vecchio e nuovo lavorerebbero in due.
const FILI = Symbol.for('openfriday.rinnovo.fili'), canali = globalThis[FILI] ||= { m: new Map(), rotto: null }; export const conGuasti = f => { canali.rotto = f; };
export const originale = m => fs.readFileSync(percorso(m), 'utf8');
export function esporta(t) {
  const s = new Set(); for (const m of t.matchAll(/(?:^|[;}]\s*|\*\/\s*)export\s+(?:async\s+)?(?:function\*?|class|const|let|var)\s+([\w$]+)/gm)) s.add(m[1]);
  for (const m of t.matchAll(/(?:^|;\s*)export\s*\{([^}]*)\}/gm)) for (const x of m[1].split(',')) { const n = x.trim().split(/\s+as\s+/).at(-1); if (n) s.add(n); } if (/(?:^|;\s*)export\s+default\b/m.test(t)) s.add('default'); return [...s];
}
function facciata(m) {
  const n = esporta(originale(m)), v = n.map(x => x === 'default' ? '__d' : x), qui = './' + path.posix.basename(m);
  return `import * as __m from '${qui}?base';\n${n.map((x, i) => x === 'default' ? 'let __d = __m.default; export { __d as default };' : `export let ${v[i]} = __m.${x};`).join('\n')}\nglobalThis[Symbol.for('openfriday.rinnovo')].set('${m}', { base: __m, ora: __m, url: ${JSON.stringify(BASE + m + '?base')}, cambia(x) { ${n.map((x, i) => `${v[i]} = x.${x};`).join(' ')} } });`;
}
/** Il canale degli eventi di una versione. Quella di partenza ascolta subito; una nuova aspetta di essere messa in uso, e un suo errore in ascolto non arriva agli altri. */
const canale = di => `import * as v from './bus.js'; export * from './bus.js'; const di = ${JSON.stringify(BASE + di)}, g = globalThis[Symbol.for('openfriday.rinnovo.fili')], miei = [], base = ${/\?base$/.test(di)}; let vivo = base;
const cura = f => base ? f : function (...a) { const no = e => g.rotto?.(di, e); try { const r = f.apply(this, a); if (typeof r?.then === 'function') r.then(null, no); return r; } catch (e) { no(e); } };
export const bus = { on(t, f) { const c = cura(f); miei.push([t, c, f]); if (vivo) v.bus.on(t, c); return bus; }, off(t, f) { const i = miei.findIndex(x => x[0] === t && x[2] === f); if (i >= 0) v.bus.off(t, miei.splice(i, 1)[0][1]); return bus; }, once(t, f) { const c = (...a) => { bus.off(t, c); return f(...a); }; return bus.on(t, c); }, emit: (...a) => v.bus.emit(...a) };
g.m.set(di, { accendi() { if (vivo) return; vivo = true; for (const [t, c] of miei) v.bus.on(t, c); }, spegni() { if (!vivo) return; vivo = false; for (const [t, c] of miei) v.bus.off(t, c); } });`;
/** `sopra`: Map modulo → testo della versione da usare fin dall'avvio al posto di quella del pacchetto. */
export function prepara(sopra = new Map()) {
  const quale = url => { if (!url?.startsWith(BASE)) return null; const [m, v] = url.slice(BASE.length).split('?'); return MODULI.includes(m) ? { m, v } : null; };
  registerHooks({
    resolve(s, ctx, next) {
      if (s.startsWith('openfriday/')) return next(BASE + s.slice(11), ctx); if (s === 'openfriday-prove') return next(new URL('../test/aiuto.js', BASE).href, ctx); const r = next(s, ctx);
      return r.url === BASE + 'bus.js' && quale(ctx.parentURL)?.v ? { ...r, url: `${r.url}?di=${encodeURIComponent(ctx.parentURL.slice(BASE.length))}`, shortCircuit: true } : r;
    },
    load(url, ctx, next) {
      if (url.startsWith(BASE + 'bus.js?di=')) return { format: 'module', shortCircuit: true, source: canale(decodeURIComponent(url.slice(BASE.length + 10))) };
      const q = quale(url); if (!q) return next(url, ctx); const source = !q.v ? facciata(q.m) : q.v === 'base' ? sopra.get(q.m) : testi.get(url);
      return source === undefined ? next(url, ctx) : { format: 'module', shortCircuit: true, source };
    },
  });
}
/** Carica una versione senza ancora metterla in uso. */
export async function carica(m, testo) { const url = `${BASE}${m}?v=${++numero}`; testi.set(url, testo); return { url, modulo: await import(url) }; }
/** Mette in uso una versione caricata: gli orologi e gli ascolti di quella di prima si fermano, quelli della nuova partono. */
export async function metti(m, { url, modulo }) {
  if (!facciate.has(m)) await import(BASE + m); const f = facciate.get(m), prima = f.ora, vecchio = f.url; if (vecchio !== url) { canali.m.get(vecchio)?.spegni(); try { prima.ferma?.(); } catch {} } if (/\?v=\d+$/.test(vecchio) && vecchio !== url) { testi.delete(vecchio); canali.m.delete(vecchio); }
  f.cambia(modulo); f.ora = modulo; f.url = url; canali.m.get(url)?.accendi(); await RIAGGANCIA[m]?.(modulo, prima); if (vecchio !== url) modulo.avvia?.();
}
export const diPartenza = async m => { if (!facciate.has(m)) await import(BASE + m); return { url: `${BASE}${m}?base`, modulo: facciate.get(m).base }; };
