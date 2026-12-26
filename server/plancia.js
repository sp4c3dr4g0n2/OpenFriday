// La plancia: una finestra per monitor, a tutto schermo. Qui si decide quale zona va dove e si tiene la storia delle misure del PC.
import { WIN } from './casa.js'; import { mano } from './windows/mano.js'; import { processi } from './windows/comandi.js';
import { Tr, IT } from './lingua.js';
import fs from 'node:fs/promises'; import os from 'node:os'; import { cfg, salva } from './config.js'; import { sistema } from './sistema.js'; import { corriSemplice } from './util.js'; import { kwin, kwinResta, monitor, attesa } from './schermi.js';
export const ZONE = { macchina: Tr('Il PC'), ponte: Tr('Il ponte'), giornata: Tr('La giornata') }, TITOLO = 'Plancia di OpenFryday';

/* ---------- misure ---------- */
// Fitte (ogni 2 secondi per 10 minuti) solo mentre qualcuno guarda; una al minuto sempre, così le ultime 24 ore ci sono già quando apri.
const FITTE = 300, RADE = 1440, fitte = [], rade = []; let visto = 0, orologio, ultimaRada = 0, prende, rete, termo;
async function sensore() { if (termo !== undefined) return termo; termo = null; for (const d of await fs.readdir('/sys/class/hwmon').catch(() => [])) { const b = `/sys/class/hwmon/${d}/`, n = (await fs.readFile(b + 'name', 'utf8').catch(() => '')).trim(); if (/coretemp|k10temp|zenpower/.test(n)) termo = b + 'temp1_input'; } return termo; }
/** Byte al secondo in entrata e in uscita, senza contare ciò che resta dentro il PC. */
async function traffico() {
  if (WIN) { const t = Date.now(), v = await mano('rete').catch(() => null), p = rete; if (!v) return { giu: 0, su: 0 }; rete = { t, giu: v[0], su: v[1] }; return !p || t - p.t < 200 ? { giu: 0, su: 0 } : { giu: Math.max(0, (v[0] - p.giu) / (t - p.t) * 1000), su: Math.max(0, (v[1] - p.su) / (t - p.t) * 1000) }; }
  const t = Date.now(), r = (await fs.readFile('/proc/net/dev', 'utf8').catch(() => '')).split('\n').slice(2).map(x => x.trim().split(/[:\s]+/)).filter(x => x[0] && !/^(lo|docker|veth|br-|virbr|tun|tap|wg)/.test(x[0])), giu = r.reduce((s, x) => s + +x[1], 0), su = r.reduce((s, x) => s + +x[9], 0), p = rete; rete = { t, giu, su };
  return !p || t - p.t < 200 ? { giu: 0, su: 0 } : { giu: Math.max(0, (giu - p.giu) / (t - p.t) * 1000), su: Math.max(0, (su - p.su) / (t - p.t) * 1000) };
}
export async function campiona() {
  return prende ||= (async () => {
    const [s, r, f] = await Promise.all([sistema(), traffico(), sensore()]), g = s.gpu, c = f && +(await fs.readFile(f, 'utf8').catch(() => '')) / 1000 || null, x = { t: Date.now(), cpu: s.cpu, ram: s.ramUsata, gpu: g?.uso ?? null, vram: g?.vramUsata ?? null, gradiCpu: c && Math.round(c), gradiGpu: g?.gradi ?? null, giu: Math.round(r.giu), su: Math.round(r.su) };
    if (guardata()) { fitte.push(x); while (fitte.length > FITTE) fitte.shift(); } if (x.t - ultimaRada > 55e3) { ultimaRada = x.t; rade.push(x); while (rade.length > RADE) rade.shift(); }
    return { x, s };
  })().finally(() => prende = null);
}
const guardata = () => Date.now() - visto < 12e3; let ultimo;
export function avvia() { const giro = async () => { if (guardata() || Date.now() - ultimaRada > 59e3) ultimo = await campiona().catch(() => ultimo); orologio = setTimeout(giro, guardata() ? 2000 : 5000); orologio.unref(); }; giro(); }
export const ferma = () => clearTimeout(orologio);

