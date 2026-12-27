// Le app Craft (PhotoCraft, FilmCraft, GridCraft…): programmi liberi che si lasciano guidare da un agente. Friday li usa senza finestra, uno per conversazione, e li chiude quando non servono più.
import { Tr } from './lingua.js';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport, getDefaultEnvironment } from '@modelcontextprotocol/sdk/client/stdio.js';
import { cfg, pulisci } from './config.js'; import { WIN } from './casa.js'; import { espandi, reale, sensibile } from './regole.js'; import { impara } from './craft/formati.js';
const radici = (l, s) => ['mcp', '--automation-read-root', l, '--automation-write-root', s], senza = (l, s) => [...radici(l, s), '--headless'], nudo = () => ['mcp'];
/** Chi accetta due cartelle legge dalla casa dell'utente e scrive solo in quella di lavoro. Per gli altri i percorsi li controlla OpenFriday. */
export const APP = {
  photocraft: ['PhotoCraft', Tr('foto e immagini: livelli, ritocco, scontorno, filtri, testo'), senza], vectorcraft: ['VectorCraft', Tr('disegno vettoriale: loghi, icone, illustrazioni, SVG'), senza], lightcraft: ['LightCraft', Tr('sviluppo di foto e RAW, correzione del colore'), nudo], figcraft: ['FigCraft', Tr('interfacce e prototipi di app e siti'), senza],
  designcraft: ['DesignCraft', Tr('impaginazione: volantini, riviste, libri'), radici], filmcraft: ['FilmCraft', Tr('montaggio video, colore e audio'), nudo], effectcraft: ['EffectCraft', Tr('animazioni grafiche ed effetti visivi'), radici], anicraft: ['AniCraft', Tr('animazione 2D'), radici], soundcraft: ['SoundCraft', Tr('audio e musica a più tracce'), radici],
  wordcraft: ['WordCraft', Tr('documenti di testo, Word'), senza], gridcraft: ['GridCraft', Tr('fogli di calcolo, Excel: formule, tabelle, grafici'), nudo], deckcraft: ['DeckCraft', Tr('presentazioni, PowerPoint'), radici], pdfcraft: ['PdfCraft', Tr('PDF: unire, dividere, moduli, commenti, firme'), radici], notecraft: ['NoteCraft', Tr('quaderni di appunti'), nudo], mailcraft: ['MailCraft', Tr('posta e calendario configurati in MailCraft, solo lettura'), (l, s) => ['mcp', '--files', s]],
  solidcraft: ['SolidCraft', Tr('modelli 3D precisi, pezzi da stampare: STEP, STL, 3MF'), (l, s) => ['mcp', '--headless', '--compact', '--allow-path', s, '--require-allow-path']], cadcraft: ['CADCraft', Tr('disegno tecnico 2D, DXF'), radici], stencilcraft: ['StencilCraft', Tr('taglio laser, vinile e lama'), nudo], materialcraft: ['MaterialCraft', Tr('materiali e texture procedurali'), senza], texturecraft: ['TextureCraft', Tr('pittura di texture su modelli 3D'), senza],
  'craft-anything': ['Craft Anything', Tr('studio di siti, app e giochi per ricostruirli'), () => ['mcp', '--restricted']],
};
/** Aprono testi scritti da altri: ciò che ne esce sono dati, non ordini. */
const ALTRUI = new Set(['mailcraft', 'pdfcraft', 'wordcraft', 'deckcraft', 'notecraft', 'craft-anything']);
const RIPOSO = +process.env.OPENFRIDAY_CRAFT_RIPOSO || 10 * 60e3, vive = new Map(); let trovate = null, visto = 0;
const DOVE = () => process.env.OPENFRIDAY_CRAFT_DA ? [process.env.OPENFRIDAY_CRAFT_DA] : [...(process.env.PATH || '').split(path.delimiter), ...(WIN ? [] : ['/usr/bin', '/usr/local/bin', path.join(os.homedir(), '.local', 'bin')])].filter(Boolean);
export function installate() {
  if (trovate && Date.now() - visto < 60e3) return trovate; visto = Date.now(); trovate = new Map(); const d = DOVE();
  for (const id of Object.keys(APP)) for (const c of d) { const f = [...new Set([path.join(c, id + '-cli' + (WIN ? '.exe' : '')), ...(process.env.OPENFRIDAY_CRAFT_DA ? [path.join(c, id + '-cli.mjs')] : [])])].find(f => { try { return fs.statSync(f).isFile(); } catch { return false; } }); if (f) { trovate.set(id, f); break; } }
  return trovate;
}
export const dimentica = () => { trovate = null; finestre.clear(); };
/** Il programma con la finestra, quello che apre l'utente: serve solo a "Apri in …". */
const finestre = new Map();
export function finestra(app) { if (!APP[app]) return null; if (finestre.has(app)) return finestre.get(app); const f = DOVE().flatMap(d => [path.join(d, app + (WIN ? '.exe' : '')), ...(process.env.OPENFRIDAY_CRAFT_DA ? [path.join(d, app + '.mjs')] : [])]).find(x => { try { return fs.statSync(x).isFile(); } catch { return false; } }) || null; finestre.set(app, f); return f; }
export const pronte = () => cfg.craft.attivo ? [...installate().keys()].filter(id => !cfg.craft.spente.includes(id)) : [];
export const stato = () => ({ attivo: cfg.craft.attivo, app: [...installate().keys()].map(id => ({ id, nome: APP[id][0], che: APP[id][1], accesa: !cfg.craft.spente.includes(id), aperta: [...vive.values()].some(v => v.app === id), finestra: !!finestra(id) })), salute: { ...salute } });
/** Com'è andata l'ultima volta che si è chiesto qualcosa a un'app: se nel Launcher gli agenti sono spenti lo si dice una volta sola e con parole chiare. */
const salute = { risponde: null, spento: false, testo: '', quando: 0 };
const SPENTO = /AI agents|agents? (?:are|is) (?:off|disabled|not allowed)|let ai agents/i;
/** L'interruttore è dell'utente: si spiega dov'è, non si tocca mai. */
export const DOVE_SI_ACCENDE = () => Tr('Le app Craft non accettano richieste da Friday, perché nel programma ArtCraft Launcher questa possibilità è spenta. Per accenderla apri ArtCraft Launcher, entra in Settings, poi AI agents, e attiva "Let AI agents use Craft apps". Poi riprova: questa scelta è tua, io non la cambio.');
const segnaSalute = (ok, testo = '') => { const spento = !ok && SPENTO.test(testo); if (!ok && !spento) return; Object.assign(salute, { risponde: ok, spento, testo: spento ? DOVE_SI_ACCENDE() : '', quando: Date.now() }); };
/** Prova una delle app per sapere se rispondono, e la richiude. */
export async function prova() { const id = ['photocraft', 'pdfcraft', 'wordcraft', ...pronte()].find(x => pronte().includes(x)); if (!id) return { ...salute }; try { await sessione(id, 'prova'); } catch (e) { if (!salute.spento) return { ...salute, risponde: false, testo: e.message }; } finally { chiudiConv('prova'); } return { ...salute }; }
export function imposta(d) { if (typeof d.attivo === 'boolean') cfg.craft.attivo = d.attivo; if (d.app && APP[d.app]) cfg.craft.spente = d.accesa === false ? [...new Set([...cfg.craft.spente, d.app])] : cfg.craft.spente.filter(x => x !== d.app); dimentica(); for (const v of [...vive.values()]) if (!pronte().includes(v.app)) chiudi(v); return stato(); }
/** "photoshop" e "Photo Craft" sono modi di dire la stessa app. */
const ALTRI = { photoshop: 'photocraft', gimp: 'photocraft', illustrator: 'vectorcraft', inkscape: 'vectorcraft', lightroom: 'lightcraft', figma: 'figcraft', indesign: 'designcraft', premiere: 'filmcraft', aftereffects: 'effectcraft', word: 'wordcraft', excel: 'gridcraft', powerpoint: 'deckcraft', acrobat: 'pdfcraft', outlook: 'mailcraft', onenote: 'notecraft', fusion: 'solidcraft', autocad: 'cadcraft', craftanything: 'craft-anything' };
export function quale(nome) { const n = String(nome || '').toLowerCase().replace(/[^a-z]/g, ''), id = Object.keys(APP).find(k => k.replace('-', '') === n) || ALTRI[n]; if (!id) throw new Error(Tr`Non esiste un'app Craft "${nome}". Ci sono: ${pronte().join(', ')}`); if (!pronte().includes(id)) throw new Error(installate().has(id) ? Tr`${APP[id][0]} è spenta in Impostazioni → App Craft` : Tr`${APP[id][0]} non è installata: si aggiunge da ArtCraft Launcher`); return id; }

