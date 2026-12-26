// Copie automatiche di chat, memorie, impostazioni, skill e parole di attivazione.
import { Tr } from './lingua.js';
import fs from 'node:fs/promises'; import fss from 'node:fs'; import path from 'node:path';
import { db } from './db.js'; import { cfg, salva, CASA } from './config.js'; import { corri } from './strumenti/file.js'; import { dentro, espandi } from './regole.js'; import { emetti } from './bus.js';
const NOME = /^openfr[iy]day-\d{4}-\d{2}-\d{2}T\d{6}\.tar\.gz$/, dove = () => cfg.backup.cartella || path.join(CASA, 'backup');
export async function lista() { const d = dove(), r = []; for (const n of await fs.readdir(d).catch(() => [])) if (NOME.test(n)) { const s = await fs.stat(path.join(d, n)); r.push({ nome: n, quando: s.mtimeMs, byte: s.size }); } return { cartella: d, chiavi: dentro(d, CASA), attivo: cfg.backup.attivo, tieni: cfg.backup.tieni, copie: r.sort((a, b) => b.quando - a.quando) }; }
let corso; export function crea() { return corso ||= (async () => {
  const d = dove(), tmp = path.join(CASA, 'backup-in-corso'); try {
    await fs.rm(tmp, { recursive: true, force: true }); await fs.mkdir(tmp, { recursive: true, mode: 0o700 }); await fs.mkdir(d, { recursive: true, mode: 0o700 });
    db.prepare('VACUUM INTO ?').run(path.join(tmp, 'friday.db')); const c = structuredClone(cfg);
    // Fuori dalla cartella riservata le chiavi non escono: una copia su disco esterno o cloud non deve contenerle.
    if (!dentro(d, CASA)) { for (const p of Object.values(c.provider)) if ('chiave' in p) p.chiave = ''; for (const b of Object.values(c.bot)) b.token = ''; for (const m of c.mcp) { m.env = {}; m.intestazioni = {}; } c.remoto.password = null; }
    await fs.writeFile(path.join(tmp, 'config.json'), JSON.stringify(c, null, 2), { mode: 0o600 }); for (const x of ['skills', 'voce']) if (fss.existsSync(path.join(CASA, x))) await fs.cp(path.join(CASA, x), path.join(tmp, x), { recursive: true });
    const n = `openfriday-${new Date().toISOString().slice(0, 19).replace(/:/g, '')}.tar.gz`, f = path.join(d, n), r = await corri('tar', ['-czf', f, '-C', tmp, '.'], { timeout: 120000 }); if (!r.ok) throw new Error(r.err); await fs.chmod(f, 0o600);
    for (const x of (await lista()).copie.slice(Math.max(1, cfg.backup.tieni))) await fs.rm(path.join(d, x.nome)); emetti('backup', { nome: n }); return n;
  } finally { await fs.rm(tmp, { recursive: true, force: true }); corso = null; } })(); }
/** Prepara il ripristino: viene applicato al prossimo avvio del motore, prima di aprire i dati. */
export async function ripristina(nome) {
  if (!NOME.test(nome)) throw new Error(Tr('Copia sconosciuta')); const f = path.join(dove(), nome), t = await corri('tar', ['-tzf', f]); if (!t.ok) throw new Error(Tr('Copia illeggibile')); const l = t.out.split('\n').filter(Boolean);
  if (l.some(x => x.startsWith('/') || x.split('/').includes('..')) || !l.some(x => /^\.\/fr[iy]day\.db$/.test(x))) throw new Error(Tr('Copia non valida')); const R = path.join(CASA, 'ripristino'); await fs.rm(R, { recursive: true, force: true }); await fs.mkdir(R, { mode: 0o700 }); const x = await corri('tar', ['-xzf', f, '-C', R, '--no-same-owner'], { timeout: 120000 }); if (!x.ok) throw new Error(x.err);
  // Le chiavi mancanti nella copia restano quelle di adesso.
  const c = JSON.parse(await fs.readFile(path.join(R, 'config.json'), 'utf8')); for (const [k, p] of Object.entries(c.provider)) if ('chiave' in p && !p.chiave) p.chiave = cfg.provider[k]?.chiave || ''; for (const [k, b] of Object.entries(c.bot)) b.token ||= cfg.bot[k]?.token || ''; for (const m of c.mcp || []) { const ora = cfg.mcp.find(x => x.id === m.id); for (const q of ['env', 'intestazioni']) if (ora?.[q] && !Object.keys(m[q] || {}).length) m[q] = ora[q]; } if (c.remoto) c.remoto.password ||= cfg.remoto.password; await fs.writeFile(path.join(R, 'config.json'), JSON.stringify(c, null, 2), { mode: 0o600 }); await fs.writeFile(path.join(R, 'pronto'), ''); return true;
}
export async function imposta({ attivo, tieni, cartella }) { if (typeof attivo === 'boolean') cfg.backup.attivo = attivo; if (tieni) cfg.backup.tieni = Math.max(1, Math.min(60, Math.round(+tieni) || 7)); if (cartella !== undefined) { if (cartella) { const f = espandi(cartella), s = await fs.stat(f).catch(() => null); if (!s?.isDirectory()) throw new Error(Tr('Cartella inesistente')); cfg.backup.cartella = f; } else cfg.backup.cartella = ''; } salva(); return lista(); }
const controlla = async () => { if (!cfg.backup.attivo) return; const u = (await lista()).copie[0]; if (!u || Date.now() - u.quando > 23 * 36e5) await crea(); };
let t; export const avvia = () => { const f = () => controlla().catch(e => emetti('avviso', { testo: Tr('Copia automatica non riuscita: ') + e.message })); setTimeout(f, 120e3).unref(); t = setInterval(f, 36e5); t.unref(); }; export const ferma = () => clearInterval(t);
