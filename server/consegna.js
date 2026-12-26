// Ciò che hai chiesto deve arrivarti davvero: le schermate diventano immagini nella chat, e l'indirizzo della dashboard è quello giusto per il posto da cui lo chiedi.
import { Tr } from './lingua.js';
import fs from 'node:fs'; import path from 'node:path';
import { cfg } from './config.js'; import { indirizzi } from './accesso.js';

const G = t => new RegExp(`(?<!\\p{L})(?:${t})(?!\\p{L})`, 'iu'), COSA = "screenshot\\p{L}*|screen ?shots?|schermat[ae]|(?:foto|immagin[ei]|cattur[ae]) (?:dello|dell[oe]|degli|dei|del|di (?:ogni|tutti)) (?:scherm|monitor|desktop)\\p{L}*|(?:picture|photo|image|capture)s? of (?:my|the|each|every|all) (?:screen|monitor|desktop)s?";
const VUOLE = G(`(?:mand|invi|spedisc|gir|mostra|scatt|allega|send|show|take|grab|share)\\p{L}*(?!\\p{L}).{0,50}(?:${COSA})|(?:fammi (?:avere|vedere)|dammi|fammi|fai|voglio|vorrei|serve|servono|give me|i (?:want|need)|let me see)(?!\\p{L}).{0,40}(?:${COSA})`), SOLA = new RegExp(`^\\P{L}*(?:(?:uno|una|gli|le|a|the)\\s+)?(?:${COSA})(?!\\p{L}).{0,60}$`, 'iu');
// "Metti lo screenshot nella cartella" o "come si fa uno screenshot?" parlano di altro.
const ALTRO = G("come (?:si )?(?:fa|faccio|posso|mando)|how (?:do|to|can)|(?:script|programma|funzione|codice|app) (?:che|per|that|to)|ultim[oaie] screenshot|cartella (?:degli|delle)|quando|ogni volta|whenever|every time");
/** Vuole ricevere l'immagine dello schermo, non solo sapere che cosa c'è. */
export const vuoleSchermata = t => { t = String(t || '').normalize('NFC'); return t.length < 300 && !ALTRO.test(t) && (VUOLE.test(t) || SOLA.test(t)); };
const radice = g => { while (g?.padre) g = g.padre; return g; };
export const vaConsegnata = (g, chiesta) => chiesta === true || vuoleSchermata(radice(g)?.richiesta);
/** Mette le schermate fra i file della risposta: da lì arrivano nella chat, su Telegram e su Discord. */
export function consegna(g, foto) {
  const d = path.join(cfg.cartella, Tr('Schermate')), o = new Date(), z = n => String(n).padStart(2, '0'), quando = `${o.getFullYear()}-${z(o.getMonth() + 1)}-${z(o.getDate())} ${z(o.getHours())}.${z(o.getMinutes())}.${z(o.getSeconds())}`; fs.mkdirSync(d, { recursive: true });
  return foto.map((s, i) => { const f = path.join(d, `${quando}${foto.length > 1 ? ` ${i + 1}` : ''}.jpg`); fs.writeFileSync(f, Buffer.from(s.data, 'base64')); g.produce?.(f); return f; });
}

const CASA = i => /^(en|eth|wl)/.test(i.rete) || /^(Ethernet|Wi-?Fi)/i.test(i.rete);
/** L'indirizzo da aprire. 127.0.0.1 vale solo sul PC: a chi scrive dal telefono non serve. */
export function indirizzo(origine) {
  const l = indirizzi(), i = l.find(CASA) || l[0], su = cfg.remoto.rete && (cfg.remoto.aperto || cfg.remoto.password), qui = Tr`Su questo PC: http://127.0.0.1:${cfg.porta}.`;
  const fuori = !su ? Tr('Dal telefono: l\'accesso dalla rete di casa è spento, si accende sul PC in Impostazioni → Accesso remoto.') : i ? Tr`Dal telefono o da un altro dispositivo collegato alla stessa rete di casa: https://${i.ip}:${cfg.remoto.portaRete}. La prima volta il browser avvisa che non conosce il certificato: è normale, si va avanti.${cfg.remoto.password ? '' : Tr(' Fuori casa non si apre.')}` : Tr('Il PC adesso non è collegato a nessuna rete.');
  return ['telegram', 'discord'].includes(origine) ? fuori : `${fuori} ${qui}`;
}
