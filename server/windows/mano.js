// Il filo con Mano.exe, l'aiutante nativo per Windows. Se non è già compilato (chi parte dal codice) lo compila csc.exe, che fa parte di Windows.
import { Tr } from '../lingua.js';
import { spawn, execFile } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url'; import { EventEmitter } from 'node:events'; import { CASA } from '../casa.js';
const QUI = path.dirname(fileURLToPath(import.meta.url)).replace('app.asar' + path.sep, 'app.asar.unpacked' + path.sep), FONTE = path.join(QUI, 'Mano.cs'), PRONTO = path.join(QUI, 'Mano.exe'), NET = path.join(process.env.SystemRoot || 'C:\\Windows', 'Microsoft.NET', 'Framework64', 'v4.0.30319');
export const eventi = new EventEmitter(); eventi.setMaxListeners(50);
/** Compila l'aiutante nel posto indicato. Lo usa anche chi prepara il pacchetto. */
export const compila = dove => new Promise((ok, no) => { fs.mkdirSync(path.dirname(dove), { recursive: true }); const dll = ['System.Windows.Forms.dll', 'System.Drawing.dll', 'System.Web.Extensions.dll', ...['UIAutomationClient.dll', 'UIAutomationTypes.dll', 'WindowsBase.dll'].map(x => path.join(NET, 'WPF', x))]; execFile(path.join(NET, 'csc.exe'), ['/nologo', '/optimize', '/target:exe', '/platform:x64', '/codepage:65001', '/utf8output', '/out:' + dove, ...dll.map(d => '/r:' + d), FONTE], { windowsHide: true, timeout: 60000 }, (e, o) => e ? no(new Error(Tr('L\'aiutante per Windows non si compila: ') + (o || e.message).trim().slice(0, 600))) : ok(dove)); });
let exe; export const programma = () => exe ||= (async () => {
  if (process.env.OPENFRIDAY_MANO) return process.env.OPENFRIDAY_MANO;   if (fs.existsSync(PRONTO)) return PRONTO; const f = path.join(CASA, 'windows', `Mano-${crypto.createHash('sha1').update(fs.readFileSync(FONTE)).digest('hex').slice(0, 12)}.exe`); if (fs.existsSync(f)) return f;
  for (const x of fs.existsSync(path.dirname(f)) ? fs.readdirSync(path.dirname(f)) : []) if (/^Mano-.*\.exe$/.test(x)) fs.rmSync(path.join(path.dirname(f), x), { force: true }); return compila(f);
})().catch(e => { exe = null; throw e; });
let p, pronta, n = 0; const attese = new Map();
function avvia() {
  return pronta ||= programma().then(x => new Promise((ok, no) => {
    const q = p = spawn(x, [], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] }); let resto = ''; q.stdin.on('error', () => {}); q.stdout.setEncoding('utf8'); q.unref(); q.stdout.unref?.(); q.stdin.unref?.();
    const cade = e => { if (p !== q) return; p = pronta = null; const m = new Error(Tr('L\'aiutante per Windows si è chiuso') + (e?.message ? ': ' + e.message : '')); no(m); for (const a of attese.values()) a.no(m); attese.clear(); eventi.emit('caduta'); }; q.on('error', cade); q.on('exit', () => cade());
    q.stdout.on('data', d => { const l = (resto + d).split('\n'); resto = l.pop(); for (const r of l) { let m; try { m = JSON.parse(r); } catch { continue; } if (m.evento === 'pronta') { ok(q); continue; } if (m.evento) { eventi.emit(m.evento, m.dato); continue; } const a = attese.get(m.id); attese.delete(m.id); if (a) { clearTimeout(a.t); m.errore ? a.no(new Error(m.errore)) : a.ok(m.r); } } });
  }));
}
/** Una richiesta all'aiutante. Quelle di mouse, tastiera e finestre si eseguono nell'ordine in cui arrivano. */
export async function mano(fai, dati = {}, ms = 15000) { const q = await avvia(), id = ++n; return new Promise((ok, no) => { attese.set(id, { ok, no, t: setTimeout(() => { attese.delete(id); no(new Error(Tr('Windows non risponde'))); }, ms) }); q.stdin.write(JSON.stringify({ ...dati, id, fai }) + '\n'); }); }
export function chiudi() { const q = p; p = pronta = null; try { q?.stdin.end(); } catch {} }
process.on('exit', () => { try { p?.kill(); } catch {} });

/* ---------- mouse e tastiera: le stesse richieste che su Linux vanno al portale del desktop ---------- */
const VK = { 0xff0d: 13, 0xff1b: 27, 0xff09: 9, 0x20: 32, 0xff08: 8, 0xffff: 46, 0xff52: 38, 0xff54: 40, 0xff51: 37, 0xff53: 39, 0xff50: 36, 0xff57: 35, 0xff55: 33, 0xff56: 34, 0xffe3: 17, 0xffe9: 18, 0xffe1: 16, 0xffeb: 91, 0xfe03: 165 };
export async function portale(metodo, [, , ...a]) {
  if (metodo === 'NotifyPointerMotionAbsolute') { const m = (await mano('monitor'))[a[0]]; if (!m) throw new Error(Tr('Monitor inesistente')); return mano('punta', { x: Math.round(m.x + a[1]), y: Math.round(m.y + a[2]) }); }
  if (metodo === 'NotifyPointerButton') return mano('tasto', { b: a[0] - 272, giu: !!a[1] }); if (metodo === 'NotifyPointerAxisDiscrete') return mano('rotella', { passi: a[1] });
  if (metodo === 'NotifyKeyboardKeysym') { const s = a[0], vk = VK[s] || (s >= 0xffbe && s <= 0xffc9 ? 112 + s - 0xffbe : 0); return mano('chiave', { vk: s === 0x20 ? 0 : vk, car: vk && s !== 0x20 ? undefined : String.fromCodePoint(s >= 0x1000000 ? s - 0x1000000 : s), giu: !!a[1] }); }
  throw new Error(metodo);
}
/* ---------- suono ---------- */
/** Che cosa avviare per ricevere il suono in campioni a 16 bit: microfono ("mic") o ciò che esce dalle casse ("pc"). */
export const registratore = async (nome, hz, canali) => [await programma(), ['suono', nome, String(hz), String(canali)]];
