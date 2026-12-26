// Da qui parte il motore: prima il gancio dei moduli rinnovabili, poi tutto il resto.
import { Tr } from './lingua.js';
import { prepara, daCartella } from './rinnovo/gancio.js';
const prova = process.env.OPENFRYDAY_CAMBI, reg = prova === undefined ? await import('./rinnovo/registro.js') : null;
prepara(reg ? reg.allAvvio() : daCartella(prova));
try { await import('./index.js'); } catch (e) { if (!reg?.colpa(e)) throw e; console.error(Tr('Una modifica al codice impediva la partenza: rimessa la versione di prima.'), e?.message); process.exit(75); }
