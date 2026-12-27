// Che cosa ha combinato Esplora, detto in poche righe: lo leggono il briefing, il saluto al ritorno e chi chiede "che cosa hai provato?".
import { Tr, LOC } from '../lingua.js';
import { stato } from './motore.js';
const ora = t => new Date(t).toLocaleTimeString(LOC, { hour: '2-digit', minute: '2-digit' }), taglia = (t, n) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n) + '…' : t; };
const FINITI = new Set(['tenuto', 'scartato', 'niente', 'annullato', 'errore']);
/** I giri finiti da allora. */
export const dal = da => stato().giri.filter(g => FINITI.has(g.esito) && (g.quando || 0) + (g.ms || 0) > da);
const misura = m => m && m.prima !== undefined && m.dopo !== undefined ? ` (${m.prima} → ${m.dopo}${m.unita ? ' ' + m.unita : ''})` : '';
/** Una riga per il briefing: quante prove, che cosa ha tenuto. */
export function inBreve(da) {
  const l = dal(da); if (!l.length) return []; const t = l.filter(g => g.esito === 'tenuto');
  return [`${l.length === 1 ? Tr('Una prova') : Tr`${l.length} prove`}, ${t.length === 0 ? Tr('nessuna da tenere') : t.length === 1 ? Tr('una tenuta') : Tr`${t.length} tenute`}`, ...t.slice(0, 4).map(g => `${g.titolo}${misura(g.misura)}${g.testo ? ': ' + taglia(g.testo, 160) : ''}`)];
}
/** Per il saluto al ritorno: solo ciò che è rimasto, un avviso per volta non serve. */
export function alRitorno(da) { const t = dal(da).filter(g => g.esito === 'tenuto'); return t.length ? { quando: Math.max(...t.map(g => g.quando)), titolo: t.length === 1 ? Tr`Ho provato una cosa nuova e l'ho tenuta: ${t[0].titolo}` : Tr`Ho provato cose nuove e ne ho tenute ${t.length}`, testo: t.slice(0, 3).map(g => g.titolo).join('; '), va: 'entropia' } : null; }
/** La risposta vera a "che cosa hai provato?": con gli esiti, anche quelli andati male. */
export function racconto(da = Date.now() - 16 * 36e5) {
  const s = stato(), l = dal(da).slice(0, 12), NOMI = { tenuto: Tr('tenuto'), scartato: Tr('scartato'), niente: Tr('niente di utile'), annullato: Tr('annullato'), errore: Tr('non riuscito') };
  const adesso = s.adesso ? Tr`Adesso sta provando: ${s.adesso.titolo}.` : s.impostazioni.attiva === false ? Tr('Esplora è spenta.') : s.perche ? Tr`Adesso non esplora: ${s.perche}.` : '';
  return [adesso, l.length ? Tr`Ultime prove di Esplora: ${l.map(g => Tr`alle ${ora(g.quando)} ${g.titolo}, ${NOMI[g.esito]}${misura(g.misura)}${g.testo ? `: ${taglia(g.testo, 180)}` : ''}`).join(' | ')}` : Tr('Nelle ultime ore Esplora non ha provato niente.'), s.sciolti?.length ? Tr`Moduli sciolti che aspettano una decisione: ${s.sciolti.map(m => `${m.nome} (${taglia(m.compito, 90)})`).join('; ')}.` : ''].filter(Boolean).join(' ');
}
