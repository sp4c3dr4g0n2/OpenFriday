// Monitor e finestre: come si chiamano, dove stanno, come si spostano. Passa da KWin, che lo permette senza il permesso per mouse e tastiera.
import { WIN } from './casa.js'; import { esegui as kwinDiWindows } from './windows/kwin.js'; import * as win from './windows/comandi.js';
import { Tr, IT } from './lingua.js';
import fs from 'node:fs/promises'; import os from 'node:os'; import path from 'node:path'; import crypto from 'node:crypto'; import dbus from 'dbus-next'; import { spawn } from 'node:child_process';
import { cfg, salva } from './config.js'; import { piatto } from './util.js';
let bus, collega; const cadute = new Set(); /** Chi tiene oggetti legati al collegamento li butta quando cade. */ export const seCade = f => cadute.add(f);
/** Un collegamento solo, condiviso da chi lo chiede nello stesso momento. Se cade si rifà al primo uso. */
export const connetti = () => collega ||= new Promise((ok, no) => {
  const b = dbus.sessionBus(), t = setTimeout(() => via(), 6000), via = e => { clearTimeout(t); if (!bus || bus === b) { bus = collega = fin = null; for (const f of cadute) f(); } no(new Error(Tr('Il desktop non risponde') + (e?.message ? ': ' + e.message : ''))); };
  b.on('error', via); b.once('connect', () => { clearTimeout(t); ok(bus = b); });
}).catch(e => { collega = null; throw e; });
export const nome = () => 'fd' + crypto.randomBytes(6).toString('hex'), attesa = ms => new Promise(r => setTimeout(r, ms));
// Le finestre su Wayland le conosce solo KWin: gli passiamo un piccolo script e lui ci richiama via D-Bus.
// Ogni risposta porta il nome di chi l'ha chiesta: due domande insieme non si scambiano le risposte.
const attese = new Map(); class Finestre extends dbus.interface.Interface { Ricevi(s) { const i = s.indexOf('\n'); attese.get(s.slice(0, i))?.(s.slice(i + 1)); } }
Finestre.configureMembers({ methods: { Ricevi: { inSignature: 's', outSignature: '' } } });
let fin; const esegui = WIN ? kwinDiWindows : suKwin; export const kwin = js => esegui(js), kwinResta = (js, ogni) => esegui(js, ogni || true); /* il secondo lascia lo script in ascolto finché non si chiama `via` */
/* KWin numera gli script secondo quanti ne ha caricati: se uno vecchio se ne va mentre un altro resta in ascolto, il numero che ci dà è già di quell'altro, e avviarlo per numero non avvia il nostro.
   Allora si chiede di avviare tutti quelli fermi: chi già gira non se ne accorge. */
let numeroDoppio = false;
async function suKwin(js, resta) {
  const b = await connetti(); if (!fin) { fin = new Finestre('org.openfryday.Finestre'); b.export('/org/openfryday/Finestre', fin); }
  const f = path.join(os.tmpdir(), nome() + '.js'), id = nome(); await fs.writeFile(f, `const manda=s=>callDBus("${b.name}","/org/openfryday/Finestre","org.openfryday.Finestre","Ricevi","${id}\\n"+s);\n${js}`);
  const k = (p, i, m, s = '', a = []) => b.call(new dbus.Message({ destination: 'org.kde.KWin', path: p, interface: i, member: m, signature: s, body: a }));
  let bene; const via = () => (attese.delete(id), k('/Scripting', 'org.kde.kwin.Scripting', 'unloadScript', 's', [id]).catch(() => {}));
  try { const att = new Promise((ok, no) => { const t = setTimeout(() => no(new Error(Tr('KWin non risponde'))), 4000); attese.set(id, s => { clearTimeout(t); ok(s); }); }); att.catch(() => {}); const [n] = (await k('/Scripting', 'org.kde.kwin.Scripting', 'loadScript', 'ss', [f, id])).body; if (!numeroDoppio) await k('/Scripting/Script' + n, 'org.kde.kwin.Script', 'run').catch(() => { numeroDoppio = true; }); if (!numeroDoppio && await Promise.race([att, attesa(400).then(() => fin)]) === fin) numeroDoppio = true; if (numeroDoppio) await k('/Scripting', 'org.kde.kwin.Scripting', 'start'); const r = await att; bene = true; return resta ? { r, via } : r; }
  finally { if (typeof resta === 'function' && bene) attese.set(id, resta); else attese.delete(id); if (!resta || !bene) via(); fs.rm(f, { force: true }); }
}
export const cursore = async () => (await kwin('manda(workspace.cursorPos.x+" "+workspace.cursorPos.y);')).split(' ').map(Number);

