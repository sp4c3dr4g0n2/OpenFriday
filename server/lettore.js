// Legge ad alta voce un testo già scritto, dall'inizio alla fine. Chi conversa dice due o tre frasi e poi aspetta che l'altro risponda:
// un racconto o un conteggio restava a metà. Qui il testo è diviso in pezzi brevi, ognuno pronunciato per conto suo, e un pezzo tagliato si rifà.
import { Tr } from './lingua.js';
import { cfg, pulisci } from './config.js';
import { pronuncia } from './providers/gemini-live.js';

const MASSIMO = 280, PRIMI = [60, 130, 200], AVANTI = 3;   // caratteri per pezzo; i primi crescono, così comincia subito e intanto gli altri si preparano; quanti prepararne prima che servano
/** Un numero si scrive in due caratteri e si dice in un secondo: conta quanto dura, non quanto è lungo. */
export const durata = t => t.length + 9 * (t.match(/\d+/g) || []).length;
/** Dallo scritto al parlato: via codice, indirizzi e simboli. */
export const daDire = t => String(t || '').replace(/```[\s\S]*?(```|$)/g, ' ').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/https?:\/\/\S+/g, ' ').replace(/^\s*\|?[\s:|-]+\|?\s*$/gm, '').replace(/^\s*(?:#{1,6}|[-*•+]|>)\s+/gm, '').replace(/[*`]+/g, '').replace(/[_#|~]+/g, ' ').replace(/[ \t]+/g, ' ')
  .split(/\n+/).map(r => r.trim()).filter(r => /[\p{L}\d]/u.test(r)).map(r => /[.!?…:;,]["»”)]?$/.test(r) ? r : r + '.').join('\n');
/** Divide dove si respira: alla fine di una frase, poi a una virgola, poi a uno spazio. */
export function spezza(t) {
  const frasi = daDire(t).split(/(?<=[.!?…:;]["»”)]?)\s+/).flatMap(f => { const r = []; while (durata(f) > MASSIMO) { let n = MASSIMO; while (durata(f.slice(0, n)) > MASSIMO) n = Math.floor(n * 0.8); const v = f.lastIndexOf(', ', n), s = v > n / 3 ? v + 1 : f.lastIndexOf(' ', n), k = s > 0 ? s : n; r.push(f.slice(0, k).trim()); f = f.slice(k).trim(); } if (f) r.push(f); return r; });
  const l = []; for (const f of frasi) { const u = l.at(-1); if (u !== undefined && durata(u) + durata(f) < (PRIMI[l.length - 1] || MASSIMO)) l[l.length - 1] = u + ' ' + f; else l.push(f); } return l;
}
/** I modelli che possono leggere, nell'ordine in cui si provano. Di solito non è quello con cui si conversa: a pari voce, uno legge mentre l'altro ascolta. */
export const motori = (p = cfg.provider.gemini) => { const l = [p.scritto, p.modello].filter(Boolean); return [...new Set(cfg.chiamate.lettore === 'conversazione' ? l.reverse() : l)]; };
/** Una frase o poche, con la voce dell'agente (24 kHz, 16 bit, un canale). */
export const dici = (a, t, { modello = cfg.provider.gemini.modello, segnale } = {}) => pronuncia({ ...cfg.provider.gemini, modello }, { segnale, attesa: 60e3, voce: a.voce || 'Kore', testo: Tr`Leggi ad alta voce: "${t}"`, system: Tr`${String(a.carattere || '').slice(0, 3000)}\n\nSei la voce che legge un testo già scritto. ${String(a.tono || '').slice(0, 300)} Leggi il testo che ti arriva esattamente com'è, in italiano, senza aggiungere né togliere niente e senza rispondere.` });
/** Un pezzo intero: se l'audio dura molto meno di quanto servirebbe si è fermato prima della fine, e si rifà. */
async function intero(a, t, segnale) {
  const l = motori(); let e; for (const modello of [l[0], l[1] || l[0], l[0]]) {
    try { const b = await dici(a, t, { modello, segnale }); if (b.length / 48 >= durata(t) * 1000 / 34 || process.env.OPENFRIDAY_LETTORE_BREVE) return b; throw new Error(Tr`${modello} si è fermato prima della fine`); } catch (x) { if (segnale?.aborted) throw x; e = x; console.error('lettore:', pulisci(x.message).slice(0, 200)); }
  } throw e;
}
/** Una lettura: i pezzi, a che punto è, e l'audio di quelli che stanno per servire già pronto. */
export function lettura(a, testo, segnale, pronti = new Map()) {
  const pezzi = spezza(testo), fatti = new Map(), prepara = i => { if (i < pezzi.length && !fatti.has(i)) { const p = pronti.get(pezzi[i]) || intero(a, pezzi[i], segnale); p.catch(() => {}); fatti.set(i, p); } return fatti.get(i); };
  return { pezzi, i: 0, resto() { return pezzi.slice(this.i).join(' '); }, prepara() { for (let k = 0; k < AVANTI; k++) prepara(this.i + k); }, async prendi() { this.prepara(); for (const k of fatti.keys()) if (k < this.i - 1) fatti.delete(k); try { return await prepara(this.i); } catch (e) { fatti.delete(this.i); throw e; } } };
}
/** Mentre il testo si sta ancora scrivendo prepara la voce delle frasi già complete: quando il testo c'è, la voce c'è già. Una frase che poi cambia si butta. */
export function anticipa(a, segnale) {
  const pronti = new Map(); let testo = ''; return { pronti, aggiungi(t, taglia = 0) { if (taglia) testo = testo.slice(0, -taglia); testo += t; const l = spezza(testo).slice(0, -1).slice(0, 4); for (const x of l) if (!pronti.has(x) && pronti.size < 8) { const p = intero(a, x, segnale); p.catch(() => {}); pronti.set(x, p); } }, legge: t => lettura(a, t, segnale, pronti) };
}
/** "Sì", "mh", "ok" mentre lei legge vogliono dire "ti seguo", non "fermati". */
const SEGUO = /^(?:s[iì]|mh+|m+|ah+|eh+|oh+|ok(?:ay)?|certo|bene|bello|capito|esatto|giusto|vero|wow|uh+|yes|yeah|right|sure|and|e|a|o)$/iu, BASTA = /(?<!\p{L})(ferm[aio]\p{L}*|bast[ai]\p{L}*|stop|smett\p{L}*|zitt[aoi]|non (?:ora|adesso)|pi[uù] tardi|enough|not now|later|be quiet|shut up)(?!\p{L})/iu, CHIAMA = /^(?:aspetta|scusa|pausa|alt|no|cosa|come|chi|quando|dove|perch[eé]|friday|jarvis|ultron|wait|sorry|what|who|when|where|why|how)$/iu;
const parole = t => String(t).toLowerCase().match(/[\p{L}\d]+/gu) || [];
/** Vuole che smetta, non solo dire qualcosa: la lettura non riparte da sola. */
export const smetti = t => BASTA.test(t);
/** Le parole sentite mentre lei legge sono dell'utente che la ferma? No se la segue soltanto, e no se è la sua stessa voce che torna dal microfono. */
export function interrompe(t, letto = '') { const p = parole(t), v = p.filter(x => !SEGUO.test(x)); if (!v.length) return false; const eco = ` ${parole(letto).join(' ')} `.includes(` ${p.join(' ')} `); if (eco && p.length > 2) return false; if (BASTA.test(t)) return true; if (eco) return false; return v.length > 1 || CHIAMA.test(v[0]); }
