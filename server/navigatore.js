// Il navigatore: siti usati come farebbe una persona. Le pagine le tiene il programma principale (desktop/navigatore.cjs); qui si decide che cosa è permesso e che cosa ne legge il modello.
import { Tr } from './lingua.js';
import crypto from 'node:crypto'; import { cfg, salva, pulisci } from './config.js'; import { emetti } from './bus.js'; import { PAROLA_DELICATA } from './occhi.js'; import { pubblico } from './strumenti/web.js';
let verso = null; const attese = new Map(), schede = new Map(), turni = new Map(), tocca = new Map();
export const collega = f => { verso = f; }; export const presente = () => !!verso && process.env.OPENFRIDAY_APP === '1' && cfg.navigatore.attivo !== false;
export const chiave = g => g.parte ? `${g.conv}:${g.parte}` : g.conv;
/** La risposta del programma principale a una richiesta di prima. */
export function risposta({ id, esito, errore }) { const a = attese.get(id); if (!a) return false; attese.delete(id); errore ? a.no(new Error(String(errore).slice(0, 400))) : a.ok(esito); return true; }
function manda(chi, azione, d = {}, { segnale, ms = 70e3 } = {}) {
  if (!presente()) throw new Error(Tr('Il navigatore funziona solo con l\'app aperta sul PC')); const id = crypto.randomBytes(5).toString('hex');
  return new Promise((ok, no) => { const via = e => { if (attese.delete(id)) no(e); }, t = setTimeout(() => via(new Error(Tr('Il navigatore non risponde'))), ms), fermo = () => via(segnale.reason); segnale?.addEventListener('abort', fermo, { once: true }); const fine = f => x => { clearTimeout(t); segnale?.removeEventListener('abort', fermo); f(x); }; attese.set(id, { ok: fine(ok), no: fine(no) }); verso('naviga', { id, chi, azione, ...d }); });
}
/** Una finestra fa una cosa per volta, anche se le parti del cervello chiedono insieme. */
const inFila = (chi, f) => { const p = (turni.get(chi) || Promise.resolve()).catch(() => {}).then(f); turni.set(chi, p); const via = () => { if (turni.get(chi) === p) turni.delete(chi); }; p.then(via, via); return p; };
const host = u => { try { return new URL(u).host; } catch { return ''; } }, vista = s => ({ chi: s.chi, conv: s.conv, agente: s.agente, url: s.url, titolo: s.titolo, sito: host(s.url), che: s.che, fase: s.fase, foto: s.foto, quando: s.quando, perche: s.perche });
export const lista = () => [...schede.values()].map(vista); const dillo = s => emetti('navigatore', { conv: s.conv, agente: s.agente, scheda: vista(s), solo: undefined });
function segna(g, che, fase = 'lavora') { const chi = chiave(g), s = schede.get(chi) || { chi, conv: g.conv, agente: g.agente, url: '', titolo: '' }; Object.assign(s, { che, fase, quando: Date.now() }); schede.set(chi, s); dillo(s); return s; }
function posa(g, r, che) { const s = schede.get(chiave(g)); Object.assign(s, { url: r.url, titolo: r.titolo, elementi: r.elementi, foto: r.foto || s.foto, che, fase: 'fermo', quando: Date.now() }); dillo(s); return s; }
/** Il testo per il modello: prima ciò che è successo, poi la pagina. */
export function racconta(r) {
  const l = []; if (r.fallito) l.push(Tr`Il passo "${r.fallito.passo.azione}${r.fallito.passo.numero ? ' ' + r.fallito.passo.numero : ''}" non è riuscito: ${r.fallito.perche}.${r.fatti.length ? Tr` Quelli prima sì (${r.fatti.length}).` : ''}`); if (r.cambiata) l.push(Tr('Si è aperta una pagina nuova: i passi rimasti non li ho fatti, perché i numeri sono cambiati.')); l.push(...(r.note || []));
  if (r.captcha) l.push(Tr('Il sito vuole verificare che ci sia una persona: non provare a superarlo, passa la mano con lascia_a_utente.')); else if (r.password) l.push(Tr('La pagina chiede una password: non scriverla tu. Se serve entrare, passa la mano con lascia_a_utente.'));
  return Tr`${l.length ? l.join('\n') + '\n\n' : ''}Pagina: ${r.titolo || Tr('senza titolo')}\nIndirizzo: ${r.url}\n${r.parti > 1 ? Tr`Parte ${r.parte} di ${r.parti} (per la prossima: azione "leggi", testo "${r.parte < r.parti ? r.parte + 1 : 1}")\n` : ''}\n${r.testo || Tr('(pagina vuota)')}`;
}
/** Gli indirizzi della rete di casa si aprono solo se li hai scritti tu nel messaggio. */
async function permesso(url, g) {
  let u = String(url).trim(); if (!/^[a-z]+:\/\//i.test(u)) u = (/^(localhost|[\d.]+)(:|\/|$)/.test(u) ? 'http://' : 'https://') + u; let x; try { x = new URL(u); } catch { throw new Error(Tr('Indirizzo non valido')); } if (!/^https?:$/.test(x.protocol)) throw new Error(Tr('Solo indirizzi http o https')); if (x.username || x.password) throw new Error(Tr('Niente nome e password nell\'indirizzo'));
  try { await pubblico(x.href); return { url: x.href, locali: [] }; } catch (e) { if (!/rete interna|Internal network/.test(e.message)) throw new Error(/ENOTFOUND|EAI_AGAIN/.test(e.message) ? Tr('Questo sito non esiste') : e.message); const s = schede.get(chiave(g)); if (s?.locali?.has(x.host)) return { url: x.href, locali: [x.host] }; if (g.origine === 'app' && !g.nonFidato && String(g.richiesta || '').toLowerCase().includes(x.host.toLowerCase())) return { url: x.href, locali: [x.host] }; throw e; }
}
const LARGHEZZA = g => /^ollama/.test(g.scelta?.id || '') ? 6500 : 11000;
export async function apri(g, indirizzo) { const p = await permesso(indirizzo, g), chi = chiave(g); return inFila(chi, async () => { { const s = segna(g, Tr`Apre ${host(p.url)}`); s.locali ||= new Set(); for (const h of p.locali) s.locali.add(h); } try { const r = await manda(chi, 'apri', { ...p, max: LARGHEZZA(g), conFoto: true }, { segnale: g.segnale }); posa(g, r, Tr`Ha aperto ${host(r.url)}`); g._ultimoSito = r.url; return r; } catch (e) { const s = schede.get(chi); if (s) { if (!s.titolo) { schede.delete(chi); emetti('navigatore', { conv: s.conv, scheda: null, chi }); } else { s.fase = 'fermo'; dillo(s); } } throw e; } }); }
const dico = x => ({ clicca: Tr`Clicca «${x.su || x.numero}»`, scrivi: Tr`Scrive in «${x.su || x.numero}»`, scegli: Tr`Sceglie «${x.testo}»`, scorri: Tr('Scorre la pagina'), indietro: Tr('Torna indietro'), premi: Tr`Preme ${x.testo || 'Invio'}`, aspetta: Tr('Aspetta'), leggi: Tr('Legge ancora') }[x.azione] || x.azione);
export async function agisci(g, passi) {
  const chi = chiave(g), s = schede.get(chi); if (!s?.url) throw new Error(Tr('Nessun sito aperto: usa prima apri_sito')); for (const x of passi) { const e = trova(s, x); if (e?.segreto && x.azione === 'scrivi') throw new Error(Tr`"${e.nome || Tr('quel campo')}" è riservato (password, codice o carta): lo compila l'utente. Usa lascia_a_utente.`); }
  return inFila(chi, async () => { segna(g, passi.map(dico).slice(0, 3).join(', ')); try { const r = await manda(chi, 'agisci', { passi: passi.map(({ su, ...x }) => x), max: LARGHEZZA(g), conFoto: true }, { segnale: g.segnale, ms: 40e3 + passi.length * 25e3 }); posa(g, r, passi.map(dico).slice(-1)[0]); return r; } catch (e) { s.fase = 'fermo'; dillo(s); throw e; } });
}
export const dici = (g, a) => { const s = schede.get(chiave(g)), l = (Array.isArray(a.passi) ? a.passi : []).map(x => dico({ ...x, su: trova(s, x)?.nome })); return l.length ? l.slice(0, 2).join(', ').slice(0, 90) + (l.length > 2 ? Tr` e altri ${l.length - 2} passi` : '') : undefined; };
const trova = (s, x) => s?.elementi?.find(e => e.n === +x.numero);
/** Ciò che impegna, costa, pubblica o cancella si chiede sempre. Il giudizio è sul pulsante vero, non su quello che dice il modello. */
export function peso(g, a) {
  const s = schede.get(chiave(g)), passi = Array.isArray(a.passi) ? a.passi : []; let grave = false, tocco = false; if (s) a.sito = host(s.url);
  for (const x of passi) { const e = trova(s, x); if (e) x.su = e.nome; if (!['clicca', 'scrivi', 'scegli', 'premi'].includes(x.azione)) continue; const m = e?.modulo, manda = x.azione === 'clicca' && e?.invia || x.azione === 'scrivi' && x.invio || x.azione === 'premi' && /invio/i.test(x.testo || 'Invio');
    if (x.azione === 'clicca' && e?.tipo !== 'link' || x.azione !== 'clicca') tocco = true; if (x.azione === 'clicca' && e && PAROLA_DELICATA.test(e.nome) && !/cookie/i.test(e.nome)) grave = true; if (manda && m && !m.cerca && (PAROLA_DELICATA.test(m.invio) || m.segreti)) grave = true; }
  return grave ? 'irreversibile' : tocco ? 'desktop' : 'lettura';
}
export async function guarda(g) { const chi = chiave(g); if (!schede.get(chi)?.url) throw new Error(Tr('Nessun sito aperto: usa prima apri_sito')); return inFila(chi, () => manda(chi, 'foto', {}, { segnale: g.segnale })); }
/** Accessi, verifiche e pagamenti li fa l'utente: la pagina gli compare davanti, la tocca lui, e l'agente aspetta. */
export async function lascia(g, perche) {
  const chi = chiave(g), s = schede.get(chi); if (!s?.url) throw new Error(Tr('Nessun sito aperto: usa prima apri_sito')); if (['battito', 'briefing', 'agenda', 'automazione', 'obiettivo'].includes(g.origine)) throw new Error(Tr('Adesso non c\'è nessuno davanti al PC: di\' che cosa serve e fermati'));
  return inFila(chi, async () => { Object.assign(s, { fase: 'tocca_a_te', perche: String(perche || Tr('Serve una persona')).slice(0, 200), che: Tr('Aspetta te') }); dillo(s); g.stato?.('attende');
    const si = await new Promise((ok, no) => { const fine = v => { clearTimeout(t); g.segnale?.removeEventListener('abort', ferma); tocca.delete(chi); ok(v); }, ferma = () => { clearTimeout(t); tocca.delete(chi); no(g.segnale.reason); }, t = setTimeout(() => fine(false), 15 * 60e3); tocca.set(chi, fine); g.segnale?.addEventListener('abort', ferma, { once: true }); }).finally(() => { manda(chi, 'lascia').catch(() => {}); s.fase = 'fermo'; dillo(s); });
    if (!si) throw new Error(Tr('L\'utente non l\'ha fatto: chiedi come procedere, senza riprovare')); g.stato?.('strumento'); const r = await manda(chi, 'leggi', { max: LARGHEZZA(g), conFoto: true }, { segnale: g.segnale }); posa(g, r, Tr('Riprende da dove hai lasciato')); return r; });
}
export function fatto({ chi, si }) { const f = tocca.get(chi); if (!f) throw new Error(Tr('Non stava aspettando')); f(!!si); return true; }
/** L'immagine di adesso, dopo aver riportato sulla pagina i gesti di chi la guarda. Ciò che scrive non passa dai modelli e non resta scritto da nessuna parte. */
export async function tieni({ chi, eventi }) { const s = schede.get(chi); if (!s) throw new Error(Tr('Quel sito è già chiuso')); s.quando = Date.now(); const r = await manda(chi, 'tocca', { eventi: Array.isArray(eventi) ? eventi : [] }, { ms: 15e3 }); if (r.url !== s.url) Object.assign(s, { url: r.url, titolo: r.titolo }); return { ...r, sito: host(r.url), fase: s.fase }; }
export async function lasciata({ chi }) { if (schede.has(chi) && schede.get(chi).fase !== 'tocca_a_te') await manda(chi, 'lascia').catch(() => {}); return true; }
export async function chiudi({ chi }) { const s = schede.get(chi); tocca.get(chi)?.(false); schede.delete(chi); await manda(chi, 'chiudi').catch(() => {}); if (s) emetti('navigatore', { conv: s.conv, scheda: null, chi }); return true; }
export async function dimentica() { for (const s of schede.values()) emetti('navigatore', { conv: s.conv, scheda: null, chi: s.chi }); schede.clear(); await manda('', 'dimentica'); return true; }
/** Per le pagine che senza navigatore restano vuote: solo il testo, senza lasciare finestre aperte. */
export async function testo(url, segnale) { const chi = Tr('lettura:') + crypto.randomBytes(3).toString('hex'); try { const r = await manda(chi, 'apri', { url, locali: [], max: 200000, conFoto: false }, { segnale, ms: 45e3 }); return r.captcha ? null : { titolo: r.titolo, url: r.url, testo: r.testo.replace(/^\[\d+\] /gm, '').replace(/ ?\[\d+\] (?:pulsante )?"([^"]*)"(?: → \S+)?/g, ' $1') }; } finally { manda(chi, 'chiudi').catch(() => {}); } }
export const stato = () => ({ ...cfg.navigatore, presente: !!verso && process.env.OPENFRIDAY_APP === '1', schede: lista() });
export function imposta(d) { if (typeof d.attivo === 'boolean') cfg.navigatore.attivo = d.attivo; salva(); return stato(); }
// Una finestra ferma da dieci minuti si chiude da sola: qui se ne tiene il conto.
setInterval(() => { for (const [k, s] of schede) if (s.fase === 'fermo' && Date.now() - s.quando > 9.5 * 60e3) chiudi({ chi: k }).catch(e => console.error(Tr('navigatore:'), pulisci(e.message))); }, 60e3).unref();
