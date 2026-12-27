// Il controllo di ciò che non ha prove automatiche: pagine, fogli di stile e finestra. Si guarda che si legga, che ogni nome importato esista davvero
// e che nessuno perda un nome che usa. Non si esegue niente.
import { Tr } from '../lingua.js';
import { spawn } from 'node:child_process'; import path from 'node:path';
import { esporta } from './gancio.js'; import { elenca } from './sopra.js';
const sintassi = (t, tipo) => new Promise(ok => { const p = spawn(process.execPath, [`--input-type=${tipo}`, '--check'], { env: { PATH: process.env.PATH, ELECTRON_RUN_AS_NODE: '1' }, stdio: ['pipe', 'ignore', 'pipe'] }); let e = ''; p.stderr.on('data', d => { e = (e + d).slice(0, 4000); }); p.on('error', x => ok(x.message)); p.on('close', c => ok(c ? e.match(/^\w*Error: .*$/m)?.[0] || Tr('non si legge') : '')); p.stdin.on('error', () => {}); p.stdin.end(t); });
/** Un foglio di stile con una parentesi in meno perde tutto ciò che viene dopo. */
export function parentesi(t) { t = t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, ''); let n = 0; for (const c of t) { if (c === '{') n++; else if (c === '}' && --n < 0) return false; } return n === 0; }
const importati = t => [...t.matchAll(/import\s+(?:([\w$]+)\s*,?\s*)?(?:\{([^}]*)\})?\s*from\s*'(\.[^']+)'/g)].map(m => ({ da: m[3], nomi: [...(m[1] ? ['default'] : []), ...(m[2] || '').split(',').map(x => x.trim().split(/\s+as\s+/)[0]).filter(Boolean)] }));
/** "export const a = 1, b = 2": dal secondo nome in poi. */
const insieme = (t, n) => new RegExp(`export\\s+(?:const|let|var)\\b[\\s\\S]*?[,\\s]${n.replace(/\$/g, '\\$')}\\s*=(?!=)`).test(t);
/** @returns {Promise<string>} che cosa non va, oppure niente */
export async function controllaPagina(modulo, testo, corrente) {
  if (modulo.endsWith('.css')) return parentesi(testo) ? '' : Tr('nel foglio di stile una parentesi graffa non si chiude');
  const e = await sintassi(testo, modulo.endsWith('.cjs') ? 'commonjs' : 'module'); if (e) return Tr('il codice non si legge: ') + e; if (!modulo.startsWith('ui/')) return '';
  const ci = new Set(elenca()), nomi = m => esporta(m === modulo ? testo : corrente(m)), manca = (t, da) => { for (const x of importati(t)) { const m = path.posix.join(path.posix.dirname(da), x.da); if (!m.startsWith('ui/') || /lingua\.js$/.test(m)) continue; if (!ci.has(m)) return Tr`${da} importa ${m}, che non esiste`; const h = nomi(m), t = m === modulo ? testo : corrente(m); for (const n of x.nomi) if (!h.includes(n) && !insieme(t, n)) return Tr`${da} importa "${n}" da ${m}, che non lo esporta`; } return ''; };
  return manca(testo, modulo) || elenca().filter(m => m !== modulo && /^ui\/src\/.*\.js$/.test(m)).map(m => { const t = corrente(m); return t.includes('/' + path.basename(modulo) + "'") ? manca(t, m) : ''; }).find(Boolean) || '';
}