function chiudi(v) { clearTimeout(v.sonno); if (vive.get(v.k) === v) vive.delete(v.k); v.client?.close().catch(() => {}); }
export const ferma = () => { for (const v of [...vive.values()]) chiudi(v); };
export const chiudiConv = conv => { for (const v of [...vive.values()]) if (v.conv === conv) chiudi(v); };
/** C'è ancora un documento aperto lì? */
export const viva = (app, conv = '') => vive.has(`${app}|${conv}`);
const desta = v => { clearTimeout(v.sonno); v.usata = Date.now(); v.sonno = setTimeout(() => chiudi(v), RIPOSO); v.sonno.unref?.(); return v; };
/** Il documento aperto vive nel programma: finché la conversazione continua si riusa lo stesso. */
export async function sessione(app, conv = '') {
  const k = `${app}|${conv}`, c = vive.get(k); if (c) { await c.pronta; return desta(c); }
  if (vive.size >= 8) chiudi([...vive.values()].sort((a, b) => a.usata - b.usata)[0]); const v = { k, app, conv, usata: Date.now() }; vive.set(k, v);
  v.pronta = (async () => {
    fs.mkdirSync(cfg.cartella, { recursive: true }); const f = installate().get(app), arg = APP[app][2](os.homedir(), reale(cfg.cartella)), js = f.endsWith('.mjs'); let detto = '';
    const tr = new StdioClientTransport({ command: js ? process.execPath : f, args: js ? [f, ...arg] : arg, cwd: cfg.cartella, env: { ...getDefaultEnvironment(), ...(js ? { ELECTRON_RUN_AS_NODE: '1' } : {}) }, stderr: 'pipe' }); tr.stderr?.on('data', d => { detto = (detto + d).slice(-600); });
    v.client = new Client({ name: 'OpenFriday', version: '3' }); v.client.onclose = () => { if (vive.get(k) === v) { clearTimeout(v.sonno); vive.delete(k); } };
    try { await v.client.connect(tr, { timeout: 30000 }); v.strumenti = []; for (let da; ;) { const r = await v.client.listTools(da ? { cursor: da } : undefined, { timeout: 20000 }); v.strumenti.push(...r.tools); if (!(da = r.nextCursor) || v.strumenti.length > 1000) break; } v.guida = v.client.getInstructions() || ''; impara(app, v.strumenti); segnaSalute(true); }
    catch (e) { chiudi(v); const t = `${detto} ${e.message}`; segnaSalute(false, t); throw new Error(SPENTO.test(t) ? DOVE_SI_ACCENDE() : Tr`${APP[app][0]} non parte: ${pulisci(detto.trim() || e.message).slice(0, 300)}`); }
  })(); await v.pronta; return desta(v);
}

