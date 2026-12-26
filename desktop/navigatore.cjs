// Il navigatore degli agenti: pagine vere di Chromium, disegnate fuori dallo schermo; le vedi e le tocchi dentro l'app. Hanno cookie e accessi loro, separati da tutto il resto.
const { Tr } = require('./lingua.cjs');
const { BrowserWindow, session } = require('electron'), net = require('node:net');
const MONDO = 77, PARTE = 'persist:navigatore', pausa = ms => new Promise(r => setTimeout(r, ms)), schede = new Map(); let ses, porte = [], uscita = false;
const privato = h => { const v = h.replace(/^\[|\]$/g, '').replace(/^::ffff:/, ''); return net.isIPv4(v) ? /^(0|10|127|169\.254|192\.168|172\.(1[6-9]|2\d|3[01])|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\./.test(v) : net.isIPv6(v) ? /^(::1?$|f[cd]|fe[89ab])/i.test(v) : /^localhost$|\.(localhost|local|lan|internal|home\.arpa)$/i.test(v); };

/* ---------- codice che gira dentro la pagina, in un mondo separato dal suo ---------- */
function leggi({ max, parte }) {
  const reg = globalThis.__nav = { el: [] }, righe = [], fuori = []; let riga = '', saltato = null, primoLetto = null;
  const INTER = 'a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=link],[role=checkbox],[role=radio],[role=tab],[role=menuitem],[role=option],[role=combobox],[role=switch],[role=searchbox],[role=textbox],[contenteditable=""],[contenteditable=true],[onclick]', BLOCCO = /^(P|DIV|LI|UL|OL|TR|TABLE|SECTION|ARTICLE|HEADER|FOOTER|MAIN|NAV|ASIDE|FORM|FIELDSET|H[1-6]|DL|DT|DD|FIGURE|BLOCKQUOTE|PRE|HR|BR|DETAILS|DIALOG)$/;
  const pulito = t => String(t || '').replace(/\s+/g, ' ').trim(), corto = (t, n) => { t = pulito(t); return t.length > n ? t.slice(0, n) + '…' : t; }, acapo = () => { const r = pulito(riga); if (r) righe.push(r); riga = ''; };
  const vede = e => { if (e.getAttribute('aria-hidden') === 'true' && !e.matches(INTER)) return false; const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || s.visibility === 'collapse') return false; const r = e.getBoundingClientRect(); return !(r.width <= 1 && r.height <= 1 && s.overflow === 'hidden'); };
  const nome = e => { const per = e.getAttribute('aria-labelledby'); let t = e.getAttribute('aria-label') || per && per.split(/\s+/).map(i => document.getElementById(i)?.innerText).join(' ') || ''; if (!pulito(t) && e.labels?.length) t = [...e.labels].map(l => { const c = l.cloneNode(true); for (const x of c.querySelectorAll('select,textarea,script,style,button')) x.remove(); return c.textContent; }).join(' '); if (!pulito(t) && !/^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName)) t = e.innerText || e.querySelector('img[alt]')?.alt || ''; if (!pulito(t) && /^(submit|button|reset)$/.test(e.type)) t = e.value; return corto(t || e.getAttribute('placeholder') || e.title || e.getAttribute('name') || e.querySelector?.('title')?.textContent || '', 140); };
  const CARTA = /^cc-|card.?(num|cvc|cvv|exp)|cvv|cvc|num.*carta|carta.*(num|credito)|iban|scadenza.*carta/i, segreto = e => e.type === 'password' || /current-password|new-password|one-time-code/.test(e.autocomplete || '') || CARTA.test(`${e.autocomplete || ''} ${e.name || ''} ${e.id || ''}`) || CARTA.test(nome(e));
  const modulo = f => { if (!f) return null; const b = f.querySelector('button[type=submit],input[type=submit],button:not([type])'); return { invio: b ? nome(b) : '', post: (f.method || '').toLowerCase() === 'post', cerca: f.getAttribute('role') === 'search' || !!f.querySelector('input[type=search]') || /search|cerca|query/i.test(f.action + f.id + f.className), segreti: [...f.elements].some(x => x.tagName === 'INPUT' && segreto(x)) }; };
  function voce(e) {
    const n = reg.el.push(new WeakRef(e)), T = e.tagName, r = e.getAttribute('role'), nm = nome(e), v = { n, nome: nm, modulo: modulo(e.form || e.closest('form')) }; let t;
    if (T === 'SELECT') { v.tipo = 'scelta'; const o = [...e.options]; t = Tr`scelta "${nm}" = "${corto(e.selectedOptions[0]?.text, 60)}" (${o.slice(0, 14).map(x => corto(x.text, 40)).join(' | ')}${o.length > 14 ? Tr` | e altre ${o.length - 14}` : ''})`; }
    else if (T === 'INPUT' && /^(checkbox|radio)$/.test(e.type) || /^(checkbox|radio|switch)$/.test(r)) { v.tipo = 'casella'; t = Tr`casella "${nm}" ${e.checked || e.getAttribute('aria-checked') === 'true' ? Tr('segnata') : Tr('vuota')}`; }
    else if (T === 'INPUT' && e.type === 'file') { v.tipo = 'file'; t = Tr`allegato "${nm}"`; }
    else if (T === 'TEXTAREA' || T === 'INPUT' && !/^(submit|button|reset|image)$/.test(e.type) || e.isContentEditable || /^(textbox|searchbox)$/.test(r) || r === 'combobox' && T === 'INPUT') { v.tipo = 'campo'; v.segreto = T === 'INPUT' && segreto(e); t = Tr`campo${v.segreto ? Tr(' riservato') : ''} "${nm}"${v.segreto ? '' : ` = "${corto(e.value ?? e.innerText, 80)}"`}`; }
    else if (T === 'A' && e.href && !/^javascript:/i.test(e.href)) { v.tipo = 'link'; v.dove = e.href.slice(0, 500); let h = ''; try { const u = new URL(e.href); if (u.host !== location.host) h = ' → ' + u.host; } catch {} t = `"${nm}"${h}`; }
    else { v.tipo = 'pulsante'; v.invia = T === 'BUTTON' ? e.type === 'submit' && !!e.form : T === 'INPUT' && /^(submit|image)$/.test(e.type); t = Tr`pulsante "${nm}"${e.getAttribute('aria-expanded') === 'true' ? Tr(' aperto') : ''}`; }
    if (e.disabled || e.getAttribute('aria-disabled') === 'true') t += ' (spento)'; fuori.push(v); return `[${n}] ${t}`;
  }
  function gira(e) {
    if (e.nodeType === 3) { if (e.data.trim()) riga += e.data.replace(/\s+/g, ' '); return; } if (e.nodeType !== 1 || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|SVG|svg|CANVAS|VIDEO|AUDIO|HEAD)$/.test(e.tagName) || !vede(e) || e === saltato || e === primoLetto) return;
    if (e.tagName === 'LABEL' && e.control && vede(e.control) && !e.querySelector('a')) { if (e.contains(e.control)) gira(e.control); return; }
    if (e.matches(INTER)) { const r = e.getBoundingClientRect(); if (r.width < 1 && r.height < 1 && !e.labels?.length) return; const lungo = e.matches('[onclick]:not(button):not(a)') && e.innerText.length > 300; if (!lungo) { const nm = nome(e); if (!nm && !/^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName)) return; const v = voce(e); if (/^\[\d+\] (campo|scelta|casella|allegato)/.test(v)) { acapo(); righe.push(v); } else riga += ' ' + v + ' '; return; } }
    if (e.tagName === 'IFRAME') { let d; try { d = e.contentDocument?.body; } catch {} if (d) { acapo(); gira(d); acapo(); } else { const r = e.getBoundingClientRect(); if (r.width > 120 && r.height > 60) { acapo(); let h = ''; try { h = new URL(e.src).host; } catch {} righe.push(Tr`(riquadro di ${h || Tr('un altro sito')}: non lo posso leggere)`); } } return; }
    if (e.tagName === 'IMG') { if (e.alt?.trim().length > 3) riga += ` (immagine: ${corto(e.alt, 80)}) `; return; } const b = BLOCCO.test(e.tagName) || /^(block|flex|grid|table$|table-row|list-item)/.test(getComputedStyle(e).display), h = /^H([1-6])$/.exec(e.tagName); if (b) acapo(); if (h) riga = '## '; if (e.tagName === 'LI') riga = '- '; if (/^T[DH]$/.test(e.tagName) && riga.trim()) riga += ' | ';
    for (const c of e.shadowRoot ? e.shadowRoot.childNodes : e.tagName === 'SLOT' && e.assignedNodes().length ? e.assignedNodes() : e.childNodes) gira(c); if (b) acapo();
  }
  // Ciò che sta davanti si legge per primo: finché è aperto, il resto non si può usare.
  const davanti = [...document.querySelectorAll('dialog[open],[role=dialog],[role=alertdialog],[aria-modal=true]')].filter(e => vede(e) && e.getBoundingClientRect().height > 40 && e.innerText.trim()); const primo = davanti.filter(e => !davanti.some(x => x !== e && x.contains(e))).at(-1);
  if (primo) { righe.push(Tr('=== Finestra in primo piano ===')); gira(primo); acapo(); righe.push(Tr('=== Pagina sotto ===')); primoLetto = primo; }
  // Prima il contenuto, poi menu e contorno: con le pagine lunghe la prima parte deve essere quella che serve.
  const cuore = [...document.querySelectorAll('main,[role=main],article,#content,#main')].filter(e => vede(e) && !primo?.contains(e) && e.innerText.length > 400).sort((a, b) => b.innerText.length - a.innerText.length)[0]; if (cuore && document.body.innerText.length > 2500) { for (const c of document.querySelectorAll('input[type=search],[role=searchbox],form[role=search] input:not([type=hidden]),input[name=q]')) if (vede(c) && !cuore.contains(c)) { righe.push(voce(c)); break; } gira(cuore); acapo(); righe.push(Tr('=== Menu e contorno ===')); saltato = cuore; gira(document.body); } else gira(document.body);
  acapo();
  const t = righe.filter((r, i) => r !== righe[i - 1] && !/^[-|•·\s]+$/.test(r)).join('\n'), parti = Math.max(1, Math.ceil(t.length / max)), k = Math.min(Math.max(1, parte || 1), parti), da = (k - 1) * max;
  return { url: location.href, titolo: corto(document.title, 120), testo: t.slice(da, da + max), parte: k, parti, elementi: fuori, password: !!document.querySelector('input[type=password]') && [...document.querySelectorAll('input[type=password]')].some(vede), captcha: [...document.querySelectorAll('iframe[src*="recaptcha/api2/bframe"],iframe[src*="hcaptcha.com"],iframe[src*="challenges.cloudflare.com"],#challenge-form,.g-recaptcha,.h-captcha,.cf-turnstile')].some(e => vede(e) && e.getBoundingClientRect().height > 40) || /just a moment|verifica di essere umano|are you (a )?human|unusual traffic|traffico insolito/i.test(document.title + ' ' + document.body.innerText.slice(0, 600)) };
}
function punto(n) {
  const e = globalThis.__nav?.el[n - 1]?.deref(); if (!e?.isConnected) return { errore: Tr`Il numero ${n} non c'è più: la pagina è cambiata, rileggila` }; if (e.disabled) return { errore: Tr`Il numero ${n} è spento` }; e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
  const r = e.getClientRects()[0] || e.labels?.[0]?.getBoundingClientRect() || e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; let su = document.elementFromPoint(x, y); while (su?.shadowRoot && su.shadowRoot.elementFromPoint(x, y) && su.shadowRoot.elementFromPoint(x, y) !== su) su = su.shadowRoot.elementFromPoint(x, y);
  return { x, y, libero: !!su && (e.contains(su) || su.contains(e) || [...(e.labels || [])].some(l => l.contains(su))), cornice: e.ownerDocument !== document, tag: e.tagName, tipo: e.type };
}
const premi = n => { const e = globalThis.__nav.el[n - 1].deref(); e.click(); return true; };
const mettiACampo = n => { const e = globalThis.__nav.el[n - 1].deref(); e.focus(); if (e.select && e.value !== undefined) e.select(); else { const s = e.ownerDocument.getSelection(); s.selectAllChildren(e); } return e.ownerDocument.activeElement === e || e.contains(e.ownerDocument.activeElement); };
const valore = n => { const e = globalThis.__nav.el[n - 1].deref(); return e.value ?? e.innerText; };
function scegli(n, testo) {
  const e = globalThis.__nav.el[n - 1].deref(); if (e.tagName !== 'SELECT') return { errore: Tr`Il numero ${n} non è un elenco di scelte: cliccalo, poi scegli dalla pagina` }; const p = t => t.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim(), o = [...e.options], x = o.find(o => p(o.text) === p(testo)) || o.find(o => p(o.text).includes(p(testo))) || o.find(o => o.value === testo); if (!x) return { errore: Tr`"${testo}" non è fra le scelte: ${o.slice(0, 30).map(o => o.text.trim()).join(' | ')}` };
  e.value = x.value; for (const t of ['input', 'change']) e.dispatchEvent(new Event(t, { bubbles: true })); return { fatto: x.text.trim() };
}
/** Fra "accetta" e "rifiuta" sceglie sempre il secondo, se il riquadro parla di cookie. */
function biscotti() {
  const SI = /^(rifiuta(re)?( tutt[io])?( i cookie)?|reject( all)?( cookies)?|decline( all)?|deny( all)?|nega( tutti)?|non accett(o|are)|continua senza accettare( →)?|(solo|usa solo|accetta solo)( i)?( cookie)? ?(necessari|essenziali|tecnici|strettamente necessari)|(use |allow |accept )?(only )?(strictly )?(necessary|essential)( cookies)?( only)?)$/i;
  const tutti = r => [...r.querySelectorAll('button,a,[role=button],input[type=button],input[type=submit]')].concat([...r.querySelectorAll('*')].filter(e => e.shadowRoot).flatMap(e => tutti(e.shadowRoot)));
  for (const e of tutti(document)) { const t = (e.innerText || e.value || '').replace(/\s+/g, ' ').trim(); if (t.length < 45 && SI.test(t) && e.getBoundingClientRect().height > 5) { let p = e, k = 0; while (p && k++ < 9) { if (/cookie|consenso|consent|tracciament/i.test(p.innerText || '')) { e.click(); return t; } p = p.parentElement || p.getRootNode()?.host; } } } return null;
}
const quieta = ms => new Promise(ok => { let t = setTimeout(fine, 350); const lim = setTimeout(fine, ms), o = new MutationObserver(() => { clearTimeout(t); t = setTimeout(fine, 350); }); function fine() { clearTimeout(t); clearTimeout(lim); o.disconnect(); ok(true); } if (document.documentElement) o.observe(document.documentElement, { childList: true, subtree: true, characterData: true }); });

