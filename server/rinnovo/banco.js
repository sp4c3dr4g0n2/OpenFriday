// Il banco: prova la versione nuova in una zona isolata. Lì non ci sono i tuoi file, i dati di Fryday né Internet; tutto ciò che scrive sparisce.
import { Tr } from '../lingua.js';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { PRIMA } from './mappa.js';
const RADICE = fileURLToPath(new URL('../../', import.meta.url)), PROVE = path.join(RADICE, 'test'), PROGRAMMA = RADICE.includes('.asar') ? RADICE.slice(0, RADICE.lastIndexOf('/', RADICE.indexOf('.asar'))) : RADICE.replace(/\/$/, '');
// Fuori le prove di voce, che usano modelli grandi e nessuno dei moduli rinnovabili, e quelle del rinnovo stesso.
const ESCLUSE = new Set(['orecchio', 'sveglia', 'rinnovo']);
export const tutte = () => fs.readdirSync(PROVE).filter(f => f.endsWith('.test.js')).map(f => f.slice(0, -8)).filter(f => !ESCLUSE.has(f) && (!process.env.OPENFRYDAY_SOLO_PROVE || process.env.OPENFRYDAY_SOLO_PROVE.split(',').includes(f)));
/** Una prova dentro la zona isolata: `cambi` è la cartella con i moduli nuovi, `file` la prova scritta dal modello oppure il nome di una di quelle ufficiali. */
export function corri(file, cambi, { segnale, secondi = 120 } = {}) {
  return new Promise(ok => {
    const copri = ['/home', '/root', '/run', '/mnt', '/media', '/srv'].filter(d => fs.existsSync(d) && !fs.lstatSync(d).isSymbolicLink()).flatMap(d => ['--tmpfs', d]), lega = [...new Set([PROGRAMMA, path.dirname(process.execPath)])].flatMap(d => ['--ro-bind', d, d]);
    const env = { PATH: process.env.PATH, LANG: process.env.LANG || 'it_IT.UTF-8', HOME: os.homedir(), TMPDIR: '/tmp', ELECTRON_RUN_AS_NODE: '1', OPENFRYDAY_CAMBI: '/tmp/cambi', OPENFRYDAY_MUTO: '1', OPENFRYDAY_LINGUA: 'it', OPENFRYDAY_VECCHIO: '/inesistente' }, nome = path.isAbsolute(file) ? '/tmp/cambi/' + path.basename(file) : path.join(PROVE, file + '.test.js');
    const p = spawn('nice', ['-n', '10', 'bwrap', '--ro-bind', '/', '/', '--dev', '/dev', '--proc', '/proc', '--tmpfs', '/tmp', ...copri, ...lega, '--dir', os.homedir(), '--ro-bind', cambi, '/tmp/cambi', '--unshare-net', '--unshare-pid', '--unshare-ipc', '--die-with-parent', '--new-session', '--chdir', '/tmp', process.execPath, path.join(RADICE, 'server/rinnovo/prova.js'), nome], { env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
    let o = '', scaduta = false; const add = d => { if (o.length < 300_000) o += d; }; p.stdout.on('data', add); p.stderr.on('data', add); const via = () => { try { process.kill(-p.pid, 'SIGKILL'); } catch {} }, t = setTimeout(() => { scaduta = true; via(); }, secondi * 1000); segnale?.addEventListener('abort', via, { once: true });
    p.on('error', e => { clearTimeout(t); ok({ file, ok: false, passate: 0, fallite: 1, errore: e.message }); });
    p.on('close', c => { clearTimeout(t); segnale?.removeEventListener('abort', via); const n = k => +(o.match(new RegExp(`^\\W*${k} (\\d+)`, 'm'))?.[1] || 0), passate = n('pass'), fallite = n('fail'); ok({ file, ok: c === 0 && passate > 0 && !fallite, passate, fallite, errore: scaduta ? Tr`non ha finito in ${secondi} secondi` : c === 0 && passate && !fallite ? '' : estratto(o) }); });
  });
}
/** Della prova fallita si tiene ciò che serve a capire: il nome, l'errore, atteso e trovato. */
function estratto(o) { const i = o.search(/failing tests|SyntaxError|ERR_|Error:/); return (i < 0 ? o.slice(-1500) : o.slice(i, i + 1800)).replace(/\u001b\[\d+m/g, '').replace(/^\s+at .*(node:internal|node_modules).*\n/gm, '').trim(); }
export async function isolabile() { return new Promise(ok => { const p = spawn('bwrap', ['--ro-bind', '/', '/', '--dev', '/dev', '--unshare-net', 'true'], { stdio: 'ignore' }); p.on('error', () => ok(false)); p.on('close', c => ok(c === 0)); }); }
export function cartella(modulo, testo, altri = {}) { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'fryday-banco-')); if (modulo) { fs.mkdirSync(path.dirname(path.join(d, modulo)), { recursive: true }); fs.writeFileSync(path.join(d, modulo), testo); } for (const [n, t] of Object.entries(altri)) fs.writeFileSync(path.join(d, n), t); return d; }
/** Tutte le prove, tre alla volta; prima quelle del modulo cambiato. Si ferma alla prima che fallisce, se non falliva già. */
export async function giro(cambi, { modulo, segnale, ignora = [], passo, finoInFondo = false } = {}) {
  const primi = PRIMA[modulo] || [], l = [...primi, ...tutte().filter(f => !primi.includes(f))].filter(f => !ignora.includes(f)), esiti = []; let male = null; const totale = l.length;
  const operaio = async () => { while (l.length && !segnale?.aborted && (finoInFondo || !male)) { const r = await corri(l.shift(), cambi, { segnale }); if (segnale?.aborted) return; const x = r.ok ? r : await corri(r.file, cambi, { segnale }); esiti.push(x); if (!x.ok) male ||= x; passo?.(esiti.length, totale); } }; // una seconda possibilità: con il PC carico qualche prova sul tempo può mancare
  await Promise.all([operaio(), operaio(), operaio()]); segnale?.throwIfAborted(); return { esiti, male, passate: esiti.reduce((s, e) => s + e.passate, 0), file: esiti.length };
}
