// Un indirizzo https temporaneo verso una porta di questo PC, senza account e senza toccare il router: lo dà Cloudflare, con il suo programma "cloudflared".
// Il programma si scarica solo se accendi la Mini App, sempre nella stessa versione, e si usa solo se l'impronta è quella attesa.
import { Tr } from './lingua.js';
import { CASA, WIN } from './casa.js';
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import dns from 'node:dns'; import https from 'node:https'; import { spawn } from 'node:child_process'; import { EventEmitter } from 'node:events'; import { Readable } from 'node:stream'; import { pipeline } from 'node:stream/promises';
export const VERSIONE = '2026.12.2';
const FILE = { 'linux-x64': ['cloudflared-linux-amd64', '758796d8fdea3c095a6899865e50a7a80b99d12d63a6e0e881ac14dcb1da51c2'], 'win32-x64': ['cloudflared-windows-amd64.exe', '6957105acaf646bd45a85f651057bde93738a7124dc41d6324f8abfe530a7264'] };
const D = path.join(CASA, 'strumenti'), QUI = path.join(D, WIN ? 'cloudflared.exe' : 'cloudflared'), PID = path.join(D, 'cloudflared.pid'), dormi = ms => new Promise(r => setTimeout(r, ms));
const impronta = async f => { const h = crypto.createHash('sha256'); try { await pipeline(fs.createReadStream(f), h); } catch { return ''; } return h.digest('hex'); };
export const peso = 41e6, possibile = () => !!process.env.OPENFRIDAY_CLOUDFLARED || !!FILE[`${process.platform}-${process.arch}`], pronto = () => !!process.env.OPENFRIDAY_CLOUDFLARED || fs.existsSync(QUI);
/** Il programma verificato; se manca o è rovinato si scarica di nuovo. */
export async function programma(avanza = () => {}, base = process.env.OPENFRIDAY_CLOUDFLARED_DA || `https://github.com/cloudflare/cloudflared/releases/download/${VERSIONE}/`, voluto = FILE[`${process.platform}-${process.arch}`]) {
  if (process.env.OPENFRIDAY_CLOUDFLARED) return process.env.OPENFRIDAY_CLOUDFLARED; if (!voluto) throw new Error(Tr('Su questo tipo di PC il collegamento non è disponibile')); const [nome, attesa] = voluto; if (await impronta(QUI) === attesa) return QUI;
  fs.mkdirSync(D, { recursive: true, mode: 0o700 }); const t = QUI + '.nuovo'; try {
    const r = await fetch(base + nome, { signal: AbortSignal.timeout(10 * 60e3) }).catch(() => null); if (!r?.ok) throw new Error(Tr('Non riesco a scaricare il programma di collegamento: controlla la rete e riprova')); let n = 0; const tot = +r.headers.get('content-length') || peso;
    await pipeline(Readable.fromWeb(r.body), async function* (l) { for await (const b of l) { if ((n += b.length) > 200e6) throw new Error(Tr('Il file scaricato non è quello giusto')); avanza(Math.min(0.99, n / tot)); yield b; } }, fs.createWriteStream(t, { mode: 0o700 }));
    if (await impronta(t) !== attesa) throw new Error(Tr('Il file scaricato non è quello giusto')); fs.renameSync(t, QUI); return QUI;
  } finally { fs.rmSync(t, { force: true }); }
}
/** Un collegamento rimasto vivo dopo una chiusura brusca: porta a una porta che non c'è più. */
function orfano() { try { const p = +fs.readFileSync(PID, 'utf8'); fs.rmSync(PID, { force: true }); if (p > 1 && !WIN && fs.readFileSync(`/proc/${p}/cmdline`, 'utf8').startsWith(QUI + '\0')) process.kill(p); } catch {} }