/* ---------- monitor ---------- */
/** Dà a ogni monitor un numero, da sinistra a destra e dall'alto in basso, e il posto con cui una persona lo chiama. */
export function battezza(l) {
  l = [...l].sort((a, b) => a.x - b.x || a.y - b.y); const W = Math.max(...l.map(m => m.x + m.w)), H = Math.max(...l.map(m => m.y + m.h)), X = Math.min(...l.map(m => m.x)), Y = Math.min(...l.map(m => m.y)), largo = W - X > Math.max(...l.map(m => m.w)) * 1.3, alto = H - Y > Math.max(...l.map(m => m.h)) * 1.3;
  return l.map((m, i) => { const cx = (m.x + m.w / 2 - X) / (W - X), cy = (m.y + m.h / 2 - Y) / (H - Y), o = !largo ? '' : cx < 0.4 ? 'sinistra' : cx > 0.6 ? 'destra' : 'centro', v = !alto ? '' : cy < 0.4 ? 'in alto' : cy > 0.6 ? 'in basso' : ''; return { ...m, n: i + 1, posto: IT ? [v, o].filter(Boolean).join(' a ').replace('a centro', 'al centro') : [v && (v === 'in alto' ? 'top' : 'bottom'), o && { sinistra: 'left', destra: 'right', centro: 'centre' }[o]].filter(Boolean).join(' '), soprannome: cfg.schermi.nomi[m.nome] || '' }; });
}
export async function monitor() { return battezza(JSON.parse(await kwin(`const p=(workspace.screenOrder&&workspace.screenOrder[0]||workspace.screens[0]).name,a=workspace.activeScreen.name;manda(JSON.stringify(workspace.screens.map(s=>({nome:s.name,x:s.geometry.x,y:s.geometry.y,w:s.geometry.width,h:s.geometry.height,principale:s.name===p,attivo:s.name===a}))));`))); }
export const chiama = m => `${m.n}${m.posto || m.soprannome ? ', ' + [m.soprannome, m.posto].filter(Boolean).join(', ') : ''}`;
const INGLESI = [[/\b(?:left(?:most)?)\b/g, 'sinistra'], [/\bright(?:most)?\b/g, 'destra'], [/\b(?:cent(?:re|er)|middle)\b/g, 'centro'], [/\b(?:top|upper|above)\b/g, 'alto'], [/\b(?:bottom|lower|below)\b/g, 'basso'], [/\b(?:main|primary)\b/g, 'principale'], [/\bother\b/g, 'altro'], [/^(?:the )?(?:this|current|active)(?: (?:one|screen|monitor|display))?$/, 'attivo'], [/^the /, ''], [/^screen\b/, 'schermo'], [/\bnumber\b/, 'numero']], daInglese = t => INGLESI.reduce((t, [a, b]) => t.replace(a, b), t);
/** Da "2", "il monitor di destra", "principale", "la TV" al monitor giusto. */
export function quale(v, l) {
  const t = daInglese(piatto(v ?? '').trim()), att = l.find(m => m.attivo) || l[0]; if (!t || /^(attivo|attuale|corrente|questo|questo schermo|questo monitor)$/.test(t)) return att;
  const n = t.match(/^(?:il |lo )?(?:monitor|schermo|display)?\s*(?:n\.?|numero)?\s*(\d+)$/)?.[1]; if (n) { const m = l[n - 1]; if (m) return m; throw new Error(Tr`I monitor sono ${l.length}: ${l.map(chiama).join('; ')}`); }
  const spoglio = s => piatto(s).replace(/^(il|lo|la|i|gli|le) |^l'/, '').trim(), m = l.find(m => m.soprannome && t.includes(spoglio(m.soprannome))) || l.find(m => t.includes(piatto(m.nome))) || /principal|primario/.test(t) && l.find(m => m.principale); if (m) return m;
  if (/\baltro\b/.test(t) && l.length === 2) return l.find(m => m !== att); const p = m => daInglese(m.posto), c = l.filter(m => (!/sinistr/.test(t) || /sinistra/.test(p(m))) && (!/destr/.test(t) || /destra/.test(p(m))) && (!/centr|mezzo/.test(t) || /centro/.test(p(m))) && (!/alto|sopra/.test(t) || /alto/.test(p(m))) && (!/basso|sotto/.test(t) || /basso/.test(p(m))));
  if (/sinistr|destr|centr|mezzo|alto|sopra|basso|sotto/.test(t) && c.length) return c[0]; throw new Error(Tr`Non conosco il monitor "${v}". Ci sono: ${l.map(chiama).join('; ')}`);
}

/* ---------- programmi installati ---------- */
let elenco, letto = 0; /** Nome, genere e parole chiave in italiano e in inglese: così "calcolatrice" trova KCalc. */
export async function programmi() {
  if (WIN) { if (!elenco || Date.now() - letto > 300e3) { letto = Date.now(); elenco = await win.programmi(); } return elenco; } if (elenco && Date.now() - letto < 60000) return elenco; const m = new Map(), dir = [...(process.env.XDG_DATA_DIRS || '/usr/local/share:/usr/share:/var/lib/snapd/desktop').split(':'), path.join(os.homedir(), '.local/share'), '/var/lib/flatpak/exports/share'];
  for (const d of dir) await Promise.all((await fs.readdir(path.join(d, 'applications')).catch(() => [])).filter(f => f.endsWith('.desktop')).map(async f => { const file = path.join(d, 'applications', f), t = (await fs.readFile(file, 'utf8').catch(() => '')).split(/^\[Desktop Action/m)[0], v = k => t.match(new RegExp(`^${k}=(.*)$`, 'm'))?.[1] || ''; if (v('Type') !== 'Application' || v('NoDisplay') === 'true') return; const id = f.slice(0, -8).toLowerCase(); m.set(f, { file, id, classe: v('StartupWMClass').toLowerCase() || id, nome: v('Name\\[it\\]') || v('Name') || f, genere: piatto(v('GenericName\\[it\\]') + ' ' + v('GenericName')), alt: piatto([v('Name'), v('Keywords\\[it\\]'), v('Keywords'), id].join(' ')) }); }));
  letto = Date.now(); return elenco = [...m.values()];
}
const suo = (classe, l) => { const c = String(classe).toLowerCase(); return l.find(p => p.id === c || p.classe === c) || l.find(p => p.id.split('.').at(-1) === c.split('.').at(-1)); };
export async function programma(n) { const l = await programmi(), q = piatto(n).replace(/^(il|lo|la|l'|un|una) ?/, '').trim(), x = q && (suo(q, l) || l.find(p => piatto(p.nome) === q) || l.find(p => piatto(p.nome).startsWith(q)) || l.find(p => p.genere.includes(q)) || l.find(p => piatto(p.nome).includes(q)) || l.find(p => p.alt.split(/[;\s]+/).includes(q)) || l.find(p => p.alt.includes(q))); if (!x) throw new Error(Tr('Programma non trovato: ') + n); return x; }
/** Apre un programma e aspetta la sua finestra. Se è già aperto porta avanti quella, a meno che ne serva un'altra. */
export async function apri(n, { nuova, monitor: dove, posizione } = {}) {
  const p = await programma(n), sua = f => suo(f.app, [p]) || WIN && !f.mia && piatto(f.titolo).includes(piatto(p.nome)), prima = await finestre(), gia = !nuova && prima.find(sua); let f = gia;
  if (!f) { let rotto = ''; if (WIN) await win.avvia(p).catch(e => rotto = e.message); else { const c = spawn('kioclient', ['exec', p.file], { detached: true, stdio: 'ignore' }); c.on('error', e => rotto = e.message); c.on('exit', k => { if (k) rotto ||= Tr('uscita ') + k; }); c.unref(); } for (let i = 0; i < 40 && !f; i++) { await attesa(i < 10 ? 150 : 250); if (rotto) throw new Error(Tr`${p.nome} non si è aperto: ${rotto}`); const l = (await finestre()).filter(x => !prima.some(y => y.id === x.id)); f = l.find(sua) || i > 12 && l[0]; } }
  if (!f) return { testo: Tr`Ho avviato ${p.nome}, ma la sua finestra non è ancora comparsa`, app: p }; if (gia || dove !== undefined || posizione) { const r = await disponi([{ id: f.id, monitor: dove, posizione: posizione || 'davanti' }]); return { ...r, testo: `${gia ? Tr('Era già aperto: portato avanti') : Tr('Aperto')} ${p.nome}. ${r.testo}`, app: p }; }
  const m = await monitor(); return { testo: Tr`Aperto ${p.nome}, monitor ${chiama(m.find(k => k.nome === f.schermo) || m[0])}`, app: p };
}

/* ---------- finestre ---------- */
/** Dalla più in alto alla più in basso. Le finestre di Fryday hanno `mia`: quando dici "questa finestra" parli di quella sotto. Con `tendine` ci sono anche menu ed elenchi aperti. */
export async function finestre({ tendine } = {}) {
  const [l, p] = await Promise.all([kwin(`manda(JSON.stringify([...workspace.stackingOrder].reverse().filter(w=>w.normalWindow&&!w.skipTaskbar||w.dialog||${!!tendine}&&w.popupWindow).map(w=>({tendina:w.popupWindow&&!w.normalWindow&&!w.dialog,dialogo:w.dialog,id:String(w.internalId),titolo:w.caption,app:String(w.resourceClass),pid:w.pid,attiva:w.active,ridotta:w.minimized,schermo:w.output?w.output.name:'',x:w.frameGeometry.x,y:w.frameGeometry.y,w:w.frameGeometry.width,h:w.frameGeometry.height,cx:w.clientGeometry.x,cy:w.clientGeometry.y,max:w.maximizeMode===3,pieno:w.fullScreen}))));`), programmi().catch(() => [])]);
  return JSON.parse(l).map(f => { const x = suo(f.app, p); return { ...f, mia: /openfryday/i.test(f.app), genere: x ? piatto(x.nome) + ' ' + x.genere : '', nome: x?.nome || '' }; });
}
const GENERI = { browser: /firefox|chrom|brave|vivaldi|opera|edge|librewolf|falkon|zen/i, terminale: /konsole|terminal|kitty|alacritty|foot|wezterm|yakuake/i, cartelle: /dolphin|nautilus|thunar|nemo/i, file: /dolphin|nautilus|thunar|nemo/i, musica: /spotify|elisa|strawberry|rhythmbox/i, posta: /thunderbird|kmail|evolution|geary/i, editor: /code|kate|kwrite|sublime|jetbrains|zed/i, chat: /telegram|discord|signal|element|whatsapp/i };
/** La finestra di cui si parla: per programma, titolo, genere, oppure "questa". */
export function trova(cerca, l) {
  const t = piatto(cerca || '').replace(/\b(la|il|lo|le|i|gli|una|un|di|del|della|finestra|programma|app)\b|l'/g, ' ').replace(/\s+/g, ' ').trim(), aperte = l.filter(f => !f.ridotta), tua = aperte.find(f => f.attiva && !f.mia) || aperte.find(f => !f.mia); if (!t || /^(questa|attiva|attuale|corrente|in primo piano|davanti)$/.test(t)) { if (tua) return tua; throw new Error(Tr('Non c\'è nessuna finestra aperta oltre alla mia')); }
  // Prima il nome così com'è: "Finestra A" può essere proprio il titolo. Le parole di una lettera sola non bastano a riconoscerla.
  const grezzo = piatto(cerca).trim(), intero = l.find(f => piatto(f.titolo) === grezzo) || grezzo.length > 3 && l.find(f => piatto(f.titolo).includes(grezzo)); if (intero) return intero;
  const parole = t.split(' ').filter(p => p.length > 1), voto = f => !parole.length ? 0 : (() => { const a = piatto(f.app), c = piatto(f.titolo), g = f.genere || ''; return a === t || a.split('.').at(-1) === t ? 6 : parole.every(p => a.includes(p)) ? 5 : parole.every(p => c.includes(p)) ? 4 : parole.every(p => g.includes(p)) ? 3.5 : parole.every(p => (a + ' ' + c + ' ' + g).includes(p)) ? 3 : GENERI[t]?.test(f.app) ? 2 : 0; })(), m = l.map(f => [voto(f), f]).filter(([v]) => v).sort((a, b) => b[0] - a[0])[0]; if (m) return m[1];
  throw new Error(Tr`Nessuna finestra corrisponde a "${cerca}". Aperte: ${l.slice(0, 12).map(f => f.titolo.slice(0, 50) + ' [' + f.app + ']').join('; ') || 'nessuna'}`);
}
const T = 1 / 3, POSTI = { meta_sinistra: [0, 0, .5, 1], meta_destra: [.5, 0, .5, 1], meta_alta: [0, 0, 1, .5], meta_bassa: [0, .5, 1, .5], alto_sinistra: [0, 0, .5, .5], alto_destra: [.5, 0, .5, .5], basso_sinistra: [0, .5, .5, .5], basso_destra: [.5, .5, .5, .5], terzo_sinistro: [0, 0, T, 1], terzo_centrale: [T, 0, T, 1], terzo_destro: [2 * T, 0, T, 1], due_terzi_sinistra: [0, 0, 2 * T, 1], due_terzi_destra: [T, 0, 2 * T, 1], centro: [.15, .1, .7, .8] };
export const POSIZIONI = ['intera', 'schermo_intero', ...Object.keys(POSTI), 'come_adesso', 'davanti', 'ridotta', 'chiusa'];
const MUOVI = `const tutte=workspace.windowList();for(const o of OPS){const w=tutte.find(w=>String(w.internalId)===o.id);if(!w)continue;if(o.chiudi){w.closeWindow();continue;}if(o.ridotta){w.minimized=true;continue;}
const s=workspace.screens.find(s=>s.name===o.schermo)||w.output,a=workspace.clientArea(KWin.MaximizeArea,s,workspace.currentDesktop),r=o.quota?{x:a.x+a.width*o.quota[0],y:a.y+a.height*o.quota[1],width:a.width*o.quota[2],height:a.height*o.quota[3]}:o.rett;w.minimized=false;if(o.resta&&w.output===s){workspace.activeWindow=w;continue;}if(w.fullScreen)w.fullScreen=false;
const altrove=w.output!==s,metti=g=>{w.setMaximize(false,false);if('tile' in w)w.tile=null;w.frameGeometry={x:Math.round(g.x),y:Math.round(g.y),width:Math.round(g.width),height:Math.round(g.height)};};
if(r)metti(r);else if(altrove){const f=w.frameGeometry,L=Math.min(f.width,a.width*.8),A=Math.min(f.height,a.height*.8);metti({x:a.x+(a.width-L)/2,y:a.y+(a.height-A)/2,width:L,height:A});}if(o.max)w.setMaximize(true,true);if(o.pieno)w.fullScreen=true;if(o.davanti!==false)workspace.activeWindow=w;}manda('ok');`;
const muovi = async ops => { await kwin(`const OPS=${JSON.stringify(ops)};${MUOVI}`); await attesa(350); }, stato = f => ({ id: f.id, schermo: f.schermo, max: f.max, pieno: f.pieno, ridotta: f.ridotta, ...(f.max || f.pieno ? {} : { rett: { x: f.x, y: f.y, width: f.w, height: f.h } }), davanti: false });
/** Sistema una o più finestre insieme e controlla dove sono finite davvero. */
export async function disponi(lista) {
  const [l, m] = await Promise.all([finestre(), monitor()]), ops = [], prima = [], chi = [];
  for (const x of lista) {
    const f = x.id ? l.find(f => f.id === x.id) : trova(x.finestra, l.filter(f => !chi.includes(f) || lista.length === 1)), pos = x.posizione || 'come_adesso'; if (!POSIZIONI.includes(pos)) throw new Error(Tr`Posizione "${pos}" non prevista. Usa: ${POSIZIONI.join(', ')}`); const s = x.monitor === undefined || x.monitor === '' ? m.find(k => k.nome === f.schermo) || m[0] : quale(x.monitor, m);
    ops.push({ id: f.id, schermo: s.nome, chiudi: pos === 'chiusa', ridotta: pos === 'ridotta', resta: ['come_adesso', 'davanti'].includes(pos), max: pos === 'intera' || ['come_adesso', 'davanti'].includes(pos) && f.max, pieno: pos === 'schermo_intero' || ['come_adesso', 'davanti'].includes(pos) && f.pieno, quota: POSTI[pos] }); prima.push(stato(f)); chi.push(f);
  }
  await muovi(ops); const dopo = await finestre(), righe = chi.map((f, i) => { const d = dopo.find(x => x.id === f.id), o = ops[i], s = m.find(k => k.nome === d?.schermo), t = `«${f.titolo.slice(0, 60)}»`; return o.chiudi ? d ? Tr`${t}: è ancora aperta, forse chiede se salvare` : Tr`${t}: chiusa` : !d ? Tr`${t}: nel frattempo si è chiusa` : o.ridotta ? Tr`${t}: ridotta` : d.schermo !== o.schermo ? Tr`${t}: NON si è spostata, è rimasta sul monitor ${s ? chiama(s) : ''}` : Tr`${t}: monitor ${chiama(s)}${d.pieno ? Tr(', schermo intero') : d.max ? Tr(', a tutto monitor') : `, ${Math.round(d.w)}×${Math.round(d.h)}`}`; });
  return { testo: righe.join('\n'), ...(ops.some(o => !o.chiudi) ? { annulla: { tipo: 'finestre', prima: prima.filter((_, i) => !ops[i].chiudi) } } : {}) };
}
export async function rimetti(prima) { await muovi(prima); return Tr('Finestre rimesse com\'erano'); }

/* ---------- disposizioni: una scrivania intera da ritrovare ---------- */
export async function salvaDisposizione(n) {
  const nomeD = String(n || '').trim().slice(0, 40); if (!nomeD) throw new Error(Tr('Serve un nome')); const [l, m] = await Promise.all([finestre(), monitor()]);
  const f = l.filter(f => !f.mia && !f.ridotta && !f.dialogo).reverse().map(f => { const s = m.find(k => k.nome === f.schermo) || m[0]; return { app: f.app, titolo: f.titolo.slice(0, 120), schermo: s.nome, n: s.n, max: f.max, pieno: f.pieno, q: [(f.x - s.x) / s.w, (f.y - s.y) / s.h, f.w / s.w, f.h / s.h].map(v => +v.toFixed(4)) }; }); if (!f.length) throw new Error(Tr('Non c\'è nessuna finestra da ricordare'));
  cfg.schermi.disposizioni = [...cfg.schermi.disposizioni.filter(d => piatto(d.nome) !== piatto(nomeD)), { nome: nomeD, quando: Date.now(), finestre: f }].slice(-20); salva(); return Tr`Salvata «${nomeD}»: ${f.length} finestre su ${new Set(f.map(x => x.schermo)).size} monitor`;
}
export function togliDisposizione(n) { const x = cfg.schermi.disposizioni, d = x.find(d => piatto(d.nome) === piatto(n)); if (!d) throw new Error(Tr('Nessuna disposizione con questo nome')); x.splice(x.indexOf(d), 1); salva(); return Tr`Tolta «${d.nome}»`; }
/** `apri` avvia un programma dal nome della finestra: chi manca si apre, poi si mette al suo posto. */
export async function applicaDisposizione(n, apri) {
  const x = cfg.schermi.disposizioni, d = x.find(d => piatto(d.nome) === piatto(n)) || x.find(d => piatto(d.nome).includes(piatto(n || ' '))); if (!d) throw new Error(x.length ? Tr`Non conosco "${n}". Ci sono: ${x.map(d => d.nome).join(', ')}` : Tr('Nessuna disposizione salvata'));
  const m = await monitor(), usate = new Set(), manca = [], ops = []; let l = await finestre(); const prima = l.map(stato);
  const prendi = f => { const c = l.filter(w => w.app === f.app && !usate.has(w.id)), w = c.find(w => w.titolo === f.titolo) || c[0]; if (!w) return false; usate.add(w.id); const s = m.find(k => k.nome === f.schermo) || m[f.n - 1] || m.find(k => k.principale) || m[0]; ops.push({ id: w.id, schermo: s.nome, max: f.max, pieno: f.pieno, rett: { x: s.x + f.q[0] * s.w, y: s.y + f.q[1] * s.h, width: f.q[2] * s.w, height: f.q[3] * s.h } }); return true; };
  const fuori = d.finestre.filter(f => !prendi(f)), avviate = []; for (const a of new Set(fuori.map(f => f.app))) await apri(a).then(() => avviate.push(a), () => manca.push(a));
  if (avviate.length) for (let i = 0; i < 20; i++) { await attesa(500); l = await finestre(); for (const f of [...fuori]) if (avviate.includes(f.app) && prendi(f)) fuori.splice(fuori.indexOf(f), 1); if (!fuori.some(f => avviate.includes(f.app))) break; }
  const ordine = d.finestre.map(f => f.app); ops.sort((a, b) => ordine.indexOf(l.find(w => w.id === a.id)?.app) - ordine.indexOf(l.find(w => w.id === b.id)?.app)); await muovi(ops); const persi = [...new Set([...manca, ...fuori.map(f => f.app)])];
  return { testo: Tr`«${d.nome}»: sistemate ${ops.length} finestre su ${d.finestre.length}${persi.length ? Tr`. Non aperte: ${persi.join(', ')}` : ''}`, annulla: { tipo: 'finestre', prima } };
}
