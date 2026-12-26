// Legge le espressioni di tempo italiane. Se la frase è ambigua restituisce null e decide il modello.
import { Tr, LOC } from './lingua.js';
import { tempo } from './inglese.js';
const NUM = { un: 1, uno: 1, una: 1, "un'": 1, il: 1, due: 2, tre: 3, quattro: 4, cinque: 5, sei: 6, sette: 7, otto: 8, nove: 9, dieci: 10, undici: 11, dodici: 12, tredici: 13, quattordici: 14, quindici: 15, sedici: 16, diciassette: 17, diciotto: 18, venti: 20, venticinque: 25, trenta: 30, trentacinque: 35, quaranta: 40, quarantacinque: 45 };
const N = `(\\d+|${Object.keys(NUM).filter(k => k !== "un'").sort((a, b) => b.length - a.length).join('|')}|un')`, num = x => NUM[x] ?? +x;
const GIORNI = ['lunedi', 'martedi', 'mercoledi', 'giovedi', 'venerdi', 'sabato', 'domenica'], MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const due = n => String(n).padStart(2, '0'); export const iso = d => `${d.getFullYear()}-${due(d.getMonth() + 1)}-${due(d.getDate())}`;
const liscia = t => tempo(t).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[’`]/g, "'").replace(/\s+/g, ' ');
const piu = (d, n) => { const g = new Date(d); g.setDate(g.getDate() + n); return g; };
/** "una settimana prima", "due giorni prima", "il giorno prima" → giorni di anticipo. Senza anticipo: 0. */
export function anticipo(t) { const m = liscia(t).match(new RegExp(`\\b${N}\\s+(giorn[oi]|settiman[ae]|mes[ei])\\s+(prima|di anticipo|in anticipo)\\b`)); return m ? num(m[1]) * { g: 1, s: 7, m: 30 }[m[2][0]] : 0; }
/** Tutte le date scritte per esteso o in cifre: servono anche a verificare quelle indicate da un modello. */
export function date(t, ora = new Date()) {
  const r = [], agg = (g, m, a) => { const y = a ? (+a < 100 ? 2000 + +a : +a) : null, d = new Date(y ?? ora.getFullYear(), m - 1, g); if (d.getMonth() !== m - 1 || +g < 1) return; if (!y && piu(d, 1) <= ora) d.setFullYear(d.getFullYear() + 1); if (!r.some(x => iso(x) === iso(d))) r.push(d); }; t = liscia(t);
  for (const m of t.matchAll(new RegExp(`\\b(\\d{1,2})(?:°|º)?\\s+(?:di\\s+)?(${MESI.join('|')})(?:\\s+(?:del\\s+)?(\\d{4}))?`, 'g'))) agg(+m[1], MESI.indexOf(m[2]) + 1, m[3]);
  for (const m of t.matchAll(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b|\b(\d{1,2})\/(\d{1,2})\b/g)) agg(+(m[1] || m[4]), +(m[2] || m[5]), m[3]);
  for (const m of t.matchAll(/\b(\d{4})-(\d\d)-(\d\d)\b/g)) agg(+m[3], +m[2], m[1]); return r;
}
export function orario(t) {
  t = liscia(t); if (/\bmezzogiorno\b/.test(t)) return '12:00'; if (/\bmezzanotte\b/.test(t)) return '00:00';
  const m = t.match(/\b(?:alle|ore|all'|per le|dalle)\s*(?:ore\s*)?(\d{1,2}|una)(?:[:.](\d{2}))?(?:\s+e\s+(mezza|mezzo|un quarto|tre quarti|\d{2}))?(?:\s*(?:di|del|della)?\s*(sera|pomeriggio))?/); if (!m) return null;
  let h = m[1] === 'una' ? 1 : +m[1]; const min = m[2] ?? { mezza: 30, mezzo: 30, 'un quarto': 15, 'tre quarti': 45 }[m[3]] ?? m[3] ?? 0; if ((m[4] || /\bstasera\b/.test(t)) && h < 12) h += 12; return h < 24 && +min < 60 ? `${due(h)}:${due(min)}` : null;
}
/** @returns parametri per lo strumento "programma", oppure null */
export function leggiTempo(testo, ora = new Date()) {
  const t = liscia(testo), hm = orario(t), trovati = []; let m;
  if ((m = t.match(new RegExp(`\\bogni\\s+(?:${N}\\s+)?(minut[oi]|or[ae]|mezz'ora)\\b`)))) trovati.push({ ogni_minuti: m[2] === "mezz'ora" ? 30 : num(m[1] || 'un') * (m[2][0] === 'o' ? 60 : 1) });
  if ((m = t.match(new RegExp(`\\b(?:tra|fra)\\s+(?:(mezz'ora|un quarto d'ora)|${N}\\s*(minut[oi]|or[ae]))(\\s+e mezz[ao])?`)))) trovati.push({ tra_minuti: m[1] ? (m[1][0] === 'm' ? 30 : 15) : num(m[2]) * (m[3][0] === 'o' ? 60 : 1) + (m[4] ? 30 : 0) });
  const nomi = GIORNI.map((g, i) => new RegExp(`\\b${g}\\b`).test(t) ? i + 1 : 0).filter(Boolean), sempre = /\b(ogni|tutt[ie] (?:i|le)|di|il|la)\s+(?:(?:lune|marte|mercole|giove|vener)di|sabato|domenica)\b/.test(t) && /\b(ogni|tutt[ie] (i|le))\b/.test(t);
  let ric = null; if (/\b(ogni|tutt[ie] (?:i|le)) (giorn[oi]|mattin[ae]|ser[ae]|pomerigg(?:io|i)|nott[ei])\b(?! (?:feriali|lavorativi))/.test(t)) ric = [1, 2, 3, 4, 5, 6, 7]; else if (/\b(giorn[oi] )?(feriali?|lavorativ[oi])\b/.test(t)) ric = [1, 2, 3, 4, 5]; else if (/\b(ogni|tutti i) (weekend|fine settimana)\b/.test(t)) ric = [6, 7]; else if (sempre && nomi.length) ric = nomi;
  if (ric) trovati.push({ ora: hm || (/\bser[ae]\b/.test(t) ? '20:00' : /\bmattin[ae]\b/.test(t) ? '08:00' : '09:00'), giorni: ric });
  else {
    const g = []; if (/\b(oggi|stasera|stamattina|stanotte|questo pomeriggio)\b/.test(t)) g.push(piu(ora, 0)); if (/\bdopodomani\b/.test(t)) g.push(piu(ora, 2)); if (/\bdomani\b/.test(t)) g.push(piu(ora, 1));
    if ((m = t.match(new RegExp(`\\b(?:tra|fra)\\s+${N}\\s+(giorn[oi]|settiman[ae])\\b`)))) g.push(piu(ora, num(m[1]) * (m[2][0] === 's' ? 7 : 1)));
    if (nomi.length === 1) g.push(piu(ora, (nomi[0] - (ora.getDay() || 7) + 7) % 7 || 7)); if (nomi.length > 1) return null; const scritte = date(t, ora); if (scritte.length && nomi.length === 1) g.pop(); g.push(...scritte);
    if (g.length > 1) return null; const prima = anticipo(t);
    if (g.length) trovati.push({ data: `${iso(g[0])}T${hm || (/\b(stasera|sera)\b/.test(t) ? '20:00' : '09:00')}`, giorni_prima: prima });
    else if (hm && !prima && !trovati.length) { const [h, min] = hm.split(':').map(Number), d = piu(ora, 0); d.setHours(h, min, 0, 0); trovati.push({ data: `${iso(d <= ora ? piu(ora, 1) : ora)}T${hm}`, giorni_prima: 0 }); }
  }
  return trovati.length === 1 ? trovati[0] : null;
}
/** Data dell'evento trovata da un modello in un testo: si accetta solo se è scritta lì; se il modello ha già tolto l'anticipo lo si annulla. */
export function verificaEvento(d, prima, testo, ora = new Date()) { const l = date(testo, ora).map(iso); if (l.includes(iso(d))) return d; const e = piu(d, prima); if (prima && l.includes(iso(e))) return e; const futuri = date(testo, ora).filter(x => x > ora); return futuri.length === 1 ? futuri[0] : null; }
const FESTE = { natale: [25, 12], 'santo stefano': [26, 12], capodanno: [1, 1], befana: [6, 1], epifania: [6, 1], ferragosto: [15, 8], halloween: [31, 10], ognissanti: [1, 11], immacolata: [8, 12], 'san valentino': [14, 2], 'san silvestro': [31, 12], 'festa della repubblica': [2, 6], 'festa della liberazione': [25, 4], 'primo maggio': [1, 5] };
function pasqua(a) { const g = a % 19, c = a / 100 | 0, h = (c - (c / 4 | 0) - ((8 * c + 13) / 25 | 0) + 19 * g + 15) % 30, i = h - (h / 28 | 0) * (1 - (29 / (h + 1) | 0) * ((21 - g) / 11 | 0)), l = i - (a + (a / 4 | 0) + i + 2 - c + (c / 4 | 0)) % 7, m = 3 + ((l + 40) / 44 | 0); return new Date(a, m - 1, l + 28 - 31 * (m / 4 | 0)); }
/** I conti con le date li fa il codice: i modelli piccoli li sbagliano con sicurezza. Restituisce una frase, oppure null se non è una domanda sul calendario. */
/** Che festa è quel giorno, se è una festa. */
export function festa(d = new Date()) { const f = Object.entries(FESTE).find(([, [g, m]]) => d.getDate() === g && d.getMonth() === m - 1)?.[0]; if (f) return f.replace(/(^|\s)\p{L}/gu, x => x.toUpperCase()); const p = pasqua(d.getFullYear()), n = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - p) / 864e5); return n === 0 ? Tr('Pasqua') : n === 1 ? Tr('Pasquetta') : ''; }
export function calendario(testo, ora = new Date()) {
  const t = liscia(testo).replace(/\b(prossimo|quest'anno)\b/g, '').replace(/\s+/g, ' '), oggi = new Date(ora.getFullYear(), ora.getMonth(), ora.getDate()), scrivi = d => d.toLocaleDateString(LOC, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), giorni = (a, b) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5);
  if (!/\b(che|quale) (giorno|data)\b|\bquant[oiae]\b.{0,20}\b(manca|mancano|giorni|settimane|mesi)\b|\bquando (cade|e|sara)\b/.test(t)) return null;
  const sposta = (n, u) => { if (u[0] === 'g') return piu(oggi, n); if (u[0] === 's') return piu(oggi, 7 * n); const d = new Date(oggi), g = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + (u[0] === 'a' ? 12 : 1) * n); d.setDate(Math.min(g, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return d; };
  let m = t.match(new RegExp(`\\b(?:fra|tra) ${N} (giorn[oi]|settiman[ae]|mes[ei]|ann[oi])\\b`)); if (m) return Tr`${m[0][0].toUpperCase() + m[0].slice(1)} è ${scrivi(sposta(num(m[1]), m[2]))} (oggi è ${scrivi(oggi)}).`;
  m = t.match(new RegExp(`\\b${N} (giorn[oi]|settiman[ae]|mes[ei]|ann[oi]) fa\\b`)); if (m) return Tr`${m[0][0].toUpperCase() + m[0].slice(1)} era ${scrivi(sposta(-num(m[1]), m[2]))} (oggi è ${scrivi(oggi)}).`;
  let d = null, nome = ''; const f = Object.keys(FESTE).find(k => new RegExp(`\\b${k}\\b`).test(t)), anno = +t.match(/\b(19|20)\d\d\b/)?.[0] || 0; if (f || /\bpasqua\b/.test(t)) { nome = f || 'pasqua'; const di = a => f ? new Date(a, FESTE[f][1] - 1, FESTE[f][0]) : pasqua(a); d = di(anno || ora.getFullYear()); if (!anno && d < oggi) d = di(ora.getFullYear() + 1); } else { const l = date(t, ora); if (l.length !== 1) return null; d = l[0]; }
  const n = giorni(oggi, d), dista = n === 0 ? Tr('è oggi') : n === 1 ? Tr('è domani') : n === -1 ? Tr('era ieri') : n > 0 ? Tr`mancano ${n} giorni${n > 13 ? Tr` (${Math.floor(n / 7)} settimane${n % 7 ? ` e ${n % 7 === 1 ? Tr('un giorno') : n % 7 + Tr(' giorni')}` : ''})` : ''}` : Tr`sono passati ${-n} giorni`; return Tr`${nome ? nome[0].toUpperCase() + nome.slice(1) + ': ' : ''}${scrivi(d)}; ${dista} (oggi è ${scrivi(oggi)}).`;
}
const UN_TEMPO = `(?:mezz'ora|mezza ora|un quarto d'ora|tre quarti d'ora|${N}\\s*(?:ore|ora|h|minut[oi]|min|secondi|secondo|sec)(?![a-z])(?:\\s+e\\s+mezz[oa])?)`; export const DURATA = `${UN_TEMPO}(?:(?:\\s+e\\s+|,?\\s+)${UN_TEMPO})?`;
/** "Un'ora e mezza", "2 minuti e 30 secondi" → secondi. */
export function durata(t) {
  let s = 0; for (const [x] of liscia(t).matchAll(new RegExp(UN_TEMPO, 'g'))) { if (/^mezz/.test(x)) s += 1800; else if (/^un quarto/.test(x)) s += 900; else if (/^tre quarti/.test(x)) s += 2700; else { const m = x.match(new RegExp(`^${N}\\s*(o|h|m|s)`)), u = { o: 3600, h: 3600, m: 60, s: 1 }[m[2]]; s += num(m[1]) * u + (/mezz[oa]$/.test(x) ? u / 2 : 0); } } return Math.round(s);
}
export const aParole = s => { const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = Math.round(s % 60), l = [h && (h === 1 ? "un'ora" : Tr`${h} ore`), m && (m === 1 ? Tr('un minuto') : Tr`${m} minuti`), x && !h && (x === 1 ? Tr('un secondo') : Tr`${x} secondi`)].filter(Boolean); return l.join(' e ') || Tr('meno di un secondo'); };
/* I fusi hanno nomi inglesi e una città sola: qui ci sono i nomi italiani e i posti che si chiedono di più. */
const POSTI = Object.entries({ 'Europe/London': Tr('londra inghilterra scozia,regno unito,gran bretagna'), 'Europe/Dublin': Tr('dublino irlanda'), 'Europe/Paris': Tr('parigi francia'), 'Europe/Berlin': Tr('berlino germania'), 'Europe/Madrid': Tr('spagna barcellona'), 'Europe/Lisbon': Tr('lisbona portogallo'), 'Atlantic/Canary': Tr('canarie tenerife'), 'Europe/Athens': Tr('atene grecia'), 'Europe/Moscow': Tr('mosca'), 'Europe/Istanbul': Tr('turchia'), 'Europe/Kiev': Tr('ucraina kiev'), 'Atlantic/Reykjavik': Tr('islanda'), 'Asia/Tokyo': Tr('giappone osaka kyoto'), 'Asia/Shanghai': Tr('pechino cina'), 'Asia/Seoul': Tr('seul corea,corea del sud'), 'Asia/Hong_Kong': 'hong kong', 'Asia/Kolkata': Tr('india delhi mumbai bangalore calcutta,nuova delhi'), 'Asia/Dubai': Tr('emirati abu dhabi'), 'Asia/Bangkok': Tr('thailandia phuket'), 'Asia/Makassar': 'bali', 'Asia/Jakarta': Tr('giacarta indonesia'), 'Asia/Manila': Tr('filippine'), 'Asia/Ho_Chi_Minh': 'vietnam hanoi', 'Asia/Singapore': 'singapore', 'Asia/Jerusalem': Tr('israele gerusalemme,tel aviv'), 'Asia/Qatar': 'doha qatar', 'Asia/Riyadh': Tr('riad,arabia saudita'), 'Africa/Cairo': Tr('cairo egitto,il cairo'), 'Africa/Casablanca': Tr('marocco marrakech'), 'Africa/Johannesburg': Tr('sudafrica,citta del capo'), 'Africa/Nairobi': 'kenya', 'Australia/Sydney': 'australia', 'Pacific/Auckland': Tr('nuova zelanda'), 'America/New_York': Tr('miami washington boston orlando filadelfia atlanta florida,new york,stati uniti'), 'America/Chicago': 'houston dallas austin texas', 'America/Denver': 'colorado', 'America/Los_Angeles': 'california seattle hollywood,san francisco,las vegas,san diego,silicon valley', 'America/Toronto': 'montreal ottawa', 'America/Mexico_City': Tr('messico,citta del messico'), 'America/Cancun': 'cancun', 'America/Sao_Paulo': Tr('rio brasile,san paolo,rio de janeiro'), 'America/Argentina/Buenos_Aires': 'argentina,buenos aires', 'America/Santiago': Tr('cile'), 'America/Lima': 'peru', 'America/Bogota': 'colombia', 'America/Havana': Tr("cuba avana,l'avana"), 'Pacific/Honolulu': 'hawaii honolulu', 'America/Anchorage': 'alaska' }).flatMap(([z, l]) => l.split(',').flatMap((x, i) => i ? [x] : x.split(' ')).map(n => [n, z]));
let fusi; const FUSI = () => fusi ||= new Map([...Intl.supportedValuesOf('timeZone').map(z => [liscia(z.split('/').at(-1).replace(/_/g, ' ')), z]), ...POSTI]);
/** Che ore sono altrove: si calcola, non si cerca sul web. */
export function altrove(testo, ora = new Date()) {
  const t = liscia(testo), m = t.match(/\bche or[ae] (?:sono|e|fa|fanno|saranno)(?: (?:adesso|ora|in questo momento))? (?:a|ad|in|nel|negli|nelle|alle|ai|al|da) ([a-z' ]{3,40}?)(?: (?:adesso|ora|in questo momento))?[ ?!.]*$/) || t.match(/\b(?:ora|orario) (?:locale|attuale|corrente|esatt[oa]|adesso)(?: (?:di|a|ad|in|nel|negli))? ([a-z' ]{3,40}?)[ ?!.]*$/) || t.match(/\b(?:current |local )?time (?:now )?in ([a-z' ]{3,40}?)(?: now)?[ ?!.]*$/); if (!m) return '';
  const z = FUSI().get(m[1].trim()); if (!z) return ''; const la = new Date(ora.toLocaleString('en-US', { timeZone: z })), qui = new Date(ora.toLocaleString('en-US')), d = Math.round((la - qui) / 36e5 * 2) / 2, n = String(Math.abs(d)).replace('.5', ' e mezza');
  return Tr`Adesso in quel posto, ${m[1].trim()} (fuso ${z}): ore ${ora.toLocaleTimeString(LOC, { timeZone: z, hour: '2-digit', minute: '2-digit' })} di ${ora.toLocaleDateString(LOC, { timeZone: z, weekday: 'long', day: 'numeric', month: 'long' })}, ${d ? Tr`${n} ${Math.abs(d) === 1 ? Tr('ora') : Tr('ore')} ${d > 0 ? Tr('avanti') : Tr('indietro')} rispetto a qui` : Tr('la stessa ora di qui')}. L'ora l'ha calcolata il programma: è esatta, non cercarla.`;
}
