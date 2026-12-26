import { WIN } from './casa.js';
import { execFile } from 'node:child_process';
/** Minuscolo e senza accenti, per confrontare. */
/** L'ambiente per i processi di servizio: senza la variabile, il programma installato aprirebbe un'altra finestra di sé invece di eseguirli. */
export const daNodo = (altro = {}) => ({ ...process.env, ...(process.versions.electron ? { ELECTRON_RUN_AS_NODE: '1' } : {}), ...altro });
export const piatto = s => String(s).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
export const corriSemplice = (c, a) => WIN ? import('./windows/comandi.js').then(m => m.corri(c, a, { timeout: 4000 })).then(r => r.ok ? r.out.trim() : null) : new Promise(ok => execFile(c, a, { timeout: 4000 }, (e, o) => ok(e ? null : o.trim())));
const NOMI = Object.fromEntries('nbsp= |lt=<|gt=>|quot="|apos=\'|amp=&|agrave=à|egrave=è|eacute=é|igrave=ì|ograve=ò|ugrave=ù|Agrave=À|Egrave=È|Eacute=É|Igrave=Ì|Ograve=Ò|Ugrave=Ù|aacute=á|iacute=í|oacute=ó|uacute=ú|ntilde=ñ|ccedil=ç|auml=ä|ouml=ö|uuml=ü|szlig=ß|acirc=â|ecirc=ê|icirc=î|ocirc=ô|ucirc=û|euro=€|pound=£|laquo=«|raquo=»|lsquo=‘|rsquo=’|sbquo=‚|ldquo=“|rdquo=”|bdquo=„|ndash=–|mdash=—|hellip=…|middot=·|bull=•|deg=°|ordf=ª|ordm=º|sup2=²|sup3=³|frac12=½|times=×|copy=©|reg=®|trade=™|sect=§|rarr=→|larr=←|thinsp= |ensp= |emsp= |shy=|zwnj='.split('|').map(x => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)]));
/** &egrave; → è, &#39; → '. In una sola passata, così un testo che parla di entità resta com'è. */
export const entita = t => t.replace(/&(?:#(x?)([\da-f]{1,6})|([a-z]+\d*));/gi, (tutto, x, n, nome) => { if (nome) return NOMI[nome] ?? tutto; try { return String.fromCodePoint(parseInt(n, x ? 16 : 10)); } catch { return ''; } });
const SALUTE = /sintom|dolor|\bmal[ei]? d|febbr|farmac|medicin|\bdos[ei]\b|pastigl|compress|malatt|malat[oi]|diagnos|incint|gravid|pressione (?:alta|bassa)|\bmedic[oi]\b|terapi|gonfi|respir|svenut|sangu|ferit|vomit|ansia|depress|suicid/i, RITO = /\bnon (?:costituisc|sostituisc|rappresent|sono intes)\p{L}*[^.!?\n]*\b(?:medic|sanitari|diagnos)|\bconsult\p{L}*[^.!?\n]*\b(?:professionista|personale) (?:sanitari|medic|qualificat)/iu;
/** Alcuni modelli chiudono con "non costituisce consulenza medica" anche quando si chiede un dolce. Se la domanda riguarda la salute l'avvertenza resta. */
export function senzaRito(t, domanda = '') {
  if (!t || SALUTE.test(domanda)) return t; let r = t; for (let i = 0; i < 3; i++) { const m = r.match(/(^|[.!?…]["»)]?\s+|\n)([^.!?\n]+[.!?]?)\s*$/); if (!m || !RITO.test(m[2])) break; r = r.slice(0, m.index + m[1].length).trimEnd(); } return r.trim() ? r : t;
}
/** Un modello piccolo a volte si incanta: "palestra, palestra, palestra…" fino a esaurire lo spazio. Restituisce da dove comincia il giro, oppure -1. */
export function incantato(t) {
  const n = t.length; if (n < 200) return -1;
  for (let p = 2; p <= 80; p++) { const min = Math.max(240, p * 10); if (n < min + p) break; let k = n - 1; while (k >= p && t[k] === t[k - p]) k--; const lungo = n - 1 - k; if (lungo < min) continue; const giro = t.slice(n - p); if (!/\p{L}{2}/u.test(giro) && lungo < 1500) continue; return k + 1; } return -1;
}