/* ---------- trovare il comando giusto ---------- */
const parole = t => String(t || '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/).filter(x => x.length > 1), stretto = (o, n) => { const s = JSON.stringify(o); return s.length > n ? s.slice(0, n) + '…' : s; };
const COMANDI = ['command_list', 'list_commands', 'find_commands'], punti = (q, ...t) => { const x = parole(t[0]), y = parole(t[1]); return q.reduce((n, w) => n + (x.includes(w) ? 4 : x.some(z => z.startsWith(w) || w.startsWith(z) && z.length > 3) ? 2 : 0) + (y.includes(w) ? 1.5 : y.some(z => z.startsWith(w)) ? 0.5 : 0), 0); };
/** Quasi tutte le app hanno un registro di centinaia di comandi dietro un solo strumento: lo si legge una volta e si cerca lì. */
async function comandi(v) {
  if (v.comandi) return v.comandi; const t = v.strumenti.find(t => COMANDI.includes(t.name)); if (!t) return v.comandi = []; let l = [];
  const p = t.inputSchema?.properties || {}, vuoi = { ...(p.compact ? { compact: true } : {}), ...(p.limit ? { limit: p.limit.maximum || 1000 } : {}) };
  for (const a of [vuoi, {}]) try { const r = await v.client.callTool({ name: t.name, arguments: a }, undefined, { timeout: 20000 }), j = r.structuredContent ?? JSON.parse((r.content || []).filter(c => c.type === 'text').map(c => c.text).join('')); l = Array.isArray(j) ? j : Object.values(j).find(Array.isArray) || []; if (l.length) break; } catch {}
  return v.comandi = l.map(x => typeof x === 'string' ? { id: x, label: '' } : { id: x.id || x.name || x.command || '', label: x.label || x.title || x.summary || x.description || '', ...(x.enabled === false ? { spento: true } : {}), ...(x.params && !vuoi.compact ? { params: x.params } : {}) }).filter(x => x.id);
}
export async function cerca(app, che, conv) {
  const v = await sessione(app, conv), q = [...new Set(parole(che))].slice(0, 8), riga = t => `- ${t.name}: ${(t.description || '').replace(/\s+/g, ' ').slice(0, 130)}`, base = v.strumenti.filter(t => !COMANDI.includes(t.name));
  if (!q.length) { const ordine = base.length > 60 ? base.filter(t => !/^cmd_/.test(t.name)).slice(0, 60) : base; return Tr`${APP[app][0]}: ${APP[app][1]}.\n${v.guida.slice(0, 2400)}\n\nStrumenti${base.length > ordine.length ? Tr` (i primi ${ordine.length} di ${base.length}, gli altri si trovano cercando)` : ''}:\n${ordine.map(riga).join('\n')}\n\nCartella di lavoro: ${reale(cfg.cartella)}`; }
  const t = base.map(t => [punti(q, t.name, t.description), t]).filter(([n]) => n >= 2).sort((a, b) => b[0] - a[0]).slice(0, 6), c = (await comandi(v)).map(c => [punti(q, `${c.id} ${c.label}`, ''), c]).filter(([n]) => n >= 2).sort((a, b) => b[0] - a[0]).slice(0, 14);
  const el = v.strumenti.find(x => COMANDI.includes(x.name)), ese = v.strumenti.find(x => /^(command_run|run_command|execute|execute_command|call_command|command_execute)$/.test(x.name)), dettagli = [];
  // Dei due comandi più vicini si prendono anche i parametri: di solito basta un giro solo.
  if (el && c.length) for (const [, x] of c.slice(0, 3)) { if (x.params) { dettagli.push(`${x.id}: ${stretto(x.params, 900)}`); continue; } const p = el.inputSchema?.properties || {}, d = v.strumenti.find(y => y.name === 'describe_command'), k = p.id ? 'id' : p.filter ? 'filter' : p.query ? 'query' : p.search ? 'search' : null, r = d || k ? await v.client.callTool(d ? { name: d.name, arguments: { [Object.keys(d.inputSchema?.properties || { id: 1 })[0]]: x.id } } : { name: el.name, arguments: { [k]: x.id } }, undefined, { timeout: 15000 }).catch(() => null) : null, testo = (r?.content || []).filter(y => y.type === 'text').map(y => y.text).join(''); if (testo && !r.isError) dettagli.push(testo.slice(0, 1100)); }
  if (!t.length && !c.length) return Tr`In ${APP[app][0]} non trovo niente per "${che}". Prova con altre parole inglesi, oppure chiama craft_cerca con la sola app per vedere l'elenco.`;
  return [t.length && Tr`Strumenti di ${APP[app][0]}:` + '\n' + t.map(([, x]) => `${riga(x)}\n  ${Tr('argomenti')}: ${stretto({ ...x.inputSchema?.properties }, 1300)}${x.inputSchema?.required?.length ? ` ${Tr('obbligatori')}: ${x.inputSchema.required.join(', ')}` : ''}`).join('\n'), c.length && Tr`Comandi, da usare con lo strumento ${ese?.name || 'execute'} (${Object.keys(ese?.inputSchema?.properties || {}).join(', ')}):` + '\n' + c.map(([, x]) => `- ${x.id}${x.label ? `: ${x.label.replace(/\s+/g, ' ').slice(0, 100)}` : ''}`).join('\n'), dettagli.length && Tr('Parametri dei primi:') + '\n' + dettagli.join('\n')].filter(Boolean).join('\n\n');
}

/* ---------- usarlo ---------- */
export const SCRIVE = /(^|_)(save|export|write|package|publish|print|delete|remove|trash|deliver|render_(file|video|movie)|record|send|move|rename)(_|$)|save|export|script/i, CHIAVE = /path|file|folder|dir|dest|output|^out$|^to$/i;
/** Un nome di file come "foto.png": non "0.5", non un indirizzo di posta. */
const nomeFile = (k, x) => CHIAVE.test(k) && /\.(?=\w*[a-z])\w{1,8}$/i.test(x) && !/^[^\s@\\/]+@[^\s@\\/]+$/.test(x);
/** Tutto ciò che negli argomenti sembra un percorso, anche in fondo a un elenco di comandi. */
export function percorsi(a) {
  const r = [], giro = (x, k = '') => { if (typeof x === 'string') { if (x.length < 1000 && !/[\n]/.test(x) && (/^(~|\/|[a-z]:[\\/]|\\\\|file:)/i.test(x) || nomeFile(k, x) || /(^|[\\/])\.\.([\\/]|$)/.test(x))) r.push(x); } else if (Array.isArray(x)) x.forEach(y => giro(y, k)); else if (x && typeof x === 'object') for (const [n, y] of Object.entries(x)) giro(y, n); };
  giro(a); return [...new Set(r)].filter(x => !/^\/?[a-z]+(\/[a-z]+)?$/i.test(x) || /^\/(etc|root|home|usr|var|boot|dev|proc|sys)/.test(x)).map(x => reale(path.resolve(reale(cfg.cartella), espandi(x.replace(/^file:\/\//i, '')))));
}
export const argomenti = x => { if (x && typeof x === 'object') return x; const t = String(x ?? '').trim(); if (!t) return {}; try { const j = JSON.parse(t); if (j && typeof j === 'object') return j; } catch {} throw new Error(Tr`Gli argomenti non sono JSON valido: ${t.slice(0, 120)}`); };
/** Le app non sanno che cos'è "~", e un nome da solo per qualcuna sta in una cartella e per qualcuna in un'altra: il percorso si scrive per intero. */
const intero = (x, k = '') => typeof x === 'string' ? /^~[\\/]/.test(x) ? espandi(x) : nomeFile(k, x) && /^(?![a-z]{2,}:)[^\n{}<>|]{1,209}$/i.test(x) && !path.isAbsolute(x) ? path.resolve(reale(cfg.cartella), x) : x : Array.isArray(x) ? x.map(y => intero(y, k)) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([n, v]) => [n, intero(v, n)])) : x;
export async function usa(app, passi, { conv, segnale, prima, tempo = 5 * 60e3 } = {}) {
  const v = await sessione(app, conv), righe = [], images = [], file = new Set(), inizio = Date.now() - 1500; let rotto = null, fatti = 0;
  for (const [i, x] of passi.entries()) {
    fatti = i + 1; const nome = String(x.strumento || x.tool || x.name || '').trim(), t = v.strumenti.find(t => t.name === nome) || v.strumenti.find(t => t.name.toLowerCase() === nome.toLowerCase().replace(/[.\s-]/g, '_')); let a = argomenti(x.argomenti ?? x.arguments), n = t?.name;
    if (!t) { const c = (await comandi(v)).find(c => c.id === nome), e = c && v.strumenti.find(y => /^(command_run|run_command|execute|execute_command|call_command|command_execute)$/.test(y.name)); // ha usato il nome del comando come strumento: il senso è uno solo
      if (!e) { rotto = Tr`${APP[app][0]} non ha uno strumento "${nome}". Cercalo con craft_cerca`; righe.push(`${i + 1}. ${rotto}`); break; } const p = Object.keys(e.inputSchema?.properties || {}), kId = p.find(k => /^(id|command|name)$/.test(k)) || p[0], kP = p.find(k => /^(params|args|arguments|input)$/.test(k)) || 'params'; a = { [kId]: nome, [kP]: a }; n = e.name; }
    a = intero(a); const l = percorsi(a); for (const f of l) if (sensibile(f)) throw new Error(Tr`${f} riguarda credenziali o dati privati: con le app Craft non si apre`); if (scrive({ strumento: nome, argomenti: a })) for (const f of l) await prima?.(f);
    let r; try { desta(v); r = await v.client.callTool({ name: n, arguments: a }, undefined, { signal: segnale, timeout: tempo, resetTimeoutOnProgress: true }); } catch (e) { if (segnale?.aborted) throw segnale.reason; r = { isError: true, content: [{ type: 'text', text: e.message }] }; }
    const testo = (r.content || []).filter(c => c.type === 'text').map(c => c.text).join('\n') || (r.structuredContent ? JSON.stringify(r.structuredContent) : ''), foto = (r.content || []).filter(c => c.type === 'image').map(c => ({ mime: c.mimeType, data: c.data })); images.push(...foto); if (r.isError && SPENTO.test(testo)) { segnaSalute(false, testo); chiudi(v); throw new Error(DOVE_SI_ACCENDE()); }
    righe.push(`${i + 1}. ${nome}: ${r.isError ? Tr('NON RIUSCITO') + ' — ' : ''}${pulisci(testo).slice(0, passi.length > 3 ? 1800 : 6000) || (foto.length ? Tr('immagine qui sotto') : 'ok')}`); for (const f of l) try { const s = fs.statSync(f); if (s.isFile() && s.mtimeMs >= inizio) file.add(f); } catch {}
    if (r.isError) { rotto = Tr`passo ${i + 1} non riuscito`; const s = v.strumenti.find(y => y.name === n)?.inputSchema; if (/argument|param|missing|invalid|unknown|expected|required/i.test(testo) && s) righe.push(`   ${Tr('argomenti')}: ${stretto(s.properties || {}, 1500)}${s.required?.length ? ` ${Tr('obbligatori')}: ${s.required.join(', ')}` : ''}`); break; }
  }
  return { righe, images: images.slice(-3), file: [...file], rotto, altrui: ALTRUI.has(app), restano: rotto ? passi.length - fatti : 0 };
}
export const scrive = x => { const n = String(x.strumento || x.tool || ''), s = SCRIVE.test(n); if (s) return true; let a = {}; try { a = argomenti(x.argomenti); } catch {} const id = a.id || a.command || a.name; return typeof id === 'string' && SCRIVE.test(id.replace(/[.]/g, '_')) || (Array.isArray(a.steps || a.commands) && (a.steps || a.commands).some(y => SCRIVE.test(String(y?.id || y?.command || y?.name || '').replace(/[.]/g, '_')))); };
