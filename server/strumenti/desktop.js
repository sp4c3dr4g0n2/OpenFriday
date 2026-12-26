// Controllo del desktop su Wayland. Mouse e tastiera passano dal portale di sistema: la prima volta è KDE a chiederti il permesso.
import { WIN } from '../casa.js'; import { mano, portale, eventi } from '../windows/mano.js';
import { Tr } from '../lingua.js';
import fs from 'node:fs/promises';
import fss from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import dbus from 'dbus-next';
import { CASA, cfg } from '../config.js';
import { corri } from './file.js';
import { svolgi, punta, differenza, DELICATE, SEGRETI } from '../occhi.js';
import * as pro from '../procedure.js';
import { connetti, seCade, nome, attesa, kwin, kwinResta, apri as apriApp, cursore, monitor, quale, chiama as chiamaM, finestre, trova, disponi, POSIZIONI, salvaDisposizione, applicaDisposizione, togliDisposizione } from '../schermi.js';
import * as acc from '../accessibile.js'; import { consegna, vaConsegnata } from '../consegna.js';
export { finestre, cursore, monitor };
const { Variant } = dbus, S = d => ({ type: 'string', description: d }), I = d => ({ type: 'integer', description: d }), ogg = (p, r = Object.keys(p)) => ({ type: 'object', properties: p, required: r });
const PD = 'org.freedesktop.portal.Desktop', PP = '/org/freedesktop/portal/desktop', FT = path.join(CASA, 'permesso-desktop');

let sess, apertura; seCade(() => { sess = ev = null; });
async function chiama(iface, metodo, firma, corpo) { if (WIN) return portale(metodo, corpo); const b = await connetti(); return b.call(new dbus.Message({ destination: PD, path: PP, interface: 'org.freedesktop.portal.' + iface, member: metodo, signature: firma, body: corpo })); }
async function richiesta(iface, metodo, firma, args, opz, ms = 15000) {
  const b = await connetti(), tok = nome(), via = `${PP}/request/${b.name.slice(1).replace(/\./g, '_')}/${tok}`, regola = `type='signal',interface='org.freedesktop.portal.Request',path='${via}'`;
  const mm = m => b.call(new dbus.Message({ destination: 'org.freedesktop.DBus', path: '/org/freedesktop/DBus', interface: 'org.freedesktop.DBus', member: m, signature: 's', body: [regola] }));
  await mm('AddMatch'); let ascolta, t;
  try {
    return await new Promise((ok, no) => {
      t = setTimeout(() => no(new Error(Tr('Nessuna risposta alla richiesta di permesso del desktop'))), ms);
      ascolta = m => { if (m.path !== via || m.member !== 'Response') return; const [c, r] = m.body; c === 0 ? ok(r) : no(new Error(Tr('Permesso di controllare il desktop non concesso'))); };
      b.on('message', ascolta); chiama(iface, metodo, firma, [...args, { handle_token: new Variant('s', tok), ...opz }]).catch(no);
    });
  } finally { clearTimeout(t); b.off('message', ascolta); mm('RemoveMatch').catch(() => {}); }
}
export async function creaSessione() { const r = await richiesta('RemoteDesktop', 'CreateSession', 'a{sv}', [], { session_handle_token: new Variant('s', nome()) }); return r.session_handle.value; }
function sessione() {
  if (WIN) return monitor().then(l => ({ h: 0, schermi: l.map(m => ({ nodo: l.indexOf(m), nome: m.nome, size: [m.w, m.h], pos: [m.x, m.y] })) })); if (sess) return sess; return apertura ||= (async () => {
    const h = await creaSessione(); let tok; try { tok = await fs.readFile(FT, 'utf8'); } catch {}
    await richiesta('RemoteDesktop', 'SelectDevices', 'oa{sv}', [h], { types: new Variant('u', 3), persist_mode: new Variant('u', 2), ...(tok ? { restore_token: new Variant('s', tok) } : {}) });
    await richiesta('ScreenCast', 'SelectSources', 'oa{sv}', [h], { types: new Variant('u', 1), multiple: new Variant('b', true) });
    const r = await richiesta('RemoteDesktop', 'Start', 'osa{sv}', [h, ''], {}, 120000);
    if (r.restore_token) await fs.writeFile(FT, r.restore_token.value, { mode: 0o600 });
    const l = (r.streams?.value || []).map(f => ({ nodo: f[0], size: f[1].size?.value, pos: f[1].position?.value || [0, 0] })); if (!l.length) throw new Error(Tr('Il portale non ha fornito gli schermi da controllare'));
    return sess = { h, schermi: l };
  })().finally(() => apertura = null);
}
const inv = async (m, firma, ...a) => { const s = await sessione(); try { return await chiama('RemoteDesktop', m, 'oa{sv}' + firma, [s.h, {}, ...a]); } catch (e) { sess = null; throw e; } };
let atteso = null, guardato = null, letta = null; // i clic valgono per l'ultimo monitor guardato, i numeri per l'ultima finestra letta
async function vai(x, y, dove) {
  if (![x, y].every(v => v >= 0 && v <= 1000)) throw new Error(Tr('Coordinate da 0 a 1000')); const l = await monitor(), m = dove ? quale(dove, l) : l.find(k => k.nome === guardato) || quale('', l); if (dove) guardato = m.nome; await vaiPixel(m.x + x / 1000 * m.w, m.y + y / 1000 * m.h, l);
}
/** Porta il puntatore in un punto della scrivania intera, qualunque sia il monitor. */
async function vaiPixel(X, Y, l) {
  l ||= await monitor(); const m = l.find(k => X >= k.x && X < k.x + k.w && Y >= k.y && Y < k.y + k.h) || l[0], s = await sessione(), f = s.schermi.find(k => k.pos[0] === m.x && k.pos[1] === m.y); if (!f) throw new Error(Tr`Nel permesso per il mouse manca il monitor ${chiamaM(m)}: ridallo in Impostazioni → Occhi e mano, scegliendo tutti gli schermi`);
  await chiama('RemoteDesktop', 'NotifyPointerMotionAbsolute', 'oa{sv}udd', [s.h, {}, f.nodo, (X - m.x) / m.w * (f.size?.[0] || m.w), (Y - m.y) / m.h * (f.size?.[1] || m.h)]); atteso = [X, Y]; await attesa(60);
}
const TASTI = { invio: 0xff0d, enter: 0xff0d, esc: 0xff1b, tab: 0xff09, spazio: 0x20, space: 0x20, backspace: 0xff08, canc: 0xffff, delete: 0xffff, su: 0xff52, giu: 0xff54, sinistra: 0xff51, destra: 0xff53, up: 0xff52, down: 0xff54, left: 0xff51, right: 0xff53, home: 0xff50, fine: 0xff57, end: 0xff57, pagsu: 0xff55, paggiu: 0xff56, pageup: 0xff55, pagedown: 0xff56, ctrl: 0xffe3, alt: 0xffe9, shift: 0xffe1, meta: 0xffeb, super: 0xffeb, altgr: 0xfe03 };
export const simbolo = k => { const l = k.toLowerCase(); if (TASTI[l]) return TASTI[l]; const f = l.match(/^f(\d{1,2})$/); if (f && +f[1] <= 12) return 0xffbd + +f[1]; const c = [...k]; if (c.length !== 1) throw new Error(Tr('Tasto sconosciuto: ') + k); const p = c[0].codePointAt(0); return p < 256 ? p : 0x1000000 | p; };
const tasto = (s, giu) => inv('NotifyKeyboardKeysym', 'iu', s, giu ? 1 : 0);