/** Una pagina ancora vuota o che dice "caricamento": vale la pena aspettare che si riempia. */
const povera = () => { const m = document.querySelector('main,#root,#app,[role=main]') || document.body, t = (m?.innerText || '').trim(); dice = t.length < 900 && /(caricamento|carico|loading|attendere|un momento|please wait)\W/i.test(t + ' '); return { povera: t.length < 120 || dice, dice, lunga: t.length }; };

/* ---------- finestre ---------- */
const dentro = (s, f, ...a) => Promise.race([s.w.webContents.executeJavaScriptInIsolatedWorld(MONDO, [{ code: `(${f})(${a.map(x => JSON.stringify(x)).join(',')})` }]), pausa(12000).then(() => { throw new Error(Tr('La pagina non risponde')); })]);
function sessione() {
  if (ses) return ses; ses = session.fromPartition(PARTE); ses.setUserAgent(ses.getUserAgent().replace(/ (Electron|OpenFryday|openfryday[\w-]*)\/\S+/gi, '')); ses.setPermissionRequestHandler((_, __, f) => f(false)); ses.setPermissionCheckHandler(() => false);
  ses.on('will-download', (e, i, c) => { e.preventDefault(); const s = [...schede.values()].find(s => s.w.webContents === c); if (s) s.note.push(Tr`Il sito voleva scaricare "${i.getFilename()}" (${i.getURL().slice(0, 300)}): non l'ho scaricato.`); });
  // Una pagina di Internet non deve poter toccare il router, la stampante o questo programma.
  ses.webRequest.onBeforeRequest((d, f) => { let u; try { u = new URL(d.url); } catch { return f({}); } if (/^(data|blob|about|devtools|chrome-error):$/.test(u.protocol)) return f({}); if (!/^(https?|wss?):$/.test(u.protocol)) return f({ cancel: true }); if (!privato(u.hostname)) return f({}); const s = [...schede.values()].find(s => s.w.webContents.id === d.webContentsId); f({ cancel: !s?.locali.has(u.host) || porte.includes(+u.port) }); });
  return ses;
}
function scheda(chi) {
  let s = schede.get(chi); if (s && !s.w.isDestroyed()) return s; if (schede.size >= 4) togli([...schede].filter(([, s]) => !s.tenuta).sort((a, b) => a[1].usata - b[1].usata)[0]?.[0]); sessione();
  const w = new BrowserWindow({ show: false, width: 1280, height: 900, title: Tr('Navigatore'), backgroundColor: '#ffffff', autoHideMenuBar: true, webPreferences: { partition: PARTE, sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, disableDialogs: true, spellcheck: false, autoplayPolicy: 'user-gesture-required', offscreen: true } }), c = w.webContents; c.setFrameRate(20); s = { w, note: [], locali: new Set(), usata: Date.now(), dbg: false }; schede.set(chi, s);
  c.setAudioMuted(true); c.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) setImmediate(() => !w.isDestroyed() && c.loadURL(url).catch(() => {})); return { action: 'deny' }; }); c.on('will-attach-webview', e => e.preventDefault()); c.on('will-prevent-unload', e => e.preventDefault()); c.on('will-navigate', (e, u) => { if (!/^https?:/.test(u)) e.preventDefault(); });
  c.on('login', (e, _, __, f) => { e.preventDefault(); f(); s.note.push(Tr('Il sito chiede nome e password con una finestra del navigatore: non posso compilarla.')); }); c.on('render-process-gone', () => togli(chi)); return s;
}
function togli(chi) { const s = schede.get(chi); if (!s) return false; schede.delete(chi); s.via = true; if (!s.w.isDestroyed()) s.w.destroy(); return true; }
setInterval(() => { for (const [k, s] of schede) if (Date.now() - s.usata > (s.tenuta ? 20 : 10) * 60e3) togli(k); }, 60e3).unref();
async function cdp(s, m, p) { const d = s.w.webContents.debugger; if (!d.isAttached()) d.attach('1.3'); return d.sendCommand(m, p); }
async function calma(s, ms = 9000) { const c = s.w.webContents, t0 = Date.now(); await pausa(120); while (c.isLoadingMainFrame() && Date.now() - t0 < Math.min(3500, ms)) await pausa(80); await dentro(s, quieta, Math.max(500, Math.min(4000, ms))).catch(() => pausa(400)); let l0 = -1, pari = 0; for (let i = 0; i < 14; i++) { const p = await dentro(s, povera).catch(() => null); if (!p?.povera) break; pari = p.lunga === l0 ? pari + 1 : 0; l0 = p.lunga; if (pari >= (p.dice ? 10 : 3)) break; await pausa(300); } }
async function foto(s, largo = 960, q = 62) { for (let i = 0; i < 2; i++) { try { const d = await Promise.race([cdp(s, 'Page.captureScreenshot', { format: 'jpeg', quality: q, clip: { x: 0, y: 0, ...(([width, height]) => ({ width, height }))(s.w.getContentSize()), scale: largo / s.w.getContentSize()[0] } }), pausa(5000).then(() => null)]); if (d?.data) return d.data; } catch {} } const i = await s.w.webContents.capturePage(undefined, { stayHidden: true }).catch(() => null); return i && !i.isEmpty() ? i.resize({ width: largo }).toJPEG(q).toString('base64') : null; }
async function esito(s, { max = 9000, parte = 1, conFoto = true } = {}) { const r = await dentro(s, leggi, { max, parte }); r.note = s.note.splice(0); if (conFoto) r.foto = await foto(s); s.usata = Date.now(); return r; }
async function clic(s, n) {
  const p = await dentro(s, punto, n); if (p.errore) throw new Error(p.errore); if (!p.libero || p.cornice) { await dentro(s, premi, n); return; }
  await cdp(s, 'Input.dispatchMouseEvent', { type: 'mouseMoved', x: p.x, y: p.y }); for (const type of ['mousePressed', 'mouseReleased']) await cdp(s, 'Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1 });
}
const TASTI = { Invio: ['Enter', 13, '\r'], Esc: ['Escape', 27], Tab: ['Tab', 9], Giù: ['ArrowDown', 40], Su: ['ArrowUp', 38], Destra: ['ArrowRight', 39], Sinistra: ['ArrowLeft', 37], PaginaGiù: ['PageDown', 34], PaginaSu: ['PageUp', 33] };
async function tasto(s, t) { const [key, k, text] = TASTI[t] || TASTI.Invio; await cdp(s, 'Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', key, code: key, windowsVirtualKeyCode: k, ...(text && { text }) }); await cdp(s, 'Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: k }); }
/** La mano dell'utente: clic, rotella e tasti arrivano dall'immagine che sta guardando, con posizioni da 0 a 1. */
async function tocca(s, l) {
  const [w, h] = s.w.getContentSize(), c = s.w.webContents; for (const e of l.slice(0, 60)) { const x = Math.min(1, Math.max(0, +e.x || 0)) * w, y = Math.min(1, Math.max(0, +e.y || 0)) * h;
    if (e.t === 'testo') await cdp(s, 'Input.insertText', { text: String(e.v).slice(0, 5000) }); else if (e.t === 'indietro') { if (c.navigationHistory.canGoBack()) c.navigationHistory.goBack(); } else if (e.t === 'ricarica') c.reload();
    else if (e.t === 'tasto') { const n = String(e.v), k = +e.k || 0, m = +e.m || 0, p = { key: n, code: String(e.c || ''), windowsVirtualKeyCode: k, modifiers: m }; await cdp(s, 'Input.dispatchKeyEvent', { type: n === 'Enter' ? 'keyDown' : 'rawKeyDown', ...p, ...(n === 'Enter' && { text: '\r' }), ...(m === 2 && /^[acvxz]$/i.test(n) && { commands: [{ a: 'selectAll', c: 'copy', v: 'paste', x: 'cut', z: 'undo' }[n.toLowerCase()]] }) }); await cdp(s, 'Input.dispatchKeyEvent', { type: 'keyUp', ...p }); }
    else if (e.t === 'rotella') await cdp(s, 'Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: +e.dx || 0, deltaY: +e.dy || 0 }); else await cdp(s, 'Input.dispatchMouseEvent', { type: { giu: 'mousePressed', su: 'mouseReleased' }[e.t] || 'mouseMoved', x, y, button: e.t === 'muovi' && !e.b ? 'none' : 'left', buttons: e.b ? 1 : 0, clickCount: +e.n || (e.t === 'muovi' ? 0 : 1) }); }
}
const FAI = {
  async clicca(s, x) { await clic(s, x.numero); },
  async scrivi(s, x) { if (!await dentro(s, mettiACampo, x.numero)) await clic(s, x.numero); await cdp(s, 'Input.insertText', { text: String(x.testo ?? '') }); if (x.testo === '') await tasto(s, 'Tab'); const v = await dentro(s, valore, x.numero).catch(() => null); if (v !== null && x.testo && !String(v).replace(/\s/g, '').includes(String(x.testo).replace(/\s/g, '').slice(0, 20))) { await dentro(s, mettiACampo, x.numero); await cdp(s, 'Input.insertText', { text: String(x.testo) }); } if (x.invio) await tasto(s, 'Invio'); },
  async scegli(s, x) { const r = await dentro(s, scegli, x.numero, String(x.testo ?? '')); if (r.errore) throw new Error(r.errore); },
  async scorri(s, x) { const [w, h] = s.w.getContentSize(); await cdp(s, 'Input.dispatchMouseEvent', { type: 'mouseWheel', x: w / 2, y: h / 2, deltaX: 0, deltaY: (/su/i.test(x.testo || '') ? -1 : 1) * h * 0.85 }); await pausa(250); },
  async indietro(s) { const h = s.w.webContents.navigationHistory; if (!h.canGoBack()) throw new Error(Tr('Non c\'è una pagina precedente')); h.goBack(); },
  async premi(s, x) { await tasto(s, x.testo); }, async aspetta(s) { await pausa(2500); }, async leggi() {},
};
async function apri(s, url, locali) {
  for (const h of locali || []) s.locali.add(h); const c = s.w.webContents; let e0 = null; let pronta; const dom = new Promise(ok => { pronta = ok; c.once('dom-ready', ok); }); await Promise.race([c.loadURL(url).catch(e => { if (e.code !== 'ERR_ABORTED') e0 = e; }), dom.then(() => pausa(3000)), pausa(25000).then(() => c.stop())]); c.off('dom-ready', pronta);
  if (e0 && s.note.some(n => /non l'ho scaricato/.test(n))) throw new Error(s.note.splice(0).join(' '));
  if (e0) throw new Error({ ERR_NAME_NOT_RESOLVED: Tr('Questo sito non esiste'), ERR_CONNECTION_REFUSED: Tr('Il sito rifiuta il collegamento'), ERR_CONNECTION_TIMED_OUT: Tr('Il sito non risponde'), ERR_INTERNET_DISCONNECTED: Tr('Manca Internet'), ERR_BLOCKED_BY_CLIENT: Tr('Indirizzo della rete interna: non consentito'), ERR_CERT_AUTHORITY_INVALID: Tr('Il certificato del sito non è valido'), ERR_CERT_DATE_INVALID: Tr('Il certificato del sito è scaduto') }[e0.code] || Tr`Il sito non si apre (${e0.code || e0.message})`);
  await calma(s); const b = await dentro(s, biscotti).catch(() => null); if (b) { s.note.push(Tr('Ho rifiutato i cookie facoltativi.')); await calma(s, 2500); }
}
/** Una richiesta del motore: "chi" è la conversazione, ognuna ha la sua finestra. */
exports.fai = async ({ chi, azione, url, locali, passi, parte, max, conFoto, eventi }) => {
  if (azione === 'chiudi') return { chiuso: togli(chi) }; if (azione === 'dimentica') { for (const k of [...schede.keys()]) togli(k); await sessione().clearStorageData(); await ses.clearCache(); return {}; }
  if (azione === 'apri') { const s = scheda(chi); s.usata = Date.now(); await apri(s, url, locali); return esito(s, { max, conFoto }); }
  const s = schede.get(chi); if (!s || s.w.isDestroyed()) throw new Error(Tr('Nessun sito aperto: aprine uno prima')); s.usata = Date.now();
  if (azione === 'leggi') return esito(s, { max, parte, conFoto }); if (azione === 'foto') return { foto: await foto(s, 1280, 80), url: s.w.webContents.getURL(), titolo: s.w.webContents.getTitle() };
  if (azione === 'tocca') { s.tenuta = true; await tocca(s, eventi || []); const [w, h] = s.w.getContentSize(); return { foto: await foto(s, 1280, 72), w, h, url: s.w.webContents.getURL(), titolo: s.w.webContents.getTitle(), carica: s.w.webContents.isLoadingMainFrame() }; } if (azione === 'lascia') { s.tenuta = false; return {}; }
  if (azione === 'agisci') { const fatti = []; let pag = parte; for (const x of passi) { const prima = s.w.webContents.getURL(); try { if (!FAI[x.azione]) throw new Error(Tr`Non so fare "${x.azione}"`); await FAI[x.azione](s, x); } catch (e) { const r = await esito(s, { max, conFoto }); return { ...r, fatti, fallito: { passo: x, perche: e.message } }; } fatti.push(x.azione); if (x.azione === 'leggi') { pag = +x.testo || (pag || 1) + 1; continue; } await calma(s, x.azione === 'scrivi' && !x.invio ? 1200 : 6000); const dopo = s.w.webContents.getURL(); if (dopo.split('#')[0] !== prima.split('#')[0] && x !== passi.at(-1)) { const r = await esito(s, { max, conFoto }); return { ...r, fatti, cambiata: true }; } } return { ...await esito(s, { max, parte: pag, conFoto }), fatti }; }
  throw new Error(Tr('Azione sconosciuta'));
};
exports.porte = p => { porte = p; }; exports.chiudi = () => { uscita = true; for (const k of [...schede.keys()]) togli(k); };
