// Da qui parte il motore: prima il gancio dei moduli rinnovabili, poi tutto il resto.
import { Tr } from './lingua.js';
import { trasloco, bloccato } from './casa.js';
import { prepara, daCartella } from './rinnovo/gancio.js';
if (bloccato) { console.error(trasloco === 'aperta' ? Tr('La versione di prima è ancora aperta: chiudila e riprova.') : trasloco); process.exit(1); }
const prova = process.env.OPENFRIDAY_CAMBI, reg = prova === undefined ? await import('./rinnovo/registro.js') : null;
prepara(reg ? reg.allAvvio() : daCartella(prova));
try { await import('./index.js'); } catch (e) { if (!reg?.colpa(e)) throw e; console.error(Tr('Una modifica al codice impediva la partenza: rimessa la versione di prima.'), e?.message); process.exit(75); }
