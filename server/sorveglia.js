// Pagine web, misure del PC e programmi tenuti d'occhio dal codice. Nessun modello lavora finché non c'è qualcosa da dire.
import { Tr, LOC } from './lingua.js';
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { db } from './db.js'; import { pulisci } from './config.js'; import { entita, piatto } from './util.js'; import { prendi, corpo, decodifica, testoDi } from './strumenti/web.js'; import { sistema } from './sistema.js';
db.exec('CREATE TABLE IF NOT EXISTS sorveglianza(id INTEGER PRIMARY KEY, stato TEXT NOT NULL)');
const leggi = id => { try { return JSON.parse(db.prepare('SELECT stato FROM sorveglianza WHERE id=?').get(id)?.stato || '{}'); } catch { return {}; } }, scrivi = (id, s) => db.prepare('INSERT INTO sorveglianza(id,stato) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET stato=excluded.stato').run(id, JSON.stringify(s));
export const scorda = id => db.prepare('DELETE FROM sorveglianza WHERE id=?').run(id);
export const TIPI = ['pagina', 'pc', 'processo'], QUANDO = ['cambia', 'contiene', 'manca', 'sotto', 'sopra', 'cade'];
export const MISURE = { disco: [Tr('lo spazio libero sul disco scende sotto'), 'GB'], cpu: [Tr('il processore supera'), '%'], ram: [Tr('la memoria supera'), '%'], gpu: [Tr('la scheda video supera'), '%'], vram: [Tr('la memoria video supera'), '%'], gradi: [Tr('la scheda video supera'), '°C'] };
const num = n => Number(n).toLocaleString(LOC, { maximumFractionDigits: 2 }), dominio = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };

