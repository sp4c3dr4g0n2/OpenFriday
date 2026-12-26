// Dove stanno i dati del programma: una cartella per utente, diversa su Linux e su Windows.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** `OPENFRIDAY_FINGI=windows` serve alle prove: il codice per Windows gira su un aiutante finto. */
export const WIN = process.platform === 'win32' || process.env.OPENFRIDAY_FINGI === 'windows';
const E = process.env, H = os.homedir(), ROAMING = E.APPDATA || path.join(H, 'AppData', 'Roaming'), DATI = E.XDG_DATA_HOME || path.join(H, '.local/share'), CONF = E.XDG_CONFIG_HOME || path.join(H, '.config');
export const CASA = E.OPENFRIDAY_HOME || (WIN ? path.join(ROAMING, 'OpenFriday', 'dati') : path.join(DATI, 'openfriday'));

/* Fino alla 3.22 il nome era scritto con la y, anche nelle cartelle. Al primo avvio si spostano, tutte intere: dati prima, finestra poi. Mai mentre la versione di prima è aperta. */
/** Dov'erano i dati fino alla 3.22: serve anche a correggere i percorsi salvati. */
export const PRIMA = E.OPENFRIDAY_HOME ? '' : WIN ? path.join(ROAMING, 'OpenFryday', 'dati') : path.join(DATI, 'openfryday');
const c = fs.existsSync, sposta = (a, b) => { if (c(a) && !c(b)) fs.renameSync(a, b); };
/** Su Linux la finestra lascia un collegamento con il suo numero di processo; su Windows è il sistema a rifiutare lo spostamento. */
function aperta() { try { const p = fs.readlinkSync(path.join(CONF, 'OpenFryday/SingletonLock')).match(/-(\d+)$/)[1]; return /^(openfryday|electron)/i.test(fs.readFileSync(`/proc/${p}/comm`, 'utf8')); } catch { return false; } }
function trasloca() {
  if (!PRIMA || !c(PRIMA) || c(CASA)) return ''; if (!WIN && aperta()) return 'aperta';
  try {
    if (WIN) { sposta(path.join(ROAMING, 'OpenFryday'), path.join(ROAMING, 'OpenFriday')); if (!c(CASA)) sposta(PRIMA, CASA); } else { sposta(PRIMA, CASA); try { sposta(path.join(CONF, 'OpenFryday'), path.join(CONF, 'OpenFriday')); } catch {} }
    return 'fatto';
  } catch (e) { return ['EBUSY', 'EPERM', 'EACCES'].includes(e.code) ? 'aperta' : c(CASA) ? 'fatto' : e.message; }
}
/** '' se non c'era niente da spostare, 'fatto', 'aperta' se la versione di prima li sta usando, altrimenti il motivo. */
export const trasloco = trasloca(), bloccato = !['', 'fatto'].includes(trasloco);
