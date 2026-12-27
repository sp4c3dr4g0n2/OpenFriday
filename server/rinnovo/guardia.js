// Mette in uso una versione nuova, la tiene d'occhio e al primo guasto rimette quella di prima, senza fermare il programma.
import { Tr } from '../lingua.js';
import { emetti } from '../bus.js'; import { pulisci } from '../config.js'; import { AREE, VISITE, caldo } from './mappa.js'; import { genere } from './sopra.js'; import { carica, metti, diPartenza, originale } from './gancio.js';
import { stato, salva, cambio, leggi, impronta, inOsservazione, stacca, segna, spegni } from './registro.js';
const MINUTI = +process.env.OPENFRIDAY_OSSERVA || 10 * 60e3, USI = 3; let orologio; const cose = c => ({ id: c.id, titolo: c.titolo, modulo: c.modulo, area: c.area, stato: c.stato, motivo: c.motivo });
/** Un errore di programmazione nato in quel modulo, non un sito che non risponde o un file che manca. */
const suo = (e, url) => { if (!e || !['TypeError', 'ReferenceError', 'RangeError', 'SyntaxError'].includes(e.name) || e.code || e.cause || /fetch failed|JSON/.test(e.message)) return false; const r = String(e.stack).split('\n').find(x => /^\s+at .*(file:|node:)/.test(x) && !/node:|<anonymous>\)?$/.test(x)); return !!r?.includes(url); };
function avvolgi(modulo, { url, modulo: m }, c) {
  const visto = e => { if (suo(e, url)) guasto(c.id, `${e.name}: ${e.message}`); }, uso = () => { c.usi = (c.usi || 0) + 1; };
  const f = g => { const w = function (...a) { uso(); try { const r = Reflect.apply(g, this, a); if (typeof r?.then === 'function') r.then(null, visto); return r; } catch (e) { visto(e); throw e; } }; return Object.defineProperty(w, 'name', { value: g.name }); };
  const v = x => typeof x === 'function' ? /^class\b/.test(Function.prototype.toString.call(x)) ? x : f(x) : Array.isArray(x) && x.some(t => typeof t?.esegui === 'function') ? x.map(t => typeof t?.esegui === 'function' ? { ...t, esegui: f(t.esegui) } : t) : x; return { url, modulo: Object.fromEntries(Object.keys(m).map(k => [k, v(m[k])])) };
}
/** La versione che sarebbe in uso senza quella modifica. */
const sotto = async c => c.su && leggi(c.su, 'nuovo.js') ? carica(c.modulo, leggi(c.su, 'nuovo.js')) : diVero(c.modulo);
const diVero = async m => stato.dalPacchetto?.includes(m) ? carica(m, originale(m)) : diPartenza(m);
/** La guardia passa a un'altra area, che prima deve stare bene. Chi è di guardia non si tocca. */
export async function passaGuardia(tranne) { const l = Object.keys(AREE), i = l.indexOf(stato.guardia), fila = [...l.slice(i + 1), ...l.slice(0, i)].filter(a => a !== tranne && inOsservazione()?.area !== a); for (const a of fila) try { await VISITE[a](); stato.guardia = a; salva(); emetti('rinnovo', { fase: 'guardia', guardia: a }); return a; } catch {} throw new Error(Tr('Nessun\'altra area può fare la guardia adesso')); }
export async function applica(id) {
  const c = cambio(id); if (!['pronta', 'fila'].includes(c.stato)) throw new Error(Tr('Questa modifica non è in attesa')); const o = inOsservazione();
  if (o) { c.stato = 'fila'; salva(); emetti('rinnovo', { fase: 'fila', ...cose(c) }); return c; }
  const testo = leggi(id, 'nuovo.js'); if (impronta(originale(c.modulo)) !== c.base || (stato.attivi[c.modulo] || null) !== c.su || impronta(testo) !== c.impronta) { Object.assign(c, { stato: 'superata', motivo: Tr('nel frattempo quel modulo è cambiato') }); salva(); emetti('rinnovo', { fase: 'superata', ...cose(c) }); throw new Error(Tr('Nel frattempo quel modulo è cambiato: la modifica va riscritta')); }
  if (!caldo(c.modulo)) return freddo(c);
  if (stato.guardia === c.area) await passaGuardia(c.area); const prima = await sotto(c); let nuova;
  try { nuova = await carica(c.modulo, testo); await metti(c.modulo, avvolgi(c.modulo, nuova, c)); await VISITE[c.area](); await VISITE[stato.guardia](); }
  catch (e) { await metti(c.modulo, prima); Object.assign(c, { stato: 'annullata', motivo: Tr('alla visita qualcosa non andava: ') + pulisci(e.message).slice(0, 200), fine: Date.now() }); stato.buoni = 0; salva(); emetti('rinnovo', { fase: 'annullata', ...cose(c) }); throw new Error(Tr('Rimessa subito la versione di prima: ') + c.motivo); }
  Object.assign(c, { stato: 'osservazione', da: Date.now(), usi: 0, guardia: stato.guardia }); stato.attivi[c.modulo] = id; salva(); segna(); sorveglia(); emetti('rinnovo', { fase: 'applicata', ...cose(c) }); return c;
}
/** I pezzi che non si cambiano da accesi: si segnano come in uso e si riparte. L'interfaccia si ricarica subito, il motore quando non lo stai usando, la finestra alla prossima apertura. */
function freddo(c) { Object.assign(c, { stato: 'osservazione', da: Date.now(), usi: 0, guardia: stato.guardia, entra: genere(c.modulo) }); stato.attivi[c.modulo] = c.id; salva(); sorveglia(); emetti('rinnovo', { fase: 'applicata', entra: c.entra, ...cose(c) }); return c; }
async function togli(c, nuovo, motivo) { if (!caldo(c.modulo)) { stacca(c, nuovo, motivo); emetti('rinnovo', { fase: nuovo, entra: genere(c.modulo), ...cose(c) }); return prossima(); } const prima = await sotto(c); await metti(c.modulo, prima); stacca(c, nuovo, motivo); if (!inOsservazione()) spegni(); emetti('rinnovo', { fase: nuovo, ...cose(c) }); prossima(); }
let cade = false; function guasto(id, che) { const c = stato.cambi.find(x => x.id === id); if (cade || c?.stato !== 'osservazione') return; cade = true; stato.buoni = 0; togli(c, 'annullata', Tr('ha dato un errore mentre lavorava: ') + pulisci(che).slice(0, 200)).catch(e => console.error(Tr('rinnovo:'), e.message)).finally(() => cade = false); }
export async function indietro(id) { const c = cambio(id); if (stato.attivi[c.modulo] !== id) throw new Error(Tr('Questa modifica non è in uso')); await togli(c, 'tolta', Tr('l\'hai tolta tu')); return true; }
/** Osservata per un po' e usata davvero: è promossa. La guardia passa alla prossima area, così a turno tutte si possono rinnovare. */
async function promuovi(c) { if (caldo(c.modulo)) await metti(c.modulo, await carica(c.modulo, leggi(c.id, 'nuovo.js'))); Object.assign(c, { stato: 'attiva', fine: Date.now() }); stato.buoni++; salva(); spegni(); await passaGuardia().catch(() => {}); emetti('rinnovo', { fase: 'attiva', ...cose(c) }); prossima(); }
const prossima = () => { const f = stato.cambi.filter(c => c.stato === 'fila').sort((a, b) => a.quando - b.quando)[0]; if (f) applica(f.id).catch(e => console.error(Tr('rinnovo:'), e.message)); };
export function sorveglia() { clearInterval(orologio); orologio = setInterval(() => { const c = inOsservazione(); if (!c) return clearInterval(orologio); const t = Date.now() - c.da; if (t > MINUTI && (c.usi >= USI || !caldo(c.modulo) && (genere(c.modulo) !== 'motore' || c.da < acceso)) || t > 864e5) promuovi(c).catch(e => console.error(Tr('rinnovo:'), e.message)); }, Math.min(15e3, MINUTI / 4)); orologio.unref(); }
/** Quando si è acceso questo motore: una modifica al midollo si può dire riuscita solo se è partito con lei dentro. */
const acceso = Date.now();
/** L'interfaccia nuova è rimasta bianca, o un pezzo del midollo si guasta: chi se ne accorge lo dice qui. */
export async function difettosa(modulo, che) { const c = inOsservazione(); if (!c || genere(c.modulo) !== modulo) return false; stato.buoni = 0; await togli(c, 'annullata', pulisci(String(che)).slice(0, 200)); return true; }
/** Toglie tutte le modifiche: torna il programma del pacchetto. */
export async function base() { const l = Object.values(stato.attivi).map(id => stato.cambi.find(c => c.id === id)).filter(Boolean); let n = 0; for (const c of l) { let x = c; while (x && stato.attivi[x.modulo] === x.id) { await togli(x, 'tolta', Tr('l\'hai tolta tu')); n++; x = stato.cambi.find(y => y.id === stato.attivi[x.modulo]); } } return n; }
/** Dopo un riavvio la versione in osservazione è già caricata: si torna a guardarla. */
export async function avvia() { stato.dalPacchetto = Object.keys(stato.attivi); const o = inOsservazione(); if (!o) return; if (!caldo(o.modulo)) return sorveglia(); const v = await carica(o.modulo, leggi(o.id, 'nuovo.js')); await metti(o.modulo, avvolgi(o.modulo, v, o)); sorveglia(); }
export const ferma = () => { clearInterval(orologio); if (inOsservazione()) salva(); spegni(); };
