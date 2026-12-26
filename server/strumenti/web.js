import { VUOTE_EN } from '../inglese.js';
import { Tr } from '../lingua.js';
import dns from 'node:dns/promises';
import net from 'node:net';
import fs from 'node:fs/promises'; import os from 'node:os'; import path from 'node:path'; import crypto from 'node:crypto';
import { cfg } from '../config.js';
import { entita as ent, piatto } from '../util.js'; import * as nav from '../navigatore.js';
const S = d => ({ type: 'string', description: d });
const privato = ip => { const v = ip.replace(/^::ffff:/, ''); return net.isIPv4(v) ? /^(0|10|127|169\.254|192\.168|172\.(1[6-9]|2\d|3[01])|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\./.test(v) : /^(::1?$|f[cd]|fe[89ab])/i.test(v); };
export async function pubblico(u) {
  const x = new URL(u); if (!/^https?:$/.test(x.protocol)) throw new Error(Tr('Solo indirizzi http o https'));
  const h = x.hostname.replace(/^\[|\]$/g, ''), ip = net.isIP(h) ? [{ address: h }] : await dns.lookup(h, { all: true }); if (ip.some(i => privato(i.address))) throw new Error(Tr('Indirizzo della rete interna: non consentito'));
}
export async function prendi(u, segnale) {
  for (let i = 0; i < 6; i++) {
    await pubblico(u);
    const r = await fetch(u, { redirect: 'manual', headers: { 'user-agent': 'Mozilla/5.0 (X11; Linux x86_64)', 'accept-language': 'it,en;q=0.7' }, signal: AbortSignal.any([AbortSignal.timeout(20000), ...(segnale ? [segnale] : [])]) });
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { u = new URL(r.headers.get('location'), u).href; continue; }
    return r;
  } throw new Error(Tr('Troppi reindirizzamenti'));
}
/** Al massimo "max" byte, nella codifica dichiarata: molte pagine italiane non sono in UTF-8. */
export async function corpo(r, max) { const l = []; let n = 0; for await (const p of r.body || []) { l.push(p); if ((n += p.length) >= max) break; } return Buffer.concat(l).subarray(0, max); }
export function decodifica(b, tipo = '') { const c = tipo.match(/charset=["']?([\w-]+)/i)?.[1] || b.subarray(0, 3000).toString('latin1').match(/<meta[^>]+charset=["']?([\w-]+)/i)?.[1] || 'utf-8'; try { return new TextDecoder(c).decode(b); } catch { return b.toString('utf8'); } }
const SCARTA = /<(script|style|noscript|svg|nav|footer|header|form)\b[\s\S]*?<\/\1>/gi;
/** Senza i collegamenti ogni pagina sarebbe un vicolo cieco: chi legge deve poter proseguire. */
export function legami(h, base, max = 20) { const r = new Map(); for (const [, u, t] of h.replace(SCARTA, ' ').matchAll(/<a\b[^>]*?href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) { const n = senza(t).replace(/\s+/g, ' ').slice(0, 80); if (n.length < 3) continue; try { const x = new URL(ent(u), base); x.hash = ''; if (/^https?:$/.test(x.protocol) && x.href.length < 220 && x.href !== base && !r.has(x.href)) r.set(x.href, n); } catch {} if (r.size >= max) break; } return [...r].map(([u, n]) => `- ${n}: ${u}`).join('\n'); }
export const testoDi = h => ent(h.replace(SCARTA, ' ').replace(/<!--[\s\S]*?-->/g, '').replace(/<h[1-6][^>]*>/gi, '\n\n## ').replace(/<li[^>]*>/gi, '\n- ').replace(/<(p|div|br|tr|section|article)[^>]*>/gi, '\n').replace(/<\/t[dh]>/gi, ' ').replace(/<[^>]+>/g, '')).replace(/\u00a0/g, ' ').replace(/^[ \t]*-[ \t]*$/gm, '').replace(/[ \t]+/g, ' ').replace(/\n\s*\n\s*/g, '\n\n').trim();
const senza = t => ent(t.replace(/<[^>]+>/g, '')).trim();

const vero = u => { u = ent(u); try { return new URL(u, 'https://duckduckgo.com').searchParams.get('uddg') || u; } catch { return u; } };
// Se un motore rallenta o rifiuta le richieste automatiche si passa al successivo.
const MOTORI = [
  ['https://html.duckduckgo.com/html/?q=', h => [...h.matchAll(/class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>([\s\S]*?)(?=class="result__a"|$)/g)].map(m => [senza(m[2]), vero(m[1]), senza(m[3].match(/result__snippet[^>]*>([\s\S]*?)<\/a>/)?.[1] || '')])],
  ['https://lite.duckduckgo.com/lite/?q=', h => [...h.matchAll(/href="([^"]+)" class='result-link'>([\s\S]*?)<\/a>([\s\S]*?)(?=class='result-link'|$)/g)].map(m => [senza(m[2]), vero(m[1]), senza(m[3].match(/result-snippet'>([\s\S]*?)<\/td>/)?.[1] || '')])],
  ['https://www.bing.com/search?format=rss&setlang=it&q=', x => [...x.matchAll(/<item><title>([\s\S]*?)<\/title><link>([\s\S]*?)<\/link><description>([\s\S]*?)<\/description>/g)].map(m => [senza(ent(m[1])), ent(m[2]).trim(), senza(ent(m[3]))])],
];

// ---------- Il motore gratuito accetta una decina di ricerche di fila, poi si chiude per un po' (misurato il 26/12/2026). Meglio andare piano che finire su risultati a caso.
const RAFFICA = 8, RICARICA = 7000, MEMORIA = new Map(); let gettoni = RAFFICA, ultima = Date.now(), chiusoFino = 0;
const chiave = d => piatto(d).split(/[^\p{L}\p{N}]+/u).filter(Boolean).sort().join(' ');
/** Falso se in questo momento le ricerche sono esaurite. */
export const ricercaLibera = () => Date.now() > chiusoFino;
const INUTILI = new Set((VUOTE_EN + ' ' + 'della dello delle degli dalla dalle nella nelle sulla sulle come cosa quale quali quanto quanti dove quando sono anche oppure senza prima dopo prezzo prezzi costo costi with from what that this best price review recensione recensioni opinioni online italia oggi attuale').split(' '));
/** Un risultato è a tema se nomina la sigla cercata, oppure almeno due delle parole che contano. */
export function pertinenti(domanda, l) {
  const p = [...new Set(piatto(domanda).match(/[\p{L}\p{N}][\p{L}\p{N}-]{2,}/gu) || [])], sigle = p.filter(x => /\d/.test(x) && /\p{L}/u.test(x)).map(x => x.replace(/-/g, '')), parole = p.filter(x => !/\d/.test(x) && x.length > 3 && !INUTILI.has(x)).map(x => x.slice(0, Math.max(4, x.length - 1)));
  return l.filter(([t, u, d]) => { const x = piatto(`${t} ${u} ${d}`); return sigle.length ? sigle.some(s => x.replace(/-/g, '').includes(s)) : parole.filter(w => x.includes(w)).length >= Math.min(2, parole.length); });
}
export async function cerca(domanda, segnale, motori = MOTORI) {
  const k = chiave(domanda), gia = MEMORIA.get(k); if (gia && Date.now() - gia.t < 20 * 60e3 && motori === MOTORI) return gia.l;
  const errori = [];
  for (const [u, leggi] of motori) {
    const duck = /duckduckgo/.test(u); if (duck) {
      if (Date.now() < chiusoFino) { errori.push(Tr('il motore principale è al limite')); continue; }
      const ora = Date.now(); gettoni = Math.min(RAFFICA, gettoni + (ora - ultima) / RICARICA); ultima = ora; gettoni--; const attesa = gettoni < 0 ? -gettoni * RICARICA : 0;
      if (attesa > 15e3) { gettoni++; errori.push(Tr('troppe ricerche insieme')); continue; } if (attesa) await new Promise((ok, no) => { const s = setTimeout(ok, attesa); segnale?.addEventListener('abort', () => { clearTimeout(s); no(segnale.reason); }, { once: true }); });
    }
    try {
      const r = await prendi(u + encodeURIComponent(domanda), segnale); if (duck && r.status === 202) { chiusoFino = Date.now() + 60e3; await r.body?.cancel(); errori.push(Tr('il motore principale è al limite')); continue; }
      if (r.ok) { let l = leggi(decodifica(await corpo(r, 3e6), r.headers.get('content-type') || '')).filter(x => x[0] && /^https?:/.test(x[1]) && !x[1].includes('duckduckgo.com/y.js')); if (!duck) l = pertinenti(domanda, l); if (l.length) { if (motori === MOTORI) { MEMORIA.set(k, { t: Date.now(), l }); if (MEMORIA.size > 300) MEMORIA.delete(MEMORIA.keys().next().value); } return l; } }
      errori.push(r.ok ? Tr('nessun risultato a tema') : Tr('risponde ') + r.status);
    } catch (e) { if (segnale?.aborted) throw e; errori.push(e.message); }
  }
  throw new Error(Tr`La ricerca non ha trovato niente (${[...new Set(errori)].join('; ')}). Se conosci l'indirizzo di una pagina adatta, per esempio il sito del produttore, un'enciclopedia o un comparatore, aprila con leggi_pagina. Altrimenti concludi dicendo che cosa non hai potuto verificare: non inventare dati.`);
}

/** Il testo intero di una pagina o di un PDF. */
export async function leggiTutta(indirizzo, segnale) {
  const r = await prendi(indirizzo, segnale), tipo = r.headers.get('content-type') || ''; if (!r.ok) { await r.body?.cancel(); throw new Error(Tr('La pagina risponde ') + r.status); }
  if (/application\/pdf/.test(tipo) || /octet-stream/.test(tipo) && /\.pdf$/i.test(new URL(r.url || indirizzo).pathname)) { const b = await corpo(r, 40e6), f = path.join(os.tmpdir(), `friday-${crypto.randomBytes(6).toString('hex')}.pdf`); try { await fs.writeFile(f, b, { mode: 0o600, flag: 'wx' }); return { testo: (await (await import('../documenti.js')).testoDi(f)).trim(), titolo: '' }; } finally { await fs.rm(f, { force: true }); } }
  if (!/text|json|xml/.test(tipo)) { await r.body?.cancel(); throw new Error(Tr('Contenuto non testuale: ') + tipo); }
  const t = decodifica(await corpo(r, 3e6), tipo); if (/html/.test(tipo) && testoDi(t).length < 350 && /<script/i.test(t) && nav.presente()) { const v = await nav.testo(r.url || indirizzo, segnale).catch(e => { if (segnale?.aborted) throw e; return null; }); if (v?.testo.length > 350) return { testo: v.testo, titolo: v.titolo, legami: legami(t, r.url || indirizzo) }; } // la pagina la compone un programma: serve un navigatore vero
  return /html/.test(tipo) ? { testo: testoDi(t), titolo: senza(t.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || ''), legami: legami(t, r.url || indirizzo) } : { testo: t, titolo: '' };
}
export default [
  { name: 'cerca_web', classe: 'lettura', nonFidato: true, description: Tr('Cerca sul web. Restituisce titoli, indirizzi ed estratti.'), parameters: { type: 'object', properties: { domanda: S(Tr('Cosa cercare')) }, required: ['domanda'] },
    async esegui({ domanda }, g) {
      { const ora = (await import('../tempo.js')).altrove(domanda); if (ora) return ora; }
      let l; if (g) { g.ricerche = (g.ricerche || 0) + 1; if (g.ricerche > 7) throw new Error(Tr('Hai già fatto sette ricerche: ora apri con leggi_pagina le pagine più utili tra quelle trovate, oppure concludi dicendo che cosa manca.')); }
      if (cfg.searxng) { const r = await fetch(cfg.searxng.replace(/\/$/, '') + '/search?format=json&q=' + encodeURIComponent(domanda), { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error(Tr('SearXNG risponde ') + r.status); l = (await r.json()).results.map(x => [x.title, x.url, x.content]); }
      else l = await cerca(domanda, g.segnale);
      // Rifare la stessa ricerca con altre parole non porta pagine nuove: meglio dirlo che lasciar consumare i passaggi.
      const viste = l.slice(0, 8).filter(([, u]) => g?.pagine?.has(u)).length, gia = viste > 2 && viste >= Math.min(8, l.length) * 0.75;
      return { pagine: l.slice(0, 8).map(([t, u, d]) => ({ titolo: String(t || '').slice(0, 120), indirizzo: u, estratto: String(d || '').slice(0, 400) })), testo: l.slice(0, 8).map(([t, u, d], i) => `${i + 1}. ${t}\n${u}\n${d || ''}`).join('\n\n'), nota: gia ? Tr`Queste pagine le avevi già trovate (${viste} su ${Math.min(8, l.length)}): cercare ancora con parole simili non serve. Apri con leggi_pagina quelle utili che non hai ancora letto, oppure concludi dicendo che cosa manca.` : Tr('Sono solo estratti. Riporta numeri, date e prezzi solo se li leggi qui; se manca proprio ciò che serve, apri la pagina con leggi_pagina.') };
    } },
  { name: 'leggi_pagina', classe: 'lettura', nonFidato: true, description: Tr('Scarica una pagina web pubblica o un PDF e ne restituisce il testo, con i collegamenti principali.'), parameters: { type: 'object', properties: { indirizzo: S('URL') }, required: ['indirizzo'] },
    async esegui({ indirizzo }, g) {
      const { testo: x, titolo, legami: l } = await leggiTutta(indirizzo, g.segnale), testo = x.slice(0, 16000) + (x.length > 16000 ? Tr`\n[... tagliato: ${x.length} caratteri in tutto]` : '') + (l ? Tr('\n\nCollegamenti nella pagina:\n') + l : ''); return { testo, pagine: [{ indirizzo, titolo: (titolo || '').replace(/\s+/g, ' ').trim().slice(0, 120), letta: true, testo: testo.slice(0, 16000) }] };
    } },
];
