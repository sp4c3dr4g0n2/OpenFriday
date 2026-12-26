// Dove stanno i dati del programma: una cartella per utente, diversa su Linux e su Windows.
import os from 'node:os';
import path from 'node:path';

/** `OPENFRYDAY_FINGI=windows` serve alle prove: il codice per Windows gira su un aiutante finto. */
export const WIN = process.platform === 'win32' || process.env.OPENFRYDAY_FINGI === 'windows';
export const CASA = process.env.OPENFRYDAY_HOME || (WIN ? path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'OpenFryday', 'dati') : path.join(process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local/share'), 'openfryday'));
