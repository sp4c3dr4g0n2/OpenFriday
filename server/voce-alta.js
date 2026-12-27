// Dice ad alta voce dal PC: una frase di un protocollo, un testo da leggere, oppure tutte le risposte scritte, se lo vuoi. Comincia dalla prima frase, che si prepara mentre il testo si sta ancora scrivendo.
import { Tr } from './lingua.js'; import crypto from 'node:crypto';
import { cfg, pulisci, agente as trova } from './config.js'; import { bus, emetti } from './bus.js'; import { anticipa } from './lettore.js';
const MUTO = !!process.env.OPENFRIDAY_MUTO; let ultima = 0;
/** Chi parla dal PC. Le prove ne mettono uno loro. */
export const motore = { pronto: () => !!cfg.provider.gemini.chiave, anticipa };
export const prepara = agente => motore.pronto() ? motore.anticipa(trova(agente)) : null;
/** Restituisce quando ha finito di parlare. `an`: la voce già preparata durante la scrittura. */
export async function di(testo, agente, an) {
  const a = trova(agente), id = 'd' + crypto.randomBytes(5).toString('hex'), mio = ++ultima, l = motore.pronto() ? (an || motore.anticipa(a)).legge(testo) : null; let inizio = 0, ms = 0;
  if (l) for (; l.i < l.pezzi.length && mio === ultima; l.i++) { let b; try { b = await l.prendi(); } catch (e) { console.error(Tr('voce:'), pulisci(e.message).slice(0, 200)); break; } if (mio !== ultima) break; inizio ||= Date.now(); ms += b.length / 48; emetti('dice', { solo: 'locale', agente: a.id, id, testo: l.i ? '' : testo, audio: b.toString('base64'), effetto: a.effetto, ultima: l.i === l.pezzi.length - 1 }); }
  if (!inizio) { if (mio === ultima) emetti('dice', { solo: 'locale', agente: a.id, testo }); return false; } if (l.i < l.pezzi.length) emetti('dice', { solo: 'locale', id, ultima: true });
  if (!MUTO) { const fine = inizio + Math.min(ms, 6e5); while (Date.now() < fine && mio === ultima) await new Promise(r => setTimeout(r, Math.min(300, fine - Date.now()))); } return true;
}
/** Un altro messaggio, o "zitta": smette subito. */
export const zitta = () => { ultima++; emetti('dice', { solo: 'locale', zitta: true }); };

/* ---------- le risposte scritte, dette mentre arrivano ---------- */
const LUNGO = 700, attese = new Map();
/** Di una risposta lunga si dice l'inizio, fino alla fine di una frase; il resto si legge. */
export function inizio(t) { t = String(t || ''); if (t.length <= LUNGO) return t; const k = Math.max(...['. ', '! ', '? ', '.\n', '\n\n'].map(x => t.lastIndexOf(x, LUNGO))); return t.slice(0, k > 200 ? k + 1 : LUNGO) + Tr(' Il resto è scritto.'); }
bus.on('evento', e => {
  if (e.tipo === 'messaggio' && e.messaggio?.ruolo === 'user' && cfg.chiamate.risposte && !e.messaggio.extra?.voce) return zitta();
  if (e.tipo === 'giro') { if (cfg.chiamate.risposte && e.origine === 'app') { const an = prepara(e.agente); if (an) attese.set(e.conv, { an, giro: e.giro }); } return; }
  const x = e.conv && attese.get(e.conv); if (!x || e.giro !== x.giro) return; if (e.tipo === 'testo') return x.an.aggiungi(e.testo || '', e.taglia || 0);
  if (e.tipo === 'messaggio' && e.messaggio.ruolo === 'assistant') { attese.delete(e.conv); di(inizio(e.messaggio.testo), e.agente, x.an).catch(() => {}); } else if (e.tipo === 'stato' && !e.padre && ['errore', 'fermato', 'fatto'].includes(e.stato)) attese.delete(e.conv);
});