/** I programmi che lavorano di più, sommando i processi con lo stesso nome. La percentuale è di tutto il processore. */
let conti = new Map(), contiT = 0, pesi = [], nomi = new Map();
/** Il nome del file eseguito dice di più di quello del processo: "Isolated Web Co" è Firefox. Per gli interpreti vale lo script. */
async function chiamalo(d, n) { let e; try { e = (await fs.readlink(`/proc/${d}/exe`)).replace(/ \(deleted\)$/, '').split('/'); } catch { return n; } let x = e.at(-1).replace(/(\.bin|-bin|-wrapped)$/, ''); if (/^(python[\d.]*|node|nodejs|bash|sh|dash|perl|ruby|java|electron)$/.test(x)) { const a = (await fs.readFile(`/proc/${d}/cmdline`, 'utf8').catch(() => '')).split('\0').slice(1).find(y => y && !y.startsWith('-')); if (/openfryday.*avvio\.js$/.test(a)) return 'openfryday'; if (a) x = `${a === '.' ? n : a.split('/').filter(Boolean).at(-1)}`.slice(0, 40) || x; } return x; }
export async function programmi() {
  if (Date.now() - contiT < 2500) return pesi; const t = Date.now(), ora = new Map(), per = new Map(), visti = new Set(), giri = (t - contiT) / 1000 * 100 * os.cpus().length;
  if (WIN) { for (const p of await processi()) { ora.set(p.pid, p.cpu); const x = per.get(p.nome) || { nome: p.nome, cpu: 0, memoria: 0, quanti: 0 }; x.cpu += conti.has(p.pid) ? Math.max(0, p.cpu - conti.get(p.pid)) / 10 : 0; x.memoria += p.ram; x.quanti++; per.set(p.nome, x); } }
  else await Promise.all((await fs.readdir('/proc')).filter(d => /^\d+$/.test(d)).map(async d => {
    const r = await fs.readFile(`/proc/${d}/stat`, 'utf8').catch(() => ''); if (!r) return; const i = r.lastIndexOf(')'), n = r.slice(r.indexOf('(') + 1, i), c = r.slice(i + 2).split(' '), usato = +c[11] + +c[12], memoria = +c[21] * 4096; ora.set(d, usato); if (!memoria) return;
    const f = d + ':' + c[19]; if (!nomi.has(f)) nomi.set(f, await chiamalo(d, n)); visti.add(f); const nome = nomi.get(f), x = per.get(nome) || { nome, cpu: 0, memoria: 0, quanti: 0 }; x.cpu += conti.has(d) ? Math.max(0, usato - conti.get(d)) : 0; x.memoria += memoria; x.quanti++; per.set(nome, x);
  })); for (const f of nomi.keys()) if (!visti.has(f)) nomi.delete(f); const primo = !contiT; conti = ora; contiT = t; return pesi = [...per.values()].map(x => ({ ...x, cpu: primo ? 0 : Math.min(100, x.cpu / giri * 100) })).sort((a, b) => b.cpu - a.cpu || b.memoria - a.memoria).slice(0, 8);
}
/** Ciò che serve alla zona del PC. `dopo` è l'ora dell'ultima misura che chi chiede ha già. */
export async function misure({ dopo = 0, giorno = false } = {}, locale) {
  const comincia = !guardata(); visto = Date.now(); if (!ultimo || comincia || Date.now() - ultimo.x.t > 4000) ultimo = await campiona(); const l = giorno ? rade : fitte; return { ora: Date.now(), storia: l.filter(x => x.t > dopo), adesso: ultimo.s, gradiCpu: ultimo.x.gradiCpu, nuclei: os.cpus().length, acceso: Math.round(os.uptime()), ...(locale ? { programmi: await programmi() } : {}) };
}