/* ---------- convalida e descrizione ---------- */
export function valida(e) {
  const volta = e.unaVolta ? { unaVolta: true } : {};
  if (e.tipo === 'processo') { const app = String(e.app || '').trim().slice(0, 80); if (app.length < 2) throw new Error(Tr('Quale programma?')); return { tipo: 'processo', app, ...volta }; }
  if (e.tipo === 'pc') { const m = MISURE[e.misura]; if (!m) throw new Error(Tr('Misura non valida: ') + Object.keys(MISURE).join(', ')); const s = Number(e.soglia); if (!(s > 0) || (m[1] === '%' && s >= 100) || s > 1e5) throw new Error(Tr`Soglia non valida: serve un numero in ${m[1]}`); return { tipo: 'pc', misura: e.misura, soglia: s, minuti: Math.min(120, Math.max(0, Math.round(Number(e.minuti ?? 2)) || 0)), ...volta }; }
  let u = String(e.url || '').trim(); if (u && !/^https?:\/\//i.test(u)) u = 'https://' + u; try { const x = new URL(u); if (!/^https?:$/.test(x.protocol) || !x.hostname.includes('.')) throw 0; if (x.username || x.password) throw 1; u = x.href; } catch (k) { throw new Error(k === 1 ? Tr('Un indirizzo con la password dentro non si può sorvegliare') : Tr('Quale pagina? Serve un indirizzo completo')); }
  const q = QUANDO.includes(e.quando) ? e.quando : 'cambia', testo = String(e.testo || '').trim().slice(0, 160), valore = numero(String(e.valore ?? '')); if (['contiene', 'manca'].includes(q) && !testo) throw new Error(Tr('Quale testo devo cercare nella pagina?')); if (['sotto', 'sopra'].includes(q) && !(valore >= 0)) throw new Error(Tr('Sotto o sopra quale numero?'));
  return { tipo: 'pagina', url: u, quando: q, ...(testo && q !== 'cade' ? { testo } : {}), ...(['sotto', 'sopra'].includes(q) ? { valore } : {}), ogni: Math.min(10080, Math.max(10, Math.round(Number(e.ogni) || 60))), ...volta };
}
export const descrivi = e => e.tipo === 'processo' ? Tr`Finisce ${e.app}` : e.tipo === 'pc' ? `${MISURE[e.misura][0][0].toUpperCase() + MISURE[e.misura][0].slice(1)} ${num(e.soglia)} ${MISURE[e.misura][1]}${e.minuti && e.misura !== 'disco' ? Tr` per ${e.minuti === 1 ? Tr('un minuto') : e.minuti + Tr(' minuti')}` : ''}`
  : { cambia: Tr`Novità su ${dominio(e.url)}${e.testo ? Tr` che parlano di "${e.testo}"` : ''}`, contiene: Tr`Su ${dominio(e.url)} compare "${e.testo}"`, manca: Tr`Da ${dominio(e.url)} sparisce "${e.testo}"`, sotto: Tr`Su ${dominio(e.url)} ${e.testo ? `"${e.testo}"` : Tr('il prezzo')} scende sotto ${num(e.valore)}`, sopra: Tr`Su ${dominio(e.url)} ${e.testo ? `"${e.testo}"` : Tr('il prezzo')} supera ${num(e.valore)}`, cade: Tr`${dominio(e.url)} non risponde` }[e.quando];

/* ---------- lettura delle pagine ---------- */
/** "1.299,90", "1,299.90", "1 299" e "12.5" diventano numeri. */
export function numero(s) {
  s = String(s).replace(/[\s\u00a0\u202f']/g, '').match(/-?\d[\d.,]*/)?.[0].replace(/[.,]+$/, ''); if (!s) return NaN; const v = s.lastIndexOf(','), p = s.lastIndexOf('.');
  if (v >= 0 && p >= 0) return Number(v > p ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '')); const c = v >= 0 ? ',' : p >= 0 ? '.' : ''; if (!c) return Number(s); const g = s.split(c); return Number(g.length > 2 || (g[1].length === 3 && g[0].length <= 3 && g[0] !== '0') ? g.join('') : g.join('.'));
}
const CIFRA = String.raw`\d{1,3}(?:[.\u00a0\u202f ']\d{3})+(?:,\d{1,2})?|\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:[.,]\d+)?`, VALUTA = new RegExp(String.raw`(?:€|EUR|\$|£|USD|GBP)\s*(${CIFRA})|(${CIFRA})\s*(?:€|EUR\b|\$|£|USD\b|GBP\b)`, 'i');
/** Il numero vicino al testo dato; senza testo, il prezzo che la pagina dichiara ai motori di ricerca, poi il primo con una valuta. */
export function trovaNumero(pagina, testo) {
  if (testo) { const t = piatto(pagina.testo), i = t.indexOf(piatto(testo)); if (i < 0 || t.length !== pagina.testo.length) { const r = i < 0 ? null : t.slice(i); if (!r) return null; const v = r.slice(testo.length, testo.length + 300), m = v.match(VALUTA) || v.match(new RegExp(CIFRA)); return m ? numero(m[1] || m[2] || m[0]) : null; } const v = pagina.testo.slice(i + testo.length, i + testo.length + 300), m = v.match(VALUTA) || v.match(new RegExp(CIFRA)); return m ? numero(m[1] || m[2] || m[0]) : null; }
  const h = pagina.html || '', d = h.match(/"(?:price|lowPrice)"\s*:\s*"?([\d.,]+)/)?.[1] || h.match(/<meta[^>]+(?:property|itemprop|name)=["'](?:product:price:amount|og:price:amount|price)["'][^>]*content=["']([\d.,\s]+)["']/i)?.[1] || h.match(/itemprop=["']price["'][^>]*content=["']([\d.,\s]+)["']/i)?.[1]; if (d) return /^\d+\.\d+$/.test(d) ? Number(d) : numero(d);
  const m = pagina.testo.match(VALUTA); return m ? numero(m[1] || m[2]) : null;
}
const feed = x => [...x.matchAll(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi)].slice(0, 80).map(([b]) => { const t = entita(b.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/<!\[CDATA\[|\]\]>/g, '') || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(), l = entita(b.match(/<link[^>]*href=["']([^"']+)/i)?.[1] || b.match(/<link[^>]*>([\s\S]*?)<\/link>/i)?.[1] || '').trim(); return t && { t, l }; }).filter(Boolean);
async function scarica(u, segnale) { const r = await prendi(u, segnale); if (!r.ok) { await r.body?.cancel(); throw new Error(Tr('la pagina risponde ') + r.status); } const tipo = r.headers.get('content-type') || ''; if (!/text|json|xml/.test(tipo)) { await r.body?.cancel(); throw new Error(Tr('non è una pagina di testo')); } return { x: decodifica(await corpo(r, 3e6), tipo), url: r.url || u }; }
export async function leggiPagina(u, { novita = false } = {}, segnale) {
  let { x, url } = await scarica(u, segnale); const eFeed = t => /<(rss|feed|rdf:RDF)[\s>]/i.test(t.slice(0, 2000)); const titolo = entita(x.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '').replace(/<[^>]+>|\s+/g, ' ').trim().slice(0, 120);
  // Blog, notiziari e canali dichiarano un elenco delle uscite: è molto più preciso che confrontare la pagina.
  if (novita && !eFeed(x) && (new URL(url).pathname.length < 2 || /\/(blog|news|notizie|releases|tags|commits|channel|@[^/]+)/i.test(new URL(url).pathname))) { const l = [...x.matchAll(/<link\b[^>]*application\/(?:rss|atom)\+xml[^>]*>/gi)].map(m => entita(m[0].match(/href=["']([^"']+)/i)?.[1] || '')).filter(h => h && !/comment/i.test(h))[0]; if (l) try { const f = await scarica(new URL(l, url).href, segnale); if (eFeed(f.x) && feed(f.x).length) x = f.x; } catch {} }
  if (eFeed(x)) { const l = feed(x); return { titolo, feed: true, righe: l.map(v => v.t), legami: Object.fromEntries(l.map(v => [v.t, v.l])), testo: l.map(v => v.t).join('\n'), html: '' }; }
  const testo = testoDi(x); return { titolo, testo, html: x, righe: testo.split('\n').map(r => r.replace(/^[#\-\s]+/, '').replace(/\s+/g, ' ').trim()).filter(r => r.length >= 12 && (r.match(/\p{L}/gu) || []).length >= 6) };
}
// Orari, "3 minuti fa" e contatori cambiano a ogni visita: non sono novità.
const impronta = r => crypto.createHash('md5').update(piatto(r).replace(/\b\d{1,2}[:.]\d{2}(?:[:.]\d{2})?\b|\b(?:\d+|un[oa']?)\s*(?:second|minut|or[ae]|giorn|settiman|mes|hour|min|day|week|month)\w*( fa| ago)?/g, '').replace(/\b\d[\d.,]*\s*(?:visualizzazion|view|like|comment|utent|lettor|person|user)\w*/g, '').replace(/\s+/g, ' ').trim()).digest('base64').slice(0, 12);

/** Un controllo: dice se scattare, con che cosa, e lo stato da ricordare. */
export async function controllaPagina(e, s = {}, segnale) {
  let p; try { p = await leggiPagina(e.url, { novita: e.quando === 'cambia' }, segnale); } catch (x) { const errori = (s.errori || 0) + 1, n = { ...s, errori, errore: pulisci([x.code, x.cause?.code].some(c => /ENOTFOUND|EAI_AGAIN/.test(c)) ? Tr('indirizzo inesistente o rete assente') : x.name === 'TimeoutError' ? Tr('non risponde') : x.cause?.message || x.message).slice(0, 160) }; if (e.quando !== 'cade') return { stato: n, errore: n.errore }; const vero = errori >= 2; return { stato: { ...n, vero }, scatta: vero && !s.vero && `${dominio(e.url)}: ${n.errore}`, ora: n.errore }; }
  const base = { ...s, errori: 0, errore: undefined, titolo: p.titolo };
  if (e.quando === 'cade') return { stato: { ...base, vero: false }, ora: 'risponde' };
  if (e.quando === 'cambia') { const q = piatto(e.testo || ''), l = [...new Set(p.righe)].filter(r => !q || piatto(r).includes(q)), noti = new Set(s.noti || []), nuove = l.filter(r => !noti.has(impronta(r))); for (const r of l) { const i = impronta(r); noti.delete(i); noti.add(i); } const prima = !s.noti; return { stato: { ...base, noti: [...noti].slice(-4000) }, scatta: !prima && nuove.length > 0 && nuove.slice(0, 12).map(r => r.slice(0, 300) + (p.legami?.[r] ? ` ${p.legami[r]}` : '')).join('\n'), ora: p.feed ? Tr`seguo ${l.length} pubblicazioni; l'ultima è "${(l[0] || '').slice(0, 100)}"` : Tr`la pagina ha ${l.length} righe${q ? Tr(' che ne parlano') : ''}` }; }
  if (e.quando === 'contiene' || e.quando === 'manca') { const c = piatto(p.testo).includes(piatto(e.testo)), vero = c === (e.quando === 'contiene'); return { stato: { ...base, vero }, scatta: vero && !s.vero && (c ? Tr`"${e.testo}" adesso c'è` : Tr`"${e.testo}" non c'è più`), ora: c ? Tr`"${e.testo}" c'è` : Tr`"${e.testo}" non c'è` }; }
  const v = trovaNumero(p, e.testo); if (v === null || Number.isNaN(v)) return { stato: { ...base, errori: (s.errori || 0) + 1, errore: e.testo ? Tr`non trovo un numero vicino a "${e.testo}"` : Tr('non trovo un prezzo nella pagina') }, errore: e.testo ? Tr`non trovo un numero vicino a "${e.testo}"` : Tr('non trovo un prezzo nella pagina: indica il testo che gli sta davanti') };
  const vero = e.quando === 'sotto' ? v < e.valore : v > e.valore; return { stato: { ...base, vero, valore: v }, scatta: vero && !s.vero && Tr`ora è ${num(v)}${s.valore !== undefined && s.valore !== v ? Tr` (prima ${num(s.valore)})` : ''}`, ora: Tr`ora è ${num(v)}` };
}

/* ---------- misure del PC e programmi ---------- */
export const misura = (m, s) => ({ disco: s.discoLibero / 1e9, cpu: s.cpu, ram: s.ram ? 100 * s.ramUsata / s.ram : null, gpu: s.gpu?.uso, vram: s.gpu ? 100 * s.gpu.vramUsata / s.gpu.vram : null, gradi: s.gpu?.gradi })[m] ?? null;
/** Scatta una volta sola quando la soglia resta superata, e si riarma solo dopo un ritorno deciso. */
export function controllaPc(e, s, v, ora = Date.now()) { if (v === null) return { stato: s }; const giu = e.misura === 'disco', oltre = giu ? v < e.soglia : v > e.soglia, tornato = giu ? v > e.soglia * 1.05 : v < e.soglia * 0.93; if (s.vero) return { stato: tornato ? {} : s }; if (!oltre) return { stato: {} }; const da = s.da || ora; if (ora - da < (giu ? 0 : e.minuti * 60e3)) return { stato: { da } }; return { stato: { vero: true }, scatta: `${{ disco: Tr('Spazio libero'), cpu: Tr('Processore'), ram: Tr('Memoria'), gpu: Tr('Scheda video'), vram: Tr('Memoria video'), gradi: Tr('Scheda video') }[e.misura]}: ${num(Math.round(v * 10) / 10)} ${MISURE[e.misura][1]}` }; }
export function processi(radice = '/proc') { const l = []; for (const d of fs.readdirSync(radice)) if (/^\d+$/.test(d)) try { const c = fs.readFileSync(`${radice}/${d}/comm`, 'utf8').trim(), a = fs.readFileSync(`${radice}/${d}/cmdline`, 'utf8').split('\0'); if (a[0]) l.push(piatto([c, path.basename(a[0]), /^(node|python\d?[\d.]*|bash|sh|ruby|perl|java)$/.test(path.basename(a[0])) ? path.basename(a.slice(1).find(x => x && !x.startsWith('-')) || '') : ''].join(' '))); } catch {} return l; }

/* ---------- il giro ---------- */
/** Il programma si riconosce dal nome del comando: "blender", "ffmpeg", "make". */
export const gira = (app, p) => { const n = piatto(app).trim(), v = [n, n.replace(/\s+/g, '-'), n.replace(/\s+/g, '')]; return p.some(r => v.includes(r) || r.split(' ').some(w => v.some(k => w === k || (k.length > 2 && w.startsWith(k) && !/\p{L}/u.test(w[k.length]))))); };
const visti = new Map(), occupate = new Set(); let giro, rete = 0;
export async function passo(lista, scatta, segna, ora = Date.now()) {
  const l = lista().filter(x => x.attiva && TIPI.includes(x.evento.tipo)); if (!l.length) return;
  const pc = l.filter(x => x.evento.tipo === 'pc'), pr = l.filter(x => x.evento.tipo === 'processo');
  if (pc.length) { const s = await sistema(); for (const x of pc) { const st = leggi(x.id), r = controllaPc(x.evento, st, misura(x.evento.misura, s), ora); if (JSON.stringify(st) !== JSON.stringify(r.stato)) scrivi(x.id, r.stato); if (r.scatta) await scatta(x.id, { trovato: r.scatta }); } }
  if (pr.length) { const p = processi(); for (const x of pr) { const c = gira(x.evento.app, p), prima = visti.get(x.id); visti.set(x.id, c); if (prima && !c) await scatta(x.id, { trovato: Tr`${x.evento.app} ha finito` }); } }
  await Promise.all(l.filter(x => x.evento.tipo === 'pagina' && !occupate.has(x.id)).map(async x => {
    const s = leggi(x.id); if (s.quando && ora - s.quando < x.evento.ogni * 60e3) return; occupate.add(x.id); while (rete >= 3) await new Promise(r => setTimeout(r, 200)); rete++;
    try { const r = await controllaPagina(x.evento, s); if (!lista().some(y => y.id === x.id && JSON.stringify(y.evento) === JSON.stringify(x.evento))) return; const st = { ...r.stato, quando: ora }; if (r.errore && st.errori === 6) segna(x.id, Tr('non riuscita: ') + r.errore, Tr`Da sei controlli non riesco a seguire "${x.nome}": ${r.errore}. Continuo a provare.`); else if (!r.errore && s.errori >= 6) segna(x.id, 'riuscita'); scrivi(x.id, st); if (r.scatta) await scatta(x.id, { trovato: r.scatta, pagina: x.evento.url, titolo: r.stato.titolo }); }
    finally { rete--; occupate.delete(x.id); }
  }));
}
/** La prima lettura si fa subito: se la pagina non si legge è meglio saperlo adesso. */
export async function prova(e) { const r = await controllaPagina(e, {}); if (r.errore) throw new Error(Tr`Non riesco a seguire questa pagina: ${r.errore}`); return r; }
export const primaVolta = (id, r) => scrivi(id, { ...r.stato, vero: false, quando: r.scatta ? 0 : Date.now() });
export const riarma = id => { const s = leggi(id); if (s.vero) scrivi(id, { ...s, vero: false }); };
export const statoDi = id => { const s = leggi(id); return s.quando || s.valore !== undefined ? { quando: s.quando || null, valore: s.valore, errore: s.errore } : null; };
export function avvia(lista, scatta, segna) { ferma(); let gira = false; giro = setInterval(async () => { if (gira) return; gira = true; try { await passo(lista, scatta, segna); } catch (e) { console.error(Tr('sorveglianza:'), pulisci(e.message)); } finally { gira = false; } }, +process.env.OPENFRYDAY_SORVEGLIA || 20e3); giro.unref(); }
export function ferma() { clearInterval(giro); visti.clear(); }
