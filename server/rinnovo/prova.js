// Esegue una prova con la versione nuova di un modulo al posto di quella in uso. Gira solo nella zona isolata.
import { pathToFileURL } from 'node:url'; import { sovrapponi, daCartella } from './sopra.js';
const testi = daCartella(process.env.OPENFRIDAY_CAMBI); sovrapponi(testi); (await import('./gancio.js')).prepara(testi); await import(pathToFileURL(process.argv[2]).href);