/** Fotografa un monitor, una finestra o tutta la scrivania. `quale`: numero o nome del monitor; "tutti"; oppure { finestra }. */
export async function schermata(dove, largh = 1600) {
  const l = await monitor(), W = Math.max(...l.map(k => k.x + k.w)), H = Math.max(...l.map(k => k.y + k.h)); let r, m, che;
  if (dove?.finestra || dove?.id) { const tutte = await finestre({ tendine: true }), l2 = tutte.filter(f => !f.tendina), w = dove.id ? l2.find(f => f.id === dove.id) : trova(dove.finestra, l2); if (!w) throw new Error(Tr('La finestra si è chiusa')); m = l.find(k => k.nome === w.schermo) || l[0]; const z = [w, ...tutte.filter(f => f.tendina && f.pid === w.pid)], x = Math.max(Math.min(...z.map(f => f.x)), m.x), y = Math.max(Math.min(...z.map(f => f.y)), m.y); r = { x, y, w: Math.min(Math.max(...z.map(f => f.x + f.w)), m.x + m.w) - x, h: Math.min(Math.max(...z.map(f => f.y + f.h)), m.y + m.h) - y }; if (r.w < 8 || r.h < 8) throw new Error(Tr('La finestra non è sullo schermo')); che = Tr`finestra «${w.titolo.slice(0, 80)}», monitor ${chiamaM(m)}`; }
  else if (/^(tutti|tutto|tutti i monitor|tutti gli schermi)$/i.test(String(dove ?? '').trim())) { r = { x: 0, y: 0, w: W, h: H }; largh = Math.max(largh, 2880); che = Tr`tutti i ${l.length} monitor, da sinistra a destra: ${l.map(chiamaM).join('; ')}`; }
  else { m = dove ? quale(dove, l) : l.find(k => k.attivo) || l.find(k => k.nome === guardato) || l[0]; r = m; guardato = m.nome; che = Tr`monitor ${chiamaM(m)}`; }
  if (WIN) return { data: await mano('foto', { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.w), h: Math.round(r.h), largh, q: 85 }), w: Math.min(r.w, largh), h: Math.round(Math.min(r.w, largh) * r.h / r.w), n: m?.n, nome: m?.nome, tot: l.length, che, area: { x: r.x, y: r.y, w: r.w, h: r.h } };
  const f = path.join(os.tmpdir(), nome()), png = f + '.png', jpg = f + '.jpg';
  try { await corri('spectacle', ['-b', '-n', '-f', '-o', png], { timeout: 12000 }); for (let i = 0; i < 25 && !fss.existsSync(png); i++) await attesa(120); if (!fss.existsSync(png)) throw new Error(Tr('Spectacle non ha prodotto la schermata'));
    const x = await corri('ffmpeg', ['-v', 'error', '-y', '-i', png, '-vf', `crop=iw*${r.w}/${W}:ih*${r.h}/${H}:iw*${r.x}/${W}:ih*${r.y}/${H},scale='min(${largh},iw)':-2`, '-q:v', '4', jpg]); if (!x.ok) throw new Error(x.err); return { data: (await fs.readFile(jpg)).toString('base64'), w: Math.min(r.w, largh), h: Math.round(Math.min(r.w, largh) * r.h / r.w), n: m?.n, nome: m?.nome, tot: l.length, che, area: { x: r.x, y: r.y, w: r.w, h: r.h } };
  } finally { await Promise.all([png, jpg].map(x => fs.rm(x, { force: true }))); }
}
const clic = async (x, y, t, volte, dove) => { await vai(x, y, dove); await premiTasto(t, volte); };
async function premiTasto(t = 'sinistro', volte = 1) { const b = { sinistro: 272, destro: 273, centrale: 274 }[t]; for (let i = 0; i < Math.min(volte, 3); i++) { await inv('NotifyPointerButton', 'iu', b, 1); await attesa(30); await inv('NotifyPointerButton', 'iu', b, 0); await attesa(70); } }
async function scrivi(testo) { for (const c of testo.slice(0, 4000)) { const s = c === '\n' ? TASTI.invio : c === '\t' ? TASTI.tab : simbolo(c); await tasto(s, 1); await tasto(s, 0); await attesa(8); } }
async function tasti(t) { const l = t.split('+').map(t => simbolo(t.trim() || '+')), giu = []; try { for (const s of l) { await tasto(s, 1); giu.push(s); } } finally { for (const s of giu.reverse()) await tasto(s, 0); } }
const scorri = async (x, y, passi, dove) => { await vai(x, y, dove); await gira(passi); }, gira = passi => inv('NotifyPointerAxisDiscrete', 'ui', 0, Math.max(-20, Math.min(20, passi)));
const inPixel = async ([x, y, dove]) => { if (![x, y].every(v => v >= 0 && v <= 1000)) throw new Error(Tr('Coordinate da 0 a 1000')); const l = await monitor(), m = dove ? quale(dove, l) : l.find(k => k.nome === guardato) || quale('', l); if (dove) guardato = m.nome; return [m.x + x / 1000 * m.w, m.y + y / 1000 * m.h]; };
const trascina = async (da, a) => trascinaPixel(await inPixel(da), await inPixel(a));
async function trascinaPixel(p, q) { await vaiPixel(...p); await inv('NotifyPointerButton', 'iu', 272, 1); try { const n = Math.max(12, Math.min(40, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 60))); for (let i = 1; i <= n; i++) await vaiPixel(p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n); await attesa(120); } finally { await inv('NotifyPointerButton', 'iu', 272, 0); } }
/** Preme o compila un elemento dichiarato dal programma. Se non collabora si usano mouse e tastiera, al centro esatto. */
async function usa(e, testo) {
  if (testo === undefined ? await acc.premi(e) : await acc.scrivi(e, testo)) { await attesa(120); return Tr('senza mouse'); } if (e.w < 1) throw new Error(Tr('Elemento non raggiungibile')); await vaiPixel(e.x + e.w / 2, e.y + e.h / 2); await premiTasto(); if (testo !== undefined) { await tasti('ctrl+a'); await scrivi(testo); } return Tr('con il mouse');
}
/** Il desktop vero, nella forma che serve a occhi.js. Se il puntatore non è dove l'avevamo lasciato, lo stai usando tu. */
const manoVera = (n, tutto) => {
  // Di solito si guarda solo la finestra davanti: la mira è molto più precisa. Il monitor intero serve per la barra delle applicazioni e la scrivania.
  atteso = null; let dove = n, intero = tutto || n !== undefined && n !== '', s, w; const px = (x, y) => [s.area.x + x / 1000 * s.area.w, s.area.y + y / 1000 * s.area.h];
  return { async scatta(k) { if (k !== undefined) { dove = k; intero = true; } w = intero ? null : (await finestre()).find(f => !f.mia && !f.ridotta); s = await schermata(w ? { id: w.id } : dove, 3840); if (!w) dove ??= s.nome; return s; }, async clic(x, y, t, v) { await vaiPixel(...px(x, y)); await premiTasto(t, v); }, scrivi, tasti, async scorri(x, y, p) { await vaiPixel(...px(x, y)); await gira(p); }, trascina: (x1, y1, x2, y2) => trascinaPixel(px(x1, y1), px(x2, y2)), riparti() { atteso = null; }, async spostato() { if (!atteso) return false; const p = await cursore().catch(() => null); return !!p && Math.hypot(p[0] - atteso[0], p[1] - atteso[1]) > 25; },
    async monitor() { const l = await monitor(); return l.length > 1 || w ? { adesso: s?.n, tutti: l.map(chiamaM), finestra: w?.titolo.slice(0, 80) } : null; }, async passa(v) { dove = quale(v, await monitor()).nome; intero = true; }, async davanti(v) { await disponi([{ finestra: v, posizione: 'davanti' }]); intero = false; atteso = null; },
    /** Gli elementi della finestra guardata, con la posizione da 0 a 1000. */
    async elementi() { if (!w || !await acc.acceso()) return []; const a = s.area, r = await acc.leggi(w, { ms: 1500 }); return (r?.elementi || []).filter(e => !e.spento).map(e => ({ ...e, px: (e.x + e.w / 2 - a.x) / a.w * 1000, py: (e.y + e.h / 2 - a.y) / a.h * 1000 })).filter(e => e.px >= 0 && e.px <= 1000 && e.py >= 0 && e.py <= 1000); }, usa };
};
const LISTA = `const l=workspace.windowList().filter(w=>w.normalWindow&&!w.skipTaskbar);`;
/** La finestra come la dichiara il programma. I numeri degli elementi valgono fino alla lettura successiva. */
async function racconta(id, menu = []) {
  const w = (await finestre()).find(f => f.id === id); if (!w) { letta = null; return Tr('La finestra si è chiusa.'); } const r = await acc.leggi(w, { testo: true, menu }); if (!r || !r.elementi.length && !r.testo) throw new Error(Tr`«${w.titolo.slice(0, 60)}» non dichiara il suo contenuto. Usa guarda_schermo con finestra`); letta = { w, l: r.elementi, menu };
  return Tr`Finestra «${w.titolo}» [${w.app}]\n${r.elementi.slice(0, 150).map(e => `[${e.n}] ${e.ruolo} "${e.nome}"${e.campo && e.valore ? Tr` contiene ${e.ruolo === Tr('area di testo') ? `:\n${e.valore}\n` : `"${e.valore.slice(0, 80)}"`}` : ''}${e.segno ? ` (${e.segno})` : ''}${e.menu && !e.aperto ? Tr(' (scegli questo per vedere le voci)') : ''}${e.spento ? Tr(' (non attivo)') : ''}`).join('\n')}${r.elementi.length > 150 ? Tr`\n[altri ${r.elementi.length - 150}]` : ''}${r.testo ? Tr`\n\nTesto:\n${r.testo}` : ''}`;
}
/** Dove sta sullo schermo una cosa descritta a parole: prima lo si chiede al programma, poi lo si cerca con gli occhi. */
export async function dove(cosa, finestra, segnale) {
  const l = await finestre(), w = /^(schermo|desktop|scrivania|barra.*)$/i.test(finestra || '') || !finestra && !l.some(f => !f.mia && !f.ridotta) ? null : trova(finestra, l), n = w ? `«${w.titolo.slice(0, 60)}»` : 'schermo'; if (w?.ridotta || w && w.id !== l.find(f => !f.mia && !f.ridotta)?.id) await disponi([{ id: w.id, posizione: 'davanti' }]);
  if (w && await acc.acceso()) { const r = await acc.leggi(w).catch(() => null), e = r && acc.scegli(cosa, r.elementi); if (e?.w > 0) return { x: e.x, y: e.y, w: e.w, h: e.h, nome: e.nome, in: n }; }
  const s = await schermata(w ? { id: w.id } : undefined, 3840), p = await punta(s, cosa, { segnale }); return { x: s.area.x + p.x / 1000 * s.area.w, y: s.area.y + p.y / 1000 * s.area.h, w: 0, h: 0, in: n };
}
let occupato = false; const usaMano = async f => { if (occupato) throw new Error(Tr('Il mouse è già in uso per un altro compito')); occupato = true; try { return await f(); } finally { occupato = false; } };
const attiva = async () => (await finestre()).find(w => w.attiva)?.app || '', portaApp = async a => { const r = await kwin(LISTA + `const w=[...workspace.stackingOrder].reverse().find(w=>w.normalWindow&&!w.skipTaskbar&&String(w.resourceClass)===${JSON.stringify(a)});if(w){w.minimized=false;workspace.activeWindow=w;}manda(w?'si':'');`); if (!r) { await apriApp(a); await attesa(600); } };
export const disposizione = (azione, n) => azione === 'salva' ? salvaDisposizione(n) : azione === 'elimina' ? togliDisposizione(n) : applicaDisposizione(n, a => apriApp(a, { nuova: true }));
/** Per la pagina delle impostazioni: chiede a KDE il permesso per mouse e tastiera, che decidi tu nella sua finestra. */
export async function permesso() { const s = await sessione(), l = await monitor(); return { monitor: l.filter(m => s.schermi.some(k => k.pos[0] === m.x && k.pos[1] === m.y)).map(m => m.n), tot: l.length }; } export const permessoDato = () => WIN || fss.existsSync(FT); export async function scordaPermesso() { sess = null; await fs.rm(FT, { force: true }); return true; }
/** Per il collaudo: il puntatore fa un piccolo giro e si controlla che sia passato davvero di lì. */
export const giretto = () => usaMano(async () => {
  const s = await permesso(), l = await monitor(), [x, y] = await cursore(), m = l.find(k => x >= k.x && x < k.x + k.w && y >= k.y && y < k.y + k.h) || l[0], cx = Math.max(m.x + 80, Math.min(m.x + m.w - 80, x)), cy = Math.max(m.y + 80, Math.min(m.y + m.h - 80, y)); let visti = 0;
  for (let i = 0; i <= 12; i++) { const a = i / 12 * 2 * Math.PI, X = Math.round(cx + 50 * Math.cos(a)), Y = Math.round(cy + 50 * Math.sin(a)); await vaiPixel(X, Y, l); if (i % 4 === 0) { const [q, w] = await cursore(); if (Math.hypot(q - X, w - Y) < 6) visti++; } } await vaiPixel(x, y, l);
  if (visti < 3) throw new Error(Tr('Il permesso c\'è, ma il puntatore non si è mosso')); return { monitor: s.monitor.length, tot: s.tot };
});
/** Il desktop vero per le procedure: sa anche quale programma è davanti e riportarlo in primo piano. */
export const manoProcedura = n => ({ ...manoVera(n, true), app: attiva, porta: portaApp }), lezione = async n => { await sessione(); return new pro.Lezione(manoProcedura(n)); };
/* ---------- avvisi del desktop: finestre che si aprono, schermo bloccato ---------- */
class Eventi extends dbus.interface.Interface { Aperta(s) { this.su?.(s); } } Eventi.configureMembers({ methods: { Aperta: { inSignature: 's', outSignature: '' } } }); let ev;
export async function osservaFinestre(su) {
  if (WIN) return (await kwinResta(`workspace.windowAdded.connect(w=>{if(w.normalWindow&&!w.skipTaskbar)manda(String(w.resourceClass)+' '+w.caption);});manda('ok');`, su)).via;
  const b = await connetti(); if (!ev) { ev = new Eventi('org.openfriday.Eventi'); b.export('/org/openfriday/Eventi', ev); } ev.su = su; const id = 'openfriday-finestre', f = path.join(os.tmpdir(), nome() + '.js'), k = (m, s, a, p = '/Scripting', i = 'org.kde.kwin.Scripting') => b.call(new dbus.Message({ destination: 'org.kde.KWin', path: p, interface: i, member: m, signature: s, body: a }));
  await fs.writeFile(f, `workspace.windowAdded.connect(w=>{if(w.normalWindow&&!w.skipTaskbar)callDBus("${b.name}","/org/openfriday/Eventi","org.openfriday.Eventi","Aperta",String(w.resourceClass)+" "+w.caption);});`); const via = () => k('unloadScript', 's', [id]).catch(() => {});
  try { await via(); const [n] = (await k('loadScript', 'ss', [f, id])).body; await k('run', '', [], '/Scripting/Script' + n, 'org.kde.kwin.Script'); } finally { fs.rm(f, { force: true }); } return () => { ev.su = null; via(); };
}
export async function osservaBlocco(su) { if (WIN) { await mano('cursore'); eventi.on('blocco', su); return () => eventi.off('blocco', su); } const b = await connetti(), r = "type='signal',interface='org.freedesktop.ScreenSaver',member='ActiveChanged'", m = x => b.call(new dbus.Message({ destination: 'org.freedesktop.DBus', path: '/org/freedesktop/DBus', interface: 'org.freedesktop.DBus', member: x, signature: 's', body: [r] })); await m('AddMatch'); let ult; const f = x => { if (x.interface === 'org.freedesktop.ScreenSaver' && x.member === 'ActiveChanged' && x.path === '/ScreenSaver' && x.body[0] !== ult) su(ult = x.body[0]); }; b.on('message', f); return () => { b.off('message', f); m('RemoveMatch').catch(() => {}); }; }
/** Scritta breve al centro dello schermo, quella del volume: non ruba il programma in uso. */
export async function scritta(testo, icona = 'audio-input-microphone') { if (process.env.OPENFRIDAY_MUTO) return; if (WIN) return mano('scritta', { testo }).catch(() => {}); const b = await connetti(); await b.call(new dbus.Message({ destination: 'org.kde.plasmashell', path: '/org/kde/osdService', interface: 'org.kde.osdService', member: 'showText', signature: 'ss', body: [icona, testo] })).catch(() => {}); }
const copiaTesto = async t => { if (WIN) return mano('appunti', { testo: t }); const { spawn } = await import('node:child_process'); const p = spawn('wl-copy', [], { stdio: ['pipe', 'ignore', 'ignore'] }); p.stdin.end(t); await new Promise(r => p.on('exit', r)); };
/** Incolla un testo nel programma in uso e rimette negli appunti ciò che c'era. Se il permesso manca, il testo resta pronto da incollare. */
export async function inserisci(testo) {
  const tipi = (await corri('wl-paste', ['-l'])).out, prima = /text\/plain|UTF8_STRING/.test(tipi) ? (await corri('wl-paste', ['-n'])).out : null; await copiaTesto(testo);
  try { const a = await attiva().catch(() => ''); await sessione(); await tasti(/konsole|terminal|kitty|alacritty|foot|wezterm|yakuake/i.test(a) ? 'ctrl+shift+v' : 'ctrl+v'); } catch { return Tr('Copiato: incolla con Ctrl+V'); } await attesa(500); if (prima !== null) await copiaTesto(prima); return Tr('Scritto');
}


