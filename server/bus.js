// Un solo canale di eventi: tutto ciò che l'interfaccia disegna arriva da qui.
import { EventEmitter } from 'node:events';
import { pulisci } from './config.js';
export const bus = new EventEmitter(); bus.setMaxListeners(100);
export const recenti = [];
export const muti = new Set();                 // giri di prova: lavorano senza farsi vedere
const SILENZIOSI = new Set(['testo', 'sistema', 'pensiero', 'voce.livello', 'mano', 'parola.avanza', 'dice', 'verbale']);
/** Ciò che si sente nella stanza: non arriva a chi è entrato senza password. */
export const DELLA_STANZA = new Set(['ascolto', 'verbale', 'tornato', 'google']);
export function emetti(tipo, dati = {}) {
  if (dati.giro && muti.has(dati.giro)) return;
  const e = { tipo, t: Date.now(), ...dati };
  if (e.errore) e.errore = pulisci(e.errore);
  if (!SILENZIOSI.has(tipo)) { recenti.push(e); if (recenti.length > 200) recenti.shift(); }
  bus.emit('evento', e);
  return e;
}