/* ---------- finestre ---------- */
/** La zona di ogni monitor: al centro il ponte sul principale, il PC da una parte e la giornata dall'altra. Le scelte dell'utente vincono. */
export function assegna(l) {
  const p = l.find(m => m.principale) || l[Math.floor(l.length / 2)] || l[0], i = l.indexOf(p), z = new Map([[p, 'ponte']]), sx = l.slice(0, i).reverse(), dx = l.slice(i + 1); let resta = ['macchina', 'giornata'];
  const dai = (m, q) => { if (m && !z.has(m) && resta.includes(q)) { z.set(m, q); resta = resta.filter(x => x !== q); } }; dai(sx[0], 'macchina'); dai(dx[0], 'giornata'); for (const m of [...dx, ...sx]) dai(m, resta[0]);
  return l.map(m => ({ ...m, zona: [...Object.keys(ZONE), 'nessuna'].includes(cfg.plancia.zone[m.nome]) ? cfg.plancia.zone[m.nome] : z.get(m) || 'nessuna' }));
}
const LIB = `const mie=()=>workspace.windowList().filter(w=>w.caption.startsWith('${TITOLO}')&&/openfryday|electron/i.test(String(w.resourceClass)));`;
// Su Wayland una finestra non sceglie il monitor: KWin la porta su quello scritto nel suo titolo e la mette a tutto schermo.
const metti = `const metti=w=>{const s=workspace.screens.find(s=>w.caption.endsWith('· '+s.name));if(!s)return;w.skipTaskbar=true;w.skipPager=true;if(w.fullScreen)w.fullScreen=false;const g=s.geometry;w.frameGeometry={x:g.x,y:g.y,width:g.width,height:g.height};w.fullScreen=true;};`;
let guardia, manda = () => {}; export const collega = f => manda = f;
export const dove = async () => JSON.parse(await kwin(`${LIB}manda(JSON.stringify(mie().map(w=>({nome:w.caption.split('· ').pop(),su:w.output?w.output.name:'',pieno:w.fullScreen,x:w.frameGeometry.x,w:w.frameGeometry.width}))));`));
export async function apri({ solo } = {}) {
  const l = assegna(await monitor()), f = l.filter(m => m.zona !== 'nessuna' && (!solo || solo.includes(m.nome))); if (!f.length) throw new Error(Tr('Nessun monitor è assegnato alla plancia: sceglili in Impostazioni → Plancia'));
  guardia?.(); guardia = (await kwinResta(`${LIB}${metti}workspace.windowAdded.connect(w=>{if(w.caption.startsWith('${TITOLO}'))metti(w);});workspace.screensChanged.connect(()=>mie().forEach(metti));mie().forEach(metti);manda('ok');`)).via;
  const ponte = f.find(m => m.zona === 'ponte'); manda('plancia', { apri: f.map(m => ({ nome: m.nome, zona: m.zona, x: m.x, y: m.y, w: m.w, h: m.h, titolo: `${TITOLO} · ${m.nome}`, lato: ponte && m !== ponte ? m.x < ponte.x ? 'sx' : 'dx' : '', davanti: m === (ponte || f[0]) })) });
  for (let i = 0; i < 24; i++) { await attesa(250); const d = await dove(); if (f.every(m => d.some(x => x.nome === m.nome && x.su === m.nome && x.pieno))) return { testo: Tr`Plancia aperta su ${f.length === 1 ? Tr('un monitor') : f.length + Tr(' monitor')}: ${f.map(m => `${ZONE[m.zona].replace(/^\S+/, x => x.toLowerCase())} ${/^(al )?centr/.test(m.posto) ? Tr('al centro') : m.posto ? (IT ? 'a ' : /^(top|bottom)/.test(m.posto) ? 'at the ' : 'on the ') + m.posto : Tr('su ') + m.nome}`).join(', ')}`, quanti: f.length }; }
  const d = await dove(); throw new Error(d.length ? Tr('La plancia si è aperta ma KWin non l\'ha messa al suo posto') : Tr('La plancia non si è aperta'));
}
export async function chiudi() { guardia?.(); guardia = null; manda('plancia', { chiudi: true }); return { testo: Tr('Plancia chiusa'), quanti: 0 }; }
export const alterna = async () => (await dove()).length ? chiudi() : apri();
export async function stato() { const l = await monitor().catch(() => []), d = l.length ? await dove().catch(() => []) : []; return { zone: ZONE, monitor: assegna(l).map(m => ({ nome: m.nome, n: m.n, posto: m.posto, soprannome: m.soprannome, w: m.w, h: m.h, principale: m.principale, zona: m.zona, scelta: cfg.plancia.zone[m.nome] || '', aperta: d.some(x => x.nome === m.nome) })), avvio: cfg.plancia.avvio, aperta: d.length > 0 }; }
export function imposta({ zone, avvio }) { if (zone && typeof zone === 'object') { for (const [k, v] of Object.entries(zone).slice(0, 12)) { if (!v) delete cfg.plancia.zone[k]; else if ([...Object.keys(ZONE), 'nessuna'].includes(v)) cfg.plancia.zone[String(k).slice(0, 40)] = v; else throw new Error(Tr('Zona inesistente')); } } if (typeof avvio === 'boolean') cfg.plancia.avvio = avvio; salva(); return stato(); }
