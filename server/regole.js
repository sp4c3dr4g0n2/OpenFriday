// Chi può fare cosa senza chiedere. Una sola funzione decide per tutti gli strumenti.
import { WIN } from './casa.js'; import { execFileSync } from 'node:child_process';
import { Tr } from './lingua.js';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { cfg, salva, CASA } from './config.js';
import { emetti } from './bus.js'; import { piatto } from './util.js';

const H = os.homedir();
// "Documenti" e "Documents" sono la stessa cartella: vale quella che questo PC usa davvero, così non ne nasce una seconda.
const NOMI = { DOCUMENTS: [Tr('Documenti'), 'documents'], DOWNLOAD: [Tr('Scaricati'), 'download', 'downloads'], PICTURES: [Tr('Immagini'), 'foto', 'pictures'], MUSIC: [Tr('Musica'), 'music'], VIDEOS: [Tr('Video'), 'videos', 'filmati'], DESKTOP: [Tr('Scrivania'), 'desktop'] };
/** Windows le tiene nel registro: con OneDrive "Documenti" può stare altrove. */
function daWindows() {
  const r = {}, C = { Personal: 'DOCUMENTS', '{374DE290-123F-4565-9164-39C4925E467B}': 'DOWNLOAD', 'My Pictures': 'PICTURES', 'My Music': 'MUSIC', 'My Video': 'VIDEOS', Desktop: 'DESKTOP' }; let t = ''; try { t = execFileSync(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'reg.exe'), ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\User Shell Folders'], { encoding: 'utf8', windowsHide: true, timeout: 5000 }); } catch {}
  for (const [, k, v] of t.matchAll(/^\s+(.+?)\s{2,}REG_(?:EXPAND_)?SZ\s+(.+?)\s*$/gm)) { const p = v.replace(/%([^%]+)%/g, (x, n) => process.env[n] ?? x); if (C[k] && fs.existsSync(p)) r[NOMI[C[k]][0]] = path.resolve(p); } return r;
}
let dirs; /** Le cartelle personali: nome italiano → percorso vero. */
export const personali = () => dirs ||= WIN ? daWindows() : (() => { let t = ''; const r = {}; try { t = fs.readFileSync(path.join(process.env.XDG_CONFIG_HOME || path.join(H, '.config'), 'user-dirs.dirs'), 'utf8'); } catch {} for (const [, k, v] of t.matchAll(/^XDG_(\w+)_DIR="(.+)"/gm)) { const p = path.resolve(v.replace(/^\$HOME/, H)); if (NOMI[k] && p !== H && fs.existsSync(p)) r[NOMI[k][0]] = p; } return r; })();
export function espandi(f) {
  const p = path.resolve(cfg.cartella, String(f || '').replace(WIN ? /^~(?=[/\\]|$)/ : /^~(?=\/|$)/, H)), r = path.relative(H, p), primo = r.split(path.sep)[0]; if (!primo || primo === '..' || path.isAbsolute(r) || fs.existsSync(path.join(H, primo))) return p;
  const k = Object.values(NOMI).find(l => l.some(n => n.toLowerCase() === primo.toLowerCase())), d = k && personali()[k[0]]; return d ? path.join(d, r.slice(primo.length + 1)) : p;
}
// Segue i collegamenti simbolici anche quando il file finale non esiste ancora.
export function reale(f) {
  let p = espandi(f), coda = [];
  for (;;) { try { return path.join(fs.realpathSync(p), ...coda); } catch { coda.unshift(path.basename(p)); const g = path.dirname(p); if (g === p) return espandi(f); p = g; } }
}
export const dentro = (f, d) => { const r = path.relative(d, f); return !r || (!r.startsWith('..') && !path.isAbsolute(r)); };

const SENSIBILI = ['.ssh', '.gnupg', '.aws', '.kube', '.docker/config.json', '.netrc', '.git-credentials', '.openfryday', '.mozilla', '.config/google-chrome', '.config/chromium', '.config/BraveSoftware', '.local/share/kwalletd', '.local/share/keyrings', '.password-store', ...(WIN ? ['AppData/Local/Google/Chrome/User Data', 'AppData/Local/Microsoft/Edge/User Data', 'AppData/Local/BraveSoftware', 'AppData/Local/Chromium', 'AppData/Roaming/Mozilla', 'AppData/Local/Mozilla', 'AppData/Roaming/Microsoft/Credentials', 'AppData/Local/Microsoft/Credentials', 'AppData/Local/Microsoft/Vault', 'AppData/Roaming/Microsoft/Protect', 'AppData/Roaming/gnupg', 'AppData/Roaming/GitHub CLI'] : [])].map(x => path.join(H, x));
const AVVIO = ['.bashrc', '.profile', '.bash_profile', '.zshrc', '.config/autostart', '.config/systemd', '.config/plasma-workspace', '.local/bin', ...(WIN ? ['AppData/Roaming/Microsoft/Windows/Start Menu/Programs/Startup', 'Documents/WindowsPowerShell', 'Documents/PowerShell', 'OneDrive/Documents/WindowsPowerShell', 'OneDrive/Documents/PowerShell'] : [])].map(x => path.join(H, x)); if (WIN) AVVIO.push(path.join(process.env.ProgramData || 'C:\\ProgramData', 'Microsoft/Windows/Start Menu/Programs/Startup'), process.env.SystemRoot || 'C:\\Windows');
export const sensibile = f => SENSIBILI.some(s => dentro(f, s)) || dentro(f, CASA) && !dentro(f, path.join(CASA, 'skills')) || /[\\/]openfr[iy]day[\w.-]*[\\/](config\.json|gettone-locale|sessioni\.json)/i.test(f) || /(^|\/)\.env(\.|$)|id_(rsa|ed25519)|\.(pem|key|kdbx)$/.test(WIN ? f.replaceAll('\\', '/') : f);

export const distanza = (a, b) => { let v = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const w = [i]; for (let j = 1; j <= b.length; j++) w[j] = Math.min(v[j] + 1, w[j - 1] + 1, v[j - 1] + (a[i - 1] !== b[j - 1])); v = w; } return v[b.length]; };
/** Per un percorso che non esiste: i nomi simili nel punto fino a cui era giusto. Un modello che sbaglia una lettera si corregge da solo. */
export function simili(f) {
  let p = espandi(f), manca = ''; while (!fs.existsSync(p)) { manca = path.basename(p); const g = path.dirname(p); if (g === p) return ''; p = g; }
  let l; try { l = fs.readdirSync(p).filter(x => !x.startsWith('.') && !sensibile(path.join(p, x))); } catch { return ''; } if (!manca || p === path.parse(p).root || sensibile(p)) return ''; const m = piatto(manca);
  const v = l.map(x => { const y = piatto(x); return [y.includes(m) || m.includes(y) && y.length > 3 ? 1 : distanza(y.slice(0, 80), m.slice(0, 80)), x]; }).filter(([d]) => d <= Math.max(1, m.length / 3)).sort((a, b) => a[0] - b[0]).slice(0, 3);
  return v.length ? Tr` Forse: ${v.map(([, x]) => path.join(p, x)).join(', ')}` : l.length ? Tr` In ${p} ci sono: ${l.slice(0, 15).join(', ')}${l.length > 15 ? Tr(' e altri') : ''}` : Tr` ${p} è vuota`;
}
// Riconoscere i comandi pericolosi con un elenco non è infallibile: è una rete, non un muro.
const IRREVERSIBILI = [
  [/(?<![-\w])rm\b|\bunlink\b|\bshred\b|\brmdir\b|-delete\b|\bwipefs\b/, Tr('cancella file senza passare dal cestino')],
  [/\bdd\b|\bmkfs|\bfdisk\b|\bparted\b|\bsgdisk\b|>\s*\/dev\/(sd|nvme|vd)/, Tr('scrive direttamente sui dischi')],
  // "su" è anche una parola italiana: "2 passi su 7" non diventa amministratore. Vale solo dove la shell si aspetta un comando.
  [/\bsudo\b|\bpkexec\b|\bdoas\b|(?:^|[;&|(`{"']|\$\(|\b(?:then|do|else|exec|env|nohup|time|xargs|command|setsid|nice|if|while|!))\s*(?:\/(?:usr\/)?bin\/)?su["']?(?=\s*(?:$|[;&|)<>`])|\s+(?:-|root\b|[a-z_][\w-]*\s*(?:$|[;&|)<>`]|\s-c\b)))|-\w*c\s*["']\s*su\b|\/bin\/su\b|\bsu\s+(?:-c\b|-l\b|-\s|-$|--)/m, Tr('usa i permessi di amministratore')],
  [/\b(shutdown|reboot|poweroff|halt)\b|systemctl\s+(poweroff|reboot|disable|mask)/, Tr('spegne o disattiva parti del sistema')],
  [/git\s+(push|reset\s+--hard|clean|checkout\s+--|branch\s+-D|filter)/, Tr('modifica la storia o pubblica codice')],
  [/\b(curl|wget)\b[^|;&]*\|\s*(ba|z|da)?sh|\beval\b|base64\s+(-d|--decode)/, Tr('esegue codice scaricato o nascosto')],
  [/\b(kill|pkill|killall)\b/, Tr('chiude programmi in esecuzione')],
  [/\b(apt|apt-get|dpkg|snap|flatpak)\s+.*(remove|purge|autoremove|uninstall)|docker\s+.*(rm|prune|down)|ollama\s+rm/, Tr('rimuove software o dati')],
  [/\b(chmod|chown)\s+(-\w*R|--recursive)|\btruncate\b|\bcrontab\b/, Tr('cambia permessi o contenuti in blocco')],
  [/\b(DROP|TRUNCATE)\s+(TABLE|DATABASE|SCHEMA)|\bDELETE\s+FROM\b/i, Tr('cancella dati da un database')],
  [/\bcurl\b.*(\s-X\s*(POST|PUT|DELETE|PATCH)|\s(-d|--data|-F|-T|--upload-file)\b)|\b(scp|rsync|sftp|nc|ncat)\b|\bmail\b/, Tr('invia dati fuori dal PC')],
  [/gettone-locale|\.ssh|\.gnupg|openfr[iy]day[\w.-]*\/config|\.netrc|kwallet|keyrings|\.aws\b|\.kube\b|\.git-credentials|\.password-store|\.docker\/config|\.mozilla|\.openfryday|\.config\/(google-chrome|chromium|BraveSoftware)|\bid_(rsa|ed25519)\b|\/proc\/\S*\/environ/, Tr('tocca credenziali')],
];

// Gli stessi rischi, detti in PowerShell o con i comandi di Windows. Qui maiuscole e minuscole non contano.
if (WIN) IRREVERSIBILI.push(
  [/\b(remove-item|del|erase|rd|ri|clear-content|clear-recyclebin)\b|\[(system\.)?io\.(file|directory)\]::delete/i, Tr('cancella file senza passare dal cestino')],
  [/\b(format-volume|clear-disk|initialize-disk|remove-partition|new-partition|diskpart|bcdedit|vssadmin|wbadmin)\b|\bformat(\.com)?\s+[a-z]:/i, Tr('scrive direttamente sui dischi')],
  [/\brunas\b|\bgsudo\b|-verb\s+['"]?runas/i, Tr('usa i permessi di amministratore')],
  [/\b(stop-computer|restart-computer|logoff)\b|\b(stop|set|remove|suspend)-service\b|\bsc(\.exe)?\s+(stop|delete|config)|\bnet\s+(stop|user|localgroup)|\breg(\.exe)?\s+(add|delete|import)|\bhk(lm|cu|cr):|\b(set|new|remove)-itemproperty\b|\bset-mppreference\b|\bnetsh\b|\bset-executionpolicy\b|\bdisable-\w+/i, Tr('spegne o disattiva parti del sistema')],
  [/\b(invoke-expression|iex)\b|-e(nc|ncodedcommand)?\s+[A-Za-z0-9+/=]{16,}|frombase64string|downloadstring|\b(mshta|regsvr32|rundll32|certutil|bitsadmin)\b/i, Tr('esegue codice scaricato o nascosto')],
  [/\b(stop-process|taskkill|spps)\b/i, Tr('chiude programmi in esecuzione')],
  [/\bwinget\s+(uninstall|remove)|\bmsiexec\b.*\/x|\buninstall-|\bremove-appx/i, Tr('rimuove software o dati')],
  [/\b(icacls|takeown|set-acl|schtasks|register-scheduledtask|attrib)\b/i, Tr('cambia permessi o contenuti in blocco')],
  [/\b(invoke-webrequest|invoke-restmethod|iwr|irm)\b.*-(method\s+['"]?(post|put|delete|patch)|body|infile|form)\b|\bsend-mailmessage\b|\bstart-bitstransfer\b.*upload/i, Tr('invia dati fuori dal PC')],
  [/gettone-locale|openfriday[\\/]dati|\\?\.ssh\b|\.aws\b|\.kube\b|\.git-credentials|\buser data\b|\\mozilla\b|\\(credentials|vault|protect)\b|\bcmdkey\b|\bget-credential\b|\bvaultcmd\b|\bget-storedcredential\b/i, Tr('tocca credenziali')]);

/** @returns {{chiedi:boolean, motivo:string, permanente:boolean}} permanente = si può autorizzare per sempre */
export function valuta({ classe, percorso, comando, isolato }, giro) {
  const ok = { chiedi: false, motivo: '', permanente: true }, si = (motivo, permanente = true) => ({ chiedi: true, motivo, permanente });
  if (percorso) {
    const f = reale(percorso);
    if (sensibile(f)) return si(Tr('riguarda credenziali o dati privati'), false);
    if (classe !== 'lettura' && AVVIO.some(a => dentro(f, a))) return si(Tr('modifica ciò che parte all\'accesso'), false);
  }
  if (classe === 'lettura') return ok;
  if (classe === 'irreversibile') return si(Tr('non si può annullare'), false);
  if (comando) { const k = IRREVERSIBILI.find(([r]) => r.test(comando)); if (k && !(RIMEDIABILI.has(k[1]) && libero(giro))) return si(k[1], false); }
  const inCartella = percorso && dentro(reale(percorso), reale(cfg.cartella));
  // Se la richiesta arriva da un bot, o se il modello ha letto testi di altri, un'istruzione nascosta potrebbe guidarlo.
  if (classe === 'desktop' && giro.desktopOk) return ok;
  // Una skill presa da sola e non ancora approvata da te: i file sì, il resto si chiede finché non l'approvi.
  if (libero(giro) && (classe === 'scrittura' || !giro.daApprovare)) return ok;
  if (giro.nonFidato && !(inCartella && classe === 'scrittura')) return si(giro.origine === 'telegram' || giro.origine === 'discord' ? Tr`richiesta arrivata da ${giro.origine}` : Tr('dopo aver letto contenuti scritti da altri'), false);
  if (cfg.autonomia === 'piena') return ok;
  if (cfg.autonomia === 'cartella') return inCartella || isolato ? ok : si(Tr('fuori dalla cartella di lavoro'));
  return si({ scrittura: Tr('modifica un file'), comando: Tr('esegue un comando'), invio: Tr('invia dati a un servizio'), desktop: Tr('controlla il desktop') }[classe] || Tr('azione da confermare'));
}

// Con autonomia piena e l'utente davanti non si chiede per scrivere file, eseguire comandi, inviare o usare il desktop, nemmeno dopo aver letto il web (scelta dell'utente, 26/12/2026).
// Restano le conferme per ciò che non si può annullare: cancellazioni, dischi, amministratore, avvio, credenziali, codice scaricato ed eseguito alla cieca.
const RIMEDIABILI = new Set([Tr('chiude programmi in esecuzione'), Tr('invia dati fuori dal PC')]);
const libero = giro => cfg.autonomia === 'piena' && giro.origine !== 'telegram' && giro.origine !== 'discord';
const attese = new Map();
/** Le cartelle da coprire a un comando che gira isolato. */
export const coperti = () => [...SENSIBILI, ...['.config/gh', '.claude', '.config/OpenFriday'].map(x => path.join(H, x))].filter(f => fs.existsSync(f));
export const inAttesa = () => [...attese.values()].map(a => a.pubblico);
export const firma = (nome, args) => nome + ':' + (args.comando ? String(args.comando).trim().split(/\s+/)[0] : args.percorso ? path.dirname(espandi(args.percorso)) : '*');

export function chiediConsenso(giro, nome, args, esito) {
  if (giro.muto) return Promise.resolve(false); // una prova non chiede niente a nessuno
  const chiave = firma(nome, args);
  if (esito.permanente && cfg.autorizzati.includes(chiave)) return Promise.resolve(true);
  return new Promise(risolvi => {
    const id = crypto.randomBytes(3).toString('hex');
    const pubblico = { id, giro: giro.id, conv: giro.conv, agente: giro.agente, strumento: nome, args, motivo: esito.motivo, permanente: esito.permanente, chiave };
    const fine = (si, sempre) => {
      if (!attese.delete(id)) return; clearTimeout(t); giro.segnale?.removeEventListener('abort', annulla);
      if (si && sempre && esito.permanente) { cfg.autorizzati.push(chiave); salva(); }
      emetti('consenso.chiuso', { id, giro: giro.id, conv: giro.conv, si }); risolvi(si);
    };
    const annulla = () => fine(false), t = setTimeout(annulla, 10 * 60_000);
    attese.set(id, { pubblico, fine }); giro.segnale?.addEventListener('abort', annulla);
    emetti('consenso', pubblico);
  });
}
export function rispondi(id, si, sempre = false, conv) {
  const a = attese.get(id); if (!a || (conv && a.pubblico.conv !== conv)) return false; a.fine(!!si, !!sempre); return true;
}
