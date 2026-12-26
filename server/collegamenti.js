// Gli indirizzi delle pagine, dal web alla risposta. Un modello ricopia male una stringa lunga, quindi lavora con codici brevi, [W1]: i collegamenti li rimette il programma.
import { Tr } from './lingua.js';
import { distanza } from './regole.js';

const COLL = String.raw`\[([^\]\n]*)\]\(<?(https?:\/\/(?:[^\s()<>]|\([^\s()<>]*\))+)>?(?:\s+"[^"\n]*")?\)`, NUDO = String.raw`\x60?<?(https?:\/\/(?:[^\s<>()\[\]|"\x60]|\([^\s<>()\[\]|"\x60]*\))+)>?\x60?`;
const legato = new RegExp(COLL, 'g'), nudo = new RegExp(NUDO, 'g'), tutti = new RegExp(`${COLL}|${NUDO}`, 'g');
/** Il codice di programma non si tocca: un indirizzo lì dentro è parte del programma. */
const fuoriCodice = (t, f) => String(t).split(/(```[\s\S]*?```|`[^`\n]+`)/).map((p, i) => i % 2 && !/^`https?:\/\/[^\s`]+`$/.test(p) ? p : f(p)).join('');
/** Il punto che chiude la frase non fa parte dell'indirizzo. */
const netto = u => { const a = u.replace(/[.,;:!?'*]+$/, ''); return [a, u.slice(a.length)]; }, senzaTesto = t => /^\s*$|^https?:/.test(t);
export const sito = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return Tr('pagina'); } };
export const elenca = t => [...String(t).matchAll(tutti)].map(m => m[2] || netto(m[3])[0]);

const norma = u => u.replace(/^https?:\/\/(www\.)?/i, '').replace(/#.*$/, '').replace(/\/+$/, '').toLowerCase(), casa = n => n.split(/[/?]/)[0];
/** L'indirizzo fra quelli visti davvero: lo stesso, o il più simile dello stesso sito se è stato ricopiato male. Altrimenti null. */
export function giusto(u, visti) {
  const n = norma(u), h = casa(n); let r = null, meglio = .85;
  for (const v of visti) { const k = norma(v); if (k === n) return u; if (casa(k) !== h) continue; const a = n.slice(h.length, 300), b = k.slice(h.length, 300), s = 1 - distanza(a, b) / Math.max(a.length, b.length, 1); if (s > meglio) [r, meglio] = [v, s]; }
  return r;
}
/** Un collegamento che nessuno strumento ha mostrato è ricopiato male o inventato: si corregge e, se non si può, ne resta solo il testo. */
export function veri(testo, visti, togli = true) {
  if (!/https?:\/\//.test(testo)) return testo; const l = [...new Set(visti)]; if (!l.length) return testo;
  return fuoriCodice(testo, p => p.replace(tutti, (m, t, u, nuda) => {
    if (nuda !== undefined) { const [a, coda] = netto(nuda), g = giusto(a, l); return g === a || !g && !togli ? m : (g || sito(a)) + coda; }
    const g = giusto(u, l); return g === u || !g && !togli ? m : g ? `[${senzaTesto(t) ? sito(g) : t}](${g})` : senzaTesto(t) ? sito(u) : t;
  }));
}

/** Un collegamento serve da prova: la pagina deve contenere una cifra di quella riga, oppure parlare della stessa cosa, oppure averla indicata chi ha cercato. Se non c'entra si toglie, e resta il testo. */
export function attinenti(testo, pagine, richiesta, comuni, appunti = '') {
  if (!pagine?.size || !/\]\(https?:/.test(testo)) return testo; const cifre = t => new Set(String(t).replace(/https?:\/\/\S+/g, ' ').match(/\d+(?:[.,]\d+)*/g)?.map(x => x.replace(/[.,]/g, '')).filter(x => x.length > 1) || []), voto = new Map();
  return fuoriCodice(testo, p => p.split('\n').map(riga => riga.replace(/( ?)\[([^\]\n]*)\]\((https?:\/\/(?:[^\s()]|\([^\s()]*\))+)\)/g, (m, sp, t, u) => {
    const d = pagine.get(u); if (!d || appunti.includes(u)) return m; if (!voto.has(u)) voto.set(u, comuni(`${richiesta} ${nudi(testo)}`, `${d.titolo || ''} ${d.estratto || ''} ${decodeURI_(u).replace(/[-_/.]+/g, ' ')}`)); if (voto.get(u) >= 2) return m;
    const sue = cifre(`${d.estratto || ''} ${d.testo || ''}`); if ([...cifre(nudi(riga))].some(n => sue.has(n))) return m; return !t.trim() || t === sito(u) ? '' : sp + t;
  })).join('\n'));
}
const decodeURI_ = u => { try { return decodeURIComponent(new URL(u).pathname); } catch { return ''; } };

const numero = (piano, u) => { const m = piano.pagine ||= new Map(); if (!m.has(u)) m.set(u, m.size + 1); return `[W${m.get(u)}]`; };
/** Dagli indirizzi ai codici, negli appunti che il coordinatore legge. */
export const codici = (piano, testo) => fuoriCodice(testo, p => p.replace(tutti, (_, t, u, nuda) => { if (nuda !== undefined) { const [a, coda] = netto(nuda); return numero(piano, a) + coda; } return (senzaTesto(t) ? '' : t + ' ') + numero(piano, u); }));
/** Lo stesso in una risposta già scritta, ma il testo dei collegamenti si conserva: [Idealo][W3]. */
export const ricodifica = (piano, testo) => fuoriCodice(testo, p => p.replace(legato, (_, t, u) => (!t.trim() || t === sito(u) ? '' : `[${t}]`) + numero(piano, u)));
/** A voce gli indirizzi non servono. */
export const nudi = t => String(t).replace(legato, '$1').replace(nudo, '').replace(/ ?\[W\d+\]/g, '');
/** Dai codici ai collegamenti. Uno che non esiste si toglie, con le parentesi che restano vuote. */
export function collega(testo, piano) {
  if (!/\[W\d/.test(testo)) return testo; const per = new Map([...piano?.pagine || []].map(([u, n]) => [String(n), u]));
  return fuoriCodice(testo, p => p.replace(/( ?)(?:\[(?!W\d)([^\[\]\n]+)\])?\[(W\d+(?:\s*[,;]\s*W?\d+)*)\](?:\([^)\n]*\))?/g, (_, sp, t, l) => {
    const u = [...new Set(l.match(/\d+/g))].map(x => per.get(x)).filter(Boolean); return u.length ? sp + u.map((x, i) => `[${t && !i ? t : sito(x)}](${x})`).join(' ') : t ? sp + t : '\0';
  }).replace(/ ?\([\s,;]*\0[\s\0,;]*\)/g, '').replace(/\0/g, '').replace(/\)\[(?=[^\]\n]+\]\(https?:)/g, ') ['));
}