export default [
  { name: 'usa_computer', classe: 'desktop', lento: true, nonFidato: true, get description() { return Tr`Svolge da solo un compito nell'interfaccia di un programma: guarda lo schermo e usa mouse e tastiera, passo dopo passo. È lento: usalo quando non esiste uno strumento diretto${cfg.occhi.pulsanti ? Tr(' e leggi_finestra con agisci non bastano') : ''}. Apri prima il programma con apri_app.`; }, parameters: ogg({ obiettivo: S(Tr('Che cosa ottenere, con tutti i dettagli: quale programma, che cosa cliccare o scrivere, come si capisce che è finito')), finestra: S(Tr('La finestra su cui lavorare: programma o parte del titolo')), monitor: S(Tr('Solo se non indichi una finestra: numero o posto; ometti per quello attivo')) }, ['obiettivo']),
    esegui: ({ obiettivo, finestra, monitor: n }, g) => usaMano(async () => { const m = manoVera(n); if (finestra) await m.davanti(finestra); const r = await svolgi(obiettivo, g, m); return Tr`${r.ok ? Tr('Fatto e controllato') : Tr('NON completato')} in ${r.passi} passi. ${r.testo}\n${r.fatti.join('\n')}`; }) },
  { name: 'esegui_procedura', classe: 'desktop', lento: true, nonFidato: true, get description() { const l = pro.lista(); return Tr('Ripete una procedura che l\'utente ha insegnato mostrando i gesti. ') + (l.length ? Tr('Disponibili: ') + l.slice(0, 30).map(p => `"${p.nome}"${p.descrizione ? ` (${p.descrizione})` : ''}${p.variabili.length ? ` [valori: ${p.variabili.join(', ')}]` : ''}`).join('; ') : Tr('Nessuna ancora insegnata.')); }, parameters: ogg({ nome: S(Tr('Nome esatto della procedura')), valori: { type: 'object', description: Tr('Valori richiesti dalla procedura, per nome'), additionalProperties: { type: 'string' } } }, ['nome']),
    esegui: ({ nome: n, valori }, g) => usaMano(async () => { const r = await pro.esegui(n, valori, g, manoProcedura()); return Tr`${r.ok ? Tr('Fatto') : Tr('NON completata')} dopo ${r.passi} passi. ${r.testo}`; }) },
  { name: 'clicca_su', classe: 'desktop', classePer: (g, a) => DELICATE.test(a.cosa || '') ? 'irreversibile' : 'desktop', nonFidato: true, description: Tr('Trova sullo schermo un elemento descritto a parole e ci clicca. Più preciso di clicca, perché le coordinate le trova un modello visivo.'), parameters: ogg({ cosa: S(Tr('Descrizione, per esempio: il pulsante Salva in alto a destra')), finestra: S(Tr('Programma o titolo; ometti per quella in uso; "schermo" per la barra delle applicazioni e la scrivania')), tasto: { type: 'string', enum: ['sinistro', 'destro', 'centrale'] }, volte: I('1 o 2') }, ['cosa']),
    // Prima si chiede al programma dove sta: è immediato, esatto e l'immagine non serve.
    async esegui({ cosa, finestra, tasto: t, volte }, g) {
      const l = await finestre(), w = /^(schermo|desktop|scrivania|barra.*)$/i.test(finestra || '') || !finestra && !l.some(f => !f.mia && !f.ridotta) ? null : trova(finestra, l), n = w ? `«${w.titolo.slice(0, 60)}»` : 'schermo';
      if (w && (!t || t === 'sinistro') && !(volte > 1) && await acc.acceso()) { const r = await acc.leggi(w).catch(() => null), e = r && acc.scegli(cosa, r.elementi.filter(e => !e.spento)); if (e) return Tr`Premuto ${e.ruolo} "${e.nome}" in ${n}, ${await usa(e)}.`; }
      // Si guarda solo la finestra: su un monitor intero la mira può sbagliare di decine di pixel. Poi si controlla che il clic abbia avuto effetto.
      if (w && w.id !== l.find(f => !f.mia && !f.ridotta)?.id) await disponi([{ id: w.id, posizione: 'davanti' }]); const s = await schermata(w ? { id: w.id } : undefined, 3840), p = await punta(s, cosa, { segnale: g.segnale }); await vaiPixel(s.area.x + p.x / 1000 * s.area.w, s.area.y + p.y / 1000 * s.area.h); await premiTasto(t, volte); await attesa(500);
      const [dopo, l2] = await Promise.all([schermata(w ? { id: w.id } : undefined, 3840).catch(() => null), finestre()]), nuove = l2.filter(f => !l.some(x => x.id === f.id)), cambi = dopo && dopo.w === s.w && dopo.h === s.h ? await differenza(s.data, dopo.data) : 99;
      return Tr`Clic su "${cosa}" in ${n}: ${nuove.length ? Tr`si è aperta «${nuove[0].titolo.slice(0, 60)}»` : w && !l2.some(f => f.id === w.id) ? Tr('la finestra si è chiusa') : !dopo ? Tr('non ho potuto verificare l\'effetto') : cambi ? Tr('l\'immagine è cambiata') : Tr('NESSUN effetto visibile, forse non era il punto giusto')}. Prima di dire che è fatto verifica con guarda_schermo.`; } },
  { name: 'leggi_finestra', get presente() { return cfg.occhi.pulsanti; }, classe: 'lettura', nonFidato: true, description: Tr('Legge una finestra senza fotografarla: ciò che c\'è scritto, i pulsanti e i campi con il loro numero, da usare poi con agisci. Se il programma non li dichiara usa guarda_schermo.'), parameters: ogg({ finestra: S(Tr('Programma o parte del titolo; ometti per quella che l\'utente sta usando')) }, []),
    async esegui({ finestra }) {
      if (!await acc.acceso()) throw new Error(Tr('È spenta la lettura dei pulsanti: si accende in Impostazioni → Occhi e mano. Intanto usa guarda_schermo')); return racconta(trova(finestra, await finestre()).id); } },
  { name: 'agisci', get presente() { return cfg.occhi.pulsanti; }, classe: 'desktop', nonFidato: true, description: Tr('Preme pulsanti e compila campi dell\'ultima finestra letta con leggi_finestra, nell\'ordine dato, senza muovere il mouse dell\'utente. Metti tutti i passi in una volta sola; alla fine ti dice com\'è la finestra.'), parameters: ogg({ passi: { type: 'array', items: ogg({ numero: I(Tr('Il numero tra parentesi quadre')), testo: S(Tr('Solo per i campi: che cosa scriverci')) }, ['numero']) } }),
    // Un pulsante che invia, paga o elimina chiede sempre conferma, come quando si usa il mouse.
    classePer: (g, a) => [a.passi].flat().some(p => p && p.testo === undefined && DELICATE.test(letta?.l[p.numero - 1]?.nome || '')) ? 'irreversibile' : 'desktop',
    async esegui({ passi }) {
      passi = [passi].flat().filter(Boolean); if (!letta) throw new Error(Tr('Prima leggi la finestra con leggi_finestra')); if (!passi.length || passi.length > 40) throw new Error(Tr('Da 1 a 40 passi'));
      for (const p of passi) { const e = letta.l[p.numero - 1]; if (!e) throw new Error(Tr`Non c'è nessun elemento ${p.numero}: rileggi la finestra`); if (e.spento) throw new Error(Tr`"${e.nome}" adesso non è attivo`); if (p.testo !== undefined && !e.campo) throw new Error(Tr`"${e.nome}" non è un campo da compilare`); if (p.testo !== undefined && SEGRETI.test(e.ruolo + ' ' + e.nome)) throw new Error(Tr('Password e dati di pagamento li inserisce l\'utente')); }
      const fatti = [], menu = []; for (const { numero, testo } of passi) { const e = letta.l[numero - 1]; if (e.menu) { menu.push(e.nome); if (letta.menu.length) menu.unshift(...letta.menu); fatti.push(Tr`mostrate le voci di "${e.nome}"`); continue; } try { await usa(e, testo); fatti.push(testo === undefined ? Tr`premuto "${e.nome}"` : Tr`scritto in "${e.nome || Tr('campo')}"`); } catch (x) { fatti.push(Tr`"${e.nome}" non ha risposto: ${x.message}`); break; } }
      await attesa(250); return Tr`Fatto: ${fatti.join(', ')}.\n\nAdesso:\n${await racconta(letta.w.id, menu)}`; } },
  { name: 'disponi_finestre', classe: 'desktop', description: Tr('Sposta e ridimensiona le finestre tra i monitor, una o più insieme: affiancarle, metterle a tutto schermo, ridurle, chiuderle.'), parameters: ogg({ finestre: { type: 'array', items: ogg({ finestra: S(Tr('Programma, parte del titolo, oppure "questa"')), monitor: S(Tr('Numero o posto: sinistra, centro, destra, principale; ometti per lasciarla dov\'è')), posizione: { type: 'string', enum: POSIZIONI } }, ['finestra']) } }),
    async esegui({ finestre: l }) { l = Array.isArray(l) ? l : [l]; if (!l.length || l.length > 20) throw new Error(Tr('Da 1 a 20 finestre')); return disponi(l); } },
  { name: 'plancia', classe: 'desktop', description: Tr('Apre o chiude la plancia di OpenFriday: una dashboard a tutto schermo su tutti i monitor, con il PC da una parte, l\'agente al centro e la giornata dall\'altra.'), parameters: ogg({ azione: { type: 'string', enum: ['apri', 'chiudi'] } }), esegui: async ({ azione }) => { const p = await import('../plancia.js'); return (await (azione === 'chiudi' ? p.chiudi() : p.apri())).testo; } },
  { name: 'disposizione', classe: 'desktop', get description() { const d = cfg.schermi.disposizioni.map(d => d.nome); return Tr('Ricorda come sono messe adesso tutte le finestre sui monitor, oppure rimette una disposizione salvata aprendo i programmi che mancano. ') + (d.length ? Tr('Salvate: ') + d.join(', ') : Tr('Nessuna ancora salvata.')); }, parameters: ogg({ azione: { type: 'string', enum: ['salva', 'ripristina', 'elimina'] }, nome: S(Tr('Nome, per esempio: lavoro')) }), esegui: ({ azione, nome: n }) => disposizione(azione, n) },
  { name: 'guarda_schermo', classe: 'lettura', nonFidato: true, description: Tr('Fotografa un monitor, una finestra o tutti i monitor e te li mostra. I clic successivi valgono sul monitor guardato, con coordinate da 0 a 1000.'), parameters: ogg({ monitor: S(Tr('Numero o posto (sinistra, centro, destra, principale), oppure "tutti"; ometti per quello attivo')), finestra: S(Tr('Per vedere solo una finestra: programma, parte del titolo o "questa"')), consegna: { type: 'boolean', description: Tr('true se l\'utente vuole ricevere l\'immagine, non solo sapere che cosa c\'è') } }, []), async esegui({ monitor: n, finestra, consegna: si }, g) {
      const vuole = vaConsegnata(g, si), tutti = vuole && !finestra && /^(tutti|tutto|tutti i monitor|tutti gli schermi|all)$/i.test(String(n ?? '').trim()), foto = []; if (tutti) for (const k of await monitor()) foto.push(await schermata(String(k.n))); else foto.push(await schermata(finestra ? { finestra } : n));
      if (vuole) consegna(g, foto); return { testo: Tr`Schermata: ${foto.map(s => s.che).join('; ')}.${vuole ? Tr(' È già allegata alla tua risposta e all\'utente arriva da sola: dillo in una frase.') : ''}`, images: foto.map(s => ({ mime: 'image/jpeg', data: s.data })) }; } },
  { name: 'clicca', classe: 'desktop', description: Tr('Clic del mouse in un punto dello schermo (0-1000).'), parameters: ogg({ x: I('0-1000'), y: I('0-1000'), monitor: S(Tr('Ometti per l\'ultimo guardato')), tasto: { type: 'string', enum: ['sinistro', 'destro', 'centrale'] }, volte: I('1 o 2') }, ['x', 'y']), async esegui({ x, y, monitor: m, tasto: t, volte }) { await clic(x, y, t, volte, m); return Tr`Clic a ${x},${y}. Usa guarda_schermo per verificare.`; } },
  { name: 'trascina', classe: 'desktop', description: Tr('Trascina da un punto a un altro (0-1000), anche da un monitor all\'altro.'), parameters: ogg({ x1: I(''), y1: I(''), x2: I(''), y2: I(''), monitor: S(Tr('Di partenza; ometti per l\'ultimo guardato')), monitor_arrivo: S(Tr('Ometti se è lo stesso')) }, ['x1', 'y1', 'x2', 'y2']), async esegui({ x1, y1, x2, y2, monitor: m, monitor_arrivo: m2 }) { await trascina([x1, y1, m], [x2, y2, m2]); return Tr('Trascinato'); } },
  { name: 'scorri', classe: 'desktop', description: Tr('Scorre la rotella nel punto indicato. Passi positivi = verso il basso.'), parameters: ogg({ x: I('0-1000'), y: I('0-1000'), passi: I('da -20 a 20') }), async esegui({ x, y, passi }) { await scorri(x, y, passi); return Tr('Scorso'); } },
  { name: 'digita', classe: 'desktop', description: Tr('Scrive testo dove si trova il cursore.'), parameters: ogg({ testo: S(Tr('Testo')) }), async esegui({ testo }) { await scrivi(testo); const w = (await finestre().catch(() => [])).find(w => w.attiva); return (w ? Tr`In «${w.titolo.slice(0, 60)}»: ` : '') + Tr('digitato'); } },
  { name: 'premi_tasti', classe: 'desktop', description: Tr('Preme una combinazione, per esempio ctrl+s, alt+tab, invio.'), parameters: ogg({ tasti: S(Tr('Combinazione con +')) }), async esegui({ tasti: t }) { await tasti(t); return Tr('Premuto ') + t; } },
  { name: 'finestre_aperte', classe: 'lettura', nonFidato: true, description: Tr('Elenca i monitor e le finestre aperte su ognuno, dalla più in alto.'), parameters: ogg({}), async esegui() { const [l, m] = await Promise.all([finestre(), monitor()]); return m.map(k => { const f = l.filter(w => w.schermo === k.nome); return `Monitor ${chiamaM(k)}${k.principale ? Tr(' (principale)') : ''}, ${k.w}×${k.h}:\n${f.map(w => `- ${w.titolo} [${w.app}]${w.attiva ? Tr(' (in uso)') : ''}${w.ridotta ? Tr(' (ridotta)') : w.pieno ? Tr(' (schermo intero)') : w.max ? Tr(' (a tutto monitor)') : ''}`).join('\n') || Tr('- nessuna finestra')}`; }).join('\n'); } },
  { name: 'vai_a_finestra', classe: 'desktop', description: Tr('Porta in primo piano una finestra cercandola per titolo o app.'), parameters: ogg({ cerca: S(Tr('Parte del titolo o nome dell\'app')) }), async esegui({ cerca }) { return Tr('In primo piano: ') + (await disponi([{ finestra: cerca, posizione: 'davanti' }])).testo; } },
  { name: 'apri_app', classe: 'desktop', description: Tr('Apre un programma installato, oppure porta avanti la sua finestra se è già aperto.'), parameters: ogg({ nome: S(Tr('Nome o genere del programma, per esempio: Firefox, calcolatrice, terminale')), monitor: S(Tr('Dove aprirlo; ometti se non importa')), posizione: { type: 'string', enum: POSIZIONI }, nuova: { type: 'boolean', description: Tr('true solo se serve una seconda finestra') } }, ['nome']), async esegui({ nome: n, ...o }) { const { testo, annulla } = await apriApp(n, o); return { testo, annulla }; } },
  { name: 'apri', classe: 'desktop', description: Tr('Apre un file, una cartella o un indirizzo web con il programma predefinito.'), parameters: ogg({ cosa: S(Tr('Percorso o URL http')) }), async esegui({ cosa }) { if (!/^https?:\/\//.test(cosa) && !fss.existsSync(cosa.replace(/^~/, os.homedir()))) throw new Error(Tr('Non esiste')); const r = await corri('xdg-open', [cosa.replace(/^~/, os.homedir())]); if (!r.ok) throw new Error(r.err); return Tr('Aperto'); } },
  { name: 'testo_copiato', classe: 'desktop', nonFidato: true, description: Tr('Legge ciò che l\'utente ha copiato con Ctrl+C, oppure copia un testo per lui. Non contiene i suoi appunti scritti: quelli si cercano con cerca_libreria.'), parameters: ogg({ copia: S(Tr('Testo da copiare; ometti per leggere')) }, []), async esegui({ copia }) { if (copia === undefined) return (await corri('wl-paste', ['-n'])).out.slice(0, 8000) || Tr('(vuoti)'); await copiaTesto(copia); return Tr('Copiato'); } },
];
