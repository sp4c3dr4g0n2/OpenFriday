// Chi è davanti al PC: lo dicono il puntatore e il blocco dello schermo. Si tiene a mente solo l'ora dell'ultimo movimento, mai dove o su che cosa.
// Al ritorno dopo un po' si racconta che cosa è successo nel frattempo: solo avvisi già dati, raccolti in un posto, senza passare da un modello.
import { Tr, LOC } from './lingua.js';
import { cfg, salva, agente as trova } from './config.js'; import { bus, emetti } from './bus.js'; import { kwinResta, seCade } from './schermi.js'; import { silenzio } from './chiamate.js'; import { corriSemplice } from './util.js';
const GUARDA = `let t=0;workspace.cursorPosChanged.connect(()=>{const o=Date.now();if(o-t>15000){t=o;manda('v');}});manda('ok');`;
let mosso = Date.now(), bloccato = 0, ultimo = null, viva = false, guardia, togli, su = {}; const avvisi = [];
const durata = m => m < 60 ? Tr`${m} minuti` : m < 1440 ? (h => h === 1 ? Tr("un'ora") : Tr`${h} ore`)(Math.round(m / 60)) : (g => g === 1 ? Tr('un giorno') : Tr`${g} giorni`)(Math.round(m / 1440));
const quante = n => n === 1 ? Tr('una cosa') : Tr`${n} cose`;
bus.on('evento', e => { if (e.tipo !== 'agenda.avviso' || !e.titolo) return; avvisi.push({ quando: Date.now(), titolo: String(e.titolo).slice(0, 120), testo: String(e.testo || '').slice(0, 220), conv: e.conv || null }); if (avvisi.length > 80) avvisi.shift(); });
/** Che cosa è successo da allora: gli avvisi, più le modifiche al codice entrate da sole. */
async function raccolta(da) {
  const l = avvisi.filter(x => x.quando > da).map(x => ({ ...x }));
  try { const { guarda } = await import('./rinnovo/cantiere.js'); for (const c of guarda().cambi) if (c.inUso && (c.fine || c.quando) > da) l.push({ quando: c.fine || c.quando, titolo: Tr('Ho cambiato una cosa nel mio codice'), testo: c.titolo, va: 'rinnovo' }); } catch {}
  try { const r = (await import('./entropia/racconto.js')).alRitorno(da); if (r) l.push(r); } catch {}
  return l.sort((a, b) => b.quando - a.quando).slice(0, 12);
}
export const saluto = (r, chiama = '') => Tr`Bentornato${chiama ? ', ' + chiama : ''}.${r.voci.length ? ` ${r.voci.length === 1 ? Tr('Mentre eri via') : Tr`${quante(r.voci.length)[0].toUpperCase() + quante(r.voci.length).slice(1)} mentre eri via`}: ${r.voci.slice(0, 3).map(v => v.titolo.replace(/[.!]+$/, '')).join('; ')}${r.voci.length > 3 ? Tr('; il resto è nella pagina iniziale') : ''}.` : ''}`;
async function tornato(da, come) {
  const ora = Date.now(), minuti = Math.round((ora - da) / 60e3), a = trova(cfg.agente); if (come !== 'blocco') su.ritorno?.(); if (!cfg.presenza.attiva) return;
  ultimo = { da, a: ora, minuti, durata: durata(minuti), voci: await raccolta(da) }; const testo = saluto(ultimo, a.chiama); emetti('tornato', { ...ultimo, agente: a.id, testo });
  // Chi non ha la finestra aperta lo legge in un avviso; se non è successo niente basta il companion che si muove.
  if (ultimo.voci.length && !process.env.OPENFRIDAY_MUTO) corriSemplice('notify-send', ['-a', 'OpenFriday', '-i', 'openfriday-desktop', '--', Tr`Bentornato${a.chiama ? ', ' + a.chiama : ''}`, testo.replace(/^(?:Bentornato|Welcome back)[^.]*\.\s*/, '')]).catch(() => {});
  if (cfg.presenza.voce && !silenzio(cfg.chiamate)) su.voce?.(testo, a.id);
}
const soglia = () => +process.env.OPENFRIDAY_ASSENZA || cfg.presenza.minuti * 60e3;
export function vivo() { const da = mosso, ora = Date.now(); if (bloccato) return; mosso = ora; if (ora - da >= soglia()) return tornato(da, 'mossa'); }
export function blocco(si) { const ora = Date.now(); if (si) { bloccato ||= ora; return; } if (!bloccato) return; const da = Math.min(mosso, bloccato); bloccato = 0; mosso = ora; if (ora - da >= soglia()) return tornato(da, 'blocco'); }
/** È davanti al PC adesso? null se qui non si può sapere. */
export const alPc = () => !viva || !guardia && !togli ? null : !bloccato && Date.now() - mosso < 3 * 60e3;
export const recente = (ora = Date.now()) => ultimo?.voci.length && ora - ultimo.a < 2 * 36e5 ? ultimo : null;
/** Per chi chiede "quando sono tornato?". */
export const racconto = () => { const o = t => new Date(t).toLocaleString(LOC, { weekday: 'long', hour: '2-digit', minute: '2-digit' }); return !viva ? '' : ultimo ? Tr`L'utente è tornato al PC ${o(ultimo.a)}, dopo ${ultimo.durata} di assenza.${ultimo.voci.length ? Tr` Mentre era via: ${ultimo.voci.map(v => v.titolo).join('; ')}.` : Tr(' Mentre era via non è successo niente.')}` : Tr`Da quando OpenFriday è acceso l'utente non si è mai allontanato per più di ${cfg.presenza.minuti} minuti.`; };
export const stato = () => ({ ...cfg.presenza, funziona: !!guardia || !!togli, ultimo });
export function imposta({ attiva, minuti, voce }) {
  if (typeof attiva === 'boolean') cfg.presenza.attiva = attiva; if (typeof voce === 'boolean') cfg.presenza.voce = voce; if (minuti !== undefined) { const n = Math.round(+minuti); if (!(n >= 5 && n <= 480)) throw new Error(Tr('Da 5 minuti a 8 ore')); cfg.presenza.minuti = n; } if (!cfg.presenza.attiva) ultimo = null; salva(); return stato();
}
async function guardaPc() { guardia?.(); guardia = togli = null; guardia = (await kwinResta(GUARDA, () => { vivo()?.catch(() => {}); })).via; const { osservaBlocco } = await import('./strumenti/desktop.js'); togli = await osservaBlocco(b => { blocco(b)?.catch(() => {}); }); }
seCade(() => { guardia = togli = null; if (viva) setTimeout(() => viva && guardaPc().catch(() => {}), 7000).unref(); });
export function collega(f) { su = f; } export async function avvia() { viva = true; await guardaPc(); }
export function ferma() { viva = false; guardia?.(); togli?.(); guardia = togli = null; }
