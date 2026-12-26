// Esegue una prova con la versione nuova di un modulo al posto di quella in uso. Gira solo nella zona isolata.
import { pathToFileURL } from 'node:url'; import { prepara, daCartella } from './gancio.js';
prepara(daCartella(process.env.OPENFRYDAY_CAMBI)); await import(pathToFileURL(process.argv[2]).href);
