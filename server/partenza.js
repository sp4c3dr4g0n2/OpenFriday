// L'accensione vera: il gancio dei moduli che si cambiano a programma acceso, poi tutto il resto.
import { Tr } from './lingua.js';
import { trasloco, bloccato } from './casa.js';
import { prepara } from './rinnovo/gancio.js'; import { daCartella, acceso } from './rinnovo/sopra.js';
if (bloccato) { console.error(trasloco === 'aperta' ? Tr('La versione di prima è ancora aperta: chiudila e riprova.') : trasloco); process.exit(1); }
const prova = process.env.OPENFRIDAY_CAMBI, reg = prova === undefined ? await import('./rinnovo/registro.js') : null;
prepara(reg ? reg.allAvvio() : daCartella(prova));
try { await import('./index.js'); } catch (e) { if (!reg?.colpa(e)) throw e; console.error(Tr('Una modifica al codice impediva la partenza: rimessa la versione di prima.'), e?.message); process.exit(75); }
if (reg) { process.on('exit', c => { if (c === 0 || c === 75) acceso('motore'); }); setTimeout(() => acceso('motore'), 20e3).unref(); }
