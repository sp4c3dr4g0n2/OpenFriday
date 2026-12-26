// L'accesso a Google con l'account dell'utente. La chiave del programma la crea lui nella sua console, in modalità personale: niente passa da server di altri.
import { Tr } from '../lingua.js';
import http from 'node:http'; import crypto from 'node:crypto';
import { cfg, salva, pulisci } from '../config.js'; import { emetti } from '../bus.js';
/** Nelle prove tutti gli indirizzi di Google portano a un servizio finto su questo PC. */
const FINTO = process.env.OPENFRIDAY_GOOGLE, dove = u => FINTO ? u.replace(/^https:\/\//, FINTO + '/') : u, A = 'https://www.googleapis.com/auth/';
export const SERVIZI = {
  posta: ['Gmail', [A + 'gmail.modify']], calendario: ['Calendar', [A + 'calendar']], drive: [Tr('Drive, Documenti, Fogli, Presentazioni e Moduli'), [A + 'drive']],
  attivita: ['Tasks', [A + 'tasks']], contatti: [Tr('Contatti'), [A + 'contacts', A + 'contacts.other.readonly']], youtube: ['YouTube', [A + 'youtube.readonly']],
};
export const API = ['gmail', 'calendar-json', 'drive', 'docs', 'sheets', 'slides', 'forms', 'tasks', 'people', 'youtube'].map(x => x + '.googleapis.com');
export const PAGINE = { chiave: 'https://console.cloud.google.com/auth/overview/personal?apis=ws&clientType=desktop&isAgent=true', servizi: `https://console.cloud.google.com/flows/enableapi?apiid=${API.join(',')}`, permessi: 'https://myaccount.google.com/connections' };
const caso = n => crypto.randomBytes(n).toString('base64url'), gettoni = new Map(), guasti = new Map(); let attesa = null, ultimo = null;
const conto = x => cfg.google.conti.find(c => c.id === x), servizi = c => Object.keys(SERVIZI).filter(k => SERVIZI[k][1].some(a => c.ambiti.includes(a)));
export const conti = s => cfg.google.conti.filter(c => !s || servizi(c).includes(s)), ha = s => conti(s).length > 0;
/** Quale account: quello nominato, o il primo. Con più di uno ogni elenco dice da dove viene. */
export function scegli(nome, s) {
  const l = conti(s); if (!l.length) throw new Error(cfg.google.conti.length ? Tr`Nel collegamento a Google manca il permesso per ${SERVIZI[s][0]}: si aggiunge in Impostazioni → Google` : Tr('Google non è collegato: si collega in Impostazioni → Google')); if (!nome) return l[0];
  const n = String(nome).toLowerCase().trim(), v = l.filter(c => c.email.toLowerCase() === n || c.email.toLowerCase().includes(n) || (c.nome || '').toLowerCase().includes(n)); if (v.length === 1) return v[0]; throw new Error(Tr`Quale account? Ci sono: ${l.map(c => c.email).join(', ')}`);
}
export const stato = () => ({ conti: cfg.google.conti.map(c => ({ id: c.id, email: c.email, nome: c.nome || '', servizi: servizi(c).map(k => SERVIZI[k][0]), mancano: Object.keys(SERVIZI).filter(k => !servizi(c).includes(k)).map(k => SERVIZI[k][0]), errore: c.scaduto ? Tr('Google chiede di accedere di nuovo') : guasti.get(c.id) || null })), invio: cfg.google.invio, inCasa: cfg.google.inCasa, attesa: attesa ? { url: attesa.url } : null, esito: ultimo, pagine: PAGINE });
const cambiato = () => emetti('google', { google: stato() });

/** Il file che dà Google, o i due valori copiati a mano. */
export function chiave(d) {
  let cliente = String(d.cliente || '').trim(), segreto = String(d.segreto || '').trim(); if (d.file) { let j; try { j = JSON.parse(d.file); } catch { throw new Error(Tr('Questo file non è quello di Google: serve il .json scaricato con "Scarica JSON"')); } if (j.web) throw new Error(Tr('Questa chiave è per un sito web: creane una di tipo "App desktop"')); const x = j.installed; if (!x?.client_id) throw new Error(Tr('Questo file non è quello di Google: serve il .json scaricato con "Scarica JSON"')); cliente = x.client_id; segreto = x.client_secret || ''; }
  if (!/^[\w.-]{6,200}\.apps\.googleusercontent\.com$/.test(cliente)) throw new Error(Tr('L\'ID client finisce con .apps.googleusercontent.com: copialo per intero')); if (segreto && !/^[\w-]{10,200}$/.test(segreto)) throw new Error(Tr('Il segreto del client non è scritto bene: copialo di nuovo')); return { cliente, segreto };
}
const finisci = () => { if (!attesa) return; clearTimeout(attesa.scade); attesa.srv?.close(); attesa.srv?.closeAllConnections?.(); attesa = null; };
/** Apre l'attesa e dà l'indirizzo della pagina di Google. La risposta torna su questo PC, a una porta che esiste solo per questi minuti. */
export async function collega(d = {}) {
  const v = d.id && conto(d.id), k = d.cliente || d.file ? chiave(d) : v || cfg.google.conti[0]; if (!k) throw new Error(Tr('Prima serve la chiave di Google')); finisci(); ultimo = null;
  const stato = caso(24), verifica = caso(48), ambiti = ['openid', 'email', 'profile', ...Object.values(SERVIZI).flatMap(x => x[1])];
  const srv = http.createServer(async (q, r) => {
    const u = new URL(q.url, 'http://127.0.0.1'); r.setHeader('content-type', 'text/html; charset=utf-8'); r.setHeader('cache-control', 'no-store'); r.setHeader('content-security-policy', "default-src 'none'; style-src 'unsafe-inline'"); if (u.pathname !== '/' || !u.searchParams.has('state')) { r.statusCode = 404; return r.end(); }
    const e = await arrivato(u.searchParams).then(c => [Tr`Collegato: ${c.email}`, Tr('Puoi chiudere questa pagina e tornare da Friday.')], e => [Tr('Non collegato'), e.message]), x = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
    r.end(`<!doctype html><meta charset="utf-8"><title>OpenFriday</title><body style="margin:0;display:grid;place-content:center;min-height:100vh;background:#0b0d10;color:#e6e9ee;font:16px system-ui;text-align:center"><h1 style="font-weight:600">${x(e[0])}</h1><p>${x(e[1])}</p>`);
  });
  await new Promise((ok, no) => { srv.once('error', no); srv.listen(0, '127.0.0.1', ok); }); srv.unref(); const ritorno = `http://127.0.0.1:${srv.address().port}`;
  const url = dove('https://accounts.google.com/o/oauth2/v2/auth') + '?' + new URLSearchParams({ client_id: k.cliente, redirect_uri: ritorno, response_type: 'code', scope: ambiti.join(' '), state: stato, code_challenge: crypto.createHash('sha256').update(verifica).digest('base64url'), code_challenge_method: 'S256', access_type: 'offline', prompt: 'consent', ...(v ? { login_hint: v.email } : {}) });
  attesa = { srv, stato, verifica, ritorno, url, cliente: k.cliente, segreto: k.segreto, scade: setTimeout(() => { finisci(); ultimo = { bene: false, testo: Tr('Il tempo per accedere è finito: riprova') }; cambiato(); }, 15 * 60e3) }; attesa.scade.unref?.(); cambiato(); return { url };
}
export function rinuncia() { finisci(); ultimo = null; cambiato(); return stato(); }
/** Dal telefono la pagina finale non si apre, perché l'indirizzo è di questo PC: basta incollarlo qui. */
export function incolla(testo) { if (!attesa) throw new Error(Tr('Prima apri la pagina di Google')); let u; try { u = new URL(String(testo).trim()); } catch { throw new Error(Tr('Incolla l\'indirizzo intero, quello che comincia con http://127.0.0.1')); } if (!u.searchParams.get('state')) throw new Error(Tr('Incolla l\'indirizzo intero, quello che comincia con http://127.0.0.1')); return arrivato(u.searchParams).then(stato); }
async function arrivato(p) {
  const a = attesa, s = p.get('state') || ''; if (!a || s.length !== a.stato.length || !crypto.timingSafeEqual(Buffer.from(s), Buffer.from(a.stato))) throw new Error(Tr('Questa pagina non è più valida: ricomincia da OpenFriday'));
  try {
    if (p.get('error')) throw new Error(p.get('error') === 'access_denied' ? Tr('Hai annullato, o questo account non è quello che ha creato la chiave') : Tr`Google ha risposto: ${p.get('error').slice(0, 80)}`); if (a.usata) throw new Error(Tr('Questa pagina non è più valida: ricomincia da OpenFriday')); a.usata = true;
    const t = await gettone({ grant_type: 'authorization_code', code: p.get('code') || '', redirect_uri: a.ritorno, code_verifier: a.verifica, client_id: a.cliente, ...(a.segreto ? { client_secret: a.segreto } : {}) }); if (!t.refresh_token) throw new Error(Tr('Google non ha dato un accesso duraturo: riprova'));
    const io = await fetch(dove('https://www.googleapis.com/oauth2/v3/userinfo'), { headers: { authorization: `Bearer ${t.access_token}` }, signal: AbortSignal.timeout(20e3) }).then(r => r.json()); if (!io.email) throw new Error(Tr('Google non ha detto quale account è: riprova'));
    const ambiti = String(t.scope || '').split(/\s+/).filter(x => x.startsWith(A)), v = cfg.google.conti.find(c => c.email === io.email), c = v || { id: 'g' + crypto.randomBytes(3).toString('hex') }; Object.assign(c, { email: io.email, nome: io.name || '', cliente: a.cliente, segreto: a.segreto, rinnovo: t.refresh_token, ambiti, scaduto: false }); if (!v) cfg.google.conti.push(c); salva(); gettoni.set(c.id, { t: t.access_token, fino: Date.now() + (t.expires_in - 90) * 1000 }); guasti.delete(c.id);
    ultimo = { bene: true, testo: servizi(c).length ? Tr`Collegato: ${c.email}` : Tr`Collegato ${c.email}, ma senza nessun permesso: ricollega e spunta le caselle` }; return c;
  } catch (e) { ultimo = { bene: false, testo: pulisci(e.message) }; throw e; } finally { setTimeout(() => { if (attesa === a) finisci(); cambiato(); }, 300); }
}
async function gettone(corpo) {
  const r = await fetch(dove('https://oauth2.googleapis.com/token'), { method: 'POST', body: new URLSearchParams(corpo), signal: AbortSignal.timeout(20e3) }).catch(() => { throw new Error(Tr('Google non risponde: controlla la rete')); }), j = await r.json().catch(() => ({})); if (r.ok && j.access_token) return j;
  throw Object.assign(new Error({ invalid_grant: Tr('Google chiede di accedere di nuovo'), invalid_client: Tr('Google non riconosce la chiave: controlla ID client e segreto') }[j.error] || Tr`Google non ha accettato l'accesso (${j.error || r.status})`), { codice: j.error });
}
export async function scollega(id) { const c = conto(id); if (!c) return stato(); await fetch(dove('https://oauth2.googleapis.com/revoke'), { method: 'POST', body: new URLSearchParams({ token: c.rinnovo }), signal: AbortSignal.timeout(8000) }).catch(() => {}); cfg.google.conti = cfg.google.conti.filter(x => x !== c); gettoni.delete(id); guasti.delete(id); salva(); cambiato(); return stato(); }
export function imposta({ invio, inCasa } = {}) { if (['prudente', 'sempre', 'chiedi'].includes(invio)) cfg.google.invio = invio; if (typeof inCasa === 'boolean') cfg.google.inCasa = inCasa; salva(); cambiato(); return stato(); }
export const ferma = finisci;

const inCorso = new Map();
async function valido(c, nuovo) {
  const g = gettoni.get(c.id); if (!nuovo && g && g.fino > Date.now()) return g.t; if (inCorso.has(c.id)) return inCorso.get(c.id);
  const p = gettone({ grant_type: 'refresh_token', refresh_token: c.rinnovo, client_id: c.cliente, ...(c.segreto ? { client_secret: c.segreto } : {}) }).then(t => { gettoni.set(c.id, { t: t.access_token, fino: Date.now() + ((t.expires_in || 3600) - 90) * 1000 }); if (c.scaduto) { c.scaduto = false; salva(); cambiato(); } return t.access_token; }, e => { if (e.codice === 'invalid_grant' && !c.scaduto) { c.scaduto = true; salva(); cambiato(); } throw e.codice === 'invalid_grant' ? new Error(Tr`Google chiede di accedere di nuovo con ${c.email}: Impostazioni → Google → Ricollega`) : e; }).finally(() => inCorso.delete(c.id)); inCorso.set(c.id, p); return p;
}
const dormi = ms => new Promise(r => setTimeout(r, ms));
/** Una richiesta a Google. Si ripete da sola solo se è una lettura, o se Google dice di averla rifiutata senza farla: una mail non parte mai due volte. */
export async function chiama(c, url, { metodo = 'GET', cerca, corpo, dati, tipo, testate, grezzo, segnale, attesa: max = 60e3 } = {}) {
  const u = new URL(url); for (const [k, v] of Object.entries(cerca || {})) if (v !== undefined && v !== null && v !== '') for (const x of Array.isArray(v) ? v : [v]) u.searchParams.append(k, x); let rifatto = false;
  for (let n = 0; ; n++) {
    const t = await valido(c, rifatto && n === 1), sg = AbortSignal.timeout(max), r = await fetch(dove(u.href), { method: metodo, headers: { authorization: `Bearer ${t}`, ...testate, ...(corpo ? { 'content-type': 'application/json' } : tipo ? { 'content-type': tipo } : {}) }, body: corpo ? JSON.stringify(corpo) : dati, signal: segnale ? AbortSignal.any([segnale, sg]) : sg }).catch(e => { if (segnale?.aborted) throw segnale.reason; if (metodo === 'GET' && n < 2) return null; throw new Error(Tr('Google non risponde: controlla la rete')); });
    if (!r) { await dormi(400 * 2 ** n); continue; } if (r.ok) { if (guasti.delete(c.id)) cambiato(); return grezzo ? r : r.status === 204 ? {} : r.json().catch(() => ({})); }
    const j = await r.json().catch(() => ({})), e = j.error || {}, perche = [...(e.errors || []).map(x => x.reason), ...(e.details || []).map(x => x.reason)].filter(Boolean).join(' ');
    if (r.status === 401 && !rifatto) { rifatto = true; gettoni.delete(c.id); if (n > 0) n = 0; continue; }
    const piano = r.status === 429 || /rateLimitExceeded|userRateLimitExceeded|RATE_LIMIT_EXCEEDED/.test(perche); if ((piano || r.status >= 500 && metodo === 'GET') && n < 3) { await dormi((+process.env.OPENFRIDAY_FRETTA || 700) * 2 ** n + Math.random() * 100); continue; }
    if (/SERVICE_DISABLED|accessNotConfigured/.test(perche)) { const l = e.details?.find(x => x.metadata?.activationUrl)?.metadata.activationUrl || PAGINE.servizi, m = Tr`Su Google manca un servizio da attivare: ${e.details?.find(x => x.metadata?.serviceTitle)?.metadata.serviceTitle || u.hostname}. Si attiva qui: ${l}`; guasti.set(c.id, m); cambiato(); throw new Error(m); }
    if (/insufficientPermissions|ACCESS_TOKEN_SCOPE_INSUFFICIENT/.test(perche)) throw new Error(Tr('A questo collegamento manca un permesso: Impostazioni → Google → Ricollega, e lascia spuntate tutte le caselle'));
    if (r.status === 404) throw new Error(Tr('Google non lo trova: forse è stato cancellato')); throw Object.assign(new Error(Tr`Google ha rifiutato: ${String(e.message || r.status).slice(0, 300)}`), { stato: r.status });
  }
}

/** I codici di Google sono lunghi e un modello li sbaglia: ognuno riceve una sigla breve, come M12. */
const sigle = new Map(), inverse = new Map(), conta = {};
export function sigla(tipo, c, id, extra = {}) { const k = `${tipo}|${c.id}|${id}`; let s = sigle.get(k); if (!s) { s = tipo + (conta[tipo] = (conta[tipo] || 0) + 1); sigle.set(k, s); if (sigle.size > 6000) { const [v, x] = sigle.entries().next().value; sigle.delete(v); inverse.delete(x); } } inverse.set(s, { ...inverse.get(s), ...extra, conto: c, id }); return s; }
export function trova(tipo, s, che) { const x = inverse.get(String(s || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '')); if (!x || !String(s).trim().toUpperCase().includes(tipo)) throw new Error(Tr`Non conosco "${s}": cerca prima ${che} e usa la sigla dell'elenco, come ${tipo}1`); if (!cfg.google.conti.includes(x.conto)) throw new Error(Tr('Quell\'account non è più collegato')); return x; }
