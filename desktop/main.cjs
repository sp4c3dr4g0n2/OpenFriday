// Finestra e icona nel vassoio. Il motore gira in un processo a parte: resta attivo anche a finestra chiusa.
const { Tr, LINGUA } = require('./lingua.cjs');
const { app, BrowserWindow, Notification, clipboard, Tray, Menu, shell, session, dialog, nativeImage, screen } = require('electron');
const { spawn, execFile } = require('node:child_process'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { CASA, WIN, trasloco, bloccato } = require('../server/casa.js');
const NASCOSTA = process.argv.includes('--nascosta'), ICONE = path.join(__dirname, 'icone');
const azione = argv => ['parla', 'nuova', 'comandi', 'rapida', 'schermo', 'selezione', 'ferma', 'detta'].find(a => argv.includes('--' + a));
const leggi = f => { try { return fs.readFileSync(path.join(CASA, f), 'utf8'); } catch { return ''; } };
const porta = +process.env.OPENFRIDAY_PORTA || (() => { try { return JSON.parse(leggi('config.json')).porta; } catch {} })() || 7780, ORIGINE = `http://127.0.0.1:${porta}`;
let motore, win, vassoio, esco = false, ripartenze = 0, log = '';
app.setName('OpenFriday'); if (WIN) app.setAppUserModelId('org.openfriday.app'); app.commandLine.appendSwitch('lang', LINGUA); if (process.env.OPENFRIDAY_HOME) app.setPath('userData', path.join(CASA, 'finestra'));
// I dati sono ancora in mano alla versione di prima: aprirne un'altra vuota farebbe credere di aver perso tutto.
if (bloccato) { app.setPath('userData', path.join(os.tmpdir(), 'openfriday-attesa')); app.whenReady().then(() => { dialog.showErrorBox('OpenFriday', trasloco === 'aperta' ? Tr('La versione di prima, OpenFryday, è ancora aperta. Chiudila dall\'icona accanto all\'orologio e riapri OpenFriday: troverai tutto al suo posto.') : Tr('Non riesco a spostare i dati della versione di prima: ') + trasloco); app.exit(1); }); }
else if (!app.requestSingleInstanceLock()) app.quit(); else { app.on('second-instance', (_, argv) => agisci(azione(argv))); app.whenReady().then(avvio).catch(e => { dialog.showErrorBox('OpenFriday', e.message); esci(1); }); }

function avviaMotore() {
  return new Promise((ok, no) => {
    const p = spawn(process.execPath, [path.join(__dirname, '../server/avvio.js')], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', OPENFRIDAY_PORTA: String(porta), OPENFRIDAY_APP: '1', OPENFRIDAY_FILO: '1' }, cwd: os.homedir(), windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] }); p.stdin.on('error', () => {}); let su = false, resto = '';
    const t = setTimeout(() => no(new Error(Tr('Il motore non risponde.\n') + log)), 30000);
    p.stdout.on('data', d => { const l = (resto + d).split('\n'); resto = l.pop(); for (const x of l) { if (x.startsWith('@squilla ')) squillo(JSON.parse(x.slice(9))); else if (x === '@zitto') zitto(); else if (x.startsWith('@avviso ')) avvisa(JSON.parse(x.slice(8))); else if (/^@(popup|globo|fermato|fermo|ascolto|parlato|plancia|naviga|stampa|lingua) /.test(x)) dalMotore(x); else if (!su && x.includes('pronto')) { su = true; motore = p; clearTimeout(t); ok(); } } }); p.stderr.on('data', d => { log = (log + d).slice(-3000); process.stderr.write(d); }); p.on('error', no);
    p.on('exit', async c => {
      clearTimeout(t); if (!su && c === 98 && await nostro()) { sorveglia(); return ok(); } if (!su && c === 75 && ++ripartenze < 4) return avviaMotore().then(ok, no); if (!su) return no(new Error(c === 98 ? Tr`La porta ${porta} è usata da un altro programma.` : Tr('Il motore non è partito.\n') + log));
      motore = null; if (esco) return; if (++ripartenze > 3) { dialog.showErrorBox('OpenFriday', Tr('Il motore si è chiuso più volte.\n') + log); return esci(1); }
      setTimeout(() => ripartenze--, 300000).unref(); setTimeout(() => avviaMotore().then(rileggi).catch(e => { dialog.showErrorBox('OpenFriday', e.message); esci(1); }), 1000);
    });
  });
}
const rileggi = () => { if (win) carica(); globo?.loadURL(paginaGlobo()).catch(() => {}); chiudiPlancia(); };
const navigatore = require('./navigatore.cjs'); navigatore.porte([porta, (() => { try { return JSON.parse(leggi('config.json')).remoto?.portaRete; } catch {} })() || 7743]);
/** Le richieste al navigatore e alla stampa arrivano dal motore; la risposta torna con una sessione che resta aperta. */
const naviga = async ({ id, ...d }) => { const r = { id }; try { r.esito = await navigatore.fai(d); } catch (e) { r.errore = e.message; } return rispondi('navigato', r); }, stampa = async ({ id, ...d }) => { const r = { id }; try { await require('./stampa.cjs').stampa(d); } catch (e) { r.errore = e.message; } return rispondi('stampato', r); };
let chiaveMotore; async function rispondi(dove, r) {
  const h = { 'x-friday': '1', 'content-type': 'application/json' };
  for (let i = 0; i < 3; i++) try { chiaveMotore ||= (await fetch(`${ORIGINE}/api/entra`, { method: 'POST', headers: h, body: JSON.stringify({ gettone: leggi('gettone-locale').trim() }) })).headers.get('set-cookie')?.split(';')[0]; const x = await fetch(`${ORIGINE}/api/${dove}`, { method: 'POST', headers: { ...h, cookie: chiaveMotore }, body: JSON.stringify(r) }); if (x.ok) return; chiaveMotore = null; } catch { chiaveMotore = null; await new Promise(r => setTimeout(r, 300)); }
}
/** Il motore riceve le scorciatoie da KDE e dice qui che cosa aprire. */
function dalMotore(r) { const i = r.indexOf(' '), d = JSON.parse(r.slice(i + 1)), n = r.slice(1, i); if (n === 'lingua') { app.relaunch(); return esci(0); } if (n === 'naviga') return naviga(d); if (n === 'stampa') return stampa(d); if (n === 'globo') return mostraGlobo(d.attivo); if (n === 'fermato') return fermato(d.n, d.tutto); if (n === 'fermo') { fermo = d.fermo; return menu(); } if (n === 'ascolto') { ascolta = d.attivo; return menu(); } if (n === 'parlato') return parlato(d); if (n === 'plancia') return d.chiudi ? chiudiPlancia() : apriPlancia(d.apri); if (d.zona) return agisci('schermo'); if (d.selezione) return agisci('selezione'); popup(d); }
/** Un motore trovato già acceso non è figlio di questa finestra: può essere quello di prima che si sta chiudendo. Quando si spegne se ne avvia uno nuovo. */
function sorveglia() { const t = setInterval(async () => { if (esco) return clearInterval(t); if (await fetch(ORIGINE, { signal: AbortSignal.timeout(4000) }).then(() => true, () => false) || esco) return; clearInterval(t); avviaMotore().then(rileggi).catch(e => { dialog.showErrorBox('OpenFriday', e.message); esci(1); }); }, 1500); }
/** Prima di consegnare il gettone a un motore già attivo, controlla che la porta sia aperta da questo stesso utente. */
async function nostro() {
  // Windows non dice di chi è una porta: il motore dimostra di conoscere il gettone, senza che nessuno dei due lo mandi.
  if (WIN) { const c = require('node:crypto'), n = c.randomBytes(32).toString('hex'), r = await fetch(`${ORIGINE}/api/dimostra`, { method: 'POST', headers: { 'x-friday': '1', 'content-type': 'application/json' }, body: JSON.stringify({ n }), signal: AbortSignal.timeout(4000) }).then(r => r.json(), () => null), v = c.createHmac('sha256', leggi('gettone-locale').trim()).update('openfriday ' + n).digest('hex'); return !!leggi('gettone-locale').trim() && r?.prova === v; }
  const h = porta.toString(16).toUpperCase().padStart(4, '0'); return fs.readFileSync('/proc/net/tcp', 'utf8').split('\n').map(r => r.trim().split(/\s+/)).some(r => r[1]?.endsWith(':' + h) && r[3] === '0A' && +r[7] === process.getuid()); }
// Se la pagina sta ancora partendo il messaggio aspetta lì: lo raccoglie lei appena è pronta.
const di = (w, x) => w?.webContents.executeJavaScript(`(x => { window.__pronta ? dispatchEvent(new CustomEvent('azione', { detail: x })) : (window.__attesa ||= []).push(x); })(${JSON.stringify(x)})`).catch(() => {});
/** Smista le azioni del menu e delle scorciatoie di KDE. */
function agisci(a) {
  if (a === 'ferma') return fermaTutto(); if (a === 'detta') return comanda('detta').catch(e => new Notification({ title: Tr('Dettatura'), body: e.message }).show()); if (a === 'rapida') return rapida(); if (a === 'schermo') return schermo().catch(e => dialog.showErrorBox('OpenFriday', e.message)); if (a === 'selezione') return (WIN ? comanda('selezione').catch(() => '') : corri('wl-paste', ['-p', '-n'])).then(t => { const gia = !!piccola; rapida({ selezione: t.trim().slice(0, 60000) }); if (gia) comanda('globo', { fai: 'avvicina' }).catch(() => {}); }); mostra(a);
}
const corri = (c, a, ms = 5000) => new Promise(ok => execFile(c, a, { timeout: ms, maxBuffer: 8 << 20 }, (e, o) => ok(e ? '' : o)));
/** Comando al motore anche a finestra chiusa, con una sessione che si chiude subito dopo. */
async function comanda(nome, dati = {}) {
  const h = { 'x-friday': '1', 'content-type': 'application/json' }, via = (n, d, k) => fetch(`${ORIGINE}/api/${n}`, { method: 'POST', headers: { ...h, ...(k ? { cookie: k } : {}) }, body: JSON.stringify(d) }), k = (await via('entra', { gettone: leggi('gettone-locale').trim() })).headers.get('set-cookie')?.split(';')[0]; if (!k) throw new Error(Tr('Il motore non risponde'));
  try { const r = await (await via(nome, dati, k)).json(); if (!r.ok) throw new Error(r.errore); return r.dati; } finally { via('esci', {}, k).catch(() => {}); }
}
/** È il freno di emergenza per mouse e comandi. */
async function fermaTutto() { fermato(await comanda('ferma_tutto').catch(() => null)); } /** Un colpo ferma il lavoro in corso, due di seguito fermano tutto finché non si riparte. */ function fermato(n, tutto) { if (n !== null && !process.env.OPENFRIDAY_MUTO && Notification.isSupported()) new Notification({ title: 'OpenFriday', body: tutto ? Tr('Tutto fermo. Niente parte più da solo finché non premi Riparti nella finestra.') : n ? Tr('Lavoro fermato. Premi due volte per fermare tutto.') : Tr('Non stavo facendo nulla.') }).show(); }
/** Ritaglio dello schermo scelto a mano con Spectacle, poi la domanda nella finestra rapida. */
async function schermo() {
  if (WIN) { // Lo Strumento di cattura mette il ritaglio negli appunti: lo si prende da lì e si rimette ciò che c'era.
    const c = require('node:crypto'), firma = i => i.isEmpty() ? '' : c.createHash('sha1').update(i.toBitmap()).digest('hex'), prima = clipboard.readImage(), testo = clipboard.readText(), f = firma(prima); await shell.openExternal('ms-screenclip:');
    for (let i = 0; i < 200; i++) { await new Promise(r => setTimeout(r, 300)); const x = clipboard.readImage(); if (x.isEmpty() || firma(x) === f) continue; if (testo) clipboard.writeText(testo); else if (!prima.isEmpty()) clipboard.writeImage(prima); return rapida({ immagine: x.toDataURL() }); } return;
  }
  const f = path.join(os.tmpdir(), `openfriday-${process.pid}-${Date.now()}.png`); try { await corri('spectacle', ['-r', '-b', '-n', '-o', f], 120000); for (let i = 0; i < 10 && !fs.existsSync(f); i++) await new Promise(r => setTimeout(r, 150)); if (!fs.existsSync(f)) return; // annullato
    rapida({ immagine: nativeImage.createFromPath(f).toDataURL() }); } finally { fs.rmSync(f, { force: true }); }
}
function proteggi(w) {
  const c = w.webContents, fuori = u => { if (/^(https?|mailto):/.test(u)) shell.openExternal(u); }; c.setWindowOpenHandler(({ url }) => { fuori(url); return { action: 'deny' }; });
  c.on('will-navigate', (e, url) => { if (new URL(url).origin !== ORIGINE) { e.preventDefault(); fuori(url); } }); c.on('will-attach-webview', e => e.preventDefault());
  // La pagina non ha accesso a Electron: chiede di mostrare la finestra grande cambiando l'àncora dell'indirizzo.
  c.on('did-navigate-in-page', (e, url) => { const m = new URL(url).hash.match(/^#(grande|mostra|globo|popup|plancia)=([\w:-]*)/); if (!m) return; if (m[1] === 'plancia') return m[2].startsWith('chiudi') ? chiudiPlancia() : w.close(); if (m[1] === 'globo') return m[2].startsWith('menu') ? menuGlobo() : popup({ globo: true }); if (m[1] === 'popup') { if (m[2].startsWith('zona')) return agisci('schermo'); if (piccola) piccola.agente = m[2]; return di(globo, { agente: m[2] }); } if (m[1] === 'mostra') return mostra(['parla', 'nuova'].find(x => m[2].startsWith(x))); piccola?.close(); mostra(); if (m[2]) { di(win, { apri: m[2] }); } });
}
// Il companion: il nucleo in piccolo, in una finestra trasparente. Il posto glielo dà il motore attraverso KWin.
let globo; const paginaGlobo = () => `${ORIGINE}/globo.html#g=${leggi('gettone-locale').trim()}`, fuoco = w => { for (const e of ['focus', 'blur']) w.on(e, () => di(globo, { fuoco: e === 'focus' })); };
function mostraGlobo(si) {
  if (!si) { globo?.destroy(); globo = null; return menu(); } if (globo) return;
  globo = new BrowserWindow({ width: 168, height: 168, title: 'Globo di OpenFriday', frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: false, resizable: false, maximizable: false, minimizable: false, fullscreenable: false, skipTaskbar: true, alwaysOnTop: true, icon: path.join(ICONE, '256x256.png'), show: false, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false, backgroundThrottling: false } });
  globo.on('page-title-updated', e => e.preventDefault()); globo.once('ready-to-show', () => globo?.showInactive()); globo.on('closed', () => { globo = null; }); proteggi(globo); globo.loadURL(paginaGlobo()).catch(() => {}); if (vassoio) menu();
}
async function menuGlobo() {
  const w = globo;
  const d = await comanda('avvio').catch(() => null); if (!d || !w || w.isDestroyed()) return; const usa = piccola?.agente || d.config.agente;
  Menu.buildFromTemplate([...d.config.agenti.map(a => ({ label: a.nome, type: 'radio', checked: a.id === usa, click: () => popup({ agente: a.id, resta: true }) })), { type: 'separator' }, { label: Tr('Cosa sto guardando?'), click: () => popup({ guarda: true }) }, { label: Tr('Chiedi sul testo selezionato'), click: () => agisci('selezione') }, { label: Tr('Chiedi su una zona dello schermo'), click: () => agisci('schermo') }, { label: Tr('Chiama a voce'), click: () => mostra('parla') }, { label: Tr('Ferma tutto'), enabled: d.attivi.length > 0, click: () => agisci('ferma') }, { type: 'separator' }, { label: Tr('Apri OpenFriday'), click: () => mostra() }, { label: Tr('Nascondi il companion'), click: () => comanda('salva_globo', { attivo: false }).catch(() => {}) }]).popup({ window: w });
}
/** Lo stesso gesto apre e chiude: la scorciatoia dello stesso agente, o un altro clic sul globo. */
let chiusa = 0; function popup(d = {}) {
  if (piccola && !d.guarda && !d.chiede && !d.resta && (d.globo || piccola.isFocused() && (!d.agente || piccola.agente === d.agente))) return piccola.close();
  if (d.agente) di(globo, { agente: d.agente }); const nuova = !piccola; rapida(d.guarda ? { guarda: true } : d.chiede ? { chiede: d.chiede } : undefined, d.agente); if (!nuova) { if (d.agente && piccola.agente !== d.agente) { piccola.agente = d.agente; di(piccola, { agente: d.agente }); } comanda('globo', { fai: 'avvicina' }).catch(() => {}); }
}
/** Hai chiamato un agente a voce: il popup compare e parla, ma la tastiera resta al programma che stai usando. */
let ascolta = false, fermo = false; function parlato(d) { if (piccola) { if (!piccola.isVisible()) piccola.showInactive(); di(piccola, { ascolto: d }); comanda('globo', { fai: 'avvicina', quieto: true }).catch(() => {}); } else rapida({ ascolto: d }, d.agente, true); if (d.agente) di(globo, { agente: d.agente }); }
// La plancia: una finestra a tutto schermo per monitor. Il posto glielo dà KWin leggendo il titolo.
const plance = new Map(); const chiudiPlancia = () => { for (const w of [...plance.values()]) w.destroy(); plance.clear(); };
function apriPlancia(l) {
  for (const [n, w] of [...plance]) if (!l.some(x => x.nome === n && x.zona === w.zona && x.lato === w.lato)) { w.destroy(); plance.delete(n); }
  for (const x of l) { if (plance.has(x.nome)) { if (x.davanti) plance.get(x.nome).show(); continue; }
    // Su Windows la finestra nasce già sul suo monitor, e a schermo intero la barra delle applicazioni si fa da parte.
    const posto = WIN ? screen.getDisplayNearestPoint(screen.screenToDipPoint({ x: Math.round(x.x + x.w / 2), y: Math.round(x.y + x.h / 2) })).bounds : { width: x.w, height: x.h };
    const w = new BrowserWindow({ ...posto, title: x.titolo, frame: false, backgroundColor: '#05070a', skipTaskbar: true, icon: path.join(ICONE, '256x256.png'), show: false, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false, backgroundThrottling: false } }); Object.assign(w, { zona: x.zona, lato: x.lato }); plance.set(x.nome, w);
    w.on('page-title-updated', e => e.preventDefault()); w.once('ready-to-show', () => { if (w.isDestroyed()) return; x.davanti ? w.show() : w.showInactive(); if (WIN) w.setFullScreen(true); }); w.on('closed', () => { if (plance.get(x.nome) === w) plance.delete(x.nome); }); proteggi(w); w.loadURL(`${ORIGINE}/plancia.html?zona=${x.zona}&lato=${x.lato}&finestra#g=${leggi('gettone-locale').trim()}`).catch(() => {}); }
}
let piccola; function rapida(x, agente, quieta) {
  const dai = () => x && di(piccola, x); if (piccola) { piccola.show(); piccola.focus(); return dai(); }
  piccola = new BrowserWindow({ width: 580, height: x ? 620 : 520, minWidth: 380, minHeight: 320, title: 'Popup di OpenFriday', frame: false, alwaysOnTop: true, skipTaskbar: true, center: true, backgroundColor: '#080b10', icon: path.join(ICONE, '256x256.png'), show: false, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false } });
  piccola.once('ready-to-show', () => { if (quieta) return piccola?.showInactive(); piccola?.show(); piccola?.focus(); }); piccola.agente = agente; piccola.on('page-title-updated', e => e.preventDefault()); fuoco(piccola); piccola.on('closed', () => { piccola = null; di(globo, { fuoco: false, agente: null }); }); proteggi(piccola); piccola.loadURL(`${ORIGINE}/?rapida${agente ? '&agente=' + encodeURIComponent(agente) : ''}#g=${leggi('gettone-locale').trim()}`).catch(() => {}); dai();
}
const carica = a => win.loadURL(`${ORIGINE}/${a ? '?azione=' + a : ''}#g=${leggi('gettone-locale').trim()}`).catch(() => {});
function mostra(a) {
  if (win) { di(win, { nascosta: false }); if (a) di(win, a); if (win.isMinimized()) win.restore(); win.show(); win.focus(); return; }
  const g = posto(), { width: lw, height: lh } = screen.getPrimaryDisplay().workAreaSize, misura = (v, base, max) => Math.min(v >= 380 ? v : base, max);
  win = new BrowserWindow({ width: misura(g.width, 1480, lw), height: misura(g.height, 900, lh), minWidth: 380, minHeight: 600, backgroundColor: '#080b10', icon: path.join(ICONE, '256x256.png'), autoHideMenuBar: true, show: false, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false, backgroundThrottling: false } });
  win.once('ready-to-show', () => { if (g.max) win?.maximize(); win?.show(); }); win.on('closed', () => { win = null; });
  // La finestra riapre com'era. Quando non si vede smette di disegnare.
  let t; const w = win, ricorda = () => { clearTimeout(t); t = setTimeout(() => { if (w.isDestroyed() || w.isMinimized() || !w.isVisible()) return; const { width, height } = w.getNormalBounds(); fs.writeFile(POSTO, JSON.stringify({ width, height, max: w.isMaximized() }), () => {}); }, 500); }; for (const e of ['resize', 'maximize', 'unmaximize']) win.on(e, ricorda); for (const [e, nascosta] of [['minimize', true], ['hide', true], ['restore', false], ['show', false]]) win.on(e, () => di(w, { nascosta }));
  // Se sta ascoltando la parola di attivazione, chiudere la finestra la nasconde soltanto: il microfono è suo.
  win.on('close', e => { if (esco || win.sicuro) return; e.preventDefault(); const w = win; w.webContents.executeJavaScript('!!window.__ascolta').catch(() => false).then(si => { if (w.isDestroyed()) return; if (si) w.hide(); else { w.sicuro = true; w.close(); } }); });
  fuoco(win); proteggi(win);
  carica(a);
}
const POSTO = path.join(CASA, 'finestra.json'), posto = () => { try { return JSON.parse(fs.readFileSync(POSTO, 'utf8')); } catch { return {}; } };
/** Una chiamata in arrivo apre la finestra se era chiusa e la richiama se era nascosta, senza rubare la tastiera. Se stai usando altro, si risponde anche dalla notifica. */
const avvisa = ({ titolo, testo, forte }) => { if (!process.env.OPENFRIDAY_MUTO && Notification.isSupported()) { const n = new Notification({ title: titolo, body: testo, icon: path.join(ICONE, '256x256.png'), ...(forte ? { timeoutType: 'never' } : {}) }); n.on('click', () => mostra()); n.show(); } };
let suona; function zitto() { const s = suona; suona = null; if (!s) return; if (s.n) s.n.close(); else if (s.id) corri('busctl', ['--user', 'call', 'org.freedesktop.Notifications', '/org/freedesktop/Notifications', 'org.freedesktop.Notifications', 'CloseNotification', 'u', s.id]); else s.p.kill(); }
function squillo(c) {
  if (!win) mostra(); else { if (win.isMinimized()) win.restore(); win.showInactive(); win.flashFrame(true); } zitto(); if (process.env.OPENFRIDAY_MUTO || win.isFocused()) return;
  if (WIN) { const n = new Notification({ title: Tr`${c.nome} ti chiama`, body: c.motivo || '', icon: path.join(ICONE, '256x256.png'), timeoutType: 'never' }), s = suona = { n }; n.on('click', () => { if (suona !== s) return; suona = null; mostra(); di(win, { rispondi: c.id }); }); return n.show(); }
  const p = spawn('notify-send', ['-a', 'OpenFriday', '-i', 'openfriday-desktop', '-u', 'critical', '-A', 'rispondi=' + Tr('Rispondi'), '-A', 'rifiuta=' + Tr('Rifiuta'), '-p', '--', Tr`${c.nome} ti chiama`, c.motivo], { stdio: ['ignore', 'pipe', 'ignore'] }), s = suona = { p }; let o = ''; p.on('error', () => {});
  p.stdout.on('data', d => { o += d; s.id ||= o.match(/^(\d+)\n/)?.[1]; const a = o.match(/^(rispondi|rifiuta)$/m)?.[1]; if (!a || suona !== s) return; suona = null; if (a === 'rifiuta') return comanda('rifiuta', { id: c.id, fuori: true }).catch(() => {}); mostra(); di(win, { rispondi: c.id }); });
}
const AVVIO = path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'autostart/openfriday.desktop');
const scriviAvvio = () => { fs.mkdirSync(path.dirname(AVVIO), { recursive: true }); fs.writeFileSync(AVVIO, `[Desktop Entry]\nType=Application\nName=OpenFriday\nExec="${process.execPath}" --nascosta\nIcon=openfriday-desktop\n`); };
/** L'avvio automatico scelto fino alla 3.22 cercava il programma con il nome di prima. */
function avvioDiPrima() {
  if (process.env.OPENFRIDAY_HOME) return;
  if (!WIN) { const f = path.join(path.dirname(AVVIO), 'openfryday.desktop'); try { if (fs.existsSync(f)) { scriviAvvio(); fs.rmSync(f); } } catch {} return; }
  const q = ['HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run', '/v', 'org.openfryday.app']; execFile('reg', ['query', ...q], { windowsHide: true }, e => { if (e) return; app.setLoginItemSettings({ openAtLogin: true, args: ['--nascosta'] }); execFile('reg', ['delete', ...q, '/f'], { windowsHide: true }, () => menu()); });
}
function menu() {
  if (!vassoio) return;
  vassoio.setContextMenu(Menu.buildFromTemplate([{ label: Tr('Apri OpenFriday'), click: () => mostra() }, { label: Tr('Domanda rapida'), click: () => agisci('rapida') }, { label: Tr('Chiedi su una zona dello schermo'), click: () => agisci('schermo') }, { label: Tr('Chiama a voce'), click: () => mostra('parla') }, { label: Tr('Detta nel programma in uso'), click: () => setTimeout(() => agisci('detta'), 300) }, { label: Tr('Ferma il lavoro in corso'), click: () => agisci('ferma') }, { label: fermo ? Tr('Riparti: è tutto fermo') : Tr('Ferma tutto finché non riparto'), click: () => comanda(fermo ? 'riparti' : 'arresto').catch(() => {}) }, { label: Tr('Sempre in ascolto'), type: 'checkbox', checked: ascolta, click: v => comanda('salva_ascolto', { attivo: v.checked }).catch(() => {}) }, { label: Tr('Plancia sui monitor'), click: () => comanda('apri_plancia', { fai: 'alterna' }).catch(e => new Notification({ title: Tr('Plancia'), body: e.message }).show()) }, { label: Tr('Companion sul desktop'), type: 'checkbox', checked: !!globo, click: v => comanda('salva_globo', { attivo: v.checked }).catch(() => {}) }, ...(app.isPackaged ? [{ label: Tr('Avvia con il computer'), type: 'checkbox', checked: WIN ? app.getLoginItemSettings({ args: ['--nascosta'] }).openAtLogin : fs.existsSync(AVVIO), click(v) {
    if (WIN) { app.setLoginItemSettings({ openAtLogin: v.checked, args: ['--nascosta'] }); return menu(); }
    if (v.checked) scriviAvvio(); else fs.rmSync(AVVIO, { force: true }); menu(); } }] : []), { type: 'separator' }, { label: Tr('Esci'), click: () => esci(0) }]));
}
async function avvio() {
  Menu.setApplicationMenu(null); const permessi = new Set(['media', 'notifications', 'clipboard-sanitized-write', 'fullscreen']), s = session.defaultSession, stessa = u => { try { return new URL(u).origin === ORIGINE; } catch { return false; } };
  s.setPermissionRequestHandler((wc, p, cb, d) => cb(permessi.has(p) && stessa(d.requestingUrl) && !(d.mediaTypes || []).includes('video'))); s.setPermissionCheckHandler((wc, p, o, d) => permessi.has(p) && stessa(o) && d?.mediaType !== 'video');
  avvioDiPrima(); await avviaMotore(); vassoio = new Tray(nativeImage.createFromPath(path.join(ICONE, '32x32.png'))); vassoio.setToolTip('OpenFriday'); vassoio.on('click', () => mostra()); menu(); if (!NASCOSTA) agisci(azione(process.argv));
}
function esci(c) { if (esco) return; esco = true; navigatore.chiudi(); const p = motore; if (!p) return app.exit(c); const t = setTimeout(() => { p.kill('SIGKILL'); app.exit(c); }, 5000); p.once('exit', () => { clearTimeout(t); app.exit(c); }); if (WIN) p.stdin.end(); else p.kill('SIGTERM'); }
app.on('window-all-closed', () => {}); app.on('before-quit', e => { if (!esco && motore) { e.preventDefault(); esci(0); } }); for (const g of ['SIGTERM', 'SIGINT']) process.on(g, () => esci(0));