/** Eventi: "stato" ('collegamento' | 'pronto' | 'errore' | 'spento', url o motivo), "avanza" (0-1, durante lo scaricamento). */
/** Un indirizzo pubblico non deve sopravvivere al programma: su Linux è il sistema a chiudere il collegamento se il motore muore di colpo. */
const LEGA = !WIN && ['/usr/bin/setpriv', '/bin/setpriv'].find(f => fs.existsSync(f));
export class Tunnel extends EventEmitter {
  constructor(porta) { super(); this.porta = porta; this.vivo = false; this.url = null; this.pausa = 3000; }
  segna(s, x) { this.stato = s; this.url = s === 'pronto' ? x : null; this.emit('stato', s, x); }
  async avvia() {
    this.vivo = true; this.segna('collegamento'); try { const f = await programma(x => this.emit('avanza', x)); if (!this.vivo) return; orfano(); this.lancia(f); } catch (e) { if (this.vivo) this.cade(e.message); }
  }
  lancia(f) {
    // Niente configurazione dell'utente e niente ambiente di OpenFriday: riceve solo la porta.
    const casa = path.join(D, 'vuota'); fs.mkdirSync(casa, { recursive: true, mode: 0o700 }); const js = /\.mjs$/.test(f), c = [...(js ? [process.execPath] : []), f, 'tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${this.porta}`], [prog, ...arg] = LEGA ? [LEGA, '--pdeathsig', 'TERM', '--', ...c] : c, p = this.p = spawn(prog, arg, { cwd: casa, windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'], env: { PATH: process.env.PATH, HOME: casa, USERPROFILE: casa, ...(js ? { ELECTRON_RUN_AS_NODE: '1' } : {}), ...(WIN ? { SystemRoot: process.env.SystemRoot, TEMP: process.env.TEMP } : {}) } });
    if (p.pid) try { fs.writeFileSync(PID, String(p.pid), { mode: 0o600 }); } catch {} const via = this.uccidi = () => { try { p.kill(WIN ? undefined : 'SIGTERM'); } catch {} }; process.once('exit', via);
    let url = null, legato = false, b = ''; const t = setTimeout(() => { if (!this.url) { this.motivo = Tr('Il collegamento non è partito in tempo'); via(); } }, +process.env.OPENFRIDAY_TUNNEL_ATTESA || 60e3);
    p.stderr.on('data', d => { b = (b + d).slice(-20000); url ||= b.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/)?.[0]; if (url === 'https://api.trycloudflare.com') url = null; if (/failed to unmarshal|429 Too Many|status_code="?429/i.test(d)) this.motivo = Tr('Cloudflare ha ricevuto troppe richieste: riprovo tra poco'); if (url && !legato && /Registered tunnel connection/.test(b)) { legato = true; this.raggiunge(url, p).then(ok => { clearTimeout(t); if (this.p !== p || !this.vivo) return; if (!ok) { this.motivo = Tr('L\'indirizzo non risponde'); return via(); } this.pausa = 3000; this.segna('pronto', url); this.veglia(url, p); }); } });
    const giu = () => { if (this.p !== p) return; this.p = null; clearTimeout(t); clearInterval(this.guarda); process.off('exit', via); fs.rmSync(PID, { force: true }); if (this.vivo) this.cade(this.motivo || Tr('Il collegamento è caduto')); this.motivo = null; }; p.on('error', e => { this.motivo = e.message; giu(); }); p.on('close', giu);
  }
  /** Il nome nasce adesso: chiederlo troppo presto al router di casa vuol dire farsi rispondere "non esiste" per mezz'ora. Si domanda a Cloudflare, e si prova con quell'indirizzo. */
  async raggiunge(url, p) {
    if (process.env.OPENFRIDAY_TUNNEL_DIRETTO) return true; const n = new URL(url).hostname, r = new dns.promises.Resolver({ timeout: 2500, tries: 1 }); r.setServers(['1.1.1.1', '1.0.0.1']); let ip; for (let i = 0; i < 25 && !ip && this.p === p; i++) { ip = (await r.resolve4(n).catch(() => []))[0]; if (!ip) await dormi(1000); }
    for (let i = 0; i < 6 && this.p === p; i++) { if (await this.bussa(n, ip)) return true; await dormi(1500); } return false;
  }
  bussa(nome, ip) { return new Promise(ok => { const q = https.get({ host: ip || nome, servername: nome, path: '/salute', headers: { host: nome }, timeout: 8000 }, r => { r.resume(); ok(r.statusCode === 204); }); q.on('timeout', () => q.destroy()); q.on('error', () => ok(false)); }); }
  /** Un indirizzo temporaneo può spegnersi dal lato di Cloudflare, per esempio dopo una sospensione del PC: si controlla e se serve se ne chiede uno nuovo. */
  veglia(url, p) { if (process.env.OPENFRIDAY_TUNNEL_DIRETTO) return; let male = 0; this.guarda = setInterval(async () => { if (this.p !== p) return; if (await this.bussa(new URL(url).hostname)) { male = 0; return; } const rete = await dns.promises.lookup('cloudflare.com').then(() => true, () => false); if (!rete) return; if (++male >= 2) { this.motivo = Tr('L\'indirizzo non risponde'); this.uccidi(); } }, 90e3); this.guarda.unref(); }
  cade(motivo) { this.segna('errore', motivo); clearTimeout(this.riprova); this.riprova = setTimeout(() => this.vivo && this.avvia(), this.pausa); this.riprova.unref?.(); this.pausa = Math.min(this.pausa * 2, 10 * 60e3); }
  ferma() { if (!this.vivo) return; this.vivo = false; clearTimeout(this.riprova); clearInterval(this.guarda); const v = this.uccidi; if (this.p) v?.(); this.segna('spento'); }
}
